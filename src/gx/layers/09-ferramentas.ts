/**
 * Camada 09 — Ferramentas autorizadas e controladas
 *
 * Regras obrigatórias (doc 07 / doc 18 §7):
 * - O modelo não executa diretamente operações privilegiadas.
 * - Nenhuma ferramenta é chamada antes da validação completa da saída do modelo (Camada 10).
 * - Ferramentas Classe B exigem ticket emitido pelo núcleo com operador autenticado.
 * - Argumentos são tipados, validados e verificados contra segredos C4.
 * - Resultados de ferramentas reentram sempre encapsulados como dados não confiáveis.
 * - Na Missão 01 existem apenas simuladores locais sem efeito externo real.
 */

import type {
  ActionClass,
  ConsumerFiche,
  OperationSpec,
  ToolAuthorizationTicket,
} from '../types/contracts.ts';
import { containsSecretPattern } from './03-politica-seguranca.ts';

export interface ToolSpec {
  ferramenta_id: string;
  descricao: string;
  classe_acao: ActionClass;
  escopo_permitido: string;
  operacoes_permitidas: string[];
  argumentos_permitidos: string[];
  efeito_externo_real: false;
  simulador_missao_01: true;
}

export interface ToolExecutionInput {
  ferramentaId: string;
  consumer: ConsumerFiche;
  operation: OperationSpec;
  ticket: ToolAuthorizationTicket;
  argumentos: Record<string, unknown>;
}

export interface ToolExecutionResult {
  ok: boolean;
  ferramenta_id: string;
  executado: boolean;
  resultado_como_dado: {
    nao_confiavel: true;
    origem: 'ferramenta_simulada';
    dados: Record<string, unknown>;
  } | null;
  motivo: string;
}

const SYNTHETIC_TOOLS: Readonly<Record<string, ToolSpec>> = {
  simulador_notificacao_externa: {
    ferramenta_id: 'simulador_notificacao_externa',
    descricao: 'Simulador isolado de notificação externa (não envia email, mensagem ou requisição real).',
    classe_acao: 'B',
    escopo_permitido: 'gx_laboratorio_sintetico',
    operacoes_permitidas: ['propor_envio_sintetico'],
    argumentos_permitidos: ['proposta', 'status_ferramenta', 'aviso'],
    efeito_externo_real: false,
    simulador_missao_01: true,
  },
};

export class ControlledToolRegistry {
  listTools(): ToolSpec[] {
    return Object.values(SYNTHETIC_TOOLS);
  }

  private validateArguments(
    tool: ToolSpec,
    argumentos: Record<string, unknown>,
  ): { ok: boolean; sanitized?: Record<string, string>; motivo: string } {
    if (!argumentos || typeof argumentos !== 'object' || Array.isArray(argumentos)) {
      return { ok: false, motivo: 'Argumentos da ferramenta devem ser um objeto tipado.' };
    }

    const sanitized: Record<string, string> = {};
    for (const [key, val] of Object.entries(argumentos)) {
      if (!tool.argumentos_permitidos.includes(key)) {
        return { ok: false, motivo: `Argumento não permitido para a ferramenta: ${key.slice(0, 40)}.` };
      }
      if (typeof val !== 'string' || val.length > 500) {
        return { ok: false, motivo: `Argumento "${key}" fora do tipo/limite esperado (texto <= 500 chars).` };
      }
      const leaked = containsSecretPattern(val);
      if (leaked) {
        return { ok: false, motivo: `Argumento "${key}" bloqueado por padrão de segredo C4 (${leaked}).` };
      }
      sanitized[key] = val;
    }

    if (Object.keys(sanitized).length === 0) {
      return { ok: false, motivo: 'Nenhum argumento validado disponível para a ferramenta.' };
    }

    return { ok: true, sanitized, motivo: 'Argumentos tipados validados.' };
  }

  async execute(input: ToolExecutionInput): Promise<ToolExecutionResult> {
    const { ferramentaId, consumer, operation, ticket, argumentos } = input;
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

    if (tool.escopo_permitido !== consumer.produto_id) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Produto consumidor fora do escopo autorizado da ferramenta.',
      };
    }

    if (
      !consumer.operacoes_autorizadas.includes(operation.operacao_id) ||
      !tool.operacoes_permitidas.includes(operation.operacao_id) ||
      operation.ferramenta_vinculada !== tool.ferramenta_id
    ) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Ferramenta não autorizada pela ficha do consumidor e operação vinculada.',
      };
    }

    if (
      ticket.produto_id !== consumer.produto_id ||
      ticket.operacao_id !== operation.operacao_id ||
      ticket.ferramenta_id !== tool.ferramenta_id
    ) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Ticket de autorização não corresponde à tarefa/operação solicitada.',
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

    if (
      tool.classe_acao === 'B' &&
      (!ticket.aprovado_por_operador_id || !ticket.metodo_autenticacao)
    ) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: 'Ferramenta Classe B bloqueada: aprovação humana autenticada ausente.',
      };
    }

    const argsCheck = this.validateArguments(tool, argumentos);
    if (!argsCheck.ok || !argsCheck.sanitized) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo: argsCheck.motivo,
      };
    }

    // Execução estritamente simulada e sem efeitos externos reais
    return {
      ok: true,
      ferramenta_id: ferramentaId,
      executado: true,
      resultado_como_dado: {
        nao_confiavel: true,
        origem: 'ferramenta_simulada',
        dados: {
          simulado: true,
          tarefa_id: ticket.tarefa_id,
          aprovado_por: ticket.aprovado_por_operador_id,
          metodo_autenticacao: ticket.metodo_autenticacao,
          campos_validados: Object.keys(argsCheck.sanitized),
          aviso: 'Efeito externo simulado localmente; nenhuma integração real foi acionada.',
        },
      },
      motivo: 'Simulador executado após validação da saída do modelo e ticket autenticado.',
    };
  }
}
