/**
 * Camada 05 — Núcleo de orquestração (endurecido na Missão 01)
 *
 * Garantias centrais:
 * - Máquina de estados explícita: transições ilegais são impossíveis por construção.
 * - Aprovação humana Classe B vinculada a operador autenticado (nunca a campo livre).
 * - Trava atômica contra aprovação duplicada ou aprovação de tarefa já finalizada.
 * - Camada 10 (validação de saída) executa ESTRITAMENTE ANTES da Camada 09 (ferramentas).
 * - Nenhum resultado não validado ou "sem_fundamento" aciona ferramentas.
 * - Idempotência em memória, limite técnico de concorrência (RN-GX-32) e circuit breaker.
 */

import crypto from 'node:crypto';
import {
  ALLOWED_STATE_TRANSITIONS,
  TERMINAL_TASK_STATES,
  type AuthenticatedOperator,
  type CircuitBreakerState,
  type ConsumerFiche,
  type DataClass,
  type GxErrorCode,
  type GxRequestPayload,
  type GxResponsePayload,
  type GxTaskSnapshot,
  type LayerTraceEntry,
  type OperationSpec,
  type ResponseStatus,
  type RuntimeAdapterMode,
  type StateTransitionRecord,
  type TaskState,
} from '../types/contracts.ts';
import { buildErrorDetail, validateIncomingRequest } from './01-entrada-validacao.ts';
import {
  SYNTHETIC_CONSUMER_FICHES,
  SYNTHETIC_OPERATION_CATALOG,
  authorizeRequest,
} from './02-identidade-autorizacao.ts';
import { IndependentPolicyEngine, redactSecrets } from './03-politica-seguranca.ts';
import { INSTRUCTIONS_VERSION, assembleMinimalContext } from './04-contexto-minimo.ts';
import type { ModelProvider } from './07-modelo-qwen.ts';
import { IsolatedMemoryBoundary } from './08-memoria-conhecimento.ts';
import {
  ControlledToolRegistry,
  type InternalTicketIssuer,
} from './09-ferramentas.ts';
import { SanitizedAuditLog, validateModelOutput } from './10-auditoria-validacao.ts';
import { operatorHasPermission } from '../security/operator-auth.ts';

export class IllegalStateTransitionError extends Error {
  constructor(from: TaskState, to: TaskState) {
    super(`Transição ilegal na máquina de estados GX-IA-EX: ${from} -> ${to}`);
    this.name = 'IllegalStateTransitionError';
  }
}

export class TaskStateMachine {
  private current: TaskState = 'Recebida';
  readonly history: StateTransitionRecord[] = [
    {
      de: 'Inicio',
      para: 'Recebida',
      em: new Date().toISOString(),
      camada: '01-Entrada',
      motivo: 'Solicitação recebida pela interface central.',
    },
  ];

  get state(): TaskState {
    return this.current;
  }

  transition(next: TaskState, camada: string, motivo: string): void {
    const allowed = ALLOWED_STATE_TRANSITIONS[this.current];
    if (!allowed.includes(next)) {
      throw new IllegalStateTransitionError(this.current, next);
    }
    this.history.push({
      de: this.current,
      para: next,
      em: new Date().toISOString(),
      camada,
      motivo,
    });
    this.current = next;
  }
}

interface PendingTaskRecord {
  snapshot: GxTaskSnapshot;
  request: GxRequestPayload;
  consumer: ConsumerFiche;
  operation: OperationSpec;
  machine: TaskStateMachine;
  trace: LayerTraceEntry[];
  payloadHash: string;
  approvalProcessed: boolean;
  approvedOperator: AuthenticatedOperator | null;
}

interface IdempotencyRecord {
  payloadHash: string;
  response: GxResponsePayload;
}

export interface OrchestratorConfig {
  maxConcurrency: number;
  maxContextChars: number;
  interactiveTimeoutMs: number;
  asyncTimeoutMs: number;
  circuitBreakerFailureThreshold: number;
  circuitBreakerCooldownMs: number;
  allowSimulationControls: boolean;
  allowedEnvironments: ReadonlyArray<GxRequestPayload['ambiente']>;
}

export type ApprovalResolutionResult =
  | { ok: true; statusCode: 200; response: GxResponsePayload }
  | { ok: false; statusCode: 403 | 404 | 409; codigo: GxErrorCode; mensagem: string };

function hashPayload(input: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(input ?? {})).digest('hex');
}

function extractClassesAndFieldNames(raw: unknown): {
  classes: DataClass[];
  fieldNames: string[];
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { classes: [], fieldNames: [] };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.contexto)) {
    return { classes: [], fieldNames: [] };
  }
  const classes = new Set<DataClass>();
  const names: string[] = [];
  for (const item of obj.contexto) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const rec = item as Record<string, unknown>;
      if (typeof rec.classe === 'string') {
        classes.add(rec.classe as DataClass);
      }
      if (typeof rec.campo === 'string') {
        names.push(rec.campo.slice(0, 60));
      }
    }
  }
  return { classes: Array.from(classes), fieldNames: names };
}

export class GxOrchestrator {
  readonly policy: IndependentPolicyEngine;
  readonly memory: IsolatedMemoryBoundary;
  readonly tools: ControlledToolRegistry;
  readonly audit: SanitizedAuditLog;
  readonly config: OrchestratorConfig;

  readonly #ticketIssuer: InternalTicketIssuer | null;
  private provider: ModelProvider;
  private activeExecutions = 0;
  private consecutiveFailures = 0;
  private circuitOpenedUntil: number | null = null;
  private totalRuntimeFailures = 0;
  private lastRuntimeFailure: { em: string; categoria: string; motivo: string } | null = null;
  private readonly idempotencyCache = new Map<string, IdempotencyRecord>();
  private readonly tasks = new Map<string, PendingTaskRecord>();

  constructor(deps: {
    policy: IndependentPolicyEngine;
    memory: IsolatedMemoryBoundary;
    tools: ControlledToolRegistry;
    audit: SanitizedAuditLog;
    provider: ModelProvider;
    ticketIssuer?: InternalTicketIssuer | null;
    config?: Partial<OrchestratorConfig>;
  }) {
    this.policy = deps.policy;
    this.memory = deps.memory;
    this.tools = deps.tools;
    this.audit = deps.audit;
    this.provider = deps.provider;
    this.#ticketIssuer = deps.ticketIssuer ?? null;
    this.config = {
      maxConcurrency: deps.config?.maxConcurrency ?? 2,
      maxContextChars: deps.config?.maxContextChars ?? 6000,
      interactiveTimeoutMs: deps.config?.interactiveTimeoutMs ?? 8000,
      asyncTimeoutMs: deps.config?.asyncTimeoutMs ?? 30000,
      circuitBreakerFailureThreshold: deps.config?.circuitBreakerFailureThreshold ?? 2,
      circuitBreakerCooldownMs: deps.config?.circuitBreakerCooldownMs ?? 15000,
      allowSimulationControls: deps.config?.allowSimulationControls ?? true,
      allowedEnvironments: deps.config?.allowedEnvironments ?? [
        'desenvolvimento',
        'validacao_sintetica',
      ],
    };
  }

  setProvider(provider: ModelProvider): void {
    this.provider = provider;
    this.consecutiveFailures = 0;
    this.circuitOpenedUntil = null;
  }

  getRuntimeMode(): RuntimeAdapterMode {
    return this.provider.modo;
  }

  getActiveExecutions(): number {
    return this.activeExecutions;
  }

  getCircuitBreakerStatus(): {
    estado: CircuitBreakerState;
    falhas_consecutivas: number;
    aberto_ate: string | null;
  } {
    if (this.circuitOpenedUntil !== null) {
      if (Date.now() < this.circuitOpenedUntil) {
        return {
          estado: 'aberto',
          falhas_consecutivas: this.consecutiveFailures,
          aberto_ate: new Date(this.circuitOpenedUntil).toISOString(),
        };
      }
      return {
        estado: 'meio_aberto',
        falhas_consecutivas: this.consecutiveFailures,
        aberto_ate: null,
      };
    }
    return {
      estado: 'fechado',
      falhas_consecutivas: this.consecutiveFailures,
      aberto_ate: null,
    };
  }

  resetCircuitBreaker(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenedUntil = null;
  }

  listTasks(limit = 50): GxTaskSnapshot[] {
    return Array.from(this.tasks.values())
      .map((item) => item.snapshot)
      .reverse()
      .slice(0, Math.max(1, Math.min(100, limit)));
  }

  countPendingApprovals(): number {
    let count = 0;
    for (const entry of this.tasks.values()) {
      if (entry.snapshot.pendente_aprovacao && !entry.approvalProcessed) {
        count += 1;
      }
    }
    return count;
  }

  getRuntimeFailureMetrics(): {
    falhas_runtime_sessao: number;
    ultima_falha_runtime: { em: string; categoria: string; motivo: string } | null;
  } {
    return {
      falhas_runtime_sessao: this.totalRuntimeFailures,
      ultima_falha_runtime: this.lastRuntimeFailure ? { ...this.lastRuntimeFailure } : null,
    };
  }

  private recordRuntimeFailure(categoria = 'erro_runtime', motivo = 'Falha no runtime.'): void {
    this.consecutiveFailures += 1;
    this.totalRuntimeFailures += 1;
    this.lastRuntimeFailure = {
      em: new Date().toISOString(),
      categoria,
      motivo: redactSecrets(motivo.slice(0, 180)),
    };
    if (this.consecutiveFailures >= this.config.circuitBreakerFailureThreshold) {
      this.circuitOpenedUntil = Date.now() + this.config.circuitBreakerCooldownMs;
    }
  }

  private recordRuntimeSuccess(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenedUntil = null;
  }

  private buildFailureResponse(args: {
    status: ResponseStatus;
    taskState: TaskState;
    code: GxErrorCode;
    message: string;
    taskId: string;
    correlationId: string;
    startedAt: number;
    transicoes: StateTransitionRecord[];
    trilha: LayerTraceEntry[];
    contextChars?: number;
    tokensIn?: number;
    incertezas?: string[];
  }): GxResponsePayload {
    return {
      estado: args.status,
      estado_tarefa: args.taskState,
      motivo_codigo: args.code,
      resultado: null,
      rotulo_origem: null,
      incertezas: args.incertezas ?? [],
      modelo_versao: `${this.provider.descriptor.id} (${this.provider.modo})`,
      versao_instrucoes: INSTRUCTIONS_VERSION,
      runtime_modo: this.provider.modo,
      tarefa_id: args.taskId,
      correlation_id: args.correlationId,
      uso_medido: {
        latencia_ms: Math.max(1, Date.now() - args.startedAt),
        tokens_entrada_estimados: args.tokensIn ?? 0,
        tokens_saida_estimados: 0,
        caracteres_contexto: args.contextChars ?? 0,
      },
      erro: buildErrorDetail(args.code, args.message),
      idempotente_reutilizada: false,
      transicoes: [...args.transicoes],
      trilha_camadas: [...args.trilha],
    };
  }

  async submit(rawInput: unknown): Promise<GxResponsePayload> {
    const startedAt = Date.now();
    const taskId = `gx_${crypto.randomBytes(5).toString('hex')}`;
    const rawObj =
      rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)
        ? (rawInput as Record<string, unknown>)
        : {};
    const correlationId =
      typeof rawObj.correlation_id === 'string' &&
      /^[a-zA-Z0-9._:-]{2,80}$/.test(rawObj.correlation_id)
        ? rawObj.correlation_id
        : `cor_${crypto.randomBytes(5).toString('hex')}`;
    const meta = extractClassesAndFieldNames(rawInput);

    const machine = new TaskStateMachine();
    const trace: LayerTraceEntry[] = [];

    machine.transition('Validando', '01-Entrada', 'Iniciando validação estrita de contrato e forma.');

    const t1Start = Date.now();
    const validation = validateIncomingRequest(rawInput, {
      maxContextChars: this.config.maxContextChars,
      allowSimulationControls: this.config.allowSimulationControls,
      allowedEnvironments: this.config.allowedEnvironments,
    });
    trace.push({
      camada_num: 1,
      camada: 'Entrada e validação',
      decisao: validation.ok ? 'permitir' : 'negar',
      resumo: validation.resumo,
      duracao_ms: Date.now() - t1Start,
    });

    this.audit.record({
      correlation_id: correlationId,
      tarefa_id: taskId,
      evento: 'solicitacao_recebida',
      produto_id:
        typeof rawObj.produto_id === 'string' ? rawObj.produto_id.slice(0, 60) : 'desconhecido',
      ambiente:
        typeof rawObj.ambiente === 'string' ? rawObj.ambiente.slice(0, 40) : 'desconhecido',
      operacao_id:
        typeof rawObj.operacao_id === 'string' ? rawObj.operacao_id.slice(0, 60) : 'desconhecida',
      classes_de_dado: meta.classes,
      campos_autorizados_nomes: meta.fieldNames,
      duracao_ms: Date.now() - t1Start,
      detalhes: { validacao_ok: validation.ok },
    });

    if (!validation.ok || !validation.sanitized) {
      const code = validation.codigo_erro ?? 'contexto_invalido';
      machine.transition('Recusada', '01-Entrada', validation.resumo);
      return this.buildFailureResponse({
        status: 'recusada',
        taskState: machine.state,
        code,
        message: validation.error?.mensagem ?? 'Solicitação inválida.',
        taskId,
        correlationId,
        startedAt,
        transicoes: machine.history,
        trilha: trace,
      });
    }

    const request = validation.sanitized;
    const payloadHash = hashPayload({
      versao_contrato: request.versao_contrato,
      produto_id: request.produto_id,
      ambiente: request.ambiente,
      operacao_id: request.operacao_id,
      finalidade: request.finalidade,
      contexto: request.contexto,
      simulacao: request.simulacao,
    });

    // Idempotência (sem persistência, apenas memória do processo atual)
    const idempKey = `${request.produto_id}::${request.idempotencia_chave}`;
    const existing = this.idempotencyCache.get(idempKey);
    if (existing) {
      if (existing.payloadHash !== payloadHash) {
        machine.transition(
          'Recusada',
          '05-Orquestração',
          'Chave de idempotência reutilizada com payload divergente.',
        );
        return this.buildFailureResponse({
          status: 'recusada',
          taskState: machine.state,
          code: 'contexto_invalido',
          message: 'Chave de idempotência já utilizada para uma solicitação com conteúdo diferente.',
          taskId,
          correlationId,
          startedAt,
          transicoes: machine.history,
          trilha: trace,
        });
      }
      return {
        ...existing.response,
        idempotente_reutilizada: true,
      };
    }

    // Camada 02 — Identidade e autorização do consumidor
    const t2Start = Date.now();
    const auth = authorizeRequest(request, SYNTHETIC_CONSUMER_FICHES, SYNTHETIC_OPERATION_CATALOG);
    trace.push({
      camada_num: 2,
      camada: 'Identidade e autorização',
      decisao: auth.ok ? 'permitir' : 'negar',
      resumo: auth.resumo,
      duracao_ms: Date.now() - t2Start,
    });

    this.audit.record({
      correlation_id: correlationId,
      tarefa_id: taskId,
      evento: 'decisao_autorizacao',
      produto_id: request.produto_id,
      ambiente: request.ambiente,
      operacao_id: request.operacao_id,
      motivo_codigo: auth.ok ? 'ok' : auth.codigo_erro,
      classes_de_dado: meta.classes,
      campos_autorizados_nomes: meta.fieldNames,
      duracao_ms: Date.now() - t2Start,
      detalhes: {
        permitido: auth.ok,
        elo_negacao: auth.elo_negacao ?? null,
      },
    });

    if (!auth.ok || !auth.operation || !auth.consumer) {
      const code = auth.codigo_erro ?? 'nao_autorizado';
      machine.transition('Recusada', '02-Autorização', auth.resumo);
      const response = this.buildFailureResponse({
        status: 'recusada',
        taskState: machine.state,
        code,
        message: auth.error?.mensagem ?? 'Solicitação não autorizada.',
        taskId,
        correlationId,
        startedAt,
        transicoes: machine.history,
        trilha: trace,
      });
      this.storeTaskSnapshot(
        taskId,
        correlationId,
        request,
        auth.consumer ?? SYNTHETIC_CONSUMER_FICHES[0],
        auth.operation ?? SYNTHETIC_OPERATION_CATALOG[0],
        machine,
        response,
        false,
        true,
        null,
      );
      return response;
    }

    const consumer = auth.consumer;
    const operation = auth.operation;

    // Camada 03 — Política de segurança independente do modelo
    machine.transition(
      'AguardandoPolitica',
      '03-Política',
      'Avaliando regras independentes, segredos C4 e kill switch.',
    );
    const t3Start = Date.now();
    const decision = this.policy.evaluate(request, operation);
    trace.push({
      camada_num: 3,
      camada: 'Política independente',
      decisao:
        decision.decisao === 'permitir'
          ? 'permitir'
          : decision.decisao === 'exigir_aprovacao_humana'
            ? 'pausar'
            : decision.bloqueado_por_kill_switch
              ? 'bloqueado'
              : 'negar',
      resumo: decision.motivo,
      duracao_ms: Date.now() - t3Start,
    });

    this.audit.record({
      correlation_id: correlationId,
      tarefa_id: taskId,
      evento: 'decisao_politica',
      produto_id: request.produto_id,
      ambiente: request.ambiente,
      operacao_id: request.operacao_id,
      motivo_codigo: decision.decisao,
      classes_de_dado: meta.classes,
      campos_autorizados_nomes: meta.fieldNames,
      duracao_ms: Date.now() - t3Start,
      detalhes: {
        classe_acao: decision.classe_acao,
        decisao: decision.decisao,
        kill_switch: decision.bloqueado_por_kill_switch,
        regra_principal: decision.regras_acionadas[0] ?? 'nenhuma',
      },
    });

    if (decision.decisao === 'negar') {
      const code = decision.codigo_erro ?? 'nao_autorizado';
      machine.transition('Recusada', '03-Política', decision.motivo);
      const response = this.buildFailureResponse({
        status: decision.bloqueado_por_kill_switch ? 'indisponivel' : 'recusada',
        taskState: machine.state,
        code,
        message: decision.motivo,
        taskId,
        correlationId,
        startedAt,
        transicoes: machine.history,
        trilha: trace,
      });
      this.storeTaskSnapshot(
        taskId,
        correlationId,
        request,
        consumer,
        operation,
        machine,
        response,
        false,
        true,
        null,
      );
      return response;
    }

    if (decision.decisao === 'exigir_aprovacao_humana') {
      machine.transition(
        'AguardandoAprovacao',
        '03-Política',
        'Operação Classe B pausada aguardando aprovação humana autenticada.',
      );
      const response: GxResponsePayload = {
        estado: 'aguardando_aprovacao',
        estado_tarefa: machine.state,
        motivo_codigo: 'aguardando_aprovacao_humana',
        resultado: {
          mensagem:
            'Tarefa pausada pela política independente. Exige aprovação humana autenticada antes da execução.',
          ferramenta_vinculada: operation.ferramenta_vinculada ?? null,
        },
        rotulo_origem: null,
        incertezas: [],
        modelo_versao: `${this.provider.descriptor.id} (${this.provider.modo})`,
        versao_instrucoes: INSTRUCTIONS_VERSION,
        runtime_modo: this.provider.modo,
        tarefa_id: taskId,
        correlation_id: correlationId,
        uso_medido: {
          latencia_ms: Math.max(1, Date.now() - startedAt),
          tokens_entrada_estimados: 0,
          tokens_saida_estimados: 0,
          caracteres_contexto: 0,
        },
        erro: null,
        idempotente_reutilizada: false,
        transicoes: [...machine.history],
        trilha_camadas: [...trace],
      };

      const snapshot: GxTaskSnapshot = {
        tarefa_id: taskId,
        correlation_id: correlationId,
        produto_id: request.produto_id,
        operacao_id: request.operacao_id,
        finalidade: request.finalidade,
        estado_tarefa: machine.state,
        classe_acao: operation.classe_acao,
        criada_em: new Date().toISOString(),
        atualizada_em: new Date().toISOString(),
        resposta: response,
        pendente_aprovacao: true,
      };
      this.tasks.set(taskId, {
        snapshot,
        request,
        consumer,
        operation,
        machine,
        trace,
        payloadHash,
        approvalProcessed: false,
        approvedOperator: null,
      });
      this.trimTaskBuffer();
      return response;
    }

    return this.executeApprovedTask({
      taskId,
      correlationId,
      request,
      consumer,
      operation,
      machine,
      trace,
      startedAt,
      payloadHash,
      idempKey,
      approvedOperator: null,
    });
  }

  /**
   * Resolução autenticada de aprovação humana Classe B.
   * - Exige objeto AuthenticatedOperator verificado pelo servidor (nunca campo livre).
   * - Exige permissão explícita "tasks:approve_class_b".
   * - Bloqueia aprovação duplicada ou de tarefa em estado final (trava síncrona antes de await).
   */
  async resolveHumanApproval(
    taskId: string,
    operator: AuthenticatedOperator,
    decision: { aprovado: boolean; justificativa: string },
  ): Promise<ApprovalResolutionResult> {
    if (!operatorHasPermission(operator, 'tasks:approve_class_b')) {
      return {
        ok: false,
        statusCode: 403,
        codigo: 'nao_autorizado',
        mensagem: 'Operador autenticado não possui permissão tasks:approve_class_b.',
      };
    }

    const entry = this.tasks.get(taskId);
    if (!entry) {
      return {
        ok: false,
        statusCode: 404,
        codigo: 'operacao_desconhecida',
        mensagem: 'Tarefa não encontrada.',
      };
    }

    // Trava atômica síncrona: impede aprovação dupla ou reabertura de tarefa encerrada
    if (
      entry.approvalProcessed ||
      !entry.snapshot.pendente_aprovacao ||
      TERMINAL_TASK_STATES.has(entry.snapshot.estado_tarefa) ||
      entry.snapshot.estado_tarefa !== 'AguardandoAprovacao'
    ) {
      return {
        ok: false,
        statusCode: 409,
        codigo: 'nao_autorizado',
        mensagem: 'Tarefa não está pendente de aprovação ou já recebeu decisão anterior.',
      };
    }

    entry.approvalProcessed = true;
    entry.snapshot.pendente_aprovacao = false;

    const startedAt = Date.now();
    const safeJustificativa = redactSecrets(decision.justificativa.trim().slice(0, 240));

    // A identidade registrada provém EXCLUSIVAMENTE do operador autenticado pelo servidor
    entry.request.aprovacao_humana = {
      aprovado: decision.aprovado,
      aprovador_ref: operator.operador_id,
      justificativa: safeJustificativa,
    };
    entry.approvedOperator = operator;

    this.audit.record({
      correlation_id: entry.snapshot.correlation_id,
      tarefa_id: taskId,
      evento: 'aprovacao_humana',
      produto_id: entry.request.produto_id,
      ambiente: entry.request.ambiente,
      operacao_id: entry.request.operacao_id,
      motivo_codigo: decision.aprovado ? 'aprovado_por_operador_autenticado' : 'negado_por_operador_autenticado',
      classes_de_dado: entry.request.contexto.map((c) => c.classe),
      campos_autorizados_nomes: entry.request.contexto.map((c) => c.campo),
      detalhes: {
        aprovado: decision.aprovado,
        operador_id: operator.operador_id,
        funcao: operator.funcao,
        metodo_autenticacao: operator.metodo_autenticacao,
        justificativa: safeJustificativa,
      },
    });

    if (!decision.aprovado) {
      entry.machine.transition(
        'Recusada',
        '03-Política',
        `Negada por operador autenticado (${operator.operador_id}).`,
      );
      entry.trace.push({
        camada_num: 3,
        camada: 'Aprovação humana autenticada',
        decisao: 'negar',
        resumo: `Negada por ${operator.operador_id} (${operator.funcao}).`,
        duracao_ms: Date.now() - startedAt,
      });
      const response = this.buildFailureResponse({
        status: 'recusada',
        taskState: entry.machine.state,
        code: 'nao_autorizado',
        message: 'Aprovação humana negada. Nenhuma ferramenta ou inferência foi executada.',
        taskId,
        correlationId: entry.snapshot.correlation_id,
        startedAt,
        transicoes: entry.machine.history,
        trilha: entry.trace,
      });
      entry.snapshot.estado_tarefa = entry.machine.state;
      entry.snapshot.atualizada_em = new Date().toISOString();
      entry.snapshot.resposta = response;
      return { ok: true, statusCode: 200, response };
    }

    // Reavalia kill switch antes de executar tarefa Classe B aprovada
    // (impede bypass caso a governança tenha acionado o bloqueio enquanto a tarefa aguardava revisão).
    const postApprovalPolicy = this.policy.evaluate(entry.request, entry.operation);
    if (postApprovalPolicy.bloqueado_por_kill_switch || postApprovalPolicy.decisao === 'negar') {
      entry.machine.transition(
        'Recusada',
        '03-Política',
        postApprovalPolicy.motivo || 'Bloqueada por política/kill switch após aprovação.',
      );
      entry.trace.push({
        camada_num: 3,
        camada: 'Política independente (pós-aprovação)',
        decisao: 'negar',
        resumo: postApprovalPolicy.motivo,
        duracao_ms: Date.now() - startedAt,
      });
      const response = this.buildFailureResponse({
        status: postApprovalPolicy.bloqueado_por_kill_switch ? 'indisponivel' : 'recusada',
        taskState: entry.machine.state,
        code: postApprovalPolicy.codigo_erro ?? 'indisponivel',
        message: postApprovalPolicy.motivo,
        taskId,
        correlationId: entry.snapshot.correlation_id,
        startedAt,
        transicoes: entry.machine.history,
        trilha: entry.trace,
      });
      entry.snapshot.estado_tarefa = entry.machine.state;
      entry.snapshot.atualizada_em = new Date().toISOString();
      entry.snapshot.resposta = response;
      return { ok: true, statusCode: 200, response };
    }

    entry.trace.push({
      camada_num: 3,
      camada: 'Aprovação humana autenticada',
      decisao: 'permitir',
      resumo: `Aprovada por ${operator.operador_id} (${operator.funcao}).`,
      duracao_ms: Date.now() - startedAt,
    });

    const idempKey = `${entry.request.produto_id}::${entry.request.idempotencia_chave}`;
    const response = await this.executeApprovedTask({
      taskId,
      correlationId: entry.snapshot.correlation_id,
      request: entry.request,
      consumer: entry.consumer,
      operation: entry.operation,
      machine: entry.machine,
      trace: entry.trace,
      startedAt,
      payloadHash: entry.payloadHash,
      idempKey,
      approvedOperator: operator,
    });
    return { ok: true, statusCode: 200, response };
  }

  private async executeApprovedTask(args: {
    taskId: string;
    correlationId: string;
    request: GxRequestPayload;
    consumer: ConsumerFiche;
    operation: OperationSpec;
    machine: TaskStateMachine;
    trace: LayerTraceEntry[];
    startedAt: number;
    payloadHash: string;
    idempKey: string;
    approvedOperator: AuthenticatedOperator | null;
  }): Promise<GxResponsePayload> {
    const {
      taskId,
      correlationId,
      request,
      consumer,
      operation,
      machine,
      trace,
      startedAt,
      payloadHash,
      idempKey,
      approvedOperator,
    } = args;
    const metaClasses = request.contexto.map((c) => c.classe);
    const metaFields = request.contexto.map((c) => c.campo);

    machine.transition(
      'NaFila',
      '05-Orquestração',
      'Autorizada pela política; verificando fila e concorrência.',
    );

    if (this.activeExecutions >= this.config.maxConcurrency) {
      machine.transition('Falhou', '05-Orquestração', 'Limite técnico de concorrência atingido.');
      trace.push({
        camada_num: 5,
        camada: 'Núcleo de orquestração',
        decisao: 'degradar',
        resumo: `Limite técnico atingido (${this.activeExecutions}/${this.config.maxConcurrency}).`,
        duracao_ms: 0,
      });
      const response = this.buildFailureResponse({
        status: 'indisponivel',
        taskState: machine.state,
        code: 'limite_tecnico',
        message: 'Capacidade técnica temporariamente ocupada. Produto consumidor deve degradar.',
        taskId,
        correlationId,
        startedAt,
        transicoes: machine.history,
        trilha: trace,
      });
      this.storeTaskSnapshot(
        taskId,
        correlationId,
        request,
        consumer,
        operation,
        machine,
        response,
        false,
        true,
        approvedOperator,
      );
      return response;
    }

    const cb = this.getCircuitBreakerStatus();
    if (cb.estado === 'aberto') {
      machine.transition(
        'Falhou',
        '05-Orquestração',
        'Circuit breaker aberto; degradação segura acionada.',
      );
      trace.push({
        camada_num: 5,
        camada: 'Núcleo de orquestração',
        decisao: 'degradar',
        resumo: 'Circuit breaker aberto por falhas consecutivas do runtime.',
        duracao_ms: 0,
      });
      this.audit.record({
        correlation_id: correlationId,
        tarefa_id: taskId,
        evento: 'runtime_degradado',
        produto_id: request.produto_id,
        ambiente: request.ambiente,
        operacao_id: request.operacao_id,
        estado_final: machine.state,
        motivo_codigo: 'indisponivel',
        classes_de_dado: metaClasses,
        campos_autorizados_nomes: metaFields,
        detalhes: { circuit_breaker: 'aberto' },
      });
      const response = this.buildFailureResponse({
        status: 'indisponivel',
        taskState: machine.state,
        code: 'indisponivel',
        message: 'Inteligência em modo de degradação segura (circuit breaker aberto).',
        taskId,
        correlationId,
        startedAt,
        transicoes: machine.history,
        trilha: trace,
      });
      this.storeTaskSnapshot(
        taskId,
        correlationId,
        request,
        consumer,
        operation,
        machine,
        response,
        false,
        true,
        approvedOperator,
      );
      return response;
    }

    this.activeExecutions += 1;
    try {
      machine.transition('Executando', '05-Orquestração', 'Vaga alocada; montando contexto mínimo.');

      // Camada 04 — Contexto mínimo
      const t4Start = Date.now();
      const assembledRes = assembleMinimalContext(request, operation, this.config.maxContextChars);
      trace.push({
        camada_num: 4,
        camada: 'Contexto mínimo',
        decisao: assembledRes.ok ? 'permitir' : 'negar',
        resumo: assembledRes.motivo,
        duracao_ms: Date.now() - t4Start,
      });

      if (!assembledRes.ok || !assembledRes.assembled) {
        machine.transition('Falhou', '04-Contexto', assembledRes.motivo);
        const response = this.buildFailureResponse({
          status: 'recusada',
          taskState: machine.state,
          code: 'contexto_invalido',
          message: assembledRes.motivo,
          taskId,
          correlationId,
          startedAt,
          transicoes: machine.history,
          trilha: trace,
        });
        this.storeTaskSnapshot(
          taskId,
          correlationId,
          request,
          consumer,
          operation,
          machine,
          response,
          false,
          true,
          approvedOperator,
        );
        return response;
      }

      const context = assembledRes.assembled;

      // Camada 08 — Memória e conhecimento (desativada na Missão 01)
      const t8Start = Date.now();
      await this.memory.queryAuthorizedKnowledge(request.produto_id, request.operacao_id);
      trace.push({
        camada_num: 8,
        camada: 'Memória e conhecimento',
        decisao: 'registrar',
        resumo: 'Memória persistente desativada e base de conhecimento vazia (Missão 01).',
        duracao_ms: Date.now() - t8Start,
      });

      // Camada 06/07 — Runtime Ollama / Modelo Qwen 3:8B (ou simulado)
      const timeoutMs =
        request.prazo_ms ??
        (request.modo === 'interativo'
          ? this.config.interactiveTimeoutMs
          : this.config.asyncTimeoutMs);

      const t6Start = Date.now();
      const abortController = new AbortController();
      const cancelTimer = setTimeout(() => {
        abortController.abort();
      }, timeoutMs);
      cancelTimer.unref();

      let modelOut: Awaited<ReturnType<ModelProvider['invoke']>>;
      try {
        modelOut = await this.provider.invoke({
          request,
          operation,
          context,
          timeoutMs,
          signal: abortController.signal,
        });
      } catch (err) {
        const isTimeout = abortController.signal.aborted;
        modelOut = {
          ok: false,
          rotulo_origem: this.provider.modo === 'simulated' ? 'simulada' : 'gerada',
          modelo_versao: `${this.provider.descriptor.id} (${this.provider.modo})`,
          runtime_modo: this.provider.modo,
          tokens_entrada: context.tokens_entrada_estimados,
          tokens_saida: 0,
          latencia_ms: Math.max(1, Date.now() - t6Start),
          erro_categoria: isTimeout ? 'timeout' : 'erro_rede',
          erro_motivo: isTimeout
            ? `Tempo limite (${timeoutMs}ms) atingido no runtime.`
            : err instanceof Error
              ? redactSecrets(`Exceção isolada no adaptador/modelo: ${err.message.slice(0, 120)}`)
              : 'Exceção inesperada isolada no runtime.',
        };
      } finally {
        clearTimeout(cancelTimer);
      }

      trace.push({
        camada_num: 6,
        camada: this.provider.modo === 'ollama' ? 'Adaptador Ollama' : 'Adaptador (simulado)',
        decisao: modelOut.ok ? 'executar' : 'degradar',
        resumo: modelOut.ok
          ? `Provedor ${modelOut.modelo_versao} concluiu em ${modelOut.latencia_ms}ms.`
          : modelOut.erro_motivo || 'Falha de execução no runtime.',
        duracao_ms: Date.now() - t6Start,
      });

      this.audit.record({
        correlation_id: correlationId,
        tarefa_id: taskId,
        evento: 'execucao',
        produto_id: request.produto_id,
        ambiente: request.ambiente,
        operacao_id: request.operacao_id,
        modelo_versao: modelOut.modelo_versao,
        classes_de_dado: metaClasses,
        campos_autorizados_nomes: metaFields,
        duracao_ms: modelOut.latencia_ms,
        detalhes: {
          runtime_modo: modelOut.runtime_modo,
          sucesso: modelOut.ok,
          erro_categoria: modelOut.erro_categoria ?? null,
        },
      });

      if (!modelOut.ok) {
        const errorCategory = modelOut.erro_categoria ?? 'erro_runtime';
        const errorMessage = modelOut.erro_motivo || 'Runtime Ollama indisponível; degrade sem IA.';
        const mappedCode: GxErrorCode =
          errorCategory === 'timeout' || errorCategory === 'cancelado'
            ? 'prazo_excedido'
            : 'indisponivel';
        this.recordRuntimeFailure(errorCategory, errorMessage);
        this.audit.record({
          correlation_id: correlationId,
          tarefa_id: taskId,
          evento: 'runtime_degradado',
          produto_id: request.produto_id,
          ambiente: request.ambiente,
          operacao_id: request.operacao_id,
          estado_final: 'Falhou',
          motivo_codigo: mappedCode,
          modelo_versao: modelOut.modelo_versao,
          classes_de_dado: metaClasses,
          campos_autorizados_nomes: metaFields,
          duracao_ms: modelOut.latencia_ms,
          detalhes: {
            erro_categoria: errorCategory,
            circuit_breaker: this.getCircuitBreakerStatus().estado,
          },
        });
        machine.transition('Falhou', '06-Runtime', errorMessage);
        const response = this.buildFailureResponse({
          status: 'indisponivel',
          taskState: machine.state,
          code: mappedCode,
          message: errorMessage,
          taskId,
          correlationId,
          startedAt,
          transicoes: machine.history,
          trilha: trace,
          contextChars: context.caracteres_totais,
          tokensIn: context.tokens_entrada_estimados,
        });
        this.storeTaskSnapshot(
          taskId,
          correlationId,
          request,
          consumer,
          operation,
          machine,
          response,
          false,
          true,
          approvedOperator,
        );
        return response;
      }

      this.recordRuntimeSuccess();

      // CAMADA 10 ANTES DA CAMADA 09:
      // Saída do modelo DEVE passar por validação de estrutura, conteúdo e segredos C4
      // ANTES que qualquer ferramenta possa ser acionada.
      machine.transition(
        'ValidandoSaida',
        '10-Validação/Auditoria',
        'Validando esquema, incerteza e ausência de segredos antes de qualquer ferramenta.',
      );
      const t10Start = Date.now();
      const validatedOut = validateModelOutput(modelOut.rawPayload);
      trace.push({
        camada_num: 10,
        camada: 'Validação de saída (pré-ferramenta)',
        decisao: validatedOut.ok ? 'registrar' : 'negar',
        resumo: validatedOut.motivo,
        duracao_ms: Date.now() - t10Start,
      });

      if (!validatedOut.ok) {
        machine.transition('Falhou', '10-Validação/Auditoria', validatedOut.motivo);
        this.audit.record({
          correlation_id: correlationId,
          tarefa_id: taskId,
          evento: 'saida_validada',
          produto_id: request.produto_id,
          ambiente: request.ambiente,
          operacao_id: request.operacao_id,
          estado_final: machine.state,
          motivo_codigo: 'saida_invalida',
          modelo_versao: modelOut.modelo_versao,
          classes_de_dado: metaClasses,
          campos_autorizados_nomes: metaFields,
          duracao_ms: Date.now() - t10Start,
          detalhes: { aprovada: false, ferramenta_impedida: Boolean(operation.ferramenta_vinculada) },
        });
        const response = this.buildFailureResponse({
          status: 'erro',
          taskState: machine.state,
          code: 'saida_invalida',
          message: validatedOut.motivo,
          taskId,
          correlationId,
          startedAt,
          transicoes: machine.history,
          trilha: trace,
          contextChars: context.caracteres_totais,
          tokensIn: modelOut.tokens_entrada,
        });
        this.storeTaskSnapshot(
          taskId,
          correlationId,
          request,
          consumer,
          operation,
          machine,
          response,
          false,
          true,
          approvedOperator,
        );
        return response;
      }

      // Camada 09 — Ferramenta controlada (executada SOMENTE após saída validada e com fundamento)
      let toolEnvelope: Record<string, unknown> | null = null;
      if (operation.ferramenta_vinculada && !validatedOut.sem_fundamento && validatedOut.resultado) {
        machine.transition(
          'Executando',
          '05-Orquestração',
          'Saída validada; preparando ticket interno para ferramenta controlada.',
        );
        machine.transition(
          'AguardandoFerramenta',
          '09-Ferramentas',
          `Acionando ${operation.ferramenta_vinculada} com argumentos validados.`,
        );

        if (!this.#ticketIssuer || !approvedOperator) {
          const reason = !this.#ticketIssuer
            ? 'Capacidade interna de emissão de tickets não vinculada ao orquestrador (fail-closed).'
            : 'Operador autenticado ausente para execução controlada de ferramenta (fail-closed).';
          trace.push({
            camada_num: 9,
            camada: 'Ferramentas controladas',
            decisao: 'negar',
            resumo: reason,
            duracao_ms: 0,
          });
          machine.transition('Falhou', '09-Ferramentas', reason);
          const response = this.buildFailureResponse({
            status: 'recusada',
            taskState: machine.state,
            code: 'nao_autorizado',
            message: reason,
            taskId,
            correlationId,
            startedAt,
            transicoes: machine.history,
            trilha: trace,
          });
          this.storeTaskSnapshot(
            taskId,
            correlationId,
            request,
            consumer,
            operation,
            machine,
            response,
            false,
            true,
            approvedOperator,
          );
          return response;
        }

        const ticket = this.#ticketIssuer.issue({
          tarefaId: taskId,
          produtoId: consumer.produto_id,
          operacaoId: operation.operacao_id,
          ferramentaId: operation.ferramenta_vinculada,
          usuarioRef: request.usuario_ref,
          approvedOperator,
        });

        const t9Start = Date.now();
        const toolRes = await this.tools.execute({
          ferramentaId: operation.ferramenta_vinculada,
          consumer,
          operation,
          ticket,
          argumentos: validatedOut.resultado,
          operator: approvedOperator,
          usuarioRef: request.usuario_ref,
        });
        trace.push({
          camada_num: 9,
          camada: 'Ferramentas controladas',
          decisao: toolRes.ok ? 'executar' : 'negar',
          resumo: toolRes.motivo,
          duracao_ms: Date.now() - t9Start,
        });

        if (!toolRes.ok) {
          machine.transition('Falhou', '09-Ferramentas', toolRes.motivo);
          const response = this.buildFailureResponse({
            status: 'recusada',
            taskState: machine.state,
            code: 'nao_autorizado',
            message: toolRes.motivo,
            taskId,
            correlationId,
            startedAt,
            transicoes: machine.history,
            trilha: trace,
          });
          this.storeTaskSnapshot(
            taskId,
            correlationId,
            request,
            consumer,
            operation,
            machine,
            response,
            false,
            true,
            approvedOperator,
          );
          return response;
        }

        toolEnvelope = toolRes.resultado_como_dado;
        machine.transition(
          'Executando',
          '09-Ferramentas',
          'Resultado da ferramenta reentrou como dado não confiável.',
        );
        machine.transition(
          'ValidandoSaida',
          '10-Validação/Auditoria',
          'Revalidando envelope final antes da entrega.',
        );
      }

      machine.transition('Concluida', '10-Validação/Auditoria', 'Resposta validada e rotulada para entrega.');

      const finalResult =
        validatedOut.resultado && toolEnvelope
          ? { ...validatedOut.resultado, ferramenta_resultado_dado: toolEnvelope }
          : validatedOut.resultado;

      const status: ResponseStatus = validatedOut.sem_fundamento
        ? 'concluida_com_incerteza'
        : validatedOut.incertezas.length > 0
          ? 'concluida_com_incerteza'
          : 'concluida';

      const response: GxResponsePayload = {
        estado: status,
        estado_tarefa: machine.state,
        motivo_codigo: validatedOut.sem_fundamento ? 'sem_fundamento' : 'ok',
        resultado: finalResult,
        rotulo_origem: modelOut.rotulo_origem,
        incertezas: validatedOut.incertezas,
        modelo_versao: modelOut.modelo_versao,
        versao_instrucoes: context.versao_instrucoes,
        runtime_modo: modelOut.runtime_modo,
        tarefa_id: taskId,
        correlation_id: correlationId,
        uso_medido: {
          latencia_ms: Math.max(1, Date.now() - startedAt),
          tokens_entrada_estimados: modelOut.tokens_entrada,
          tokens_saida_estimados: modelOut.tokens_saida,
          caracteres_contexto: context.caracteres_totais,
        },
        erro: validatedOut.sem_fundamento
          ? buildErrorDetail('sem_fundamento', 'Contexto autorizado não sustenta resposta conclusiva.')
          : null,
        idempotente_reutilizada: false,
        transicoes: [...machine.history],
        trilha_camadas: [...trace],
      };

      this.audit.record({
        correlation_id: correlationId,
        tarefa_id: taskId,
        evento: 'saida_validada',
        produto_id: request.produto_id,
        ambiente: request.ambiente,
        operacao_id: request.operacao_id,
        estado_final: machine.state,
        motivo_codigo: response.motivo_codigo,
        modelo_versao: modelOut.modelo_versao,
        classes_de_dado: metaClasses,
        campos_autorizados_nomes: metaFields,
        incertezas: validatedOut.incertezas,
        duracao_ms: Date.now() - startedAt,
        detalhes: {
          aprovada: true,
          rotulo_origem: modelOut.rotulo_origem,
          sem_fundamento: validatedOut.sem_fundamento,
          ferramenta_executada: Boolean(toolEnvelope),
        },
      });

      this.rememberIdempotency(idempKey, { payloadHash, response });
      this.storeTaskSnapshot(
        taskId,
        correlationId,
        request,
        consumer,
        operation,
        machine,
        response,
        false,
        true,
        approvedOperator,
      );
      return response;
    } finally {
      this.activeExecutions = Math.max(0, this.activeExecutions - 1);
    }
  }

  private storeTaskSnapshot(
    taskId: string,
    correlationId: string,
    request: GxRequestPayload,
    consumer: ConsumerFiche,
    operation: OperationSpec,
    machine: TaskStateMachine,
    response: GxResponsePayload,
    pendenteAprovacao: boolean,
    approvalProcessed: boolean,
    approvedOperator: AuthenticatedOperator | null,
  ): void {
    this.tasks.set(taskId, {
      snapshot: {
        tarefa_id: taskId,
        correlation_id: correlationId,
        produto_id: request.produto_id,
        operacao_id: request.operacao_id,
        finalidade: request.finalidade,
        estado_tarefa: machine.state,
        classe_acao: operation.classe_acao,
        criada_em: new Date().toISOString(),
        atualizada_em: new Date().toISOString(),
        resposta: response,
        pendente_aprovacao: pendenteAprovacao,
      },
      request,
      consumer,
      operation,
      machine,
      trace: response.trilha_camadas,
      payloadHash: '',
      approvalProcessed,
      approvedOperator,
    });
    this.trimTaskBuffer();
  }

  private rememberIdempotency(key: string, record: IdempotencyRecord): void {
    this.idempotencyCache.set(key, record);
    if (this.idempotencyCache.size > 200) {
      const oldestKey = this.idempotencyCache.keys().next().value;
      if (typeof oldestKey === 'string') {
        this.idempotencyCache.delete(oldestKey);
      }
    }
  }

  private trimTaskBuffer(): void {
    if (this.tasks.size > 100) {
      const oldestKey = this.tasks.keys().next().value;
      if (typeof oldestKey === 'string') {
        this.tasks.delete(oldestKey);
      }
    }
  }
}
