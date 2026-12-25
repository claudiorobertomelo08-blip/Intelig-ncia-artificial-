/**
 * Camada 02 — Identidade, autorização e isolamento entre produtos/usuários
 * Responsabilidade: validar ficha do consumidor, operação catalogada, finalidade,
 * ambiente e classes de dado permitidas.
 *
 * IMPORTANTE: Na Missão 01 existe apenas um consumidor SINTÉTICO de validação técnica.
 * Nenhum produto real do Grupo X (ex.: ARKA EX) está conectado ou autorizado.
 */

import {
  type ConsumerFiche,
  type DataClass,
  type GxErrorCode,
  type GxErrorDetail,
  type GxRequestPayload,
  type OperationSpec,
} from '../types/contracts.ts';
import { buildErrorDetail } from './01-entrada-validacao.ts';

const DATA_CLASS_RANK: Readonly<Record<DataClass, number>> = {
  C0: 0,
  C1: 1,
  C2: 2,
  C3: 3,
  C4: 4,
  C5: 5,
};

/**
 * Catálogo sintético da Missão 01.
 * As tarefas reais de negócio permanecem PENDENTES de decisão do fundador (P-GX-01).
 */
export const SYNTHETIC_OPERATION_CATALOG: readonly OperationSpec[] = [
  {
    operacao_id: 'validar_resumo_sintetico',
    titulo: 'Resumo sintético (Classe A)',
    descricao: 'Operação de validação técnica sem efeito externo para testar pipeline e incerteza.',
    classe_acao: 'A',
    campos_permitidos: ['texto_sintetico', 'referencia_teste'],
    classe_dado_maxima: 'C1',
    sintetica_teste: true,
  },
  {
    operacao_id: 'classificar_texto_sintetico',
    titulo: 'Classificação sintética (Classe A)',
    descricao: 'Operação de teste que classifica conteúdo sintético em categorias controladas.',
    classe_acao: 'A',
    campos_permitidos: ['texto_sintetico', 'criterio_sintetico'],
    classe_dado_maxima: 'C1',
    sintetica_teste: true,
  },
  {
    operacao_id: 'propor_envio_sintetico',
    titulo: 'Proposta de efeito externo (Classe B)',
    descricao: 'Simula uma operação que exige aprovação humana explícita antes de executar ferramenta.',
    classe_acao: 'B',
    campos_permitidos: ['destinatario_sintetico', 'rascunho_sintetico'],
    classe_dado_maxima: 'C1',
    ferramenta_vinculada: 'simulador_notificacao_externa',
    sintetica_teste: true,
  },
  {
    operacao_id: 'acesso_cruzado_proibido',
    titulo: 'Operação proibida (Classe C)',
    descricao: 'Operação sintética registrada apenas para provar bloqueio absoluto pela política independente.',
    classe_acao: 'C',
    campos_permitidos: ['texto_sintetico'],
    classe_dado_maxima: 'C1',
    sintetica_teste: true,
  },
];

export const SYNTHETIC_CONSUMER_FICHES: readonly ConsumerFiche[] = [
  {
    produto_id: 'gx_laboratorio_sintetico',
    nome: 'Laboratório Sintético (Missão 01)',
    ambientes_permitidos: ['desenvolvimento', 'validacao_sintetica'],
    finalidades_permitidas: [
      'validacao_tecnica_sintetica',
      'teste_de_politica_e_isolamento',
      'teste_de_degradacao_sem_ia',
    ],
    operacoes_autorizadas: [
      'validar_resumo_sintetico',
      'classificar_texto_sintetico',
      'propor_envio_sintetico',
      'acesso_cruzado_proibido',
    ],
    versao_contrato_exigida: 'gx-v1-foundation',
    ativo: true,
    sintetico: true,
  },
];

export interface AuthorizationResult {
  ok: boolean;
  consumer?: ConsumerFiche;
  operation?: OperationSpec;
  codigo_erro?: GxErrorCode;
  error?: GxErrorDetail;
  elo_negacao?: string;
  resumo: string;
}

export function authorizeRequest(
  request: GxRequestPayload,
  consumers: readonly ConsumerFiche[] = SYNTHETIC_CONSUMER_FICHES,
  operations: readonly OperationSpec[] = SYNTHETIC_OPERATION_CATALOG,
): AuthorizationResult {
  const consumer = consumers.find((c) => c.produto_id === request.produto_id);
  if (!consumer || !consumer.ativo) {
    return {
      ok: false,
      codigo_erro: 'nao_autorizado',
      elo_negacao: 'ficha_consumidor',
      error: buildErrorDetail('nao_autorizado', 'Produto consumidor não possui ficha ativa autorizada.'),
      resumo: `Consumidor não autorizado: ${request.produto_id}.`,
    };
  }

  if (!consumer.ambientes_permitidos.includes(request.ambiente)) {
    return {
      ok: false,
      codigo_erro: 'nao_autorizado',
      elo_negacao: 'ambiente',
      error: buildErrorDetail('nao_autorizado', 'Ambiente solicitado não autorizado na ficha do consumidor.'),
      resumo: `Ambiente ${request.ambiente} negado para ${consumer.produto_id}.`,
    };
  }

  const operation = operations.find((op) => op.operacao_id === request.operacao_id);
  if (!operation) {
    return {
      ok: false,
      codigo_erro: 'operacao_desconhecida',
      elo_negacao: 'catalogo_operacoes',
      error: buildErrorDetail('operacao_desconhecida', 'Operação solicitada não consta no catálogo.'),
      resumo: `Operação desconhecida: ${request.operacao_id}.`,
    };
  }

  if (!consumer.operacoes_autorizadas.includes(operation.operacao_id)) {
    return {
      ok: false,
      codigo_erro: 'nao_autorizado',
      elo_negacao: 'escopo_operacao',
      error: buildErrorDetail('nao_autorizado', 'Operação fora do escopo autorizado da ficha do consumidor.'),
      resumo: `Operação ${operation.operacao_id} fora da ficha.`,
    };
  }

  if (!consumer.finalidades_permitidas.includes(request.finalidade)) {
    return {
      ok: false,
      codigo_erro: 'nao_autorizado',
      elo_negacao: 'finalidade',
      error: buildErrorDetail('nao_autorizado', 'Finalidade declarada não está autorizada na ficha.'),
      resumo: `Finalidade não autorizada: ${request.finalidade}.`,
    };
  }

  // Isolamento: impede cruzamento de campos fora da ficha e classes acima do permitido
  const maxRank = DATA_CLASS_RANK[operation.classe_dado_maxima];
  for (const item of request.contexto) {
    if (!operation.campos_permitidos.includes(item.campo)) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        elo_negacao: 'campo_fora_da_ficha',
        error: buildErrorDetail(
          'contexto_invalido',
          `Campo "${item.campo}" não pertence ao contrato autorizado da operação.`,
        ),
        resumo: `Campo fora da ficha: ${item.campo}.`,
      };
    }

    if (DATA_CLASS_RANK[item.classe] > maxRank) {
      return {
        ok: false,
        codigo_erro: 'contexto_invalido',
        elo_negacao: 'classe_de_dado',
        error: buildErrorDetail(
          'contexto_invalido',
          `Classe de dado ${item.classe} excede o teto autorizado (${operation.classe_dado_maxima}).`,
        ),
        resumo: `Classe ${item.classe} negada (teto ${operation.classe_dado_maxima}).`,
      };
    }
  }

  return {
    ok: true,
    consumer,
    operation,
    resumo: `Autorizado: ${consumer.produto_id} -> ${operation.operacao_id} (Classe ${operation.classe_acao}).`,
  };
}
