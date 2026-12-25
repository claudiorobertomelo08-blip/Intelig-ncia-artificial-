/**
 * GX-IA-EX — Fronteira centralizada de autenticação e autorização de operadores
 *
 * Separa rigorosamente:
 * 1. Autenticação (OperatorAuthProvider — substituível para OIDC/mTLS/IdP real no futuro)
 * 2. Identidade (AuthenticatedOperator)
 * 3. Função (OperatorRole)
 * 4. Permissão (OperatorPermission)
 *
 * Regras obrigatórias:
 * - Negação por padrão quando não há credencial válida verificada pelo servidor.
 * - Nenhum campo livre enviado pelo cliente (ex.: "aprovador_ref") prova identidade.
 * - Em produção, o provedor padrão recusa todas as operações (fail-closed).
 * - Em desenvolvimento local, emite sessões Bearer efêmeras em memória (nunca persistidas em
 *   localStorage/disco) e exige validação estrita de Host/Origin.
 */

import crypto from 'node:crypto';
import type {
  AuthenticatedOperator,
  DeploymentEnv,
  OperatorPermission,
  OperatorRole,
} from '../types/contracts.ts';

/** Matriz explícita de função -> permissões (princípio do menor privilégio). */
export const ROLE_PERMISSIONS: Readonly<Record<OperatorRole, readonly OperatorPermission[]>> = {
  observador: ['status:read', 'tasks:read', 'audit:read'],
  operador_validacao: [
    'status:read',
    'tasks:read',
    'tasks:submit',
    'audit:read',
    'governance:self_check',
  ],
  aprovador_humano: [
    'status:read',
    'tasks:read',
    'tasks:approve_class_b',
    'audit:read',
  ],
  administrador_governanca: [
    'status:read',
    'tasks:read',
    'tasks:submit',
    'tasks:approve_class_b',
    'audit:read',
    'audit:clear',
    'governance:kill_switch',
    'governance:runtime_mode',
    'governance:reset_cb',
    'governance:self_check',
  ],
};

export interface AuthVerificationResult {
  ok: boolean;
  operator?: AuthenticatedOperator;
  statusCode: 200 | 401 | 403 | 503;
  motivo: string;
}

/** Interface substituível para integração futura com provedor real de identidade. */
export interface OperatorAuthProvider {
  readonly nome: string;
  readonly homologadoParaProducao: boolean;
  authenticate(authHeader: string | undefined): AuthVerificationResult;
}

export function operatorHasPermission(
  operator: AuthenticatedOperator,
  permission: OperatorPermission,
): boolean {
  return operator.permissoes.includes(permission);
}

/** Provedor fail-closed utilizado enquanto não há autenticação real de produção. */
export class UnconfiguredProductionAuthProvider implements OperatorAuthProvider {
  readonly nome = 'producao_nao_configurada';
  readonly homologadoParaProducao = false;

  authenticate(_authHeader: string | undefined): AuthVerificationResult {
    return {
      ok: false,
      statusCode: 503,
      motivo: 'Provedor real de autenticação de operadores não configurado/homologado para produção.',
    };
  }
}

interface StoredDevSession {
  operador_id: string;
  funcao: OperatorRole;
  permissoes: readonly OperatorPermission[];
  emitida_em: number;
  expira_em: number;
}

/**
 * Provedor de sessão efêmera exclusivo para ambiente de desenvolvimento/validação local.
 * - Armazena apenas em memória do processo (sem disco, sem banco).
 * - Se GX_DEV_OPERATOR_TOKEN estiver definido no servidor, exige igualdade em tempo constante
 *   antes de emitir sessão.
 * - Nunca é aceito como prova de autenticação de produção.
 */
export class LocalDevSessionAuthProvider implements OperatorAuthProvider {
  readonly nome = 'sessao_dev_efemera_local';
  readonly homologadoParaProducao = false;

  private readonly signingKey: Buffer;
  private readonly sessions = new Map<string, StoredDevSession>();
  private readonly envToken: string | null;
  private readonly sessionTtlMs: number;
  private readonly ambiente: DeploymentEnv;

  constructor(options: {
    ambiente: DeploymentEnv;
    sessionTtlMs?: number;
    envToken?: string | null;
  }) {
    this.ambiente = options.ambiente;
    this.sessionTtlMs = options.sessionTtlMs ?? 30 * 60 * 1000;
    const rawEnvToken =
      options.envToken !== undefined
        ? options.envToken
        : (process.env.GX_DEV_OPERATOR_TOKEN ?? '').trim();
    this.envToken = rawEnvToken && rawEnvToken.length > 0 ? rawEnvToken : null;
    this.signingKey = crypto.randomBytes(32);
  }

  isConfiguredWithEnvToken(): boolean {
    return this.envToken !== null;
  }

  verifyDevBootstrapSecret(suppliedSecret: string | undefined): boolean {
    if (this.envToken === null) {
      return true;
    }
    if (typeof suppliedSecret !== 'string' || suppliedSecret.length === 0) {
      return false;
    }
    const expected = Buffer.from(this.envToken, 'utf8');
    const actual = Buffer.from(suppliedSecret, 'utf8');
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }

  issueSession(params: {
    operadorId: string;
    funcao: OperatorRole;
    suppliedSecret?: string;
  }):
    | { ok: true; token: string; operator: AuthenticatedOperator; expira_em: string }
    | { ok: false; statusCode: 401 | 403; motivo: string } {
    if (this.ambiente !== 'desenvolvimento') {
      return {
        ok: false,
        statusCode: 403,
        motivo: 'Emissão de sessão local efêmera é proibida fora do ambiente de desenvolvimento.',
      };
    }

    if (!this.verifyDevBootstrapSecret(params.suppliedSecret)) {
      return {
        ok: false,
        statusCode: 401,
        motivo: 'Token de bootstrap de desenvolvimento ausente ou inválido.',
      };
    }

    const cleanId = params.operadorId.trim().slice(0, 48);
    if (!/^[a-zA-Z0-9._:-]{3,48}$/.test(cleanId)) {
      return {
        ok: false,
        statusCode: 403,
        motivo: 'Identificador de sessão inválido.',
      };
    }

    const permissoes = ROLE_PERMISSIONS[params.funcao];
    if (!permissoes) {
      return {
        ok: false,
        statusCode: 403,
        motivo: 'Função solicitada não existe na matriz de permissões.',
      };
    }

    const sessionId = crypto.randomBytes(18).toString('hex');
    const sig = crypto
      .createHmac('sha256', this.signingKey)
      .update(sessionId)
      .digest('hex')
      .slice(0, 24);
    const token = `gxd_${sessionId}.${sig}`;
    const now = Date.now();
    const expiraEm = now + this.sessionTtlMs;

    this.sessions.set(sessionId, {
      operador_id: cleanId,
      funcao: params.funcao,
      permissoes,
      emitida_em: now,
      expira_em: expiraEm,
    });

    // Mantém tabela em memória limitada
    if (this.sessions.size > 64) {
      const oldest = this.sessions.keys().next().value;
      if (typeof oldest === 'string') this.sessions.delete(oldest);
    }

    return {
      ok: true,
      token,
      expira_em: new Date(expiraEm).toISOString(),
      operator: {
        operador_id: cleanId,
        funcao: params.funcao,
        permissoes: [...permissoes],
        metodo_autenticacao: 'sessao_dev_efemera',
        autenticada_em: new Date(now).toISOString(),
      },
    };
  }

  revokeToken(authHeader: string | undefined): boolean {
    const parsed = parseBearer(authHeader);
    if (!parsed) return false;
    return this.sessions.delete(parsed.sessionId);
  }

  authenticate(authHeader: string | undefined): AuthVerificationResult {
    if (this.ambiente !== 'desenvolvimento') {
      return {
        ok: false,
        statusCode: 503,
        motivo: 'Sessões efêmeras de desenvolvimento não são válidas neste ambiente.',
      };
    }

    const parsed = parseBearer(authHeader);
    if (!parsed) {
      return {
        ok: false,
        statusCode: 401,
        motivo: 'Autenticação obrigatória: envie Authorization: Bearer <token> válido.',
      };
    }

    const expectedSig = crypto
      .createHmac('sha256', this.signingKey)
      .update(parsed.sessionId)
      .digest('hex')
      .slice(0, 24);

    const a = Buffer.from(parsed.sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return {
        ok: false,
        statusCode: 401,
        motivo: 'Credencial de sessão inválida.',
      };
    }

    const stored = this.sessions.get(parsed.sessionId);
    if (!stored) {
      return {
        ok: false,
        statusCode: 401,
        motivo: 'Sessão não encontrada ou revogada.',
      };
    }

    if (Date.now() > stored.expira_em) {
      this.sessions.delete(parsed.sessionId);
      return {
        ok: false,
        statusCode: 401,
        motivo: 'Sessão expirada.',
      };
    }

    return {
      ok: true,
      statusCode: 200,
      motivo: 'Sessão local efêmera válida.',
      operator: {
        operador_id: stored.operador_id,
        funcao: stored.funcao,
        permissoes: [...stored.permissoes],
        metodo_autenticacao: 'sessao_dev_efemera',
        autenticada_em: new Date(stored.emitida_em).toISOString(),
      },
    };
  }
}

function parseBearer(header: string | undefined): { sessionId: string; sig: string } | null {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const raw = header.slice('Bearer '.length).trim();
  const match = /^gxd_([a-f0-9]{36})\.([a-f0-9]{24})$/.exec(raw);
  if (!match) return null;
  return { sessionId: match[1], sig: match[2] };
}

function stripPort(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    if (end !== -1) return trimmed.slice(0, end + 1);
  }
  const idx = trimmed.lastIndexOf(':');
  if (idx !== -1) return trimmed.slice(0, idx);
  return trimmed;
}

export function validateRequestHostAndOrigin(params: {
  method: string;
  hostHeader: string | undefined;
  forwardedHostHeader: string | undefined;
  originHeader: string | undefined;
  refererHeader: string | undefined;
  allowedHosts: readonly string[];
}): { ok: boolean; motivo: string } {
  const effectiveHostRaw = (params.forwardedHostHeader || params.hostHeader || '').split(',')[0].trim();
  if (!effectiveHostRaw) {
    return { ok: false, motivo: 'Cabeçalho Host ausente.' };
  }

  const effectiveHost = stripPort(effectiveHostRaw);
  const rawHostOnly = stripPort(params.hostHeader || effectiveHostRaw);
  const allowedNormalized = params.allowedHosts.map((h) => h.trim().toLowerCase());

  if (!allowedNormalized.includes(effectiveHost) && !allowedNormalized.includes(rawHostOnly)) {
    return { ok: false, motivo: `Host não permitido pela política local: ${effectiveHost}.` };
  }

  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(params.method.toUpperCase());
  if (isMutation) {
    const candidate = params.originHeader || params.refererHeader;
    if (candidate && candidate !== 'null') {
      let candidateHost: string;
      try {
        candidateHost = new URL(candidate).hostname.toLowerCase();
      } catch {
        return { ok: false, motivo: 'Cabeçalho Origin/Referer malformado.' };
      }

      const expectedHost = effectiveHost.replace(/^\[|\]$/g, '');
      const localHost = rawHostOnly.replace(/^\[|\]$/g, '');
      if (candidateHost !== expectedHost && candidateHost !== localHost) {
        return { ok: false, motivo: `Origem cruzada bloqueada: ${candidateHost}.` };
      }
    } else if (params.originHeader === 'null') {
      return { ok: false, motivo: 'Origem "null" bloqueada em operações administrativas.' };
    }
  }

  return { ok: true, motivo: 'Host e Origin válidos.' };
}
