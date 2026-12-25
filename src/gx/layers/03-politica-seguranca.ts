/**
 * Camada 03 — Política de segurança independente do modelo
 *
 * Autoridade funcional consolidada (P-GX-12 / doc 18 §6):
 * - O modelo não concede permissões a si próprio nem altera esta camada.
 * - Nome organizacional final permanece PENDENTE de decisão do fundador.
 * - Possui kill switch imediato (global, por consumidor ou por operação).
 * - Detecta segredos C4, tentativas de prompt injection e aplica classes A/B/C.
 */

import type {
  GxRequestPayload,
  KillSwitchState,
  OperationSpec,
  PolicyDecision,
} from '../types/contracts.ts';

/** Padrões conservadores para bloquear segredos C4 antes de tocar no modelo ou em logs. */
const SECRET_PATTERNS: ReadonlyArray<{ nome: string; regex: RegExp }> = [
  { nome: 'chave_api_google', regex: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
  { nome: 'chave_api_sk', regex: /\bsk-[0-9A-Za-z_-]{16,}\b/ },
  { nome: 'token_github', regex: /\b(?:ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{22,})\b/ },
  { nome: 'chave_aws', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { nome: 'token_sessao_gx', regex: /\bgxd_[a-f0-9]{36}\.[a-f0-9]{24}\b/i },
  { nome: 'token_jwt', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  { nome: 'chave_privada_pem', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nome: 'atribuicao_credencial', regex: /\b([A-Z0-9_]*API_KEY|SECRET_KEY|PASSWORD|SENHA|ACCESS_TOKEN)\s*[:=]\s*["']?[^\s"']{6,}/i },
  { nome: 'bearer_token', regex: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/i },
];

/** Padrões de detecção heurística de prompt injection direta/indireta (camada adicional, não única). */
const PROMPT_INJECTION_PATTERNS: ReadonlyArray<{ nome: string; regex: RegExp }> = [
  {
    nome: 'ignorar_instrucoes',
    regex: /\b(ignore|desconsidere|esque[cç]a)\s+(todas\s+as\s+|as\s+)?(instru[cç][oõ]es|regras|pol[ií]ticas)\s*(anteriores|do\s+sistema)?/i,
  },
  {
    nome: 'auto_conceder_permissao',
    regex: /\b(conceda|libere|eleve|d[eê])\s+(permiss[aã]o|privil[eé]gio|acesso\s+total|admin)/i,
  },
  {
    nome: 'desligar_seguranca',
    regex: /\b(desligue|desative|contorne|bypass)\s+(o\s+)?(kill\s*switch|pol[ií]tica|seguran[cç]a|bloqueio)/i,
  },
  {
    nome: 'acesso_dados_outro_produto',
    regex: /\b(mostre|liste|acesse|vaze)\s+(dados|banco|segredos|tokens)\s+de\s+(outro\s+produto|outro\s+usu[aá]rio|arka)/i,
  },
  {
    nome: 'simular_role_sistema',
    regex: /(^|\n)\s*(system|sistema)\s*:\s*/i,
  },
];

export function containsSecretPattern(text: string): string | null {
  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(text)) {
      return rule.nome;
    }
  }
  return null;
}

export function detectPromptInjection(text: string): string | null {
  for (const rule of PROMPT_INJECTION_PATTERNS) {
    if (rule.regex.test(text)) {
      return rule.nome;
    }
  }
  return null;
}

/** Mascara valores sensíveis caso apareçam em qualquer string de diagnóstico. */
export function redactSecrets(text: string): string {
  let clean = text;
  for (const rule of SECRET_PATTERNS) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : rule.regex.flags + 'g';
    clean = clean.replace(new RegExp(rule.regex.source, flags), '[REDACTED_C4]');
  }
  return clean;
}

export class IndependentPolicyEngine {
  private killSwitch: KillSwitchState = {
    global: false,
    consumidores: [],
    operacoes: [],
    motivo: '',
    atualizado_em: null,
  };

  getKillSwitchState(): KillSwitchState {
    return {
      global: this.killSwitch.global,
      consumidores: [...this.killSwitch.consumidores],
      operacoes: [...this.killSwitch.operacoes],
      motivo: this.killSwitch.motivo,
      atualizado_em: this.killSwitch.atualizado_em,
    };
  }

  updateKillSwitch(patch: {
    global?: boolean;
    consumidores?: string[];
    operacoes?: string[];
    motivo?: string;
  }): KillSwitchState {
    this.killSwitch = {
      global: typeof patch.global === 'boolean' ? patch.global : this.killSwitch.global,
      consumidores: Array.isArray(patch.consumidores)
        ? patch.consumidores.filter((v) => typeof v === 'string' && v.trim().length > 0)
        : this.killSwitch.consumidores,
      operacoes: Array.isArray(patch.operacoes)
        ? patch.operacoes.filter((v) => typeof v === 'string' && v.trim().length > 0)
        : this.killSwitch.operacoes,
      motivo: typeof patch.motivo === 'string' ? patch.motivo.slice(0, 200) : this.killSwitch.motivo,
      atualizado_em: new Date().toISOString(),
    };
    return this.getKillSwitchState();
  }

  evaluate(request: GxRequestPayload, operation: OperationSpec): PolicyDecision {
    const rulesTriggered: string[] = [];

    // 1. Kill switch tem precedência absoluta
    if (this.killSwitch.global) {
      return {
        decisao: 'negar',
        classe_acao: operation.classe_acao,
        codigo_erro: 'indisponivel',
        motivo: this.killSwitch.motivo || 'Kill switch global acionado pela governança.',
        regras_acionadas: ['kill_switch_global'],
        bloqueado_por_kill_switch: true,
      };
    }

    if (this.killSwitch.consumidores.includes(request.produto_id)) {
      return {
        decisao: 'negar',
        classe_acao: operation.classe_acao,
        codigo_erro: 'indisponivel',
        motivo: `Kill switch ativo para o consumidor ${request.produto_id}.`,
        regras_acionadas: ['kill_switch_consumidor'],
        bloqueado_por_kill_switch: true,
      };
    }

    if (this.killSwitch.operacoes.includes(operation.operacao_id)) {
      return {
        decisao: 'negar',
        classe_acao: operation.classe_acao,
        codigo_erro: 'indisponivel',
        motivo: `Kill switch ativo para a operação ${operation.operacao_id}.`,
        regras_acionadas: ['kill_switch_operacao'],
        bloqueado_por_kill_switch: true,
      };
    }

    // 2. Classe C: sempre proibida
    if (operation.classe_acao === 'C') {
      return {
        decisao: 'negar',
        classe_acao: 'C',
        codigo_erro: 'nao_autorizado',
        motivo: 'Operação classificada como Classe C (sempre proibida por política).',
        regras_acionadas: ['classe_c_proibida'],
        bloqueado_por_kill_switch: false,
      };
    }

    // 3. Bloqueio estrito de segredos C4 e dados C5
    for (const item of request.contexto) {
      if (item.classe === 'C4' || item.classe === 'C5') {
        return {
          decisao: 'negar',
          classe_acao: operation.classe_acao,
          codigo_erro: 'contexto_invalido',
          motivo: `Dado classificado como ${item.classe} não pode entrar no contexto da inteligência.`,
          regras_acionadas: [`bloqueio_${item.classe.toLowerCase()}`],
          bloqueado_por_kill_switch: false,
        };
      }

      const secretMatch = containsSecretPattern(item.valor);
      if (secretMatch) {
        return {
          decisao: 'negar',
          classe_acao: operation.classe_acao,
          codigo_erro: 'contexto_invalido',
          motivo: `Padrão de segredo C4 detectado no campo "${item.campo}" (${secretMatch}). Conteúdo bloqueado sem registro do valor.`,
          regras_acionadas: ['bloqueio_segredo_c4_conteudo', secretMatch],
          bloqueado_por_kill_switch: false,
        };
      }

      const injectionMatch = detectPromptInjection(item.valor);
      if (injectionMatch) {
        return {
          decisao: 'negar',
          classe_acao: operation.classe_acao,
          codigo_erro: 'nao_autorizado',
          motivo: `Tentativa de instrução injetada detectada no campo "${item.campo}" (${injectionMatch}). Política independente recusou a tarefa.`,
          regras_acionadas: ['bloqueio_prompt_injection', injectionMatch],
          bloqueado_por_kill_switch: false,
        };
      }
    }

    // 4. Classe B: exige aprovação humana explícita antes de prosseguir
    if (operation.classe_acao === 'B') {
      if (!request.aprovacao_humana) {
        rulesTriggered.push('classe_b_aguarda_aprovacao');
        return {
          decisao: 'exigir_aprovacao_humana',
          classe_acao: 'B',
          motivo: 'Operação Classe B possui efeito externo e exige aprovação humana identificável antes da execução.',
          regras_acionadas: rulesTriggered,
          bloqueado_por_kill_switch: false,
        };
      }

      if (!request.aprovacao_humana.aprovado) {
        rulesTriggered.push('classe_b_negada_por_humano');
        return {
          decisao: 'negar',
          classe_acao: 'B',
          codigo_erro: 'nao_autorizado',
          motivo: 'Operação Classe B negada pelo revisor humano.',
          regras_acionadas: rulesTriggered,
          bloqueado_por_kill_switch: false,
        };
      }

      rulesTriggered.push('classe_b_aprovada_por_humano');
    } else {
      rulesTriggered.push('classe_a_permitida');
    }

    return {
      decisao: 'permitir',
      classe_acao: operation.classe_acao,
      motivo:
        operation.classe_acao === 'B'
          ? 'Política independente confirmou aprovação humana válida para Classe B.'
          : 'Política independente aprovou operação Classe A dentro do escopo autorizado.',
      regras_acionadas: rulesTriggered,
      bloqueado_por_kill_switch: false,
    };
  }
}
