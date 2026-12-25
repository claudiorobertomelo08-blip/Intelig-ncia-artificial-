/**
 * GX-IA-EX — Configuração explícita por ambiente (Missão 01 — Endurecida)
 *
 * Separação estrita entre 4 perfis:
 * - desenvolvimento (local loopback; sem confiança em X-Forwarded-* por padrão)
 * - preview_externo (URL externa gerenciada / preview; exige GX_DEV_OPERATOR_TOKEN >= 16 chars
 *   para qualquer função privilegiada; proxy confiável restrito a loopback por padrão)
 * - homologacao (pré-validação controlada; sem sessão dev e sem simulação livre)
 * - producao (BLOQUEADA na Missão 01 até homologação de provedor real de identidade)
 *
 * IMPORTANTE: Nenhum campo enviado pelo cliente pode alterar o ambiente do servidor.
 */

import type { DeploymentEnv, RuntimeAdapterMode } from '../types/contracts.ts';

export interface GxServerConfig {
  ambiente: DeploymentEnv;
  port: number;
  bindHost: string;
  runtimeModeDefault: RuntimeAdapterMode;
  simulationControlsEnabled: boolean;
  allowedHosts: string[];
  trustedProxies: string[];
  devOperatorTokenConfigured: boolean;
  devOperatorTokenStrong: boolean;
  ollamaBaseUrl: string;
  ollamaAllowlistHosts: string[];
  ollamaAllowedPorts: number[];
  maxConcurrency: number;
  maxContextChars: number;
  interactiveTimeoutMs: number;
  asyncTimeoutMs: number;
  auditBufferSize: number;
  rateLimitPerMinute: number;
  authRateLimitPerMinute: number;
  authSessionTtlMs: number;
}

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const num = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function extractHostFromUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || rawUrl.trim() === '' || rawUrl.includes('MY_APP_URL')) return null;
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}

function resolveDeploymentEnv(): DeploymentEnv {
  const explicit = (process.env.GX_ENV ?? '').trim().toLowerCase();
  if (explicit === 'producao' || explicit === 'production') return 'producao';
  if (explicit === 'homologacao' || explicit === 'staging') return 'homologacao';
  if (explicit === 'preview_externo' || explicit === 'preview') return 'preview_externo';

  // Mesmo se GX_ENV não estiver definido (ou for "desenvolvimento"), uma APP_URL externa
  // classifica o ambiente como preview_externo para impedir emissão livre de sessões admin.
  const appHost = extractHostFromUrl(process.env.APP_URL);
  if (appHost && !isLoopbackHost(appHost)) {
    return 'preview_externo';
  }

  if (explicit === 'desenvolvimento' || explicit === 'development') return 'desenvolvimento';

  if ((process.env.NODE_ENV ?? '').trim().toLowerCase() === 'production') {
    return 'producao';
  }
  return 'desenvolvimento';
}

function resolveTrustedProxies(ambiente: DeploymentEnv): string[] {
  const raw = (process.env.GX_TRUSTED_PROXIES ?? '').trim();
  if (raw.toLowerCase() === 'none' || raw.toLowerCase() === 'false') {
    return [];
  }
  if (raw.length > 0) {
    return raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0 && item !== '*');
  }
  // Apenas no preview gerenciado atrás do proxy local da plataforma confiamos em loopback.
  // Em desenvolvimento local, homologação e produção, NENHUM cabeçalho X-Forwarded-* é confiado por padrão.
  if (ambiente === 'preview_externo') {
    return ['loopback'];
  }
  return [];
}

export function loadGxServerConfig(): GxServerConfig {
  const ambiente = resolveDeploymentEnv();
  const port = parseBoundedInt(process.env.PORT, 3000, 1, 65535);

  // Padrão seguro: loopback (127.0.0.1). Alteração somente via variável explícita do ambiente.
  const bindHost = (process.env.GX_BIND_HOST ?? '').trim() || '127.0.0.1';

  const allowedHostSet = new Set<string>(['127.0.0.1', 'localhost', '::1', '[::1]']);
  const envHosts = (process.env.GX_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => h.length > 0 && h !== '*');
  for (const h of envHosts) allowedHostSet.add(h);

  // Em desenvolvimento ou preview_externo, permite estritamente o host de APP_URL se definido
  if (ambiente === 'desenvolvimento' || ambiente === 'preview_externo') {
    const appHost = extractHostFromUrl(process.env.APP_URL);
    if (appHost) allowedHostSet.add(appHost);
  }

  const trustedProxies = resolveTrustedProxies(ambiente);

  const ollamaAllowlistHosts = (process.env.GX_OLLAMA_ALLOWLIST ?? '127.0.0.1,localhost,::1')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  const ollamaAllowedPorts = (process.env.GX_OLLAMA_ALLOWED_PORTS ?? '11434')
    .split(',')
    .map((p) => Number.parseInt(p.trim(), 10))
    .filter((p) => Number.isFinite(p) && p >= 1 && p <= 65535);

  // Controles de simulação são ESTRITAMENTE desativados em homologação e produção
  const simulationControlsEnabled =
    (ambiente === 'desenvolvimento' || ambiente === 'preview_externo') &&
    process.env.GX_ALLOW_SIMULATION !== 'false';

  const runtimeModeDefault: RuntimeAdapterMode =
    process.env.GX_RUNTIME_MODE === 'ollama' ? 'ollama' : 'simulated';

  const rawDevToken = (process.env.GX_DEV_OPERATOR_TOKEN ?? '').trim();

  return {
    ambiente,
    port,
    bindHost,
    runtimeModeDefault,
    simulationControlsEnabled,
    allowedHosts: Array.from(allowedHostSet),
    trustedProxies,
    devOperatorTokenConfigured: rawDevToken.length > 0,
    devOperatorTokenStrong: rawDevToken.length >= 16,
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    ollamaAllowlistHosts,
    ollamaAllowedPorts: ollamaAllowedPorts.length > 0 ? ollamaAllowedPorts : [11434],
    maxConcurrency: parseBoundedInt(process.env.GX_MAX_CONCURRENCY, 2, 1, 16),
    maxContextChars: parseBoundedInt(process.env.GX_MAX_CONTEXT_CHARS, 6000, 200, 24000),
    interactiveTimeoutMs: parseBoundedInt(process.env.GX_INTERACTIVE_TIMEOUT_MS, 8000, 500, 30000),
    asyncTimeoutMs: parseBoundedInt(process.env.GX_ASYNC_TIMEOUT_MS, 30000, 1000, 60000),
    auditBufferSize: parseBoundedInt(process.env.GX_AUDIT_BUFFER_SIZE, 200, 20, 1000),
    rateLimitPerMinute: parseBoundedInt(process.env.GX_RATE_LIMIT_PER_MIN, 120, 10, 1000),
    authRateLimitPerMinute: parseBoundedInt(process.env.GX_AUTH_RATE_LIMIT_PER_MIN, 15, 5, 120),
    authSessionTtlMs: parseBoundedInt(
      process.env.GX_DEV_SESSION_TTL_MS,
      30 * 60 * 1000,
      60_000,
      4 * 60 * 60 * 1000,
    ),
  };
}

/**
 * Guardrail fail-closed de inicialização.
 * Recusa inicialização em produção sem provedor de autenticação real homologado
 * e recusa controles de simulação em homologação ou produção.
 */
export function assertStartupPolicy(
  config: GxServerConfig,
  hasProductionAuthProvider: boolean,
): void {
  if (config.ambiente === 'producao' && !hasProductionAuthProvider) {
    throw new Error(
      'Inicialização recusada (fail-closed): GX-IA-EX Missão 01 não possui provedor de autenticação de operadores homologado para produção.',
    );
  }
  if (
    (config.ambiente === 'producao' || config.ambiente === 'homologacao') &&
    config.simulationControlsEnabled
  ) {
    throw new Error(
      `Inicialização recusada (fail-closed): controles de simulação são proibidos em ${config.ambiente}.`,
    );
  }
}
