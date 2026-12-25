/**
 * Camada 06 — Adaptador do runtime Ollama (substituível)
 *
 * Regras obrigatórias (RN-GX-160 / doc 05 §1.1):
 * - Ollama executa o modelo; NÃO é o modelo nem a inteligência inteira.
 * - O endpoint NUNCA é exposto publicamente nem acessível pelo navegador.
 * - Apenas loopback ou hosts explicitamente permitidos na allowlist são aceitos (anti-SSRF).
 * - Na Missão 01, NÃO presume que o Ollama esteja instalado ou acessível.
 */

export interface OllamaAdapterConfig {
  baseUrl: string;
  allowlistHosts: string[];
  defaultModel: string;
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

/**
 * Valida URL do endpoint Ollama contra esquema permitido e allowlist explícita.
 * Impede redirecionamento SSRF para endereços arbitrários da internet ou metadados cloud.
 */
export function validateOllamaEndpoint(
  baseUrl: string,
  allowlistHosts: readonly string[],
): { ok: boolean; normalizedUrl?: string; motivo: string } {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return { ok: false, motivo: 'URL do Ollama malformada.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, motivo: `Protocolo não permitido para Ollama: ${parsed.protocol}` };
  }

  const normalizedHost = parsed.hostname.toLowerCase();
  // Bloqueia explicitamente endereços de metadados de nuvem
  if (normalizedHost === '169.254.169.254' || normalizedHost === 'metadata.google.internal') {
    return { ok: false, motivo: 'Endpoint bloqueado por política de rede (metadados cloud).' };
  }

  const allowed = allowlistHosts.map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(normalizedHost)) {
    return {
      ok: false,
      motivo: `Host "${normalizedHost}" não está na allowlist privada do adaptador Ollama (RN-GX-160).`,
    };
  }

  // Remove barra final para compor rotas com segurança
  const cleanUrl = `${parsed.protocol}//${parsed.host}`;
  return { ok: true, normalizedUrl: cleanUrl, motivo: 'Endpoint privado validado pela allowlist.' };
}

export class OllamaRuntimeAdapter {
  private readonly config: OllamaAdapterConfig;

  constructor(config?: Partial<OllamaAdapterConfig>) {
    const envAllowlist = (process.env.GX_OLLAMA_ALLOWLIST || '127.0.0.1,localhost,::1')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.config = {
      baseUrl: config?.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
      allowlistHosts: config?.allowlistHosts || envAllowlist,
      defaultModel: config?.defaultModel || process.env.OLLAMA_MODEL || 'qwen3:8b',
    };
  }

  getConfiguredEndpoint(): string {
    return this.config.baseUrl;
  }

  getDefaultModel(): string {
    return this.config.defaultModel;
  }

  async checkHealth(timeoutMs = 1200): Promise<OllamaHealthCheck> {
    const validation = validateOllamaEndpoint(this.config.baseUrl, this.config.allowlistHosts);
    if (!validation.ok || !validation.normalizedUrl) {
      return {
        acessivel: false,
        endpoint_validado: false,
        modelo_disponivel: false,
        motivo: validation.motivo,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${validation.normalizedUrl}/api/tags`, {
        method: 'GET',
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          acessivel: false,
          endpoint_validado: true,
          modelo_disponivel: false,
          motivo: `Runtime Ollama respondeu HTTP ${response.status}.`,
        };
      }

      const data = (await response.json()) as { models?: Array<{ name?: string }> };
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
        motivo: 'Ollama não acessível neste ambiente (esperado na Missão 01 — use modo simulado).',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async generate(request: OllamaGenerateRequest): Promise<OllamaGenerateResult> {
    const startedAt = Date.now();
    const validation = validateOllamaEndpoint(this.config.baseUrl, this.config.allowlistHosts);
    if (!validation.ok || !validation.normalizedUrl) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        errorReason: validation.motivo,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);

    try {
      const response = await fetch(`${validation.normalizedUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: request.model,
          prompt: request.prompt,
          stream: false,
          options: {
            temperature: 0.1,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          ok: false,
          latencyMs: Date.now() - startedAt,
          errorReason: `Ollama retornou status HTTP ${response.status}.`,
        };
      }

      const json = (await response.json()) as {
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
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        errorReason: isAbort
          ? 'Timeout ao aguardar resposta do runtime Ollama.'
          : 'Falha de conexão com o runtime Ollama privado (não instalado ou inacessível).',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
