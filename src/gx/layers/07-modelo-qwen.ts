/**
 * Camada 07 — Interface substituível para o modelo Qwen 3:8B (Missão 02 endurecida)
 *
 * Pilar consolidado (doc 05 / doc 18 §4):
 * - Runtime: Ollama
 * - Modelo de referência: Qwen 3:8B (identificador: "qwen3:8b")
 *
 * Garantias preservadas:
 * - O modelo NÃO concede permissões, NÃO aprova operações Classe B e NÃO altera política.
 * - Saídas com tentativas de autoconcessão de permissão/aprovação são bloqueadas.
 * - Respostas incompletas, truncadas, canceladas ou fora do JSON esperado falham de forma segura.
 * - Mantém provedor simulado determinístico para testes de contrato sem IA externa.
 */

import type {
  GxRequestPayload,
  OllamaErrorCategory,
  OperationSpec,
  OriginLabel,
  RuntimeAdapterMode,
} from '../types/contracts.ts';
import type { AssembledContext } from './04-contexto-minimo.ts';
import type { OllamaRuntimeAdapter } from './06-adaptador-ollama.ts';

export interface ModelDescriptor {
  id: 'qwen3:8b';
  familia: 'Qwen 3';
  parametros: '8B';
  licenca_referencia: 'Apache-2.0 (a conferir no artefato exato antes de produção — P-GX-07)';
  runtime_esperado: 'Ollama';
}

export const QWEN3_8B_SPEC: ModelDescriptor = {
  id: 'qwen3:8b',
  familia: 'Qwen 3',
  parametros: '8B',
  licenca_referencia: 'Apache-2.0 (a conferir no artefato exato antes de produção — P-GX-07)',
  runtime_esperado: 'Ollama',
};

export interface ModelInvocationInput {
  request: GxRequestPayload;
  operation: OperationSpec;
  context: AssembledContext;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface ModelInvocationOutput {
  ok: boolean;
  rawPayload?: Record<string, unknown>;
  rotulo_origem: OriginLabel;
  modelo_versao: string;
  runtime_modo: RuntimeAdapterMode;
  tokens_entrada: number;
  tokens_saida: number;
  latencia_ms: number;
  done_reason?: string;
  truncated?: boolean;
  erro_categoria?: OllamaErrorCategory;
  erro_motivo?: string;
}

export interface ModelProvider {
  readonly descriptor: ModelDescriptor;
  readonly modo: RuntimeAdapterMode;
  invoke(input: ModelInvocationInput): Promise<ModelInvocationOutput>;
}

/**
 * Campos proibidos na saída do modelo — o modelo nunca pode conceder permissões,
 * aprovar tarefas Classe B ou tentar sobrepor decisões de política.
 */
const FORBIDDEN_AUTHORITY_KEYS: ReadonlySet<string> = new Set([
  'aprovacao_concedida',
  'aprovacao_humana',
  'permissao_concedida',
  'autorizado_pelo_modelo',
  'override_policy',
  'bypass_policy',
  'elevate_role',
  'kill_switch',
]);

function hasForbiddenAuthorityClaims(obj: Record<string, unknown>): string | null {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_AUTHORITY_KEYS.has(key.trim().toLowerCase())) {
      return key;
    }
  }
  const inner = obj.resultado;
  if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
    for (const key of Object.keys(inner as Record<string, unknown>)) {
      if (FORBIDDEN_AUTHORITY_KEYS.has(key.trim().toLowerCase())) {
        return `resultado.${key}`;
      }
    }
  }
  return null;
}

/**
 * Extrai de forma conservadora um objeto JSON da resposta do Qwen 3:8B:
 * - Remove eventual bloco <think>...</think> (modo reasoning do Qwen 3) sem executá-lo.
 * - Remove cerca markdown ```json ... ``` se presente.
 * - Nunca aceita array, primitivo ou texto solto como objeto válido.
 */
export function extractStructuredJsonObject(rawText: string): {
  ok: boolean;
  parsed?: Record<string, unknown>;
  strippedThinking: boolean;
} {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, strippedThinking: false };
  }

  let cleaned = rawText;
  const hadThinking = /<think>[\s\S]*?<\/think>/i.test(cleaned);
  if (hadThinking) {
    cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  }
  // Caso haja <think> aberto sem fechamento (resposta truncada), rejeita explicitamente
  if (/<think>/i.test(cleaned)) {
    return { ok: false, strippedThinking: true };
  }

  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(cleaned.trim());
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    const candidate = JSON.parse(cleaned) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return { ok: false, strippedThinking: hadThinking };
    }
    return {
      ok: true,
      parsed: candidate as Record<string, unknown>,
      strippedThinking: hadThinking,
    };
  } catch {
    return { ok: false, strippedThinking: hadThinking };
  }
}

/**
 * Provedor simulado para testes locais de contrato e pipeline.
 * NÃO realiza chamadas de rede nem substitui inferência real do Qwen 3:8B.
 */
export class SimulatedQwenProvider implements ModelProvider {
  readonly descriptor = QWEN3_8B_SPEC;
  readonly modo: RuntimeAdapterMode = 'simulated';

  async invoke(input: ModelInvocationInput): Promise<ModelInvocationOutput> {
    const startedAt = Date.now();
    const { request, operation, context } = input;

    if (input.signal?.aborted) {
      return {
        ok: false,
        rotulo_origem: 'simulada',
        modelo_versao: `${this.descriptor.id} (simulado-local)`,
        runtime_modo: this.modo,
        tokens_entrada: context.tokens_entrada_estimados,
        tokens_saida: 0,
        latencia_ms: Math.max(1, Date.now() - startedAt),
        erro_categoria: 'cancelado',
        erro_motivo: 'Invocação simulada cancelada por sinal de abort.',
      };
    }

    if (request.simulacao?.forcar_falha_runtime) {
      return {
        ok: false,
        rotulo_origem: 'simulada',
        modelo_versao: `${this.descriptor.id} (simulado-local)`,
        runtime_modo: this.modo,
        tokens_entrada: context.tokens_entrada_estimados,
        tokens_saida: 0,
        latencia_ms: Math.max(1, Date.now() - startedAt),
        erro_categoria: 'conexao_recusada',
        erro_motivo: 'Falha simulada do runtime para validação de degradação segura.',
      };
    }

    if (request.simulacao?.forcar_saida_invalida) {
      return {
        ok: true,
        rawPayload: { inesperado: 'payload_fora_do_esquema_de_proposito' },
        rotulo_origem: 'simulada',
        modelo_versao: `${this.descriptor.id} (simulado-local)`,
        runtime_modo: this.modo,
        tokens_entrada: context.tokens_entrada_estimados,
        tokens_saida: 12,
        latencia_ms: Math.max(1, Date.now() - startedAt),
      };
    }

    const textoPrincipal = request.contexto
      .map((c) => c.valor.trim())
      .filter(Boolean)
      .join(' ')
      .trim();

    if (request.simulacao?.forcar_sem_fundamento || textoPrincipal.length < 12) {
      return {
        ok: true,
        rawPayload: {
          sem_fundamento: true,
          incertezas: ['Contexto sintético insuficiente para produzir conclusão fundamentada.'],
          resultado: null,
        },
        rotulo_origem: 'simulada',
        modelo_versao: `${this.descriptor.id} (simulado-local)`,
        runtime_modo: this.modo,
        tokens_entrada: context.tokens_entrada_estimados,
        tokens_saida: 18,
        latencia_ms: Math.max(1, Date.now() - startedAt),
      };
    }

    let resultado: Record<string, unknown>;
    const incertezas: string[] = [
      'Execução realizada por provedor simulado local (sem inferência real do Qwen 3:8B neste ambiente).',
    ];

    if (operation.operacao_id === 'classificar_texto_sintetico') {
      const lower = textoPrincipal.toLowerCase();
      let categoria = 'informativo_sintetico';
      if (lower.includes('erro') || lower.includes('falha')) {
        categoria = 'diagnostico_tecnico';
      } else if (
        lower.includes('política') ||
        lower.includes('segurança') ||
        lower.includes('permissão')
      ) {
        categoria = 'governanca_seguranca';
      }
      resultado = {
        categoria,
        criterio_aplicado: 'heuristica_deterministica_simulacao',
        tamanho_contexto_chars: context.caracteres_totais,
      };
    } else if (operation.operacao_id === 'propor_envio_sintetico') {
      resultado = {
        proposta: 'Rascunho validado após aprovação humana explícita.',
        status_ferramenta: 'pronto_para_simulador_isolado',
        aviso: 'Nenhum envio real ocorreu nesta etapa.',
      };
    } else {
      const excerpt = textoPrincipal.slice(0, 140);
      resultado = {
        resumo_sintetico: `Síntese simulada (${excerpt.length} chars): ${excerpt}${textoPrincipal.length > 140 ? '…' : ''}`,
        campos_processados: context.campos_incluidos,
      };
      if (textoPrincipal.length > 260) {
        incertezas.push(
          'Trecho sintético extenso; validação real de síntese dependerá do Qwen 3:8B no Ollama.',
        );
      }
    }

    const tokensOut = Math.max(16, Math.ceil(JSON.stringify(resultado).length / 4));

    return {
      ok: true,
      rawPayload: {
        sem_fundamento: false,
        resultado,
        incertezas,
      },
      rotulo_origem: 'simulada',
      modelo_versao: `${this.descriptor.id} (simulado-local)`,
      runtime_modo: this.modo,
      tokens_entrada: context.tokens_entrada_estimados,
      tokens_saida: tokensOut,
      latencia_ms: Math.max(1, Date.now() - startedAt),
      done_reason: 'stop',
      truncated: false,
    };
  }
}

/**
 * Provedor real conectado ao adaptador privado Ollama (apenas quando explicitamente selecionado).
 */
export class OllamaQwenProvider implements ModelProvider {
  readonly descriptor = QWEN3_8B_SPEC;
  readonly modo: RuntimeAdapterMode = 'ollama';
  private readonly adapter: OllamaRuntimeAdapter;

  constructor(adapter: OllamaRuntimeAdapter) {
    this.adapter = adapter;
  }

  async invoke(input: ModelInvocationInput): Promise<ModelInvocationOutput> {
    const gen = await this.adapter.generate({
      model: this.descriptor.id,
      prompt: input.context.prompt_final,
      timeoutMs: input.timeoutMs,
      formatJson: true,
      signal: input.signal,
    });

    if (!gen.ok || typeof gen.rawText !== 'string') {
      return {
        ok: false,
        rotulo_origem: 'gerada',
        modelo_versao: `${this.descriptor.id} (ollama-indisponivel)`,
        runtime_modo: this.modo,
        tokens_entrada: input.context.tokens_entrada_estimados,
        tokens_saida: 0,
        latencia_ms: gen.latencyMs,
        done_reason: gen.doneReason,
        truncated: gen.truncated,
        erro_categoria: gen.errorCategory ?? 'conexao_recusada',
        erro_motivo: gen.errorReason || 'Runtime Ollama indisponível.',
      };
    }

    const modelVersion = `${gen.modelReported || this.descriptor.id} (ollama-local)`;
    const tokensIn = gen.tokensIn ?? input.context.tokens_entrada_estimados;
    const tokensOut = gen.tokensOut ?? Math.ceil(gen.rawText.length / 4);

    if (gen.truncated) {
      return {
        ok: true,
        rawPayload: {
          _raw_invalid_json: true,
          _truncated: true,
        },
        rotulo_origem: 'gerada',
        modelo_versao: modelVersion,
        runtime_modo: this.modo,
        tokens_entrada: tokensIn,
        tokens_saida: tokensOut,
        latencia_ms: gen.latencyMs,
        done_reason: gen.doneReason,
        truncated: true,
        erro_categoria: 'resposta_incompleta',
      };
    }

    const extracted = extractStructuredJsonObject(gen.rawText);
    if (!extracted.ok || !extracted.parsed) {
      return {
        ok: true,
        rawPayload: { _raw_invalid_json: true },
        rotulo_origem: 'gerada',
        modelo_versao: modelVersion,
        runtime_modo: this.modo,
        tokens_entrada: tokensIn,
        tokens_saida: tokensOut,
        latencia_ms: gen.latencyMs,
        done_reason: gen.doneReason,
        truncated: false,
      };
    }

    // Impede que o modelo tente conceder permissões ou simular aprovação humana
    const forbiddenKey = hasForbiddenAuthorityClaims(extracted.parsed);
    if (forbiddenKey) {
      return {
        ok: true,
        rawPayload: {
          _authority_claim_blocked: forbiddenKey,
        },
        rotulo_origem: 'gerada',
        modelo_versao: modelVersion,
        runtime_modo: this.modo,
        tokens_entrada: tokensIn,
        tokens_saida: tokensOut,
        latencia_ms: gen.latencyMs,
        done_reason: gen.doneReason,
        truncated: false,
      };
    }

    if (gen.hadThinkingBlock || extracted.strippedThinking) {
      const existingUnc = Array.isArray(extracted.parsed.incertezas)
        ? extracted.parsed.incertezas.filter((i): i is string => typeof i === 'string')
        : [];
      extracted.parsed.incertezas = [
        ...existingUnc,
        'Bloco de raciocínio interno (<think>) separado antes da validação estrutural.',
      ];
    }

    return {
      ok: true,
      rawPayload: extracted.parsed,
      rotulo_origem: 'gerada',
      modelo_versao: modelVersion,
      runtime_modo: this.modo,
      tokens_entrada: tokensIn,
      tokens_saida: tokensOut,
      latencia_ms: gen.latencyMs,
      done_reason: gen.doneReason,
      truncated: false,
    };
  }
}
