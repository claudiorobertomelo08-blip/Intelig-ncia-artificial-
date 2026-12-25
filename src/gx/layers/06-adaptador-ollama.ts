/**
 * Camada 06 — Adaptador do runtime Ollama (Missão 01 endurecido + Missão 02 preparado)
 *
 * Regras obrigatórias (RN-GX-160 / doc 05 §1.1):
 * - Ollama executa o modelo; NÃO é o modelo nem a inteligência inteira.
 * - O endpoint NUNCA é exposto publicamente nem acessível pelo navegador.
 * - Padrão local: http://127.0.0.1:11434 (allowlist padrão: 127.0.0.1, localhost, ::1).
 * - Proteções preservadas e ampliadas na Missão 02:
 *   1. Rejeição de URLs com credenciais, query string, fragmento ou path inesperado.
 *   2. Restrição de protocolo (http/https) e porta permitida (padrão 11434).
 *   3. Bloqueio de IPv4/IPv6 de metadados cloud, unspecified (0.0.0.0/::), link-local e
 *      IPv4-mapped IPv6 (ex.: ::ffff:169.254.169.254).
 *   4. Validação DNS na conexão do socket (mitiga DNS rebinding / TOCTOU).
 *   5. Bloqueio total de redirecionamentos HTTP (3xx nunca é seguido).
 *   6. Limite de tamanho do corpo de resposta (256 KB).
 *   7. Cancelamento explícito via AbortSignal e deadline total (anti-slowloris).
 *   8. Classificação tipada de erros, detecção de resposta incompleta (done=false) e
 *      diagnóstico real sob demanda (sem simular conexão verdadeira).
 */

import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type {
  OllamaDiagnosticCheckItem,
  OllamaDiagnosticReport,
  OllamaErrorCategory,
} from '../types/contracts.ts';

export type DnsLookupFn = (
  hostname: string,
  options: { all: true },
  callback: (err: NodeJS.ErrnoException | null, addresses: dns.LookupAddress[]) => void,
) => void;

export interface OllamaAdapterConfig {
  baseUrl: string;
  allowlistHosts: string[];
  allowedPorts: number[];
  defaultModel: string;
  maxResponseBytes: number;
  lookupFn?: DnsLookupFn;
}

export interface OllamaHealthCheck {
  acessivel: boolean;
  endpoint_validado: boolean;
  motivo: string;
  modelo_disponivel: boolean;
  modelo_identificado: string | null;
  modelo_digest: string | null;
  runtime_versao: string | null;
  latencia_ms: number | null;
  erro_categoria: OllamaErrorCategory | null;
}

export interface OllamaVersionResult {
  ok: boolean;
  version: string | null;
  latencyMs: number;
  errorCategory?: OllamaErrorCategory;
  errorReason?: string;
}

export interface OllamaGenerateRequest {
  model: string;
  prompt: string;
  timeoutMs: number;
  formatJson?: boolean;
  signal?: AbortSignal;
  maxOutputTokens?: number;
}

export interface OllamaGenerateResult {
  ok: boolean;
  rawText?: string;
  modelReported?: string;
  done?: boolean;
  doneReason?: string;
  truncated?: boolean;
  hadThinkingBlock?: boolean;
  tokensIn?: number;
  tokensOut?: number;
  latencyMs: number;
  errorCategory?: OllamaErrorCategory;
  errorReason?: string;
}

const DEFAULT_MAX_RESPONSE_BYTES = 256 * 1024;
const BLOCKED_HOSTNAMES: ReadonlySet<string> = new Set([
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
]);

function normalizeHostLiteral(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
}

function parseIpv4(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number.parseInt(part, 10);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isLoopbackIpv4(octets: [number, number, number, number]): boolean {
  return octets[0] === 127;
}

function isPrivateRfc1918Ipv4(octets: [number, number, number, number]): boolean {
  if (octets[0] === 10) return true;
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true;
  if (octets[0] === 192 && octets[1] === 168) return true;
  return false;
}

function isBlockedIpv4(octets: [number, number, number, number]): string | null {
  if (octets[0] === 0) return 'Endereço IPv4 não especificado (0.0.0.0/8) bloqueado.';
  if (octets[0] === 169 && octets[1] === 254) {
    return 'Endereço IPv4 link-local / metadados cloud (169.254.0.0/16) bloqueado.';
  }
  if (octets[0] >= 224) return 'Endereço IPv4 multicast/reservado bloqueado.';
  return null;
}

/**
 * Evita falso positivo de prefixo (ex.: qwen3:8b NÃO pode casar com qwen3:80b).
 */
export function matchesModelReference(candidateName: string, expectedModel: string): boolean {
  const cand = candidateName.trim().toLowerCase();
  const exp = expectedModel.trim().toLowerCase();
  if (!cand || !exp) return false;
  if (cand === exp) return true;
  // Permite sufixo de quantização/variante apenas após separador explícito ("-" ou "@")
  if (cand.startsWith(`${exp}-`) || cand.startsWith(`${exp}@`)) return true;
  // Se referência não tiver tag, aceita ":latest"
  if (!exp.includes(':') && cand === `${exp}:latest`) return true;
  return false;
}

/**
 * Classifica e valida um endereço IPv4 ou IPv6 resolvido.
 */
export function validateResolvedIpAddress(
  rawIp: string,
  allowlistHosts: readonly string[],
): { ok: boolean; motivo: string } {
  const cleanIp = normalizeHostLiteral(rawIp);
  const ipVersion = net.isIP(cleanIp);
  if (ipVersion === 0) {
    return { ok: false, motivo: `Endereço IP inválido retornado pela resolução DNS: ${cleanIp}.` };
  }

  const normalizedAllowlist = allowlistHosts.map((h) => normalizeHostLiteral(h));

  if (ipVersion === 6 && cleanIp.startsWith('::ffff:')) {
    const mappedPart = cleanIp.slice('::ffff:'.length);
    const mappedV4 = parseIpv4(mappedPart);
    if (mappedV4) {
      const blocked = isBlockedIpv4(mappedV4);
      if (blocked) return { ok: false, motivo: `IPv4-mapped IPv6 bloqueado: ${blocked}` };
      if (!isLoopbackIpv4(mappedV4) && !isPrivateRfc1918Ipv4(mappedV4)) {
        return { ok: false, motivo: `IPv4-mapped IPv6 aponta para endereço público não autorizado (${mappedPart}).` };
      }
      if (!isLoopbackIpv4(mappedV4) && !normalizedAllowlist.includes(mappedPart)) {
        return { ok: false, motivo: `IP privado resolvido (${mappedPart}) não consta na allowlist explícita.` };
      }
      return { ok: true, motivo: 'IPv4-mapped privado validado.' };
    }
    return { ok: false, motivo: 'Formato IPv4-mapped IPv6 não suportado/bloqueado.' };
  }

  if (ipVersion === 4) {
    const octets = parseIpv4(cleanIp);
    if (!octets) return { ok: false, motivo: 'IPv4 malformado.' };
    const blocked = isBlockedIpv4(octets);
    if (blocked) return { ok: false, motivo: blocked };
    if (isLoopbackIpv4(octets)) return { ok: true, motivo: 'Loopback IPv4 permitido.' };
    if (isPrivateRfc1918Ipv4(octets) && normalizedAllowlist.includes(cleanIp)) {
      return { ok: true, motivo: 'IPv4 privado explicitamente permitido pela allowlist.' };
    }
    return {
      ok: false,
      motivo: `IP resolvido "${cleanIp}" bloqueado (fora de loopback ou allowlist privada explícita).`,
    };
  }

  if (cleanIp === '::1' || cleanIp === '0:0:0:0:0:0:0:1') {
    return { ok: true, motivo: 'Loopback IPv6 (::1) permitido.' };
  }
  if (cleanIp === '::' || cleanIp === '0:0:0:0:0:0:0:0') {
    return { ok: false, motivo: 'Endereço IPv6 não especificado (::) bloqueado.' };
  }
  if (
    cleanIp.startsWith('fe80:') ||
    cleanIp.startsWith('fe9') ||
    cleanIp.startsWith('fea') ||
    cleanIp.startsWith('feb')
  ) {
    return { ok: false, motivo: 'Endereço IPv6 link-local (fe80::/10) bloqueado.' };
  }
  if (cleanIp.startsWith('fd00:ec2:') || cleanIp === 'fd00:ec2::254') {
    return { ok: false, motivo: 'Endereço IPv6 de metadados cloud bloqueado.' };
  }
  if (cleanIp.startsWith('ff')) {
    return { ok: false, motivo: 'Endereço IPv6 multicast bloqueado.' };
  }
  if (normalizedAllowlist.includes(cleanIp) && (cleanIp.startsWith('fc') || cleanIp.startsWith('fd'))) {
    return { ok: true, motivo: 'IPv6 privado ULA explicitamente permitido pela allowlist.' };
  }
  return {
    ok: false,
    motivo: `IPv6 resolvido "${cleanIp}" bloqueado (fora de loopback ou allowlist privada explícita).`,
  };
}

export function validateOllamaEndpoint(
  baseUrl: string,
  allowlistHosts: readonly string[],
  allowedPorts: readonly number[] = [11434],
): {
  ok: boolean;
  normalizedUrl?: string;
  parsed?: URL;
  hostname?: string;
  port?: number;
  motivo: string;
} {
  if (typeof baseUrl !== 'string' || baseUrl.trim() === '') {
    return { ok: false, motivo: 'URL do Ollama vazia.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(baseUrl.trim());
  } catch {
    return { ok: false, motivo: 'URL do Ollama malformada.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, motivo: `Protocolo não permitido para Ollama: ${parsed.protocol}` };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, motivo: 'Credenciais embutidas na URL do Ollama são proibidas.' };
  }

  if (parsed.search !== '' || parsed.hash !== '') {
    return { ok: false, motivo: 'Query string e fragmento não são permitidos na URL base do Ollama.' };
  }

  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    return { ok: false, motivo: 'Caminho inesperado na URL base do Ollama (use apenas origem privada).' };
  }

  const effectivePort =
    parsed.port !== ''
      ? Number.parseInt(parsed.port, 10)
      : parsed.protocol === 'https:'
        ? 443
        : 80;

  if (!Number.isFinite(effectivePort) || !allowedPorts.includes(effectivePort)) {
    return {
      ok: false,
      motivo: `Porta ${effectivePort} não permitida para o adaptador Ollama (permitidas: ${allowedPorts.join(', ')}).`,
    };
  }

  const normalizedHost = normalizeHostLiteral(parsed.hostname);
  if (BLOCKED_HOSTNAMES.has(normalizedHost)) {
    return { ok: false, motivo: 'Endpoint bloqueado por política de rede (metadados cloud).' };
  }

  const normalizedAllowlist = allowlistHosts.map((h) => normalizeHostLiteral(h)).filter(Boolean);
  if (!normalizedAllowlist.includes(normalizedHost)) {
    return {
      ok: false,
      motivo: `Host "${normalizedHost}" não está na allowlist privada do adaptador Ollama (RN-GX-160).`,
    };
  }

  if (net.isIP(normalizedHost) !== 0) {
    const ipCheck = validateResolvedIpAddress(normalizedHost, allowlistHosts);
    if (!ipCheck.ok) {
      return { ok: false, motivo: ipCheck.motivo };
    }
  }

  const cleanUrl = `${parsed.protocol}//${parsed.host}`;
  return {
    ok: true,
    normalizedUrl: cleanUrl,
    parsed,
    hostname: normalizedHost,
    port: effectivePort,
    motivo: 'Endpoint privado validado pela allowlist.',
  };
}

interface RawHttpResult {
  ok: boolean;
  statusCode?: number;
  body?: string;
  errorCategory?: OllamaErrorCategory;
  errorReason?: string;
}

export class OllamaRuntimeAdapter {
  private readonly config: OllamaAdapterConfig;

  constructor(config?: Partial<OllamaAdapterConfig>) {
    const envAllowlist = (process.env.GX_OLLAMA_ALLOWLIST || '127.0.0.1,localhost,::1')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const envPorts = (process.env.GX_OLLAMA_ALLOWED_PORTS || '11434')
      .split(',')
      .map((p) => Number.parseInt(p.trim(), 10))
      .filter((p) => Number.isFinite(p) && p >= 1 && p <= 65535);

    this.config = {
      baseUrl: config?.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
      allowlistHosts: config?.allowlistHosts || envAllowlist,
      allowedPorts: config?.allowedPorts || (envPorts.length > 0 ? envPorts : [11434]),
      defaultModel: config?.defaultModel || process.env.OLLAMA_MODEL || 'qwen3:8b',
      maxResponseBytes: config?.maxResponseBytes || DEFAULT_MAX_RESPONSE_BYTES,
      lookupFn: config?.lookupFn,
    };
  }

  getConfiguredEndpoint(): string {
    return this.config.baseUrl;
  }

  getDefaultModel(): string {
    return this.config.defaultModel;
  }

  getAllowedPorts(): number[] {
    return [...this.config.allowedPorts];
  }

  getMaxResponseBytes(): number {
    return this.config.maxResponseBytes;
  }

  private performPinnedRequest(params: {
    method: 'GET' | 'POST';
    path: '/api/tags' | '/api/version' | '/api/generate';
    body?: string;
    timeoutMs: number;
    signal?: AbortSignal;
  }): Promise<RawHttpResult> {
    if (params.signal?.aborted) {
      return Promise.resolve({
        ok: false,
        errorCategory: 'cancelado',
        errorReason: 'Solicitação cancelada antes de enviar ao runtime Ollama.',
      });
    }

    const validation = validateOllamaEndpoint(
      this.config.baseUrl,
      this.config.allowlistHosts,
      this.config.allowedPorts,
    );
    if (!validation.ok || !validation.parsed || !validation.hostname || !validation.port) {
      return Promise.resolve({
        ok: false,
        errorCategory: 'endpoint_bloqueado',
        errorReason: validation.motivo,
      });
    }

    const isHttps = validation.parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const allowlist = this.config.allowlistHosts;
    const maxBytes = this.config.maxResponseBytes;
    const safeTimeoutMs = Math.max(50, Math.min(120_000, Math.round(params.timeoutMs)));
    const lookupFn: DnsLookupFn =
      this.config.lookupFn ??
      ((host, opts, cb) => {
        dns.lookup(host, opts, cb);
      });

    return new Promise<RawHttpResult>((resolve) => {
      let settled = false;
      let deadlineTimer: NodeJS.Timeout | null = null;
      let req: http.ClientRequest | null = null;

      const onAbort = () => {
        if (req) {
          req.destroy(new Error('ABORTED'));
        } else {
          done({
            ok: false,
            errorCategory: 'cancelado',
            errorReason: 'Solicitação ao runtime Ollama cancelada.',
          });
        }
      };

      const cleanup = () => {
        if (deadlineTimer) {
          clearTimeout(deadlineTimer);
          deadlineTimer = null;
        }
        if (params.signal) {
          params.signal.removeEventListener('abort', onAbort);
        }
      };

      const done = (result: RawHttpResult) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(result);
      };

      if (params.signal) {
        params.signal.addEventListener('abort', onAbort, { once: true });
      }

      const safeLookup: net.LookupFunction = (hostname, options, callback) => {
        const wantsAll = typeof options === 'object' && options !== null && Boolean(options.all);
        lookupFn(hostname, { all: true }, (err, addresses) => {
          const cb = callback as (
            error: NodeJS.ErrnoException | null,
            address: string | dns.LookupAddress[],
            family?: number,
          ) => void;
          if (err || !Array.isArray(addresses) || addresses.length === 0) {
            cb(err ?? new Error('Falha na resolução DNS do endpoint Ollama.'), wantsAll ? [] : '', 4);
            return;
          }
          for (const addr of addresses) {
            const check = validateResolvedIpAddress(addr.address, allowlist);
            if (!check.ok) {
              cb(new Error(`DNS_POLICY_BLOCKED: ${check.motivo}`), wantsAll ? [] : '', 4);
              return;
            }
          }
          if (wantsAll) {
            cb(null, addresses);
            return;
          }
          const chosen = addresses[0];
          cb(null, chosen.address, chosen.family);
        });
      };

      req = transport.request(
        {
          protocol: validation.parsed!.protocol,
          hostname: validation.hostname,
          port: validation.port,
          path: params.path,
          method: params.method,
          timeout: safeTimeoutMs,
          lookup: net.isIP(validation.hostname!) === 0 ? safeLookup : undefined,
          headers:
            params.body !== undefined
              ? {
                  'Content-Type': 'application/json',
                  'Content-Length': Buffer.byteLength(params.body, 'utf8'),
                }
              : {},
        },
        (res) => {
          const code = res.statusCode ?? 0;

          if (code >= 300 && code < 400) {
            res.resume();
            done({
              ok: false,
              statusCode: code,
              errorCategory: 'redirect_bloqueado',
              errorReason: `Redirecionamento HTTP (${code}) bloqueado pela política de rede do adaptador Ollama.`,
            });
            return;
          }

          let totalBytes = 0;
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes > maxBytes) {
              res.destroy();
              done({
                ok: false,
                statusCode: code,
                errorCategory: 'resposta_excedeu_limite',
                errorReason: `Resposta do runtime Ollama excedeu o limite máximo de ${maxBytes} bytes.`,
              });
              return;
            }
            chunks.push(chunk);
          });
          res.on('end', () => {
            done({
              ok: true,
              statusCode: code,
              body: Buffer.concat(chunks).toString('utf8'),
            });
          });
          res.on('error', () => {
            done({
              ok: false,
              errorCategory: 'erro_rede',
              errorReason: 'Erro ao ler resposta do runtime Ollama privado.',
            });
          });
        },
      );

      // Deadline total absoluto (protege contra trickle lento que burla idle timeout)
      deadlineTimer = setTimeout(() => {
        if (req) req.destroy(new Error('DEADLINE_TIMEOUT'));
      }, safeTimeoutMs);
      deadlineTimer.unref();

      req.on('timeout', () => {
        if (req) req.destroy(new Error('TIMEOUT'));
      });

      req.on('error', (err) => {
        if (err.message.startsWith('DNS_POLICY_BLOCKED:')) {
          done({
            ok: false,
            errorCategory: 'dns_bloqueado',
            errorReason: err.message.replace('DNS_POLICY_BLOCKED: ', ''),
          });
          return;
        }
        if (err.message === 'ABORTED') {
          done({
            ok: false,
            errorCategory: 'cancelado',
            errorReason: 'Solicitação ao runtime Ollama cancelada.',
          });
          return;
        }
        if (err.message === 'TIMEOUT' || err.message === 'DEADLINE_TIMEOUT') {
          done({
            ok: false,
            errorCategory: 'timeout',
            errorReason: `Timeout (${safeTimeoutMs}ms) ao aguardar resposta do runtime Ollama.`,
          });
          return;
        }
        done({
          ok: false,
          errorCategory: 'conexao_recusada',
          errorReason: 'Falha de conexão com o runtime Ollama privado (não instalado ou inacessível).',
        });
      });

      if (params.body !== undefined) {
        req.write(params.body);
      }
      req.end();
    });
  }

  async getVersion(timeoutMs = 1000, signal?: AbortSignal): Promise<OllamaVersionResult> {
    const startedAt = Date.now();
    const res = await this.performPinnedRequest({
      method: 'GET',
      path: '/api/version',
      timeoutMs,
      signal,
    });
    const latencyMs = Math.max(0, Date.now() - startedAt);
    if (!res.ok) {
      return {
        ok: false,
        version: null,
        latencyMs,
        errorCategory: res.errorCategory,
        errorReason: res.errorReason,
      };
    }
    if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
      return {
        ok: false,
        version: null,
        latencyMs,
        errorCategory: 'http_erro',
        errorReason: `Endpoint /api/version respondeu HTTP ${res.statusCode}.`,
      };
    }
    try {
      const parsed = JSON.parse(res.body ?? '{}') as { version?: unknown };
      const version =
        typeof parsed.version === 'string' && parsed.version.trim().length > 0
          ? parsed.version.trim().slice(0, 64)
          : null;
      return {
        ok: version !== null,
        version,
        latencyMs,
        errorCategory: version === null ? 'json_invalido' : undefined,
        errorReason: version === null ? 'Campo version ausente em /api/version.' : undefined,
      };
    } catch {
      return {
        ok: false,
        version: null,
        latencyMs,
        errorCategory: 'json_invalido',
        errorReason: 'Resposta /api/version fora do formato JSON esperado.',
      };
    }
  }

  async checkHealth(timeoutMs = 1200, signal?: AbortSignal): Promise<OllamaHealthCheck> {
    const validation = validateOllamaEndpoint(
      this.config.baseUrl,
      this.config.allowlistHosts,
      this.config.allowedPorts,
    );
    if (!validation.ok) {
      return {
        acessivel: false,
        endpoint_validado: false,
        modelo_disponivel: false,
        modelo_identificado: null,
        modelo_digest: null,
        runtime_versao: null,
        latencia_ms: null,
        erro_categoria: 'endpoint_bloqueado',
        motivo: validation.motivo,
      };
    }

    const startedAt = Date.now();
    const res = await this.performPinnedRequest({
      method: 'GET',
      path: '/api/tags',
      timeoutMs,
      signal,
    });
    const latencyMs = Math.max(0, Date.now() - startedAt);

    if (!res.ok) {
      const blockedByPolicy =
        res.errorCategory === 'endpoint_bloqueado' ||
        res.errorCategory === 'dns_bloqueado' ||
        res.errorCategory === 'redirect_bloqueado';
      return {
        acessivel: false,
        endpoint_validado: !blockedByPolicy,
        modelo_disponivel: false,
        modelo_identificado: null,
        modelo_digest: null,
        runtime_versao: null,
        latencia_ms: null,
        erro_categoria: res.errorCategory ?? 'conexao_recusada',
        motivo: res.errorReason || 'Ollama não acessível neste ambiente.',
      };
    }

    if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
      return {
        acessivel: false,
        endpoint_validado: true,
        modelo_disponivel: false,
        modelo_identificado: null,
        modelo_digest: null,
        runtime_versao: null,
        latencia_ms: latencyMs,
        erro_categoria: 'http_erro',
        motivo: `Runtime Ollama respondeu HTTP ${res.statusCode}.`,
      };
    }

    try {
      const data = JSON.parse(res.body ?? '{}') as {
        models?: Array<{ name?: string; model?: string; digest?: string }>;
      };
      const models = Array.isArray(data.models) ? data.models : [];
      const matched = models.find((m) => {
        const name = typeof m.name === 'string' ? m.name : typeof m.model === 'string' ? m.model : '';
        return matchesModelReference(name, this.config.defaultModel);
      });
      const versionRes = await this.getVersion(Math.min(800, timeoutMs), signal);
      const modelName = matched
        ? (typeof matched.name === 'string' ? matched.name : matched.model ?? null)
        : null;
      const digest =
        matched && typeof matched.digest === 'string' && matched.digest.trim().length > 0
          ? matched.digest.trim().slice(0, 80)
          : null;

      return {
        acessivel: true,
        endpoint_validado: true,
        modelo_disponivel: Boolean(matched),
        modelo_identificado: modelName,
        modelo_digest: digest,
        runtime_versao: versionRes.version,
        latencia_ms: latencyMs,
        erro_categoria: matched ? null : 'modelo_ausente',
        motivo: matched
          ? `Ollama acessível com modelo ${modelName ?? this.config.defaultModel} disponível.`
          : `Ollama acessível, porém modelo ${this.config.defaultModel} não foi localizado.`,
      };
    } catch {
      return {
        acessivel: false,
        endpoint_validado: true,
        modelo_disponivel: false,
        modelo_identificado: null,
        modelo_digest: null,
        runtime_versao: null,
        latencia_ms: latencyMs,
        erro_categoria: 'json_invalido',
        motivo: 'Resposta /api/tags do Ollama fora do formato JSON esperado.',
      };
    }
  }

  async generate(request: OllamaGenerateRequest): Promise<OllamaGenerateResult> {
    const startedAt = Date.now();
    const useJsonFormat = request.formatJson !== false;
    const options: Record<string, unknown> = {
      temperature: 0.1,
    };
    if (typeof request.maxOutputTokens === 'number' && request.maxOutputTokens > 0) {
      options.num_predict = Math.min(2048, Math.round(request.maxOutputTokens));
    }

    const res = await this.performPinnedRequest({
      method: 'POST',
      path: '/api/generate',
      timeoutMs: request.timeoutMs,
      signal: request.signal,
      body: JSON.stringify({
        model: request.model,
        prompt: request.prompt,
        stream: false,
        ...(useJsonFormat ? { format: 'json' } : {}),
        options,
      }),
    });

    const elapsed = Math.max(0, Date.now() - startedAt);
    if (!res.ok) {
      return {
        ok: false,
        latencyMs: elapsed,
        errorCategory: res.errorCategory ?? 'erro_rede',
        errorReason: res.errorReason || 'Runtime Ollama indisponível.',
      };
    }

    if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
      return {
        ok: false,
        latencyMs: elapsed,
        errorCategory: res.statusCode === 404 ? 'modelo_ausente' : 'http_erro',
        errorReason:
          res.statusCode === 404
            ? `Modelo "${request.model}" não encontrado no runtime Ollama (HTTP 404).`
            : `Ollama retornou status HTTP ${res.statusCode}.`,
      };
    }

    try {
      const json = JSON.parse(res.body ?? '{}') as {
        response?: unknown;
        model?: unknown;
        done?: unknown;
        done_reason?: unknown;
        thinking?: unknown;
        prompt_eval_count?: unknown;
        eval_count?: unknown;
      };

      if (typeof json.response !== 'string') {
        return {
          ok: false,
          latencyMs: elapsed,
          errorCategory: 'json_invalido',
          errorReason: 'Resposta do runtime Ollama sem campo textual "response".',
        };
      }

      if (json.done === false) {
        return {
          ok: false,
          latencyMs: elapsed,
          done: false,
          doneReason: typeof json.done_reason === 'string' ? json.done_reason : 'incomplete',
          errorCategory: 'resposta_incompleta',
          errorReason: 'Resposta do runtime Ollama interrompida antes da conclusão (done=false).',
        };
      }

      const doneReason = typeof json.done_reason === 'string' ? json.done_reason : undefined;
      const truncated = doneReason === 'length';
      const hadThinkingBlock =
        (typeof json.thinking === 'string' && json.thinking.trim().length > 0) ||
        /<think>[\s\S]*?<\/think>/i.test(json.response);

      return {
        ok: true,
        rawText: json.response,
        modelReported: typeof json.model === 'string' ? json.model : request.model,
        done: json.done === undefined ? true : Boolean(json.done),
        doneReason,
        truncated,
        hadThinkingBlock,
        tokensIn: typeof json.prompt_eval_count === 'number' ? json.prompt_eval_count : undefined,
        tokensOut: typeof json.eval_count === 'number' ? json.eval_count : undefined,
        latencyMs: elapsed,
      };
    } catch {
      return {
        ok: false,
        latencyMs: elapsed,
        errorCategory: 'json_invalido',
        errorReason: 'Resposta do runtime Ollama não pôde ser interpretada como JSON.',
      };
    }
  }

  /**
   * Executa diagnóstico técnico real sob demanda contra o endpoint privado configurado.
   * Nunca simula uma conexão verdadeira quando o Ollama não está acessível.
   */
  async runDiagnostic(options?: {
    runInferenceProbe?: boolean;
    healthTimeoutMs?: number;
    probeTimeoutMs?: number;
    circuitBreakerState?: string;
    signal?: AbortSignal;
  }): Promise<OllamaDiagnosticReport> {
    const executedAt = new Date().toISOString();
    const healthTimeout = options?.healthTimeoutMs ?? 1500;
    const probeTimeout = options?.probeTimeoutMs ?? 8000;
    const items: OllamaDiagnosticCheckItem[] = [];

    const endpointCheck = validateOllamaEndpoint(
      this.config.baseUrl,
      this.config.allowlistHosts,
      this.config.allowedPorts,
    );
    items.push({
      id: 'DG-01',
      titulo: 'Política de endpoint privado',
      status: endpointCheck.ok ? 'aprovado' : 'erro',
      detalhe: endpointCheck.motivo,
      duracao_ms: 0,
    });

    const healthStart = Date.now();
    const health = await this.checkHealth(healthTimeout, options?.signal);
    const healthElapsed = health.latencia_ms ?? Math.max(0, Date.now() - healthStart);

    items.push({
      id: 'DG-02',
      titulo: 'Disponibilidade do serviço (/api/tags)',
      status: health.acessivel ? 'aprovado' : 'indisponivel',
      detalhe: health.acessivel
        ? `Serviço acessível em ${healthElapsed}ms.`
        : health.motivo,
      duracao_ms: health.acessivel ? healthElapsed : null,
    });

    items.push({
      id: 'DG-03',
      titulo: 'Versão do runtime (/api/version)',
      status: health.acessivel
        ? health.runtime_versao
          ? 'aprovado'
          : 'erro'
        : 'nao_executado',
      detalhe: health.acessivel
        ? health.runtime_versao
          ? `Versão reportada: ${health.runtime_versao}`
          : 'Serviço respondeu /api/tags, mas versão não foi obtida.'
        : 'Não executado porque o serviço Ollama não está acessível.',
      duracao_ms: null,
    });

    items.push({
      id: 'DG-04',
      titulo: `Identificação do modelo (${this.config.defaultModel})`,
      status: health.acessivel
        ? health.modelo_disponivel
          ? 'aprovado'
          : 'erro'
        : 'nao_executado',
      detalhe: health.acessivel
        ? health.modelo_disponivel
          ? `Localizado: ${health.modelo_identificado ?? this.config.defaultModel}${
              health.modelo_digest ? ` (digest ${health.modelo_digest.slice(0, 16)}…)` : ''
            }`
          : `Modelo ${this.config.defaultModel} ausente no runtime Ollama.`
        : 'Não executado porque o serviço Ollama não está acessível.',
      duracao_ms: null,
    });

    let inferenceStatus: OllamaDiagnosticReport['capacidade_inferencia'] = 'nao_executada';
    let inferenceLatencyMs: number | null = null;
    let errorCategory: OllamaErrorCategory | null = health.erro_categoria;
    let errorReason: string | null = health.acessivel && health.modelo_disponivel ? null : health.motivo;

    if (options?.runInferenceProbe) {
      if (!health.acessivel || !health.modelo_disponivel) {
        items.push({
          id: 'DG-05',
          titulo: 'Sonda real de inferência (JSON sintético)',
          status: 'nao_executado',
          detalhe: 'Sonda não executada: serviço ou modelo indisponível.',
          duracao_ms: null,
        });
      } else {
        const probe = await this.generate({
          model: this.config.defaultModel,
          prompt:
            'Responda exclusivamente com JSON válido no formato {"diagnostico":"ok","sem_fundamento":false,"resultado":{"status":"operacional"},"incertezas":[]}.',
          timeoutMs: probeTimeout,
          formatJson: true,
          maxOutputTokens: 96,
          signal: options.signal,
        });
        inferenceLatencyMs = probe.latencyMs;
        if (probe.ok && !probe.truncated && probe.rawText) {
          let validJson = false;
          try {
            const parsed = JSON.parse(probe.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim());
            validJson = Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
          } catch {
            validJson = false;
          }
          inferenceStatus = validJson ? 'aprovada' : 'falhou';
          if (!validJson) {
            errorCategory = 'json_invalido';
            errorReason = 'Sonda de inferência retornou texto fora do formato JSON esperado.';
          }
          items.push({
            id: 'DG-05',
            titulo: 'Sonda real de inferência (JSON sintético)',
            status: validJson ? 'aprovado' : 'erro',
            detalhe: validJson
              ? `Inferência real concluída em ${probe.latencyMs}ms (modelo ${probe.modelReported ?? this.config.defaultModel}).`
              : 'Modelo respondeu, mas saída não validou como objeto JSON.',
            duracao_ms: probe.latencyMs,
          });
        } else {
          inferenceStatus = 'falhou';
          errorCategory = probe.errorCategory ?? 'resposta_incompleta';
          errorReason = probe.errorReason ?? 'Inferência incompleta ou falhou.';
          items.push({
            id: 'DG-05',
            titulo: 'Sonda real de inferência (JSON sintético)',
            status: 'erro',
            detalhe: errorReason,
            duracao_ms: probe.latencyMs,
          });
        }
      }
    } else {
      items.push({
        id: 'DG-05',
        titulo: 'Sonda real de inferência (JSON sintético)',
        status: 'nao_executado',
        detalhe: 'Opcional e não solicitada nesta verificação.',
        duracao_ms: null,
      });
    }

    const cbLabel = options?.circuitBreakerState ?? 'fechado';
    const recoveryDetail =
      `Circuit breaker=${cbLabel}; falhas do runtime não derrubam o núcleo e degradam para estado "indisponivel" sem acionar ferramentas.`;
    items.push({
      id: 'DG-06',
      titulo: 'Política de degradação e recuperação',
      status: 'aprovado',
      detalhe: recoveryDetail,
      duracao_ms: 0,
    });

    return {
      executado_em: executedAt,
      conexao_real_verificada: true,
      endpoint_configurado: this.config.baseUrl,
      modelo_configurado: this.config.defaultModel,
      servico_disponivel: health.acessivel,
      runtime_versao: health.runtime_versao,
      modelo_disponivel: health.modelo_disponivel,
      modelo_identificado: health.modelo_identificado,
      modelo_digest: health.modelo_digest,
      capacidade_inferencia: inferenceStatus,
      latencia_saude_ms: health.acessivel ? healthElapsed : null,
      latencia_inferencia_ms: inferenceLatencyMs,
      erro_categoria: errorCategory,
      erro_motivo: errorReason,
      comportamento_recuperacao: recoveryDetail,
      itens: items,
    };
  }
}
