/**
 * Camada 01 — Entrada e validação da solicitação
 * Responsabilidade: validar forma, versão de contrato, limites de tamanho, prazo e chave de idempotência.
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

const SAFE_ID_PATTERN = /^[a-zA-Z0-9._:-]{2,80}$/;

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
    contexto_invalido: 'Corrigir montagem, classificação ou tamanho do contexto.',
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

export function validateIncomingRequest(raw: unknown, maxContextChars: number): InputValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail('contexto_invalido', 'Corpo da solicitação deve ser um objeto JSON.'),
      resumo: 'Payload inválido (não é objeto JSON).',
    };
  }

  const input = raw as Record<string, unknown>;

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

  if (typeof input.finalidade !== 'string' || input.finalidade.trim().length < 3 || input.finalidade.length > 160) {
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

  if (totalChars > maxContextChars) {
    return {
      ok: false,
      codigo_erro: 'contexto_invalido',
      error: buildErrorDetail(
        'contexto_invalido',
        `Contexto excede o orçamento máximo permitido (${totalChars} > ${maxContextChars} caracteres).`,
      ),
      resumo: `Orçamento de contexto excedido (${totalChars}/${maxContextChars}).`,
    };
  }

  let prazoMs: number | undefined;
  if (input.prazo_ms !== undefined) {
    if (typeof input.prazo_ms !== 'number' || !Number.isFinite(input.prazo_ms) || input.prazo_ms < 50 || input.prazo_ms > 60000) {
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

  let aprovacaoHumana: GxRequestPayload['aprovacao_humana'];
  if (input.aprovacao_humana && typeof input.aprovacao_humana === 'object' && !Array.isArray(input.aprovacao_humana)) {
    const a = input.aprovacao_humana as Record<string, unknown>;
    if (
      typeof a.aprovado === 'boolean' &&
      typeof a.aprovador_ref === 'string' &&
      SAFE_ID_PATTERN.test(a.aprovador_ref) &&
      typeof a.justificativa === 'string' &&
      a.justificativa.trim().length >= 3 &&
      a.justificativa.length <= 240
    ) {
      aprovacaoHumana = {
        aprovado: a.aprovado,
        aprovador_ref: a.aprovador_ref,
        justificativa: a.justificativa.trim(),
      };
    }
  }

  let simulacao: GxRequestPayload['simulacao'];
  if (input.simulacao && typeof input.simulacao === 'object' && !Array.isArray(input.simulacao)) {
    const s = input.simulacao as Record<string, unknown>;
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
      aprovacao_humana: aprovacaoHumana,
      simulacao,
    },
    resumo: `Contrato ${input.versao_contrato} válido (${sanitizedContext.length} campo(s), ${totalChars} chars).`,
  };
}
