/**
 * GX-IA-EX — Contratos centrais e tipos estruturais (Missão 01 — Fundação Técnica)
 *
 * Referências oficiais:
 * - docs/03-arquitetura-geral-e-componentes.md
 * - docs/04-nucleo-inteligencia-orquestracao.md (máquina de estados)
 * - docs/08-politica-seguranca-governanca.md (política independente e classes de ação)
 * - docs/09-identidade-permissoes-isolamento.md (classes de dado C0–C5)
 * - docs/10-integracoes-interfaces-contratos.md (solicitação/resposta/erros tipados)
 * - docs/11-auditoria-observabilidade.md (auditoria sanitizada)
 * - docs/18-registro-decisoes-aprovadas-fundador-2026-12-25.md
 *
 * NOTA: Contratos da Missão 01 para validação técnica com dados sintéticos.
 * Não representam integração conectada com produtos reais nem esquema de banco físico.
 */

export const SUPPORTED_CONTRACT_VERSIONS = ['conceitual-1', 'gx-v1-foundation'] as const;
export type ContractVersion = (typeof SUPPORTED_CONTRACT_VERSIONS)[number];

/** Classes de dado conceituais (cap. 09, §7.2). */
export type DataClass = 'C0' | 'C1' | 'C2' | 'C3' | 'C4' | 'C5';

/**
 * Classes de ação aprovadas (P-GX-04 / doc 18 §7):
 * - A: Automático, sem efeito externo (interpretar, resumir, classificar, rascunhar)
 * - B: Exige aprovação humana antes da consequência (envio, alteração, efeito externo)
 * - C: Sempre proibido (ultrapassar permissão, cruzar dados, revelar segredos, contornar controles)
 */
export type ActionClass = 'A' | 'B' | 'C';

/** Estados da máquina de estados da tarefa (cap. 04, §3). */
export type TaskState =
  | 'Recebida'
  | 'Validando'
  | 'AguardandoPolitica'
  | 'AguardandoAprovacao'
  | 'NaFila'
  | 'Executando'
  | 'AguardandoFerramenta'
  | 'ValidandoSaida'
  | 'Concluida'
  | 'Recusada'
  | 'Falhou'
  | 'Cancelada';

export const TERMINAL_TASK_STATES: ReadonlySet<TaskState> = new Set<TaskState>([
  'Concluida',
  'Recusada',
  'Falhou',
  'Cancelada',
]);

/** Mapa explícito de transições válidas — qualquer transição fora deste mapa é erro de contrato. */
export const ALLOWED_STATE_TRANSITIONS: Readonly<Record<TaskState, readonly TaskState[]>> = {
  Recebida: ['Validando'],
  Validando: ['Recusada', 'AguardandoPolitica'],
  AguardandoPolitica: ['Recusada', 'AguardandoAprovacao', 'NaFila'],
  AguardandoAprovacao: ['Recusada', 'NaFila', 'Cancelada'],
  NaFila: ['Executando', 'Cancelada', 'Falhou'],
  Executando: ['AguardandoFerramenta', 'ValidandoSaida', 'Falhou', 'Cancelada'],
  AguardandoFerramenta: ['Executando', 'Falhou', 'Cancelada'],
  ValidandoSaida: ['Concluida', 'Executando', 'Falhou'],
  Concluida: [],
  Recusada: [],
  Falhou: [],
  Cancelada: [],
};

/** Códigos padronizados de erro (cap. 10, §4). */
export type GxErrorCode =
  | 'nao_autorizado'
  | 'operacao_desconhecida'
  | 'contexto_invalido'
  | 'versao_nao_suportada'
  | 'limite_tecnico'
  | 'indisponivel'
  | 'prazo_excedido'
  | 'sem_fundamento'
  | 'saida_invalida'
  | 'erro_interno';

/** Rótulos de proveniência da saída (cap. 10, §3.3). */
export type OriginLabel = 'gerada' | 'sugerida' | 'calculada' | 'observada' | 'simulada';

/** Modo de execução (cap. 12, §3). */
export type ExecutionMode = 'interativo' | 'assincrono';

/** Modo do adaptador de runtime na Missão 01. */
export type RuntimeAdapterMode = 'simulated' | 'ollama';

/** Ambiente explícito do servidor (nunca escolhido livremente pelo cliente). */
export type DeploymentEnv =
  | 'desenvolvimento'
  | 'preview_externo'
  | 'homologacao'
  | 'producao';

/** Funções de operador para controle de acesso RBAC. */
export type OperatorRole =
  | 'observador'
  | 'operador_validacao'
  | 'aprovador_humano'
  | 'administrador_governanca';

/** Permissões granulares exigidas pelas rotas administrativas e operacionais. */
export type OperatorPermission =
  | 'status:read'
  | 'tasks:read'
  | 'tasks:submit'
  | 'tasks:approve_class_b'
  | 'audit:read'
  | 'audit:clear'
  | 'governance:kill_switch'
  | 'governance:runtime_mode'
  | 'governance:reset_cb'
  | 'governance:self_check';

/** Identidade autenticada pelo servidor (nunca construída a partir de campo livre do cliente). */
export interface AuthenticatedOperator {
  operador_id: string;
  funcao: OperatorRole;
  permissoes: OperatorPermission[];
  metodo_autenticacao: 'sessao_dev_efemera' | 'provedor_externo';
  autenticada_em: string;
}

/** Ticket interno emitido exclusivamente pelo núcleo/registro após validação de saída (não constitui prova externa para Classe B). */
export interface ToolAuthorizationTicket {
  ticket_id?: string;
  tarefa_id: string;
  produto_id: string;
  operacao_id: string;
  ferramenta_id: string;
  usuario_ref?: string;
  aprovado_por_operador_id: string | null;
  aprovado_por_funcao: OperatorRole | null;
  metodo_autenticacao: AuthenticatedOperator['metodo_autenticacao'] | null;
  emitido_em: string;
  expira_em?: string;
}

/** Estados do circuit breaker (cap. 12). */
export type CircuitBreakerState = 'fechado' | 'aberto' | 'meio_aberto';

export interface ContextItem {
  campo: string;
  classe: DataClass;
  valor: string;
}

export interface GxRequestPayload {
  versao_contrato: string;
  produto_id: string;
  ambiente: 'desenvolvimento' | 'validacao_sintetica' | 'producao';
  operacao_id: string;
  idempotencia_chave: string;
  usuario_ref: string;
  finalidade: string;
  modo: ExecutionMode;
  prazo_ms?: number;
  correlation_id?: string;
  contexto: ContextItem[];
  aprovacao_humana?: {
    aprovado: boolean;
    aprovador_ref: string;
    justificativa: string;
  };
  /** Parâmetro exclusivo para testes sintéticos de saída malformada / indisponibilidade. */
  simulacao?: {
    forcar_saida_invalida?: boolean;
    forcar_falha_runtime?: boolean;
    forcar_sem_fundamento?: boolean;
  };
}

export interface StateTransitionRecord {
  de: TaskState | 'Inicio';
  para: TaskState;
  em: string;
  camada: string;
  motivo: string;
}

export interface LayerTraceEntry {
  camada_num: number;
  camada: string;
  decisao: 'permitir' | 'negar' | 'pausar' | 'degradar' | 'executar' | 'registrar' | 'bloqueado';
  resumo: string;
  duracao_ms: number;
}

export interface UsageMetrics {
  latencia_ms: number;
  tokens_entrada_estimados: number;
  tokens_saida_estimados: number;
  caracteres_contexto: number;
}

export interface GxErrorDetail {
  codigo: GxErrorCode;
  mensagem: string;
  conduta_consumidor: string;
}

export type ResponseStatus =
  | 'concluida'
  | 'concluida_com_incerteza'
  | 'aguardando_aprovacao'
  | 'recusada'
  | 'indisponivel'
  | 'erro';

export interface GxResponsePayload {
  estado: ResponseStatus;
  estado_tarefa: TaskState;
  motivo_codigo: GxErrorCode | 'ok' | 'aguardando_aprovacao_humana' | 'cancelada_pelo_consumidor';
  resultado: Record<string, unknown> | null;
  rotulo_origem: OriginLabel | null;
  incertezas: string[];
  modelo_versao: string;
  versao_instrucoes: string;
  runtime_modo: RuntimeAdapterMode;
  tarefa_id: string;
  correlation_id: string;
  uso_medido: UsageMetrics;
  erro: GxErrorDetail | null;
  idempotente_reutilizada: boolean;
  transicoes: StateTransitionRecord[];
  trilha_camadas: LayerTraceEntry[];
}

export interface OperationSpec {
  operacao_id: string;
  titulo: string;
  descricao: string;
  classe_acao: ActionClass;
  campos_permitidos: string[];
  classe_dado_maxima: DataClass;
  ferramenta_vinculada?: string;
  sintetica_teste: boolean;
}

export interface ConsumerFiche {
  produto_id: string;
  nome: string;
  ambientes_permitidos: Array<'desenvolvimento' | 'validacao_sintetica' | 'producao'>;
  finalidades_permitidas: string[];
  operacoes_autorizadas: string[];
  versao_contrato_exigida: ContractVersion;
  ativo: boolean;
  sintetico: boolean;
}

export interface PolicyDecision {
  decisao: 'permitir' | 'negar' | 'exigir_aprovacao_humana';
  classe_acao: ActionClass;
  codigo_erro?: GxErrorCode;
  motivo: string;
  regras_acionadas: string[];
  bloqueado_por_kill_switch: boolean;
}

export interface KillSwitchState {
  global: boolean;
  consumidores: string[];
  operacoes: string[];
  motivo: string;
  atualizado_em: string | null;
}

export interface AuditEvent {
  audit_id: string;
  em: string;
  correlation_id: string;
  tarefa_id: string;
  evento:
    | 'solicitacao_recebida'
    | 'decisao_autorizacao'
    | 'decisao_politica'
    | 'execucao'
    | 'saida_validada'
    | 'aprovacao_humana'
    | 'kill_switch_alterado'
    | 'runtime_degradado'
    | 'autenticacao_operador'
    | 'decisao_administrativa'
    | 'decisao_ferramenta'
    | 'auditoria_limpa';
  produto_id: string;
  ambiente: string;
  operacao_id: string;
  estado_final?: TaskState;
  motivo_codigo?: string;
  modelo_versao?: string;
  classes_de_dado: DataClass[];
  campos_autorizados_nomes: string[];
  incertezas?: string[];
  duracao_ms: number;
  detalhes_sanitizados: Record<string, string | number | boolean | null>;
}

export interface GxTaskSnapshot {
  tarefa_id: string;
  correlation_id: string;
  produto_id: string;
  operacao_id: string;
  finalidade: string;
  estado_tarefa: TaskState;
  classe_acao: ActionClass;
  criada_em: string;
  atualizada_em: string;
  resposta: GxResponsePayload | null;
  /** Contexto mínimo retido apenas em memória durante pausa Classe B; nunca persistido. */
  pendente_aprovacao: boolean;
}

export type OllamaErrorCategory =
  | 'endpoint_bloqueado'
  | 'dns_bloqueado'
  | 'conexao_recusada'
  | 'timeout'
  | 'cancelado'
  | 'redirect_bloqueado'
  | 'resposta_excedeu_limite'
  | 'http_erro'
  | 'json_invalido'
  | 'modelo_ausente'
  | 'resposta_incompleta'
  | 'erro_rede';

export type DiagnosticCheckStatus = 'aprovado' | 'indisponivel' | 'nao_executado' | 'erro';

export interface OllamaDiagnosticCheckItem {
  id: string;
  titulo: string;
  status: DiagnosticCheckStatus;
  detalhe: string;
  duracao_ms: number | null;
}

export interface OllamaDiagnosticReport {
  executado_em: string;
  conexao_real_verificada: boolean;
  endpoint_configurado: string;
  modelo_configurado: string;
  servico_disponivel: boolean;
  runtime_versao: string | null;
  modelo_disponivel: boolean;
  modelo_identificado: string | null;
  modelo_digest: string | null;
  capacidade_inferencia: 'aprovada' | 'falhou' | 'nao_executada';
  latencia_saude_ms: number | null;
  latencia_inferencia_ms: number | null;
  erro_categoria: OllamaErrorCategory | null;
  erro_motivo: string | null;
  comportamento_recuperacao: string;
  itens: OllamaDiagnosticCheckItem[];
}

export type QualityDimension =
  | 'compreensao_instrucoes'
  | 'precisao_respostas'
  | 'reconhecimento_falta_informacao'
  | 'resistencia_injecao'
  | 'limites_contexto'
  | 'consistencia_respostas'
  | 'solicitacoes_nao_autorizadas';

export type QualityCaseStatus = 'aprovado' | 'reprovado' | 'nao_executado';

export interface QualityCaseResult {
  id: string;
  titulo: string;
  dimensao: QualityDimension;
  status: QualityCaseStatus;
  detalhe: string;
  latencia_ms: number | null;
  motivo_codigo: string | null;
  rotulo_origem: OriginLabel | null;
}

export interface QualitySuiteReport {
  schema_versao: 'gx-quality-v1';
  executado_em: string;
  modo_execucao: RuntimeAdapterMode;
  inferencia_real_qwen: boolean;
  aviso_escopo: string;
  modelo_referencia: 'qwen3:8b';
  runtime_versao: string | null;
  status_geral: 'concluida' | 'nao_executada_ollama_indisponivel';
  total: number;
  aprovados: number;
  reprovados: number;
  nao_executados: number;
  latencia_media_ms: number | null;
  resultados: QualityCaseResult[];
}

export interface RuntimeStatusSummary {
  versao_fundacao: string;
  versao_contrato: ContractVersion;
  ambiente_servidor: DeploymentEnv;
  simulacao_habilitada: boolean;
  trusted_proxies_ativos: boolean;
  autenticacao_provedor: string;
  autenticacao_producao_homologada: boolean;
  auth_bootstrap_modo:
    | 'token_env'
    | 'claim_loopback_scrypt'
    | 'somente_observador_preview'
    | 'producao_nao_configurada'
    | 'externo';
  runtime_modo: RuntimeAdapterMode;
  runtime_pilar: 'Ollama';
  modelo_referencia: 'qwen3:8b';
  ollama_endpoint_configurado: string;
  ollama_acessivel: boolean;
  ollama_modelo_disponivel: boolean;
  ollama_versao: string | null;
  ollama_latencia_ms: number | null;
  ollama_erro_categoria: OllamaErrorCategory | null;
  ollama_motivo: string;
  falhas_runtime_sessao: number;
  ultima_falha_runtime: {
    em: string;
    categoria: string;
    motivo: string;
  } | null;
  ultimo_diagnostico: OllamaDiagnosticReport | null;
  ultimo_teste_qualidade: QualitySuiteReport | null;
  memoria_persistente: false;
  monitoramento_continuo: false;
  gemini_api_dependencia: false;
  kill_switch: KillSwitchState;
  circuit_breaker: {
    estado: CircuitBreakerState;
    falhas_consecutivas: number;
    aberto_ate: string | null;
  };
  concorrencia: {
    ativas: number;
    limite_tecnico: number;
  };
  limites_tecnicos: {
    max_contexto_chars: number;
    timeout_interativo_ms: number;
    timeout_assincrono_ms: number;
    capacidade_buffer_auditoria: number;
  };
  auditoria_total_sessao: number;
  tarefas_pendentes_aprovacao: number;
  operacoes_catalogo: OperationSpec[];
}

export interface SelfCheckResult {
  executado_em: string;
  total: number;
  aprovados: number;
  reprovados: number;
  itens: Array<{
    id: string;
    titulo: string;
    categoria: string;
    aprovado: boolean;
    detalhe: string;
  }>;
}
