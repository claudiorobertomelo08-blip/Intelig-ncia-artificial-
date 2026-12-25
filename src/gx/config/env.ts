/**
 * GX-IA-EX — Configuração explícita por ambiente (Missão 01 — Endurecimento)
 *
 * Separação estrita entre:
 * - desenvolvimento (local, console técnico + simulação sintética permitida)
 * - homologacao (pré-validação controlada, exige autenticação configurada e desativa simulação livre)
 * - producao (BLOQUEADA na Missão 01 até implementação e homologação de provedor real de identidade)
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
  devOperatorTokenConfigured: boolean;
  ollamaBaseUrl: string;
  ollamaAllowlistHosts: string[];
  ollamaAllowedPorts: number[];
  maxConcurrency: number;
  maxContextChars: number;
  interactiveTimeoutMs: number;
  asyncTimeoutMs: number;
  auditBufferSize: number;
  rateLimitPerMinute: number;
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

function resolveDeploymentEnv(): DeploymentEnv {
  const explicit = (process.env.GX_ENV ?? '').trim().toLowerCase();
  if (explicit === 'producao' || explicit === 'production') return 'producao';
  if (explicit === 'homologacao' || explicit === 'staging') return 'homologacao';
  if (explicit === 'desenvolvimento' || explicit === 'development') return 'desenvolvimento';

  if ((process.env.NODE_ENV ?? '').trim().toLowerCase() === 'production') {
    return 'producao';
  }
  return 'desenvolvimento';
}

function extractHostFromUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || rawUrl.trim() === '' || rawUrl.includes('MY_APP_URL')) return null;
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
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
    .filter(Boolean);
  for (const h of envHosts) allowedHostSet.add(h);

  // Em desenvolvimento dentro de preview gerenciado, permite estritamente o host de APP_URL se definido
  if (ambiente === 'desenvolvimento') {
    const appHost = extractHostFromUrl(process.env.APP_URL);
    if (appHost) allowedHostSet.add(appHost);
  }

  const ollamaAllowlistHosts = (process.env.GX_OLLAMA_ALLOWLIST ?? '127.0.0.1,localhost,::1')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  const ollamaAllowedPorts = (process.env.GX_OLLAMA_ALLOWED_PORTS ?? '11434')
    .split(',')
    .map((p) => Number.parseInt(p.trim(), 10))
    .filter((p) => Number.isFinite(p) && p >= 1 && p <= 65535);

  // Controles de simulação são ESTRITAMENTE desativados em homologação (quando não habilitados) e em produção
  const simulationControlsEnabled =
    ambiente === 'desenvolvimento' && process.env.GX_ALLOW_SIMULATION !== 'false';

  const runtimeModeDefault: RuntimeAdapterMode =
    process.env.GX_RUNTIME_MODE === 'ollama' ? 'ollama' : 'simulated';

  return {
    ambiente,
    port,
    bindHost,
    runtimeModeDefault,
    simulationControlsEnabled,
    allowedHosts: Array.from(allowedHostSet),
    devOperatorTokenConfigured: Boolean((process.env.GX_DEV_OPERATOR_TOKEN ?? '').trim()),
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    ollamaAllowlistHosts,
    ollamaAllowedPorts: ollamaAllowedPorts.length > 0 ? ollamaAllowedPorts : [11434],
    maxConcurrency: parseBoundedInt(process.env.GX_MAX_CONCURRENCY, 2, 1, 16),
    maxContextChars: parseBoundedInt(process.env.GX_MAX_CONTEXT_CHARS, 6000, 200, 24000),
    interactiveTimeoutMs: parseBoundedInt(process.env.GX_INTERACTIVE_TIMEOUT_MS, 8000, 500, 30000),
    asyncTimeoutMs: parseBoundedInt(process.env.GX_ASYNC_TIMEOUT_MS, 30000, 1000, 60000),
    auditBufferSize: parseBoundedInt(process.env.GX_AUDIT_BUFFER_SIZE, 200, 20, 1000),
    rateLimitPerMinute: parseBoundedInt(process.env.GX_RATE_LIMIT_PER_MIN, 120, 10, 1000),
    authSessionTtlMs: parseBoundedInt(process.env.GX_DEV_SESSION_TTL_MS, 30 * 60 * 1000, 60_000, 4 * 60 * 60 * 1000),
  };
}

/**
 * Guardrail fail-closed de inicialização.
 * Recusa inicialização em produção sem provedor de autenticação real homologado.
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
  if (config.ambiente === 'producao' && config.simulationControlsEnabled) {
    throw new Error(
      'Inicialização recusada (fail-closed): controles de simulação são proibidos em produção.',
    );
  }
}
