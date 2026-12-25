/**
 * Camada 10 — Validação de respostas, auditoria sanitizada e observabilidade sob demanda
 *
 * Regras obrigatórias (doc 11):
 * - Nunca registrar segredos C4, credenciais, tokens ou prompts completos.
 * - Armazenamento apenas em buffer circular EM MEMÓRIA (sem persistência).
 * - Saída fora de esquema é descartada; nunca entregue "como veio".
 */

import crypto from 'node:crypto';
import type {
  AuditEvent,
  DataClass,
  GxErrorCode,
  TaskState,
} from '../types/contracts.ts';
import { containsSecretPattern, redactSecrets } from './03-politica-seguranca.ts';

export interface OutputValidationResult {
  ok: boolean;
  sem_fundamento: boolean;
  resultado: Record<string, unknown> | null;
  incertezas: string[];
  codigo_erro?: GxErrorCode;
  motivo: string;
}

export function validateModelOutput(rawPayload: Record<string, unknown> | undefined): OutputValidationResult {
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return {
      ok: false,
      sem_fundamento: false,
      resultado: null,
      incertezas: [],
      codigo_erro: 'saida_invalida',
      motivo: 'Saída do modelo ausente ou não é um objeto JSON estruturado.',
    };
  }

  if (typeof rawPayload._authority_claim_blocked === 'string') {
    return {
      ok: false,
      sem_fundamento: false,
      resultado: null,
      incertezas: [],
      codigo_erro: 'saida_invalida',
      motivo: `Saída bloqueada: modelo tentou emitir campo de autoridade/aprovação proibido (${rawPayload._authority_claim_blocked}).`,
    };
  }

  if (rawPayload._truncated === true) {
    return {
      ok: false,
      sem_fundamento: false,
      resultado: null,
      incertezas: [],
      codigo_erro: 'saida_invalida',
      motivo: 'Saída descartada: resposta do modelo foi truncada antes da conclusão.',
    };
  }

  if (rawPayload._raw_invalid_json === true) {
    return {
      ok: false,
      sem_fundamento: false,
      resultado: null,
      incertezas: [],
      codigo_erro: 'saida_invalida',
      motivo: 'Resposta textual do modelo não pôde ser validada como JSON no esquema da operação.',
    };
  }

  const incertezasRaw = rawPayload.incertezas;
  const incertezas = Array.isArray(incertezasRaw)
    ? incertezasRaw
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => redactSecrets(item.trim().slice(0, 240)))
    : [];

  if (rawPayload.sem_fundamento === true) {
    return {
      ok: true,
      sem_fundamento: true,
      resultado: null,
      incertezas:
        incertezas.length > 0
          ? incertezas
          : ['Contexto autorizado não sustenta resposta fundamentada.'],
      codigo_erro: 'sem_fundamento',
      motivo: 'Incerteza honesta declarada (sem fundamento no contexto autorizado).',
    };
  }

  const resultado = rawPayload.resultado;
  if (!resultado || typeof resultado !== 'object' || Array.isArray(resultado)) {
    return {
      ok: false,
      sem_fundamento: false,
      resultado: null,
      incertezas,
      codigo_erro: 'saida_invalida',
      motivo: 'Saída descartada: campo "resultado" ausente ou fora do esquema esperado.',
    };
  }

  // Varredura defensiva de vazamento de segredo C4 na saída antes da entrega
  const serialized = JSON.stringify(resultado);
  const leaked = containsSecretPattern(serialized);
  if (leaked) {
    return {
      ok: false,
      sem_fundamento: false,
      resultado: null,
      incertezas: [],
      codigo_erro: 'saida_invalida',
      motivo: `Saída descartada por conter padrão sensível (${leaked}).`,
    };
  }

  return {
    ok: true,
    sem_fundamento: false,
    resultado: resultado as Record<string, unknown>,
    incertezas,
    motivo: 'Saída validada no esquema e livre de padrões C4.',
  };
}

export class SanitizedAuditLog {
  private readonly buffer: AuditEvent[] = [];
  private readonly maxEntries: number;
  private totalRecorded = 0;

  constructor(maxEntries = 200) {
    this.maxEntries = Math.max(20, maxEntries);
  }

  record(input: {
    correlation_id: string;
    tarefa_id: string;
    evento: AuditEvent['evento'];
    produto_id: string;
    ambiente: string;
    operacao_id: string;
    estado_final?: TaskState;
    motivo_codigo?: string;
    modelo_versao?: string;
    classes_de_dado?: DataClass[];
    campos_autorizados_nomes?: string[];
    incertezas?: string[];
    duracao_ms?: number;
    detalhes?: Record<string, string | number | boolean | null>;
  }): AuditEvent {
    const cleanDetails: Record<string, string | number | boolean | null> = {};
    if (input.detalhes) {
      for (const [key, val] of Object.entries(input.detalhes)) {
        if (typeof val === 'string') {
          cleanDetails[key] = redactSecrets(val.slice(0, 220));
        } else {
          cleanDetails[key] = val;
        }
      }
    }

    const entry: AuditEvent = {
      audit_id: `aud_${crypto.randomBytes(5).toString('hex')}`,
      em: new Date().toISOString(),
      correlation_id: input.correlation_id,
      tarefa_id: input.tarefa_id,
      evento: input.evento,
      produto_id: input.produto_id,
      ambiente: input.ambiente,
      operacao_id: input.operacao_id,
      estado_final: input.estado_final,
      motivo_codigo: input.motivo_codigo,
      modelo_versao: input.modelo_versao,
      classes_de_dado: input.classes_de_dado ?? [],
      campos_autorizados_nomes: input.campos_autorizados_nomes ?? [],
      incertezas: input.incertezas?.map((i) => redactSecrets(i.slice(0, 200))),
      duracao_ms: Math.max(0, Math.round(input.duracao_ms ?? 0)),
      detalhes_sanitizados: cleanDetails,
    };

    this.buffer.unshift(entry);
    if (this.buffer.length > this.maxEntries) {
      this.buffer.pop();
    }
    this.totalRecorded += 1;
    return entry;
  }

  list(limit = 100): AuditEvent[] {
    return this.buffer.slice(0, Math.max(1, limit));
  }

  getTotalRecorded(): number {
    return this.totalRecorded;
  }

  getCapacity(): number {
    return this.maxEntries;
  }

  clear(): void {
    this.buffer.length = 0;
  }
}
