/**
 * Camada 01 — Entrada e validação da solicitação
 * Responsabilidade: validar forma, rejeitar campos inesperados, bloquear aprovação humana
 * inline enviada pelo cliente, desativar controles de simulação fora de dev/validação,
 * validar versão de contrato, limites de tamanho, prazo e chave de idempotência.
 */

import {
  SUPPORTED_CONTRACT_VERSIONS,
  type DataClass,
  type ExecutionMode,
  type GxErrorCode,
  type GxErrorDetail,
  type GxRequestPayload,
} from '../types/contracts.ts';

const VALID_DATA_CLASSES: ReadonlySet<string> = new Set<DataClass>([
  'C0',
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
]);

const VALID_MODES: ReadonlySet<string> = new Set<ExecutionMode>(['interativo', 'assincrono']);
const VALID_ENVS: ReadonlySet<string> = new Set([
  'desenvolvimento',
  'validacao_sintetica',
  'producao',
]);

const ALLOWED_REQUEST_KEYS: ReadonlySet<string> = new Set([
  'versao_contrato',
  'produto_id',
  'ambiente',
  'operacao_id',
  'idempotencia_chave',
  'usuario_ref',
  'finalidade',
  'modo',
  'prazo_ms',
  'correlation_id',
  'contexto',
  'simulacao',
]);

const ALLOWED_CONTEXT_ITEM_KEYS: ReadonlySet<string> = new Set(['campo', 'classe', 'valor']);

const ALLOWED_SIMULATION_KEYS: ReadonlySet<string> = new Set([
  'forcar_saida_invalida',
  'forcar_falha_runtime',
  'forcar_sem_fundamento',
]);

const SAFE_ID_PATTERN = /^[a-zA-Z0-9._:-]{2,80}$/;

export interface InputValidationOptions {
  maxContextChars: number;
  allowSimulationControls?: boolean;
  allowedEnvironments?: ReadonlyArray<GxRequestPayload['ambiente']>;
}

export interface InputValidationResult {
  ok: boolean;
  sanitized?: GxRequestPayload;
  error?: GxErrorDetail;
  codigo_erro?: GxErrorCode;
  resumo: string;
}

export function buildErrorDetail(codigo: GxErrorCode, mensagem: string): GxErrorDetail {
  const condutas: Record<GxErrorCode, string> = {
    nao_autorizado: 'Não repetir igual; não expor detalhe ao usuário final.',
    operacao_desconhecida: 'Conferir o catálogo da ficha do consumidor.',
    contexto_invalido: 'Corrigir montagem, classificação, campos ou tamanho do contexto.',
    versao_nao_suportada: 'Migrar para versão de contrato suportada.',
    limite_tecnico: 'Aguardar liberação técnica de concorrência; não é cota comercial.',
    indisponivel: 'Degradar graciosamente mantendo o produto consumidor operando.',
    prazo_excedido: 'Tratar prazo excedido e degradar ou reagendar com idempotência.',
    sem_fundamento: 'Exibir limitação honesta; não inventar resposta.',
    saida_invalida: 'Descartar saída fora do esquema e degradar.',
    erro_interno: 'Degradar e acionar diagnóstico pelo correlation_id.',
  };

  return {
    codigo,
    mensagem,
    conduta_consumidor: condutas[codigo],
  };
}

function findUnexpectedKey(obj: Record<string, unknown>, allowed: ReadonlySet<string>): string | null {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      return key.slice(0, 40);
    }
  }
  return null;
}

export function validateIncomingRequest(
  raw: unknown,
  optionsOrMaxChars: number | InputValidationOptions,
): InputValidationResult {
  const opts: InputValidationOptions =
    typeof optionsOrMaxChars === 'number'
      ? {
          maxContextChars: optionsOrMaxChars,
          allowSimulationControls: true,
          allowedEnvironments: ['desenvolvimento', 'validacao_sintetica'],
        }
      : {
          maxContextChars: optionsOrMaxChars.maxContextChars,
          allowSimulationControls: optionsOrMaxChars.allowSimulationControls ?? false,
          allowedEnvironments: optionsOrMaxChars.allowedEnvironments ?? [
            'desenvolvimento',
            'validacao_sintetica',
          ],
        };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Corpo da solicitação deve ser um objeto JSON.'),
      resumo: 'Payload inválido (não é objeto JSON).',
    };
  }

  const input = raw as Record<string, unknown>;

  // Proíbe expressamente aprovação humana enviada no corpo da submissão inicial
  if ('aprovacao_humana' in input) {
    return {
      ok: false,
      codigo_erro: 'nao_autorizado',
      error: buildErrorDetail(
        'nao_autorizado',
        'Aprovação humana não pode ser enviada na submissão inicial; use o fluxo autenticado de aprovação.',
      ),
      resumo: 'Aprovação humana inline rejeitada.',
    };
  }

  // Rejeita campos inesperados no objeto raiz
  const unexpectedRoot = findUnexpectedKey(input, ALLOWED_REQUEST_KEYS);
  if (unexpectedRoot) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail(
        'contexto_invalido',
        `Campo inesperado não permitido no contrato: ${unexpectedRoot}.`,
      ),
      resumo: `Campo inesperado rejeitado (${unexpectedRoot}).`,
    };
  }

  if (typeof input.versao_contrato !== 'string' || input.versao_contrato.trim() === '') {
    return {
      ok: false,
      codigo_erro: 'versao_nao_suportada',
      error: buildErrorDetail('versao_nao_suportada', 'Campo versao_contrato ausente.'),
      resumo: 'Versão de contrato ausente.',
    };
  }

  if (
    !SUPPORTED_CONTRACT_VERSIONS.includes(
      input.versao_contrato as (typeof SUPPORTED_CONTRACT_VERSIONS)[number],
    )
  ) {
    return {
      ok: false,
      codigo_erro: 'versao_nao_suportada',
      error: buildErrorDetail(
        'versao_nao_suportada',
        `Versão de contrato não suportada: ${input.versao_contrato.slice(0, 32)}.`,
      ),
      resumo: `Versão não suportada (${input.versao_contrato.slice(0, 32)}).`,
    };
  }

  const requiredIds: Array<[string, unknown]> = [
    ['produto_id', input.produto_id],
    ['operacao_id', input.operacao_id],
    ['idempotencia_chave', input.idempotencia_chave],
    ['usuario_ref', input.usuario_ref],
  ];

  for (const [field, value] of requiredIds) {
    if (typeof value !== 'string' || !SAFE_ID_PATTERN.test(value)) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail(
          'contexto_invalido',
          `Campo obrigatório ${field} ausente ou fora do formato permitido.`,
        ),
        resumo: `Identificador inválido: ${field}.`,
      };
    }
  }

  if (typeof input.ambiente !== 'string' || !VALID_ENVS.has(input.ambiente)) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Ambiente inválido.'),
      resumo: 'Ambiente fora do conjunto permitido.',
    };
  }

  const allowedEnvs = opts.allowedEnvironments ?? ['desenvolvimento', 'validacao_sintetica'];
  if (!allowedEnvs.includes(input.ambiente as GxRequestPayload['ambiente'])) {
    return {
      ok: false,
      codigo_erro: 'nao_autorizado',
      error: buildErrorDetail(
        'nao_autorizado',
        'Ambiente solicitado não é compatível com a configuração atual do servidor.',
      ),
      resumo: `Ambiente ${input.ambiente} negado pelo servidor.`,
    };
  }

  if (
    typeof input.finalidade !== 'string' ||
    input.finalidade.trim().length < 3 ||
    input.finalidade.length > 160
  ) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Finalidade ausente ou fora do tamanho permitido.'),
      resumo: 'Finalidade inválida.',
    };
  }

  if (typeof input.modo !== 'string' || !VALID_MODES.has(input.modo)) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Modo de execução inválido (interativo | assincrono).'),
      resumo: 'Modo de execução inválido.',
    };
  }

  if (!Array.isArray(input.contexto)) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Campo contexto deve ser uma lista tipada.'),
      resumo: 'Lista de contexto ausente.',
    };
  }

  if (input.contexto.length > 12) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Número de itens de contexto excede o limite técnico (12).'),
      resumo: 'Excesso de itens de contexto.',
    };
  }

  let totalChars = 0;
  const sanitizedContext = [];

  for (const item of input.contexto) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail('contexto_invalido', 'Item de contexto malformado.'),
        resumo: 'Item de contexto inválido.',
      };
    }

    const record = item as Record<string, unknown>;
    const unexpectedItemKey = findUnexpectedKey(record, ALLOWED_CONTEXT_ITEM_KEYS);
    if (unexpectedItemKey) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail(
          'contexto_invalido',
          `Campo inesperado no item de contexto: ${unexpectedItemKey}.`,
        ),
        resumo: `Campo inesperado em contexto (${unexpectedItemKey}).`,
      };
    }

    if (typeof record.campo !== 'string' || !SAFE_ID_PATTERN.test(record.campo)) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail('contexto_invalido', 'Nome de campo de contexto inválido.'),
        resumo: 'Nome de campo de contexto inválido.',
      };
    }
    if (typeof record.classe !== 'string' || !VALID_DATA_CLASSES.has(record.classe)) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail('contexto_invalido', `Classe de dado inválida no campo ${record.campo}.`),
        resumo: `Classe de dado desconhecida (${record.campo}).`,
      };
    }
    if (typeof record.valor !== 'string') {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail('contexto_invalido', `Valor do campo ${record.campo} deve ser texto.`),
        resumo: `Valor não textual (${record.campo}).`,
      };
    }

    totalChars += record.valor.length;
    sanitizedContext.push({
      campo: record.campo,
      classe: record.classe as DataClass,
      valor: record.valor,
    });
  }

  if (totalChars > opts.maxContextChars) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail(
        'contexto_invalido',
        `Contexto excede o orçamento máximo permitido (${totalChars} > ${opts.maxContextChars} caracteres).`,
      ),
      resumo: `Orçamento de contexto excedido (${totalChars}/${opts.maxContextChars}).`,
    };
  }

  let prazoMs: number | undefined;
  if (input.prazo_ms !== undefined) {
    if (
      typeof input.prazo_ms !== 'number' ||
      !Number.isFinite(input.prazo_ms) ||
      input.prazo_ms < 50 ||
      input.prazo_ms > 60000
    ) {
      return {
        ok: false,
        codigo_erro: 'prazo_excedido',
        error: buildErrorDetail('prazo_excedido', 'Prazo informado fora do intervalo permitido (50ms–60000ms).'),
        resumo: 'Prazo inválido.',
      };
    }
    prazoMs = Math.floor(input.prazo_ms);
  }

  const correlationId =
    typeof input.correlation_id === 'string' && SAFE_ID_PATTERN.test(input.correlation_id)
      ? input.correlation_id
      : undefined;

  let simulacao: GxRequestPayload['simulacao'];
  if (input.simulacao !== undefined) {
    if (!opts.allowSimulationControls) {
      return {
        ok: false,
        codigo_erro: 'nao_autorizado',
        error: buildErrorDetail(
          'nao_autorizado',
          'Parâmetros de simulação estão desativados neste ambiente do servidor.',
        ),
        resumo: 'Controles de simulação bloqueados.',
      };
    }

    if (!input.simulacao || typeof input.simulacao !== 'object' || Array.isArray(input.simulacao)) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail('contexto_invalido', 'Campo simulacao deve ser um objeto JSON.'),
        resumo: 'Bloco simulacao inválido.',
      };
    }

    const s = input.simulacao as Record<string, unknown>;
    const unexpectedSimKey = findUnexpectedKey(s, ALLOWED_SIMULATION_KEYS);
    if (unexpectedSimKey) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        error: buildErrorDetail('contexto_invalido', `Opção de simulação inesperada: ${unexpectedSimKey}.`),
        resumo: `Opção de simulação inválida (${unexpectedSimKey}).`,
      };
    }

    simulacao = {
      forcar_saida_invalida: s.forcar_saida_invalida === true,
      forcar_falha_runtime: s.forcar_falha_runtime === true,
      forcar_sem_fundamento: s.forcar_sem_fundamento === true,
    };
  }

  return {
    ok: true,
    sanitized: {
      versao_contrato: input.versao_contrato,
      produto_id: input.produto_id as string,
      ambiente: input.ambiente as GxRequestPayload['ambiente'],
      operacao_id: input.operacao_id as string,
      idempotencia_chave: input.idempotencia_chave as string,
      usuario_ref: input.usuario_ref as string,
      finalidade: input.finalidade.trim(),
      modo: input.modo as ExecutionMode,
      prazo_ms: prazoMs,
      correlation_id: correlationId,
      contexto: sanitizedContext,
      simulacao,
    },
    resumo: `Contrato ${input.versao_contrato} válido (${sanitizedContext.length} campo(s), ${totalChars} chars).`,
  };
}
