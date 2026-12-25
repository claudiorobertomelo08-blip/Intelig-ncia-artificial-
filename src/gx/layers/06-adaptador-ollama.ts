/**
 * Camada 06 — Adaptador do runtime Ollama (endurecido na Missão 01)
 *
 * Regras obrigatórias (RN-GX-160 / doc 05 §1.1):
 * - Ollama executa o modelo; NÃO é o modelo nem a inteligência inteira.
 * - O endpoint NUNCA é exposto publicamente nem acessível pelo navegador.
 * - Padrão local: http://127.0.0.1:11434 (allowlist padrão: 127.0.0.1, localhost, ::1).
 * - Proteções implementadas:
 *   1. Rejeição de URLs com credenciais, query string, fragmento ou path inesperado.
 *   2. Restrição de protocolo (http/https) e porta permitida (padrão 11434).
 *   3. Bloqueio de IPv4/IPv6 de metadados cloud, unspecified (0.0.0.0/::), link-local e
 *      IPv4-mapped IPv6 (ex.: ::ffff:169.254.169.254).
 *   4. Validação DNS na conexão do socket (mitiga DNS rebinding / TOCTOU).
 *   5. Bloqueio total de redirecionamentos HTTP (3xx nunca é seguido).
 *   6. Limite de tamanho do corpo de resposta (256 KB).
 */

import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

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
}

export interface OllamaGenerateRequest {
  model: string;
  prompt: string;
  timeoutMs: number;
}

export interface OllamaGenerateResult {
  ok: boolean;
  rawText?: string;
  modelReported?: string;
  tokensIn?: number;
  tokensOut?: number;
  latencyMs: number;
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
  // 0.0.0.0/8 (unspecified / this network)
  if (octets[0] === 0) return 'Endereço IPv4 não especificado (0.0.0.0/8) bloqueado.';
  // 169.254.0.0/16 (link-local / cloud metadata)
  if (octets[0] === 169 && octets[1] === 254) {
    return 'Endereço IPv4 link-local / metadados cloud (169.254.0.0/16) bloqueado.';
  }
  // 224.0.0.0/4 (multicast) e 240.0.0.0/4 (reservado)
  if (octets[0] >= 224) return 'Endereço IPv4 multicast/reservado bloqueado.';
  return null;
}

/**
 * Classifica e valida um endereço IPv4 ou IPv6 resolvido.
 * Rejeita metadados, unspecified, multicast, IPv4-mapped perigoso e qualquer IP público
 * (exceto se o próprio IP estiver listado literalmente na allowlist).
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

  // Trata IPv4-mapped IPv6 (ex.: ::ffff:169.254.169.254 ou ::ffff:127.0.0.1)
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

  // IPv6
  if (cleanIp === '::1' || cleanIp === '0:0:0:0:0:0:0:1') {
    return { ok: true, motivo: 'Loopback IPv6 (::1) permitido.' };
  }
  if (cleanIp === '::' || cleanIp === '0:0:0:0:0:0:0:0') {
    return { ok: false, motivo: 'Endereço IPv6 não especificado (::) bloqueado.' };
  }
  if (cleanIp.startsWith('fe80:') || cleanIp.startsWith('fe9') || cleanIp.startsWith('fea') || cleanIp.startsWith('feb')) {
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

  // Se o host já for um IP literal, valida imediatamente IPv4/IPv6 e faixas proibidas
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

  private performPinnedRequest(params: {
    method: 'GET' | 'POST';
    path: '/api/tags' | '/api/generate';
    body?: string;
    timeoutMs: number;
  }): Promise<RawHttpResult> {
    const validation = validateOllamaEndpoint(
      this.config.baseUrl,
      this.config.allowlistHosts,
      this.config.allowedPorts,
    );
    if (!validation.ok || !validation.parsed || !validation.hostname || !validation.port) {
      return Promise.resolve({ ok: false, errorReason: validation.motivo });
    }

    const isHttps = validation.parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const allowlist = this.config.allowlistHosts;
    const maxBytes = this.config.maxResponseBytes;
    const lookupFn: DnsLookupFn =
      this.config.lookupFn ??
      ((host, opts, cb) => {
        dns.lookup(host, opts, cb);
      });

    return new Promise<RawHttpResult>((resolve) => {
      let settled = false;
      const done = (result: RawHttpResult) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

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
          // Valida TODOS os endereços resolvidos para evitar DNS rebinding / dual-stack escape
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

      const req = transport.request(
        {
          protocol: validation.parsed!.protocol,
          hostname: validation.hostname,
          port: validation.port,
          path: params.path,
          method: params.method,
          timeout: params.timeoutMs,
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

          // Bloqueio estrito de redirecionamento HTTP (3xx nunca é seguido)
          if (code >= 300 && code < 400) {
            res.resume();
            done({
              ok: false,
              statusCode: code,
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
                errorReason: 'Resposta do runtime Ollama excedeu o limite máximo de tamanho.',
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
            done({ ok: false, errorReason: 'Erro ao ler resposta do runtime Ollama privado.' });
          });
        },
      );

      req.on('timeout', () => {
        req.destroy(new Error('TIMEOUT'));
      });

      req.on('error', (err) => {
        if (err.message.startsWith('DNS_POLICY_BLOCKED:')) {
          done({ ok: false, errorReason: err.message.replace('DNS_POLICY_BLOCKED: ', '') });
          return;
        }
        if (err.message === 'TIMEOUT') {
          done({ ok: false, errorReason: 'Timeout ao aguardar resposta do runtime Ollama.' });
          return;
        }
        done({
          ok: false,
          errorReason: 'Falha de conexão com o runtime Ollama privado (não instalado ou inacessível).',
        });
      });

      if (params.body !== undefined) {
        req.write(params.body);
      }
      req.end();
    });
  }

  async checkHealth(timeoutMs = 1200): Promise<OllamaHealthCheck> {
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
        motivo: validation.motivo,
      };
    }

    const res = await this.performPinnedRequest({
      method: 'GET',
      path: '/api/tags',
      timeoutMs,
    });

    if (!res.ok) {
      return {
        acessivel: false,
        endpoint_validado: !res.errorReason?.includes('bloqueado') && !res.errorReason?.includes('DNS'),
        modelo_disponivel: false,
        motivo: res.errorReason || 'Ollama não acessível neste ambiente (esperado na Missão 01).',
      };
    }

    if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
      return {
        acessivel: false,
        endpoint_validado: true,
        modelo_disponivel: false,
        motivo: `Runtime Ollama respondeu HTTP ${res.statusCode}.`,
      };
    }

    try {
      const data = JSON.parse(res.body ?? '{}') as { models?: Array<{ name?: string }> };
      const models = Array.isArray(data.models) ? data.models : [];
      const found = models.some(
        (m) => typeof m.name === 'string' && m.name.startsWith(this.config.defaultModel),
      );
      return {
        acessivel: true,
        endpoint_validado: true,
        modelo_disponivel: found,
        motivo: found
          ? `Ollama acessível com modelo ${this.config.defaultModel} disponível.`
          : `Ollama acessível, porém modelo ${this.config.defaultModel} não foi localizado.`,
      };
    } catch {
      return {
        acessivel: false,
        endpoint_validado: true,
        modelo_disponivel: false,
        motivo: 'Resposta /api/tags do Ollama fora do formato JSON esperado.',
      };
    }
  }

  async generate(request: OllamaGenerateRequest): Promise<OllamaGenerateResult> {
    const startedAt = Date.now();
    const res = await this.performPinnedRequest({
      method: 'POST',
      path: '/api/generate',
      timeoutMs: request.timeoutMs,
      body: JSON.stringify({
        model: request.model,
        prompt: request.prompt,
        stream: false,
        options: {
          temperature: 0.1,
        },
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        errorReason: res.errorReason || 'Runtime Ollama indisponível.',
      };
    }

    if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        errorReason: `Ollama retornou status HTTP ${res.statusCode}.`,
      };
    }

    try {
      const json = JSON.parse(res.body ?? '{}') as {
        response?: unknown;
        model?: unknown;
        prompt_eval_count?: unknown;
        eval_count?: unknown;
      };

      if (typeof json.response !== 'string') {
        return {
          ok: false,
          latencyMs: Date.now() - startedAt,
          errorReason: 'Resposta do runtime Ollama fora do formato esperado.',
        };
      }

      return {
        ok: true,
        rawText: json.response,
        modelReported: typeof json.model === 'string' ? json.model : request.model,
        tokensIn: typeof json.prompt_eval_count === 'number' ? json.prompt_eval_count : undefined,
        tokensOut: typeof json.eval_count === 'number' ? json.eval_count : undefined,
        latencyMs: Date.now() - startedAt,
      };
    } catch {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        errorReason: 'Resposta do runtime Ollama não pôde ser interpretada como JSON.',
      };
    }
  }
}
