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

import type {
  ActionClass,
  AuthenticatedOperator,
  ConsumerFiche,
  OperatorPermission,
  OperationSpec,
  ToolAuthorizationTicket,
} from '../types/contracts.ts';
import { operatorHasPermission } from '../security/operator-auth.ts';
import { containsSecretPattern, redactSecrets } from './03-politica-seguranca.ts';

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

export class ControlledToolRegistry {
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
   * Validação legada usada pelo fluxo interno Missão 01 (Camada 10 -> Camada 09).
   */
  private validateArguments(
    tool: ToolSpec,
    argumentos: Record<string, unknown>,
  ): { ok: boolean; sanitized?: Record<string, string>; motivo: string } {
    if (!argumentos || typeof argumentos !== 'object' || Array.isArray(argumentos)) {
      return { ok: false, motivo: 'Argumentos da ferramenta devem ser um objeto tipado.' };
    }

    const authorityKey = findAuthorityKey(argumentos);
    if (authorityKey) {
      return {
        ok: false,
        motivo: `Argumento de autoridade/autoaprovação proibido: ${authorityKey.slice(0, 40)}.`,
      };
    }

    const sanitized: Record<string, string> = {};
    for (const [key, val] of Object.entries(argumentos)) {
      if (!tool.argumentos_permitidos.includes(key)) {
        return {
          ok: false,
          motivo: `Argumento não permitido para a ferramenta: ${key.slice(0, 40)}.`,
        };
      }
      if (typeof val !== 'string' || val.length > 500) {
        return {
          ok: false,
          motivo: `Argumento "${key}" fora do tipo/limite esperado (texto <= 500 chars).`,
        };
      }
      const leaked = containsSecretPattern(val);
      if (leaked) {
        return {
          ok: false,
          motivo: `Argumento "${key}" bloqueado por padrão de segredo C4 (${leaked}).`,
        };
      }
      sanitized[key] = val;
    }

    if (Object.keys(sanitized).length === 0) {
      return { ok: false, motivo: 'Nenhum argumento validado disponível para a ferramenta.' };
    }

    return { ok: true, sanitized, motivo: 'Argumentos tipados validados.' };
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

    if (tool.exige_aprovacao_fundador) {
      return {
        ok: false,
        ferramenta_id: ferramentaId,
        executado: false,
        resultado_como_dado: null,
        motivo:
          'Execução bloqueada: ação sensível/irreversível exige autorização explícita do fundador (use apenas dry-run).',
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

    if (tool.classe_acao === 'C' || tool.classificacao_risco === 'proibido') {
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
