/**
 * Camada 08 — Memória e conhecimento isolados (DESATIVADOS na Missão 01)
 *
 * Restrição obrigatória da autorização:
 * "começar sem memória persistente entre tarefas e conversas.
 *  Não ativar armazenamento persistente de memória nesta primeira implementação."
 */

import type { GxErrorDetail } from '../types/contracts.ts';
import { buildErrorDetail } from './01-entrada-validacao.ts';

export interface KnowledgeSnippet {
  fonte_id: string;
  produto_id: string;
  trecho: string;
}

export interface MemoryBoundaryStatus {
  memoria_persistente_ativa: false;
  base_conhecimento_conectada: false;
  motivo: string;
}

export interface MemoryWriteAttemptResult {
  permitido: false;
  erro: GxErrorDetail;
}

export class IsolatedMemoryBoundary {
  readonly persistenciaAtiva = false as const;

  getStatus(): MemoryBoundaryStatus {
    return {
      memoria_persistente_ativa: false,
      base_conhecimento_conectada: false,
      motivo: 'Memória persistente e bases de conhecimento externas estão desativadas por diretriz da Missão 01.',
    };
  }

  /** Consulta isolada: retorna vazio na Missão 01, sem cruzar produtos. */
  async queryAuthorizedKnowledge(_produtoId: string, _operacaoId: string): Promise<KnowledgeSnippet[]> {
    return [];
  }

  /** Bloqueia explicitamente qualquer tentativa de persistir memória nesta etapa. */
  attemptPersistentWrite(_produtoId: string, _usuarioRef: string, _conteudo: string): MemoryWriteAttemptResult {
    return {
      permitido: false,
      erro: buildErrorDetail(
        'nao_autorizado',
        'Gravação em memória persistente está bloqueada na Missão 01 (somente execução sem estado entre tarefas).',
      ),
    };
  }
}
