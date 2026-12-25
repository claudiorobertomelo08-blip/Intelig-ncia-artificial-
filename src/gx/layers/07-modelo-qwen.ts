/**
 * Camada 07 — Interface substituível para o modelo Qwen 3:8B
 *
 * Pilar consolidado (doc 05 / doc 18 §4):
 * - Runtime: Ollama
 * - Modelo de referência: Qwen 3:8B (identificador: "qwen3:8b")
 *
 * Inclui provedor simulado determinístico para testes locais da Missão 01,
 * sem depender de Gemini API, internet ou serviços comerciais de IA.
 */

import type { GxRequestPayload, OperationSpec, OriginLabel, RuntimeAdapterMode } from '../types/contracts.ts';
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
  erro_motivo?: string;
}

export interface ModelProvider {
  readonly descriptor: ModelDescriptor;
  readonly modo: RuntimeAdapterMode;
  invoke(input: ModelInvocationInput): Promise<ModelInvocationOutput>;
}

/**
 * Provedor simulado para testes locais da Missão 01.
 * NÃO realiza chamadas de rede nem usa modelos externos.
 */
export class SimulatedQwenProvider implements ModelProvider {
  readonly descriptor = QWEN3_8B_SPEC;
  readonly modo: RuntimeAdapterMode = 'simulated';

  async invoke(input: ModelInvocationInput): Promise<ModelInvocationOutput> {
    const startedAt = Date.now();
    const { request, operation, context } = input;

    if (request.simulacao?.forcar_falha_runtime) {
      return {
        ok: false,
        rotulo_origem: 'simulada',
        modelo_versao: `${this.descriptor.id} (simulado-local)`,
        runtime_modo: this.modo,
        tokens_entrada: context.tokens_entrada_estimados,
        tokens_saida: 0,
        latencia_ms: Math.max(1, Date.now() - startedAt),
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
      } else if (lower.includes('política') || lower.includes('segurança') || lower.includes('permissão')) {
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
        aviso: 'Nenhum envio real ocorreu na Missão 01.',
      };
    } else {
      const excerpt = textoPrincipal.slice(0, 140);
      resultado = {
        resumo_sintetico: `Síntese simulada (${excerpt.length} chars): ${excerpt}${textoPrincipal.length > 140 ? '…' : ''}`,
        campos_processados: context.campos_incluidos,
      };
      if (textoPrincipal.length > 260) {
        incertezas.push('Trecho sintético extenso; validação real de síntese dependerá do Qwen 3:8B no Ollama.');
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
    });

    if (!gen.ok || !gen.rawText) {
      return {
        ok: false,
        rotulo_origem: 'gerada',
        modelo_versao: `${this.descriptor.id} (ollama-indisponivel)`,
        runtime_modo: this.modo,
        tokens_entrada: input.context.tokens_entrada_estimados,
        tokens_saida: 0,
        latencia_ms: gen.latencyMs,
        erro_motivo: gen.errorReason || 'Runtime Ollama indisponível.',
      };
    }

    let parsed: Record<string, unknown>;
    try {
      const candidate = JSON.parse(gen.rawText) as unknown;
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        throw new Error('not object');
      }
      parsed = candidate as Record<string, unknown>;
    } catch {
      return {
        ok: true,
        rawPayload: { _raw_invalid_json: true },
        rotulo_origem: 'gerada',
        modelo_versao: `${gen.modelReported || this.descriptor.id} (ollama-local)`,
        runtime_modo: this.modo,
        tokens_entrada: gen.tokensIn ?? input.context.tokens_entrada_estimados,
        tokens_saida: gen.tokensOut ?? Math.ceil(gen.rawText.length / 4),
        latencia_ms: gen.latencyMs,
      };
    }

    return {
      ok: true,
      rawPayload: parsed,
      rotulo_origem: 'gerada',
      modelo_versao: `${gen.modelReported || this.descriptor.id} (ollama-local)`,
      runtime_modo: this.modo,
      tokens_entrada: gen.tokensIn ?? input.context.tokens_entrada_estimados,
      tokens_saida: gen.tokensOut ?? Math.ceil(gen.rawText.length / 4),
      latencia_ms: gen.latencyMs,
    };
  }
}
