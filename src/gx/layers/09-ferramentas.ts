/**
 * Camada 09 — Ferramentas autorizadas e controladas
 *
 * Regras obrigatórias (doc 07 / doc 18 §7):
 * - O modelo não executa diretamente operações privilegiadas.
 * - Ferramentas Classe B exigem aprovação humana explícita antes da execução.
 * - Resultados de ferramentas reentram sempre como dados não confiáveis.
 * - Na Missão 01 existem apenas simuladores locais sem efeito externo real.
 */

import type { ActionClass, GxRequestPayload } from '../types/contracts.ts';

export interface ToolSpec {
  ferramenta_id: string;
  descricao: string;
  classe_acao: ActionClass;
  escopo_permitido: string;
  efeito_externo_real: false;
}

export interface ToolExecutionResult {
  ok: boolean;
  ferramenta_id: string;
  executado: boolean;
  resultado_como_dado: Record<string, unknown> | null;
  motivo: string;
}

const SYNTHETIC_TOOLS: Readonly<Record<string, ToolSpec>> = {
  simulador_notificacao_externa: {
    ferramenta_id: 'simulador_notificacao_externa',
    descricao: 'Simulador isolado de notificação externa (não envia email, mensagem ou requisição real).',
    classe_acao: 'B',
    escopo_permitido: 'gx_laboratorio_sintetico',
    efeito_externo_real: false,
  },
};

export class ControlledToolRegistry {
  listTools(): ToolSpec[] {
    return Object.values(SYNTHETIC_TOOLS);
  }

  async execute(
    ferramentaId: string,
    request: GxRequestPayload,
  ): Promise<ToolExecutionResult> {
    const tool = SYNTHETIC_TOOLS[ferramentaId];
    if (!tool) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: `Ferramenta não catalogada: ${ferramentaId}.`,
      };
    }

    if (tool.escopo_permitido !== request.produto_id) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Produto consumidor fora do escopo autorizado da ferramenta.',
      };
    }

    if (tool.classe_acao === 'C') {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Ferramenta Classe C sempre proibida.',
      };
    }

    if (tool.classe_acao === 'B' && !request.aprovacao_humana?.aprovado) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Ferramenta Classe B bloqueada: aprovação humana explícita ausente.',
      };
    }

    // Execução estritamente simulada e sem efeitos externos reais
    return {
      ok: true,
      ferramenta_id: ferramentaId,
      executado: true,
      resultado_como_dado: {
        simulado: true,
        aprovador_ref: request.aprovacao_humana?.aprovador_ref ?? null,
        aviso: 'Efeito externo simulado localmente; nenhuma integração real foi acionada.',
      },
      motivo: 'Simulador de ferramenta executado sob controle e aprovação humana registrada.',
    };
  }
}
