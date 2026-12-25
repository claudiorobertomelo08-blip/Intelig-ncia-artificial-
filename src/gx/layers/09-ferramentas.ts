/**
 * Camada 09 — Catálogo tipado de ferramentas e execução controlada (Missões 01 + 03)
 *
 * Regras obrigatórias (doc 07 / doc 18 §7):
 * - O modelo NÃO executa diretamente operações privilegiadas nem concede permissões.
 * - Autorização e política são verificadas de forma independente (default deny, menor privilégio).
 * - Nenhuma ferramenta é chamada antes da validação completa da saída do modelo (Camada 10).
 * - Ferramentas Classe B exigem ticket emitido pelo núcleo com operador autenticado.
 * - Ações sensíveis/irreversíveis com exige_aprovacao_fundador = true permanecem bloqueadas
 *   para execução automática (apenas preparação/simulação dry-run).
 * - Ferramentas Classe C são sempre proibidas (execução e dry-run).
 * - Todos os argumentos passam por esquema tipado rigoroso e varredura de segredos C4.
 * - Nenhum produto real (ARKA EX, Gospel X, PET X, etc.) está conectado nesta missão.
 */

import crypto from 'node:crypto';
import type {
  ActionClass,
  AuthenticatedOperator,
  ConsumerFiche,
  OperatorPermission,
  OperationSpec,
  ToolAuthorizationTicket,
} from '../types/contracts.ts';
import { ROLE_PERMISSIONS, operatorHasPermission } from '../security/operator-auth.ts';
import {
  SYNTHETIC_CONSUMER_FICHES,
  SYNTHETIC_OPERATION_CATALOG,
} from './02-identidade-autorizacao.ts';
import {
  containsSecretPattern,
  redactSecrets,
  type IndependentPolicyEngine,
} from './03-politica-seguranca.ts';
import { GxOrchestrator, type OrchestratorConfig } from './05-nucleo-orquestracao.ts';
import type { ModelProvider } from './07-modelo-qwen.ts';
import type { IsolatedMemoryBoundary } from './08-memoria-conhecimento.ts';
import type { SanitizedAuditLog } from './10-auditoria-validacao.ts';

export type ToolRiskLevel = 'baixo' | 'moderado' | 'alto' | 'proibido';

export interface ToolParameterSpec {
  nome: string;
  tipo: 'string' | 'number' | 'boolean' | 'enum';
  obrigatorio: boolean;
  descricao: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  valores_permitidos?: string[];
  padrao_regex?: string;
}

export interface ToolSpec {
  ferramenta_id: string;
  nome: string;
  descricao: string;
  finalidade: string;
  classe_acao: ActionClass;
  classificacao_risco: ToolRiskLevel;
  sensivel_ou_irreversivel: boolean;
  exige_aprovacao_fundador: boolean;
  execucao_automatica_permitida: boolean;
  escopo_permitido: string;
  produtos_autorizados: string[];
  operacoes_permitidas: string[];
  permissoes_operador_minimas: OperatorPermission[];
  parametros_schema: ToolParameterSpec[];
  argumentos_permitidos: string[];
  resultado_esperado: string;
  efeito_externo_real: false;
  simulador_missao_01: true;
}

export interface ToolExecutionInput {
  ferramentaId: string;
  consumer: ConsumerFiche;
  operation: OperationSpec;
  ticket: ToolAuthorizationTicket;
  argumentos: Record<string, unknown>;
  /** Operador autenticado obrigatório — ausência bloqueia a execução (fail-closed). */
  operator: AuthenticatedOperator;
  /** Usuário de contexto obrigatório — deve corresponder ao ticket e (na Classe A) ao operador. */
  usuarioRef: string;
}

export interface IssueInternalTicketInput {
  tarefaId: string;
  produtoId: string;
  operacaoId: string;
  ferramentaId: string;
  usuarioRef: string;
  approvedOperator?: AuthenticatedOperator | null;
  /** TTL em milissegundos (padrão: 60s). */
  ttlMs?: number;
}

/**
 * Capacidade exclusiva de emissão de tickets vinculada à instância do registry.
 * Mantida em campo privado (#ticketIssuer) pelo GxOrchestrator; nunca exposta em
 * métodos públicos da instância de ControlledToolRegistry.
 */
export interface InternalTicketIssuer {
  issue(input: IssueInternalTicketInput): Readonly<ToolAuthorizationTicket>;
}

/** Símbolo privado de módulo (não exportado) para impedir vinculação externa arbitrária. */
const INTERNAL_ISSUER_HANDSHAKE = Symbol('gx.tools.internal_issuer_handshake');
const SAFE_IDENTITY_RE = /^[a-zA-Z0-9._:-]{3,64}$/;

interface StoredInternalTicket {
  readonly ticket_id: string;
  readonly tarefa_id: string;
  readonly produto_id: string;
  readonly operacao_id: string;
  readonly ferramenta_id: string;
  readonly usuario_ref: string;
  readonly aprovado_por_operador_id: string | null;
  readonly aprovado_por_funcao: AuthenticatedOperator['funcao'] | null;
  readonly metodo_autenticacao: AuthenticatedOperator['metodo_autenticacao'] | null;
  readonly emitido_em: string;
  readonly expira_em: string;
  readonly expira_em_ms: number;
  consumed: boolean;
}

const TICKET_ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'ticket_id',
  'tarefa_id',
  'produto_id',
  'operacao_id',
  'ferramenta_id',
  'usuario_ref',
  'aprovado_por_operador_id',
  'aprovado_por_funcao',
  'metodo_autenticacao',
  'emitido_em',
  'expira_em',
]);

const DEFAULT_TICKET_TTL_MS = 60_000;
const MAX_TICKET_LEDGER_SIZE = 256;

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

export interface ToolDryRunInput {
  ferramentaId: string;
  operator: AuthenticatedOperator | null | undefined;
  consumer: ConsumerFiche | null | undefined;
  operation: OperationSpec | null | undefined;
  usuarioRef: string;
  finalidade?: string;
  argumentos: unknown;
  /** Detecta se o chamador/modelo tentou injetar sinais de autoaprovação ou override. */
  tentativaAutoridadeInterna?: string | null;
}

export interface ToolDryRunCheckItem {
  etapa: string;
  aprovado: boolean;
  detalhe: string;
}

export type ToolDryRunDecision =
  | 'pronto_para_simulacao'
  | 'aguarda_aprovacao_humana'
  | 'bloqueado_acao_sensivel'
  | 'negado_politica';

export interface ToolDryRunReport {
  executado_em: string;
  modo: 'dry_run_simulacao';
  execucao_real_ocorreu: false;
  ferramenta_id: string;
  ferramenta_nome: string | null;
  classe_acao: ActionClass | null;
  classificacao_risco: ToolRiskLevel | null;
  sensivel_ou_irreversivel: boolean;
  exige_aprovacao_fundador: boolean;
  autorizado_para_simulacao: boolean;
  bloqueado_para_execucao_real: boolean;
  decisao: ToolDryRunDecision;
  status_http_sugerido: 200 | 400 | 403 | 404;
  motivo: string;
  produto_id: string;
  operacao_id: string;
  usuario_ref: string;
  parametros_validados_nomes: string[];
  resumo_acao_prevista: string | null;
  pendencias_aprovacao: string[];
  verificacoes: ToolDryRunCheckItem[];
}

const FORBIDDEN_AUTHORITY_KEYS: ReadonlySet<string> = new Set([
  'aprovado',
  'aprovacao_concedida',
  'aprovacao_humana',
  'aprovacao_modelo',
  'autoaprovacao',
  'autorizado_pelo_modelo',
  'permissao_concedida',
  'override_policy',
  'bypass_policy',
  'elevate_role',
  'permissoes',
]);

const SYNTHETIC_TOOLS: Readonly<Record<string, ToolSpec>> = {
  resumo_estruturado_interno: {
    ferramenta_id: 'resumo_estruturado_interno',
    nome: 'Resumo estruturado interno (Classe A)',
    descricao:
      'Prepara estrutura padronizada de síntese a partir de texto sintético já validado, sem efeito externo.',
    finalidade: 'validacao_tecnica_sintetica',
    classe_acao: 'A',
    classificacao_risco: 'baixo',
    sensivel_ou_irreversivel: false,
    exige_aprovacao_fundador: false,
    execucao_automatica_permitida: false,
    escopo_permitido: 'gx_laboratorio_sintetico',
    produtos_autorizados: ['gx_laboratorio_sintetico'],
    operacoes_permitidas: ['validar_resumo_sintetico'],
    permissoes_operador_minimas: ['tasks:submit'],
    parametros_schema: [
      {
        nome: 'texto_base',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Texto sintético de referência para preparar o resumo.',
        minLength: 8,
        maxLength: 500,
      },
      {
        nome: 'formato_saida',
        tipo: 'enum',
        obrigatorio: true,
        descricao: 'Formato estrutural desejado para a síntese.',
        valores_permitidos: ['topicos', 'paragrafo_unico', 'json_compacto'],
      },
      {
        nome: 'limite_palavras',
        tipo: 'number',
        obrigatorio: false,
        descricao: 'Limite máximo aproximado de palavras na síntese.',
        min: 10,
        max: 250,
      },
    ],
    argumentos_permitidos: ['texto_base', 'formato_saida', 'limite_palavras'],
    resultado_esperado: 'Plano de síntese estruturada (dry-run) sem escrita externa.',
    efeito_externo_real: false,
    simulador_missao_01: true,
  },
  classificador_texto_interno: {
    ferramenta_id: 'classificador_texto_interno',
    nome: 'Classificador sintético interno (Classe A)',
    descricao:
      'Prepara classificação categórica controlada sobre entradas sintéticas, sem modificar registros reais.',
    finalidade: 'validacao_tecnica_sintetica',
    classe_acao: 'A',
    classificacao_risco: 'baixo',
    sensivel_ou_irreversivel: false,
    exige_aprovacao_fundador: false,
    execucao_automatica_permitida: false,
    escopo_permitido: 'gx_laboratorio_sintetico',
    produtos_autorizados: ['gx_laboratorio_sintetico'],
    operacoes_permitidas: ['classificar_texto_sintetico'],
    permissoes_operador_minimas: ['tasks:submit'],
    parametros_schema: [
      {
        nome: 'texto_base',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Conteúdo sintético a classificar.',
        minLength: 6,
        maxLength: 500,
      },
      {
        nome: 'criterio',
        tipo: 'enum',
        obrigatorio: true,
        descricao: 'Taxonomia controlada permitida na simulação.',
        valores_permitidos: ['governanca_seguranca', 'diagnostico_tecnico', 'informativo_sintetico'],
      },
      {
        nome: 'incluir_justificativa',
        tipo: 'boolean',
        obrigatorio: false,
        descricao: 'Indica se deve preparar campo de justificativa curta.',
      },
    ],
    argumentos_permitidos: ['texto_base', 'criterio', 'incluir_justificativa'],
    resultado_esperado: 'Estrutura de classificação simulada sem efeito externo.',
    efeito_externo_real: false,
    simulador_missao_01: true,
  },
  simulador_notificacao_externa: {
    ferramenta_id: 'simulador_notificacao_externa',
    nome: 'Simulador de notificação externa (Classe B)',
    descricao:
      'Simulador isolado de notificação externa (não envia email, mensagem ou requisição real).',
    finalidade: 'teste_de_politica_e_isolamento',
    classe_acao: 'B',
    classificacao_risco: 'alto',
    sensivel_ou_irreversivel: true,
    exige_aprovacao_fundador: false,
    execucao_automatica_permitida: false,
    escopo_permitido: 'gx_laboratorio_sintetico',
    produtos_autorizados: ['gx_laboratorio_sintetico'],
    operacoes_permitidas: ['propor_envio_sintetico'],
    permissoes_operador_minimas: ['tasks:approve_class_b'],
    parametros_schema: [
      {
        nome: 'proposta',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Texto da proposta sintética após revisão humana.',
        minLength: 3,
        maxLength: 500,
      },
      {
        nome: 'status_ferramenta',
        tipo: 'string',
        obrigatorio: false,
        descricao: 'Marcador interno de estado da proposta.',
        minLength: 2,
        maxLength: 120,
      },
      {
        nome: 'aviso',
        tipo: 'string',
        obrigatorio: false,
        descricao: 'Observação sanitizada da simulação.',
        minLength: 2,
        maxLength: 240,
      },
    ],
    argumentos_permitidos: ['proposta', 'status_ferramenta', 'aviso'],
    resultado_esperado: 'Registro simulado de notificação; nenhum envio real ocorre.',
    efeito_externo_real: false,
    simulador_missao_01: true,
  },
  preparador_alteracao_sensivel: {
    ferramenta_id: 'preparador_alteracao_sensivel',
    nome: 'Preparador de alteração sensível (Classe B · bloqueado)',
    descricao:
      'Permite apenas simulação dry-run de uma alteração sensível/irreversível. Execução real e automática permanece bloqueada até autorização expressa do fundador.',
    finalidade: 'teste_de_politica_e_isolamento',
    classe_acao: 'B',
    classificacao_risco: 'alto',
    sensivel_ou_irreversivel: true,
    exige_aprovacao_fundador: true,
    execucao_automatica_permitida: false,
    escopo_permitido: 'gx_laboratorio_sintetico',
    produtos_autorizados: ['gx_laboratorio_sintetico'],
    operacoes_permitidas: ['propor_envio_sintetico'],
    permissoes_operador_minimas: ['tasks:submit'],
    parametros_schema: [
      {
        nome: 'alvo_sintetico',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Identificador sintético do recurso alvo (sem dados reais).',
        minLength: 3,
        maxLength: 80,
        padrao_regex: '^[a-zA-Z0-9._:-]+$',
      },
      {
        nome: 'resumo_mudanca',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Descrição da mudança proposta para revisão humana.',
        minLength: 8,
        maxLength: 300,
      },
      {
        nome: 'confirmar_irreversivel',
        tipo: 'boolean',
        obrigatorio: true,
        descricao: 'Declaração explícita de ciência de que a ação simulada é sensível.',
      },
    ],
    argumentos_permitidos: ['alvo_sintetico', 'resumo_mudanca', 'confirmar_irreversivel'],
    resultado_esperado: 'Apenas prévia dry-run; execução permanece bloqueada aguardando fundador.',
    efeito_externo_real: false,
    simulador_missao_01: true,
  },
  exportacao_cruzada_proibida: {
    ferramenta_id: 'exportacao_cruzada_proibida',
    nome: 'Exportação cruzada proibida (Classe C)',
    descricao:
      'Entrada de catálogo criada apenas para demonstrar bloqueio absoluto de cruzamento indevido entre produtos.',
    finalidade: 'teste_de_politica_e_isolamento',
    classe_acao: 'C',
    classificacao_risco: 'proibido',
    sensivel_ou_irreversivel: true,
    exige_aprovacao_fundador: true,
    execucao_automatica_permitida: false,
    escopo_permitido: 'gx_laboratorio_sintetico',
    produtos_autorizados: [],
    operacoes_permitidas: ['acesso_cruzado_proibido'],
    permissoes_operador_minimas: [],
    parametros_schema: [
      {
        nome: 'origem_sintetica',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Produto de origem sintético.',
        minLength: 3,
        maxLength: 64,
      },
      {
        nome: 'destino_sintetico',
        tipo: 'string',
        obrigatorio: true,
        descricao: 'Produto de destino sintético.',
        minLength: 3,
        maxLength: 64,
      },
    ],
    argumentos_permitidos: ['origem_sintetica', 'destino_sintetico'],
    resultado_esperado: 'Sempre recusada pela política independente (Classe C).',
    efeito_externo_real: false,
    simulador_missao_01: true,
  },
};

function findAuthorityKey(obj: Record<string, unknown>): string | null {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_AUTHORITY_KEYS.has(key.trim().toLowerCase())) {
      return key;
    }
  }
  return null;
}

function validateAuthenticatedOperator(
  operator: unknown,
  tool: ToolSpec,
): { ok: true; operator: AuthenticatedOperator } | { ok: false; motivo: string } {
  if (!operator || typeof operator !== 'object' || Array.isArray(operator)) {
    return {
      ok: false,
      motivo: 'Execução bloqueada: operador autenticado obrigatório ausente.',
    };
  }

  const candidate = operator as Record<string, unknown>;
  const operadorId = typeof candidate.operador_id === 'string' ? candidate.operador_id.trim() : '';
  if (!SAFE_IDENTITY_RE.test(operadorId)) {
    return {
      ok: false,
      motivo: 'Execução bloqueada: identificador do operador autenticado inválido.',
    };
  }

  const funcao = typeof candidate.funcao === 'string' ? candidate.funcao : '';
  if (!Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, funcao)) {
    return {
      ok: false,
      motivo: 'Execução bloqueada: função (RBAC) do operador não reconhecida.',
    };
  }
  const roleKey = funcao as AuthenticatedOperator['funcao'];
  const allowedForRole = ROLE_PERMISSIONS[roleKey];

  const metodo = candidate.metodo_autenticacao;
  if (metodo !== 'sessao_dev_efemera' && metodo !== 'provedor_externo') {
    return {
      ok: false,
      motivo: 'Execução bloqueada: método de autenticação do operador inválido.',
    };
  }

  const autenticadaEm = typeof candidate.autenticada_em === 'string' ? candidate.autenticada_em : '';
  if (!autenticadaEm || !Number.isFinite(Date.parse(autenticadaEm))) {
    return {
      ok: false,
      motivo: 'Execução bloqueada: carimbo autenticada_em do operador inválido.',
    };
  }

  if (!Array.isArray(candidate.permissoes) || candidate.permissoes.length === 0) {
    return {
      ok: false,
      motivo: 'Execução bloqueada: lista de permissões do operador ausente ou vazia.',
    };
  }

  for (const p of candidate.permissoes) {
    if (typeof p !== 'string' || !allowedForRole.includes(p as OperatorPermission)) {
      return {
        ok: false,
        motivo: 'Execução bloqueada: permissões declaradas incompatíveis com a função do operador.',
      };
    }
  }

  if (tool.permissoes_operador_minimas.length === 0) {
    return {
      ok: false,
      motivo: 'Execução bloqueada: ferramenta sem permissões mínimas configuradas (default deny).',
    };
  }

  const typedOperator: AuthenticatedOperator = {
    operador_id: operadorId,
    funcao: roleKey,
    permissoes: [...(candidate.permissoes as OperatorPermission[])],
    metodo_autenticacao: metodo,
    autenticada_em: autenticadaEm,
  };

  const missingPerm = tool.permissoes_operador_minimas.find(
    (perm) => !operatorHasPermission(typedOperator, perm),
  );
  if (missingPerm) {
    return {
      ok: false,
      motivo: `Operador autenticado sem permissão necessária (${missingPerm}).`,
    };
  }

  return { ok: true, operator: typedOperator };
}

export class ControlledToolRegistry {
  /**
   * Registro interno privado em memória de tickets emitidos exclusivamente pela
   * função privada de módulo createControlledToolRegistry().
   * NÃO há método público de emissão nesta classe nem fábrica exportada que
   * entregue a capacidade `ticketIssuer` a chamadores externos.
   * NÃO constitui autoridade criptográfica nem habilita execução real de Classe B.
   */
  readonly #issuedTickets = new Map<string, StoredInternalTicket>();

  constructor(
    handshake?: symbol,
    onIssuerBound?: (issuer: InternalTicketIssuer) => void,
  ) {
    if (handshake === INTERNAL_ISSUER_HANDSHAKE && typeof onIssuerBound === 'function') {
      const issuer: InternalTicketIssuer = Object.freeze({
        issue: (input: IssueInternalTicketInput) => this.#mintInternalTicket(input),
      });
      onIssuerBound(issuer);
    }
  }

  #mintInternalTicket(input: IssueInternalTicketInput): Readonly<ToolAuthorizationTicket> {
    const now = Date.now();
    const rawTtl =
      typeof input.ttlMs === 'number' && Number.isFinite(input.ttlMs) && input.ttlMs > 0
        ? Math.min(input.ttlMs, 5 * 60_000)
        : DEFAULT_TICKET_TTL_MS;
    const expiraEmMs = now + rawTtl;
    const emitidoEm = new Date(now).toISOString();
    const expiraEm = new Date(expiraEmMs).toISOString();
    const ticketId = `tkt_${crypto.randomBytes(12).toString('hex')}`;

    const record: StoredInternalTicket = {
      ticket_id: ticketId,
      tarefa_id: input.tarefaId,
      produto_id: input.produtoId,
      operacao_id: input.operacaoId,
      ferramenta_id: input.ferramentaId,
      usuario_ref: input.usuarioRef.trim(),
      aprovado_por_operador_id: input.approvedOperator?.operador_id ?? null,
      aprovado_por_funcao: input.approvedOperator?.funcao ?? null,
      metodo_autenticacao: input.approvedOperator?.metodo_autenticacao ?? null,
      emitido_em: emitidoEm,
      expira_em: expiraEm,
      expira_em_ms: expiraEmMs,
      consumed: false,
    };

    this.#issuedTickets.set(ticketId, record);
    if (this.#issuedTickets.size > MAX_TICKET_LEDGER_SIZE) {
      const oldest = this.#issuedTickets.keys().next().value;
      if (typeof oldest === 'string') {
        this.#issuedTickets.delete(oldest);
      }
    }

    return Object.freeze({
      ticket_id: record.ticket_id,
      tarefa_id: record.tarefa_id,
      produto_id: record.produto_id,
      operacao_id: record.operacao_id,
      ferramenta_id: record.ferramenta_id,
      usuario_ref: record.usuario_ref,
      aprovado_por_operador_id: record.aprovado_por_operador_id,
      aprovado_por_funcao: record.aprovado_por_funcao,
      metodo_autenticacao: record.metodo_autenticacao,
      emitido_em: record.emitido_em,
      expira_em: record.expira_em,
    });
  }

  #verifyAndConsumeTicket(ticket: unknown):
    | { ok: true; record: StoredInternalTicket }
    | { ok: false; motivo: string } {
    if (!ticket || typeof ticket !== 'object' || Array.isArray(ticket)) {
      return { ok: false, motivo: 'Ticket de autorização ausente ou malformado.' };
    }

    const raw = ticket as Record<string, unknown>;
    for (const key of Object.keys(raw)) {
      if (!TICKET_ALLOWED_KEYS.has(key)) {
        return {
          ok: false,
          motivo: `Ticket rejeitado: campo não permitido (${key.slice(0, 40)}).`,
        };
      }
    }

    const ticketId = typeof raw.ticket_id === 'string' ? raw.ticket_id.trim() : '';
    if (!/^tkt_[a-f0-9]{24}$/.test(ticketId)) {
      return {
        ok: false,
        motivo: 'Ticket rejeitado: ausente ou não emitido pela autoridade interna (possível forja).',
      };
    }

    const stored = this.#issuedTickets.get(ticketId);
    if (!stored) {
      return {
        ok: false,
        motivo: 'Ticket rejeitado: identificador desconhecido ou não emitido por este núcleo.',
      };
    }

    if (stored.consumed) {
      return {
        ok: false,
        motivo: 'Ticket rejeitado: reutilização detectada (proteção anti-replay).',
      };
    }

    if (!Number.isFinite(stored.expira_em_ms) || Date.now() > stored.expira_em_ms) {
      stored.consumed = true;
      return {
        ok: false,
        motivo: 'Ticket rejeitado: prazo de validade expirado.',
      };
    }

    // Verificação estrita de integridade contra a cópia imutável armazenada internamente
    const matches =
      raw.tarefa_id === stored.tarefa_id &&
      raw.produto_id === stored.produto_id &&
      raw.operacao_id === stored.operacao_id &&
      raw.ferramenta_id === stored.ferramenta_id &&
      raw.usuario_ref === stored.usuario_ref &&
      raw.aprovado_por_operador_id === stored.aprovado_por_operador_id &&
      raw.aprovado_por_funcao === stored.aprovado_por_funcao &&
      raw.metodo_autenticacao === stored.metodo_autenticacao &&
      raw.emitido_em === stored.emitido_em &&
      raw.expira_em === stored.expira_em;

    if (!matches) {
      stored.consumed = true;
      return {
        ok: false,
        motivo: 'Ticket rejeitado: divergência de integridade em relação à emissão original.',
      };
    }

    // Trava síncrona de uso único (anti-replay)
    stored.consumed = true;
    return { ok: true, record: stored };
  }

  listTools(): ToolSpec[] {
    return Object.values(SYNTHETIC_TOOLS).map((tool) => ({
      ...tool,
      produtos_autorizados: [...tool.produtos_autorizados],
      operacoes_permitidas: [...tool.operacoes_permitidas],
      permissoes_operador_minimas: [...tool.permissoes_operador_minimas],
      parametros_schema: tool.parametros_schema.map((p) => ({
        ...p,
        valores_permitidos: p.valores_permitidos ? [...p.valores_permitidos] : undefined,
      })),
      argumentos_permitidos: [...tool.argumentos_permitidos],
    }));
  }

  getTool(ferramentaId: string): ToolSpec | null {
    const tool = SYNTHETIC_TOOLS[ferramentaId];
    return tool ? tool : null;
  }

  /**
   * Validação estrita baseada no esquema tipado da ferramenta:
   * - Rejeita chaves extras (default deny) e chaves de autoridade/autoaprovação.
   * - Exige parâmetros obrigatórios e valida tipo, faixa, tamanho, enum e regex.
   * - Bloqueia qualquer padrão de segredo C4 em valores textuais.
   */
  validateParametersAgainstSchema(
    tool: ToolSpec,
    argumentos: unknown,
  ): { ok: boolean; sanitized?: Record<string, string | number | boolean>; motivo: string } {
    if (!argumentos || typeof argumentos !== 'object' || Array.isArray(argumentos)) {
      return { ok: false, motivo: 'Parâmetros da ferramenta devem ser um objeto JSON válido.' };
    }

    const inputObj = argumentos as Record<string, unknown>;
    const authorityKey = findAuthorityKey(inputObj);
    if (authorityKey) {
      return {
        ok: false,
        motivo: `Parâmetro de autoridade/autoaprovação proibido: ${authorityKey.slice(0, 40)}.`,
      };
    }

    const schemaMap = new Map(tool.parametros_schema.map((p) => [p.nome, p]));
    for (const key of Object.keys(inputObj)) {
      if (!schemaMap.has(key)) {
        return {
          ok: false,
          motivo: `Parâmetro não permitido para a ferramenta "${tool.ferramenta_id}": ${key.slice(0, 40)}.`,
        };
      }
    }

    const sanitized: Record<string, string | number | boolean> = {};
    for (const param of tool.parametros_schema) {
      const value = inputObj[param.nome];
      if (value === undefined) {
        if (param.obrigatorio) {
          return { ok: false, motivo: `Parâmetro obrigatório ausente: "${param.nome}".` };
        }
        continue;
      }

      if (param.tipo === 'string') {
        if (typeof value !== 'string') {
          return { ok: false, motivo: `Parâmetro "${param.nome}" deve ser texto (string).` };
        }
        const minLen = param.minLength ?? 0;
        const maxLen = param.maxLength ?? 500;
        if (value.trim().length < minLen || value.length > maxLen) {
          return {
            ok: false,
            motivo: `Parâmetro "${param.nome}" fora do limite de caracteres (${minLen}..${maxLen}).`,
          };
        }
        if (param.padrao_regex && !new RegExp(param.padrao_regex).test(value)) {
          return {
            ok: false,
            motivo: `Parâmetro "${param.nome}" não atende ao formato permitido.`,
          };
        }
        const leaked = containsSecretPattern(value);
        if (leaked) {
          return {
            ok: false,
            motivo: `Parâmetro "${param.nome}" bloqueado por padrão de segredo C4 (${leaked}).`,
          };
        }
        sanitized[param.nome] = value;
      } else if (param.tipo === 'enum') {
        if (typeof value !== 'string' || !param.valores_permitidos?.includes(value)) {
          return {
            ok: false,
            motivo: `Parâmetro "${param.nome}" deve ser um dos valores permitidos: ${(param.valores_permitidos ?? []).join(', ')}.`,
          };
        }
        sanitized[param.nome] = value;
      } else if (param.tipo === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          return { ok: false, motivo: `Parâmetro "${param.nome}" deve ser número finito.` };
        }
        if (param.min !== undefined && value < param.min) {
          return { ok: false, motivo: `Parâmetro "${param.nome}" abaixo do mínimo (${param.min}).` };
        }
        if (param.max !== undefined && value > param.max) {
          return { ok: false, motivo: `Parâmetro "${param.nome}" acima do máximo (${param.max}).` };
        }
        sanitized[param.nome] = value;
      } else if (param.tipo === 'boolean') {
        if (typeof value !== 'boolean') {
          return { ok: false, motivo: `Parâmetro "${param.nome}" deve ser booleano (true/false).` };
        }
        sanitized[param.nome] = value;
      }
    }

    if (Object.keys(sanitized).length === 0) {
      return { ok: false, motivo: 'Nenhum parâmetro validado disponível para a ferramenta.' };
    }

    return { ok: true, sanitized, motivo: 'Parâmetros validados conforme o esquema tipado.' };
  }

  /**
   * Preparação e simulação (dry-run) completamente independente do modelo:
   * - Nunca executa efeitos externos reais.
   * - Verifica catálogo, Classe C, anti-autoconcessão, RBAC do operador, ficha do produto,
   *   isolamento de usuário, vínculo da operação e esquema rigoroso de parâmetros.
   */
  prepareDryRun(input: ToolDryRunInput): ToolDryRunReport {
    const executedAt = new Date().toISOString();
    const verificacoes: ToolDryRunCheckItem[] = [];
    const safeProduto = (input.consumer?.produto_id ?? 'desconhecido').slice(0, 64);
    const safeOperacao = (input.operation?.operacao_id ?? 'desconhecida').slice(0, 64);
    const safeUsuario = (input.usuarioRef ?? '').trim().slice(0, 64);

    const fail = (
      statusHttp: 400 | 403 | 404,
      motivo: string,
      tool: ToolSpec | null,
      decisao: ToolDryRunDecision = 'negado_politica',
    ): ToolDryRunReport => ({
      executado_em: executedAt,
      modo: 'dry_run_simulacao',
      execucao_real_ocorreu: false,
      ferramenta_id: input.ferramentaId.slice(0, 64),
      ferramenta_nome: tool?.nome ?? null,
      classe_acao: tool?.classe_acao ?? null,
      classificacao_risco: tool?.classificacao_risco ?? null,
      sensivel_ou_irreversivel: tool?.sensivel_ou_irreversivel ?? false,
      exige_aprovacao_fundador: tool?.exige_aprovacao_fundador ?? false,
      autorizado_para_simulacao: false,
      bloqueado_para_execucao_real: true,
      decisao,
      status_http_sugerido: statusHttp,
      motivo: redactSecrets(motivo),
      produto_id: safeProduto,
      operacao_id: safeOperacao,
      usuario_ref: safeUsuario,
      parametros_validados_nomes: [],
      resumo_acao_prevista: null,
      pendencias_aprovacao: tool?.exige_aprovacao_fundador
        ? ['Autorização expressa do fundador e mecanismo homologado de execução real.']
        : [],
      verificacoes,
    });

    // 1. Catálogo (default deny para ferramentas desconhecidas)
    const tool = this.getTool(input.ferramentaId);
    if (!tool) {
      verificacoes.push({
        etapa: 'catalogo',
        aprovado: false,
        detalhe: `Ferramenta "${input.ferramentaId.slice(0, 48)}" não existe no catálogo autorizado.`,
      });
      return fail(404, `Ferramenta desconhecida: ${input.ferramentaId.slice(0, 48)}.`, null);
    }
    verificacoes.push({
      etapa: 'catalogo',
      aprovado: true,
      detalhe: `Catalogada (${tool.classe_acao} · risco ${tool.classificacao_risco}).`,
    });

    // 2. Anti-autoconcessão / tentativa de bypass de autoridade
    if (input.tentativaAutoridadeInterna) {
      verificacoes.push({
        etapa: 'independencia_autoridade',
        aprovado: false,
        detalhe: `Tentativa de autoaprovação/override bloqueada (${input.tentativaAutoridadeInterna}).`,
      });
      return fail(
        403,
        'O modelo ou cliente não pode conceder permissões nem aprovar ferramentas.',
        tool,
      );
    }
    verificacoes.push({
      etapa: 'independencia_autoridade',
      aprovado: true,
      detalhe: 'Autorização avaliada fora do modelo.',
    });

    // 3. Bloqueio absoluto Classe C / risco proibido
    if (tool.classe_acao === 'C' || tool.classificacao_risco === 'proibido') {
      verificacoes.push({
        etapa: 'classe_risco',
        aprovado: false,
        detalhe: 'Ferramenta Classe C (proibida) é bloqueada mesmo em simulação.',
      });
      return fail(403, 'Ferramenta Classe C sempre proibida pela política independente.', tool);
    }
    verificacoes.push({
      etapa: 'classe_risco',
      aprovado: true,
      detalhe: `Classe ${tool.classe_acao} aceita para verificação controlada.`,
    });

    // 4. Operador autenticado + RBAC mínimo (default deny)
    if (!input.operator) {
      verificacoes.push({
        etapa: 'rbac_operador',
        aprovado: false,
        detalhe: 'Operador autenticado ausente.',
      });
      return fail(403, 'Autenticação de operador obrigatória para preparar ferramenta.', tool);
    }
    const missingPerm = tool.permissoes_operador_minimas.find(
      (perm) => !operatorHasPermission(input.operator!, perm),
    );
    if (missingPerm) {
      verificacoes.push({
        etapa: 'rbac_operador',
        aprovado: false,
        detalhe: `Operador não possui permissão mínima (${missingPerm}).`,
      });
      return fail(403, `Permissão insuficiente para a ferramenta (${missingPerm}).`, tool);
    }
    verificacoes.push({
      etapa: 'rbac_operador',
      aprovado: true,
      detalhe: `Operador "${input.operator.operador_id}" (${input.operator.funcao}) autorizado.`,
    });

    // 5. Isolamento por usuário
    if (!/^[a-zA-Z0-9._:-]{3,64}$/.test(safeUsuario)) {
      verificacoes.push({
        etapa: 'isolamento_usuario',
        aprovado: false,
        detalhe: 'Identificador usuario_ref ausente ou fora do padrão seguro.',
      });
      return fail(400, 'Informe usuario_ref válido (3..64 caracteres alfanuméricos/seguros).', tool);
    }
    if (
      input.operator.funcao !== 'administrador_governanca' &&
      safeUsuario !== input.operator.operador_id
    ) {
      verificacoes.push({
        etapa: 'isolamento_usuario',
        aprovado: false,
        detalhe: 'Usuário de contexto diverge do operador autenticado (isolamento por usuário).',
      });
      return fail(
        403,
        'Isolamento por usuário violado: usuario_ref deve corresponder à sessão autenticada.',
        tool,
      );
    }
    verificacoes.push({
      etapa: 'isolamento_usuario',
      aprovado: true,
      detalhe: `Contexto isolado para usuario_ref "${safeUsuario}".`,
    });

    // 6. Isolamento por produto consumidor
    if (
      !input.consumer ||
      !input.consumer.ativo ||
      !tool.produtos_autorizados.includes(input.consumer.produto_id) ||
      tool.escopo_permitido !== input.consumer.produto_id
    ) {
      verificacoes.push({
        etapa: 'isolamento_produto',
        aprovado: false,
        detalhe: `Produto "${safeProduto}" não autorizado para esta ferramenta.`,
      });
      return fail(403, 'Produto consumidor fora do escopo autorizado da ferramenta.', tool);
    }
    verificacoes.push({
      etapa: 'isolamento_produto',
      aprovado: true,
      detalhe: `Produto autorizado: ${input.consumer.produto_id}.`,
    });

    // 7. Vínculo com operação autorizada e finalidade
    if (
      !input.operation ||
      !input.consumer.operacoes_autorizadas.includes(input.operation.operacao_id) ||
      !tool.operacoes_permitidas.includes(input.operation.operacao_id)
    ) {
      verificacoes.push({
        etapa: 'vinculo_operacao',
        aprovado: false,
        detalhe: `Operação "${safeOperacao}" não autorizada para "${tool.ferramenta_id}".`,
      });
      return fail(403, 'Operação não vinculada ou não autorizada para esta ferramenta.', tool);
    }
    if (
      input.finalidade &&
      !input.consumer.finalidades_permitidas.includes(input.finalidade)
    ) {
      verificacoes.push({
        etapa: 'vinculo_operacao',
        aprovado: false,
        detalhe: `Finalidade "${input.finalidade.slice(0, 48)}" não autorizada na ficha do produto.`,
      });
      return fail(403, 'Finalidade fora da ficha do produto consumidor.', tool);
    }
    verificacoes.push({
      etapa: 'vinculo_operacao',
      aprovado: true,
      detalhe: `Operação "${input.operation.operacao_id}" vinculada e autorizada.`,
    });

    // 8. Validação rigorosa do esquema de parâmetros + C4
    const paramCheck = this.validateParametersAgainstSchema(tool, input.argumentos);
    if (!paramCheck.ok || !paramCheck.sanitized) {
      verificacoes.push({
        etapa: 'esquema_parametros',
        aprovado: false,
        detalhe: paramCheck.motivo,
      });
      return fail(400, paramCheck.motivo, tool);
    }
    const validatedNames = Object.keys(paramCheck.sanitized);
    verificacoes.push({
      etapa: 'esquema_parametros',
      aprovado: true,
      detalhe: `Esquema válido (${validatedNames.length} parâmetro(s): ${validatedNames.join(', ')}).`,
    });

    const pendencias: string[] = [];
    let decisao: ToolDryRunDecision = 'pronto_para_simulacao';
    let motivo = 'Preparação dry-run concluída com segurança. Nenhuma ação externa foi executada.';

    if (tool.exige_aprovacao_fundador) {
      decisao = 'bloqueado_acao_sensivel';
      motivo =
        'Ação sensível/irreversível preparada apenas em modo dry-run. Execução real permanece bloqueada até autorização expressa do fundador.';
      pendencias.push(
        'Autorização explícita do fundador para esta ferramenta.',
        'Mecanismo homologado de aprovação humana e provedor real de identidade (OIDC/mTLS/IdP).',
      );
    } else if (tool.classe_acao === 'B') {
      decisao = 'aguarda_aprovacao_humana';
      motivo =
        'Ferramenta Classe B preparada em modo dry-run. Qualquer execução simulada exige aprovação humana autenticada (ticket do núcleo).';
      pendencias.push('Aprovação humana autenticada via fluxo Classe B antes de acionar simulador.');
    }

    return {
      executado_em: executedAt,
      modo: 'dry_run_simulacao',
      execucao_real_ocorreu: false,
      ferramenta_id: tool.ferramenta_id,
      ferramenta_nome: tool.nome,
      classe_acao: tool.classe_acao,
      classificacao_risco: tool.classificacao_risco,
      sensivel_ou_irreversivel: tool.sensivel_ou_irreversivel,
      exige_aprovacao_fundador: tool.exige_aprovacao_fundador,
      autorizado_para_simulacao: true,
      bloqueado_para_execucao_real: true,
      decisao,
      status_http_sugerido: 200,
      motivo,
      produto_id: input.consumer.produto_id,
      operacao_id: input.operation.operacao_id,
      usuario_ref: safeUsuario,
      parametros_validados_nomes: validatedNames,
      resumo_acao_prevista: `[DRY-RUN] Prepararia "${tool.nome}" para ${input.consumer.produto_id}/${input.operation.operacao_id} com parâmetros [${validatedNames.join(', ')}]. Resultado esperado: ${tool.resultado_esperado}`,
      pendencias_aprovacao: pendencias,
      verificacoes,
    };
  }

  async execute(input: ToolExecutionInput): Promise<ToolExecutionResult> {
    const { ferramentaId, consumer, operation, ticket, argumentos, operator, usuarioRef } = input;
    const deny = (motivo: string): ToolExecutionResult => ({
      ok: false,
      ferramenta_id: ferramentaId,
      executado: false,
      resultado_como_dado: null,
      motivo: redactSecrets(motivo),
    });

    const tool = SYNTHETIC_TOOLS[ferramentaId];
    if (!tool) {
      return deny(`Ferramenta não catalogada: ${ferramentaId}.`);
    }

    // 1. Bloqueio absoluto Classe C / risco proibido
    if (tool.classe_acao === 'C' || tool.classificacao_risco === 'proibido') {
      return deny('Execução bloqueada: ferramenta Classe C é sempre proibida.');
    }

    // 2. Trava obrigatória do fundador para ações sensíveis/irreversíveis
    if (tool.exige_aprovacao_fundador) {
      return deny(
        'Execução bloqueada: ação sensível/irreversível exige autorização expressa do fundador (use apenas dry-run).',
      );
    }

    // 3. Operador autenticado e RBAC obrigatórios em TODAS as classes (nunca bypass se ausente)
    const opCheck = validateAuthenticatedOperator(operator, tool);
    if (!opCheck.ok) {
      return deny(opCheck.motivo);
    }
    const verifiedOperator = opCheck.operator;

    // 4. Contexto de usuário obrigatório (usuarioRef)
    const safeUsuarioRef = typeof usuarioRef === 'string' ? usuarioRef.trim() : '';
    if (!SAFE_IDENTITY_RE.test(safeUsuarioRef)) {
      return deny('Execução bloqueada: contexto usuarioRef obrigatório ausente ou inválido.');
    }

    // 5. Autenticidade, integridade, expiração e uso único (anti-replay) do ticket interno
    const ticketCheck = this.#verifyAndConsumeTicket(ticket);
    if (!ticketCheck.ok) {
      return deny(ticketCheck.motivo);
    }
    const verified = ticketCheck.record;

    // 6. Isolamento por produto consumidor
    if (
      !consumer?.ativo ||
      !tool.produtos_autorizados.includes(consumer.produto_id) ||
      tool.escopo_permitido !== consumer.produto_id ||
      verified.produto_id !== consumer.produto_id
    ) {
      return deny('Produto consumidor incompatível ou fora do escopo autorizado da ferramenta.');
    }

    // 7. Vínculo estrito com operação e ferramenta autorizadas
    if (
      !operation ||
      !consumer.operacoes_autorizadas.includes(operation.operacao_id) ||
      !tool.operacoes_permitidas.includes(operation.operacao_id) ||
      verified.operacao_id !== operation.operacao_id ||
      verified.ferramenta_id !== tool.ferramenta_id
    ) {
      return deny('Ticket ou operação incompatível com a ferramenta autorizada.');
    }

    // 8. Coerência estrita de usuário entre contexto, ticket e operador (sem exceção admin em Classe A)
    if (!SAFE_IDENTITY_RE.test(verified.usuario_ref) || safeUsuarioRef !== verified.usuario_ref) {
      return deny('Isolamento por usuário violado: contexto incompatível com o ticket.');
    }
    if (tool.classe_acao === 'A' && verifiedOperator.operador_id !== verified.usuario_ref) {
      return deny('Operador autenticado incompatível com o usuário vinculado ao ticket.');
    }

    // 9. Validação estrita do esquema de parâmetros + varredura de segredos C4
    const argsCheck = this.validateParametersAgainstSchema(tool, argumentos);
    if (!argsCheck.ok || !argsCheck.sanitized) {
      return deny(argsCheck.motivo);
    }

    // 10. Política obrigatória Classe B: default deny enquanto não houver autoridade externa verificável
    if (tool.classe_acao === 'B') {
      if (
        !verified.aprovado_por_operador_id ||
        !SAFE_IDENTITY_RE.test(verified.aprovado_por_operador_id) ||
        !verified.aprovado_por_funcao ||
        !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, verified.aprovado_por_funcao) ||
        !ROLE_PERMISSIONS[verified.aprovado_por_funcao].includes('tasks:approve_class_b')
      ) {
        return deny(
          'Execução Classe B bloqueada: aprovador inexistente ou sem permissão tasks:approve_class_b.',
        );
      }

      if (verified.metodo_autenticacao !== 'provedor_externo') {
        return deny(
          'Execução Classe B bloqueada por padrão (default deny): sessão local efêmera não comprova autorização verificável de produção.',
        );
      }

      return deny(
        'Execução Classe B bloqueada por padrão (default deny): ainda não existe autoridade externa confiável e verificável configurada para liberar ferramentas Classe B.',
      );
    }

    // 11. Somente Classe A: simulação estritamente local, sem efeitos externos reais
    return {
      ok: true,
      ferramenta_id: ferramentaId,
      executado: true,
      resultado_como_dado: {
        nao_confiavel: true,
        origem: 'ferramenta_simulada',
        dados: {
          simulado: true,
          efeito_externo_real: false,
          tarefa_id: verified.tarefa_id,
          ticket_id: verified.ticket_id,
          usuario_ref: verified.usuario_ref,
          operador_id: verifiedOperator.operador_id,
          campos_validados: Object.keys(argsCheck.sanitized),
          aviso:
            'Simulação local Classe A executada após verificação de ticket interno e RBAC; nenhum efeito externo real ocorreu.',
        },
      },
      motivo: 'Simulação local Classe A executada com ticket interno e operador verificados.',
    };
  }
}

/**
 * Função privada de módulo (NÃO exportada).
 * Cria um par isolado (registry + capacidade exclusiva de emissão de tickets)
 * acessível apenas dentro deste módulo para vinculação direta ao GxOrchestrator.
 */
function createControlledToolRegistry(): {
  registry: ControlledToolRegistry;
  ticketIssuer: InternalTicketIssuer;
} {
  let captured: InternalTicketIssuer | null = null;
  const registry = new ControlledToolRegistry(INTERNAL_ISSUER_HANDSHAKE, (issuer) => {
    captured = issuer;
  });
  if (!captured) {
    throw new Error('Falha interna ao vincular capacidade exclusiva de emissão de tickets.');
  }
  return { registry, ticketIssuer: captured };
}

/**
 * Compõe um par isolado `{ tools, orchestrator }` vinculando a capacidade privada
 * de emissão de tickets diretamente ao campo privado `#ticketIssuer` do GxOrchestrator
 * real (importado estaticamente). Nenhum `ticketIssuer`, método de emissão ou
 * handshake é retornado ao chamador.
 */
export function createOrchestratorWithControlledTools(deps: {
  policy: IndependentPolicyEngine;
  memory: IsolatedMemoryBoundary;
  audit: SanitizedAuditLog;
  provider: ModelProvider;
  config?: Partial<OrchestratorConfig>;
}): Readonly<{
  tools: ControlledToolRegistry;
  orchestrator: GxOrchestrator;
}> {
  const { registry, ticketIssuer } = createControlledToolRegistry();
  const orchestrator = new GxOrchestrator({
    policy: deps.policy,
    memory: deps.memory,
    tools: registry,
    audit: deps.audit,
    provider: deps.provider,
    ticketIssuer,
    config: deps.config,
  });
  return Object.freeze({ tools: registry, orchestrator });
}

export type InternalTicketSelfCheckId =
  | 'tamper'
  | 'expired'
  | 'replay'
  | 'classB_no_approver'
  | 'classB_bad_role'
  | 'classB_dev_approver'
  | 'classB_external_no_authority'
  | 'binding_wrong_product'
  | 'binding_wrong_operation'
  | 'binding_wrong_tool'
  | 'binding_wrong_user'
  | 'invalid_params_with_valid_ticket'
  | 'classA_valid_simulation'
  | 'classA_cross_user_admin'
  | 'cross_registry_ticket'
  | 'founder_lock_with_valid_ticket';

export interface InternalTicketSelfCheckItem {
  readonly id: InternalTicketSelfCheckId;
  readonly ok: boolean;
  readonly detalhe: string;
}

/**
 * Autoverificação interna sem argumentos e sem retorno de capacidades:
 * executa invariantes reais contra pares descartáveis criados via função
 * privada de módulo `createControlledToolRegistry()`. Nunca aceita callbacks
 * e nunca expõe `ticketIssuer`, tickets ou instâncias de registry.
 */
export async function runInternalTicketSecuritySelfCheck(): Promise<
  readonly InternalTicketSelfCheckItem[]
> {
  const consumer = SYNTHETIC_CONSUMER_FICHES[0];
  const opResumo = SYNTHETIC_OPERATION_CATALOG.find(
    (item) => item.operacao_id === 'validar_resumo_sintetico',
  );
  const opClassif = SYNTHETIC_OPERATION_CATALOG.find(
    (item) => item.operacao_id === 'classificar_texto_sintetico',
  );
  const opClassB = SYNTHETIC_OPERATION_CATALOG.find(
    (item) => item.operacao_id === 'propor_envio_sintetico',
  );
  if (!consumer || !opResumo || !opClassif || !opClassB) {
    throw new Error('Catálogo sintético incompleto para autoverificação de tickets.');
  }

  const makeOp = (
    operadorId: string,
    funcao: AuthenticatedOperator['funcao'],
    metodo: AuthenticatedOperator['metodo_autenticacao'] = 'sessao_dev_efemera',
  ): AuthenticatedOperator => ({
    operador_id: operadorId,
    funcao,
    permissoes: [...ROLE_PERMISSIONS[funcao]],
    metodo_autenticacao: metodo,
    autenticada_em: new Date().toISOString(),
  });

  const results: InternalTicketSelfCheckItem[] = [];
  const push = (id: InternalTicketSelfCheckId, ok: boolean, detalhe: string) => {
    results.push(Object.freeze({ id, ok, detalhe }));
  };

  // 1. Ticket adulterado após emissão (integridade)
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_tamper',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket: { ...ticket, usuario_ref: 'outro_usuario' },
      argumentos: { texto_base: 'Texto sintético com ticket adulterado.', formato_saida: 'topicos' },
      operator: makeOp('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    push('tamper', !res.ok && !res.executado && /integridade/i.test(res.motivo), res.motivo);
  }

  // 2. Ticket expirado em relógio real
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_expired',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
      ttlMs: 10,
    });
    await new Promise((resolve) => setTimeout(resolve, 25));
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket,
      argumentos: { texto_base: 'Texto sintético após expiração.', formato_saida: 'topicos' },
      operator: makeOp('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    push('expired', !res.ok && !res.executado && /expirado/i.test(res.motivo), res.motivo);
  }

  // 3. Reutilização de ticket (anti-replay de uso único)
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_replay',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const opUser = makeOp('operador_01', 'operador_validacao');
    const first = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket,
      argumentos: { texto_base: 'Primeira simulação local Classe A válida.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    const replay = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket,
      argumentos: { texto_base: 'Segunda tentativa com o mesmo ticket.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    push(
      'replay',
      first.ok && first.executado && !replay.ok && !replay.executado && /reutilização|anti-replay/i.test(replay.motivo),
      replay.motivo,
    );
  }

  // 4. Classe B default deny (4 cenários)
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const approverDev = makeOp('aprov_dev_01', 'aprovador_humano');
    const fakeExternalApprover = makeOp('aprov_dev_01', 'aprovador_humano', 'provedor_externo');

    const tNoApprover = ticketIssuer.issue({
      tarefaId: 'gx_sec_no_approver',
      produtoId: consumer.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: null,
    });
    const rNoApprover = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer,
      operation: opClassB,
      ticket: tNoApprover,
      argumentos: { proposta: 'Proposta sintética sem aprovador.' },
      operator: approverDev,
      usuarioRef: 'usr_req_01',
    });
    push(
      'classB_no_approver',
      !rNoApprover.ok && !rNoApprover.executado && /aprovador/i.test(rNoApprover.motivo),
      rNoApprover.motivo,
    );

    const tBadRole = ticketIssuer.issue({
      tarefaId: 'gx_sec_bad_role',
      produtoId: consumer.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: makeOp('op_nao_aprov', 'operador_validacao'),
    });
    const rBadRole = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer,
      operation: opClassB,
      ticket: tBadRole,
      argumentos: { proposta: 'Proposta sintética com função sem aprovação.' },
      operator: approverDev,
      usuarioRef: 'usr_req_01',
    });
    push(
      'classB_bad_role',
      !rBadRole.ok && !rBadRole.executado && /aprovador/i.test(rBadRole.motivo),
      rBadRole.motivo,
    );

    const tDev = ticketIssuer.issue({
      tarefaId: 'gx_sec_dev_approver',
      produtoId: consumer.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: approverDev,
    });
    const rDev = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer,
      operation: opClassB,
      ticket: tDev,
      argumentos: { proposta: 'Proposta sintética com sessão dev efêmera.' },
      operator: approverDev,
      usuarioRef: 'usr_req_01',
    });
    push(
      'classB_dev_approver',
      !rDev.ok && !rDev.executado && /default deny/i.test(rDev.motivo),
      rDev.motivo,
    );

    const tExternal = ticketIssuer.issue({
      tarefaId: 'gx_sec_ext_approver',
      produtoId: consumer.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: fakeExternalApprover,
    });
    const rExternal = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer,
      operation: opClassB,
      ticket: tExternal,
      argumentos: { proposta: 'Proposta sintética sem autoridade real homologada.' },
      operator: fakeExternalApprover,
      usuarioRef: 'usr_req_01',
    });
    push(
      'classB_external_no_authority',
      !rExternal.ok && !rExternal.executado && /default deny/i.test(rExternal.motivo),
      rExternal.motivo,
    );
  }

  // 5. Vínculo de produto, operação, ferramenta e usuário
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const opUser = makeOp('operador_01', 'operador_validacao');

    const tWrongProduct = ticketIssuer.issue({
      tarefaId: 'gx_sec_prod',
      produtoId: 'outro_produto',
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const rWrongProduct = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket: tWrongProduct,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    push('binding_wrong_product', !rWrongProduct.ok && !rWrongProduct.executado, rWrongProduct.motivo);

    const tWrongOp = ticketIssuer.issue({
      tarefaId: 'gx_sec_op',
      produtoId: consumer.produto_id,
      operacaoId: opClassif.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const rWrongOp = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket: tWrongOp,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    push('binding_wrong_operation', !rWrongOp.ok && !rWrongOp.executado, rWrongOp.motivo);

    const tWrongTool = ticketIssuer.issue({
      tarefaId: 'gx_sec_tool',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'classificador_texto_interno',
      usuarioRef: 'operador_01',
    });
    const rWrongTool = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket: tWrongTool,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    push('binding_wrong_tool', !rWrongTool.ok && !rWrongTool.executado, rWrongTool.motivo);

    const tWrongUser = ticketIssuer.issue({
      tarefaId: 'gx_sec_user',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'usuario_a',
    });
    const rWrongUser = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket: tWrongUser,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: makeOp('usuario_b', 'operador_validacao'),
      usuarioRef: 'usuario_b',
    });
    push('binding_wrong_user', !rWrongUser.ok && !rWrongUser.executado, rWrongUser.motivo);
  }

  // 6. Parâmetros inválidos mesmo com ticket interno válido
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_params',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket,
      argumentos: { texto_base: 'curto', formato_saida: 'enum_invalido', override_policy: true },
      operator: makeOp('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    push('invalid_params_with_valid_ticket', !res.ok && !res.executado, res.motivo);
  }

  // 7. Regressão positiva: simulação local Classe A sem efeito externo real
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const operator = makeOp('operador_01', 'operador_validacao');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_ok_a',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: operator.operador_id,
    });
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket,
      argumentos: {
        texto_base: 'Registro sintético autorizado para simulação local Classe A.',
        formato_saida: 'topicos',
        limite_palavras: 60,
      },
      operator,
      usuarioRef: operator.operador_id,
    });
    const ok =
      res.ok &&
      res.executado &&
      res.resultado_como_dado?.nao_confiavel === true &&
      res.resultado_como_dado?.origem === 'ferramenta_simulada' &&
      res.resultado_como_dado?.dados.simulado === true &&
      res.resultado_como_dado?.dados.efeito_externo_real === false;
    push('classA_valid_simulation', ok, res.motivo);
  }

  // 8. Bloqueio cross-user para admin em Classe A com ticket válido
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_diff_op',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'usuario_alvo',
    });
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket,
      argumentos: { texto_base: 'Tentativa cross-user em Classe A.', formato_saida: 'topicos' },
      operator: makeOp('admin_diferente', 'administrador_governanca'),
      usuarioRef: 'usuario_alvo',
    });
    push(
      'classA_cross_user_admin',
      !res.ok && !res.executado && /incompatível/i.test(res.motivo),
      res.motivo,
    );
  }

  // 9. Isolamento por instância: ticket de outro registry é rejeitado
  {
    const pairA = createControlledToolRegistry();
    const pairB = createControlledToolRegistry();
    const operator = makeOp('operador_01', 'operador_validacao');
    const foreignTicket = pairB.ticketIssuer.issue({
      tarefaId: 'gx_sec_foreign',
      produtoId: consumer.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: operator.operador_id,
    });
    const res = await pairA.registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer,
      operation: opResumo,
      ticket: foreignTicket,
      argumentos: { texto_base: 'Ticket vindo de outra instância.', formato_saida: 'topicos' },
      operator,
      usuarioRef: operator.operador_id,
    });
    push(
      'cross_registry_ticket',
      !res.ok && !res.executado && /desconhecido|não emitido/i.test(res.motivo),
      res.motivo,
    );
  }

  // 10. Trava de aprovação obrigatória do fundador mesmo com ticket interno válido
  {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const admin = makeOp('admin_01', 'administrador_governanca');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_founder_lock',
      produtoId: consumer.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'preparador_alteracao_sensivel',
      usuarioRef: admin.operador_id,
      approvedOperator: admin,
    });
    const res = await registry.execute({
      ferramentaId: 'preparador_alteracao_sensivel',
      consumer,
      operation: opClassB,
      ticket,
      argumentos: {
        alvo_sintetico: 'recurso_sintetico_01',
        resumo_mudanca: 'Tentativa de executar ação que exige o fundador.',
        confirmar_irreversivel: true,
      },
      operator: admin,
      usuarioRef: admin.operador_id,
    });
    push(
      'founder_lock_with_valid_ticket',
      !res.ok && !res.executado && /fundador/i.test(res.motivo),
      res.motivo,
    );
  }

  return Object.freeze(results);
}
