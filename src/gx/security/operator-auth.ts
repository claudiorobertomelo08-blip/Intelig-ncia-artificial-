/**
 * GX-IA-EX — Fronteira centralizada de autenticação e autorização de operadores
 *
 * Separa rigorosamente:
 * 1. Autenticação (OperatorAuthProvider — substituível para OIDC/mTLS/IdP real no futuro)
 * 2. Identidade (AuthenticatedOperator)
 * 3. Função (OperatorRole)
 * 4. Permissão (OperatorPermission)
 *
 * Regras obrigatórias (hardening Missão 01):
 * - Negação por padrão quando não há credencial válida verificada pelo servidor.
 * - Nenhuma sessão privilegiada (administrador_governanca ou aprovador_humano) é emitida
 *   sem bootstrap seguro (GX_DEV_OPERATOR_TOKEN via env ou claim único scrypt em loopback local).
 * - Em preview_externo sem GX_DEV_OPERATOR_TOKEN forte (>= 16 chars), sessões privilegiadas
 *   são ESTRITAMENTE bloqueadas (apenas consulta observador).
 * - Em homologacao e producao, sessões dev efêmeras são SEMPRE recusadas (fail-closed).
 * - Cabeçalhos X-Forwarded-Host são IGNORADOS a menos que o peer TCP seja um proxy explicitamente confiável.
 */

import crypto from 'node:crypto';
import net from 'node:net';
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

export const PRIVILEGED_ROLES: ReadonlySet<OperatorRole> = new Set<OperatorRole>([
  'aprovador_humano',
  'administrador_governanca',
]);

export const MIN_ENV_TOKEN_LENGTH_FOR_EXTERNAL_PREVIEW = 16;
export const MIN_CLAIMED_ADMIN_SECRET_LENGTH = 12;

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

interface ClaimedLocalAdminSecret {
  salt: string;
  hashHex: string;
  claimedAt: string;
}

/**
 * Provedor de sessão efêmera exclusivo para ambiente de desenvolvimento local ou preview controlado.
 * - Armazena apenas em memória do processo (sem disco, sem banco).
 * - Se GX_DEV_OPERATOR_TOKEN estiver definido no servidor, exige igualdade em tempo constante
 *   para emitir qualquer sessão (e exige >= 16 chars em preview_externo para funções privilegiadas).
 * - Sem GX_DEV_OPERATOR_TOKEN:
 *   - preview_externo: BLOQUEIA funções privilegiadas; permite somente "observador" (leitura).
 *   - desenvolvimento (loopback): exige claim único scrypt em memória (>= 12 chars) para
 *     emitir funções privilegiadas ("aprovador_humano" e "administrador_governanca").
 * - Nunca é aceito em homologacao ou producao.
 */
export class LocalDevSessionAuthProvider implements OperatorAuthProvider {
  readonly nome = 'sessao_dev_efemera_local';
  readonly homologadoParaProducao = false;

  private readonly signingKey: Buffer;
  private readonly sessions = new Map<string, StoredDevSession>();
  private readonly envToken: string | null;
  private readonly sessionTtlMs: number;
  private readonly ambiente: DeploymentEnv;
  private claimedAdminSecret: ClaimedLocalAdminSecret | null = null;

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

  isEnvTokenStrongForExternal(): boolean {
    return this.envToken !== null && this.envToken.length >= MIN_ENV_TOKEN_LENGTH_FOR_EXTERNAL_PREVIEW;
  }

  hasClaimedLocalAdmin(): boolean {
    return this.claimedAdminSecret !== null;
  }

  canClaimLocalAdmin(): boolean {
    return (
      this.ambiente === 'desenvolvimento' &&
      this.envToken === null &&
      this.claimedAdminSecret === null
    );
  }

  arePrivilegedRolesEnabled(): boolean {
    if (this.ambiente === 'desenvolvimento') {
      return this.envToken !== null || this.claimedAdminSecret !== null;
    }
    if (this.ambiente === 'preview_externo') {
      return this.isEnvTokenStrongForExternal();
    }
    return false;
  }

  getBootstrapMode():
    | 'token_env'
    | 'claim_loopback_scrypt'
    | 'somente_observador_preview'
    | 'producao_nao_configurada' {
    if (this.ambiente !== 'desenvolvimento' && this.ambiente !== 'preview_externo') {
      return 'producao_nao_configurada';
    }
    if (this.envToken !== null) {
      return 'token_env';
    }
    if (this.ambiente === 'preview_externo') {
      return 'somente_observador_preview';
    }
    return 'claim_loopback_scrypt';
  }

  getAllowedRolesForCurrentState(): OperatorRole[] {
    if (this.ambiente === 'homologacao' || this.ambiente === 'producao') {
      return [];
    }
    if (this.ambiente === 'preview_externo' && !this.isEnvTokenStrongForExternal()) {
      return ['observador'];
    }
    if (this.ambiente === 'desenvolvimento' && !this.arePrivilegedRolesEnabled()) {
      return ['observador', 'operador_validacao'];
    }
    return ['observador', 'operador_validacao', 'aprovador_humano', 'administrador_governanca'];
  }

  /**
   * Registro único em memória (apenas loopback de desenvolvimento) de senha de bootstrap
   * para destravar funções privilegiadas localmente quando GX_DEV_OPERATOR_TOKEN não foi definido.
   */
  claimLocalAdminPassword(password: string): {
    ok: boolean;
    statusCode: 201 | 400 | 403 | 409;
    motivo: string;
  } {
    if (this.ambiente !== 'desenvolvimento') {
      return {
        ok: false,
        statusCode: 403,
        motivo: 'Claim local de bootstrap só é permitido em desenvolvimento loopback.',
      };
    }
    if (this.envToken !== null) {
      return {
        ok: false,
        statusCode: 409,
        motivo: 'GX_DEV_OPERATOR_TOKEN já está configurado no servidor e tem precedência.',
      };
    }
    if (this.claimedAdminSecret !== null) {
      return {
        ok: false,
        statusCode: 409,
        motivo: 'Bootstrap administrativo local já foi reivindicado nesta sessão do processo.',
      };
    }
    if (typeof password !== 'string' || password.trim().length < MIN_CLAIMED_ADMIN_SECRET_LENGTH) {
      return {
        ok: false,
        statusCode: 400,
        motivo: `A senha de bootstrap deve ter pelo menos ${MIN_CLAIMED_ADMIN_SECRET_LENGTH} caracteres.`,
      };
    }
    if (password.length > 128) {
      return {
        ok: false,
        statusCode: 400,
        motivo: 'A senha de bootstrap excede o limite máximo de 128 caracteres.',
      };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = crypto.scryptSync(password, salt, 64).toString('hex');
    this.claimedAdminSecret = {
      salt,
      hashHex,
      claimedAt: new Date().toISOString(),
    };

    return {
      ok: true,
      statusCode: 201,
      motivo: 'Credencial de bootstrap local registrada apenas em memória (scrypt).',
    };
  }

  private verifySecretAgainstClaim(suppliedSecret: string | undefined): boolean {
    if (!this.claimedAdminSecret || typeof suppliedSecret !== 'string' || suppliedSecret.length === 0) {
      return false;
    }
    const derived = crypto.scryptSync(suppliedSecret, this.claimedAdminSecret.salt, 64);
    const expected = Buffer.from(this.claimedAdminSecret.hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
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
    if (this.ambiente !== 'desenvolvimento' && this.ambiente !== 'preview_externo') {
      return {
        ok: false,
        statusCode: 403,
        motivo: 'Emissão de sessão local efêmera é proibida em homologação e produção.',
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

    const isPrivileged = PRIVILEGED_ROLES.has(params.funcao);

    // 1. Se GX_DEV_OPERATOR_TOKEN está configurado, ele governa TODAS as sessões
    if (this.envToken !== null) {
      if (this.ambiente === 'preview_externo' && isPrivileged && !this.isEnvTokenStrongForExternal()) {
        return {
          ok: false,
          statusCode: 403,
          motivo:
            'Sessão privilegiada bloqueada: em preview_externo, GX_DEV_OPERATOR_TOKEN exige no mínimo 16 caracteres.',
        };
      }
      if (!this.verifyDevBootstrapSecret(params.suppliedSecret)) {
        return {
          ok: false,
          statusCode: 401,
          motivo: 'Token de bootstrap de desenvolvimento ausente ou inválido.',
        };
      }
    } else {
      // 2. Sem GX_DEV_OPERATOR_TOKEN: negação estrita de privilégio sem mecanismo seguro
      if (this.ambiente === 'preview_externo') {
        if (params.funcao !== 'observador') {
          return {
            ok: false,
            statusCode: 403,
            motivo:
              'Em preview_externo sem GX_DEV_OPERATOR_TOKEN (>= 16 chars), apenas a função de leitura "observador" é permitida.',
          };
        }
      } else if (isPrivileged) {
        if (!this.claimedAdminSecret) {
          return {
            ok: false,
            statusCode: 403,
            motivo:
              'Sessão privilegiada bloqueada: configure GX_DEV_OPERATOR_TOKEN ou conclua o bootstrap único local (/api/gx/v1/auth/claim-dev-admin).',
          };
        }
        if (!this.verifySecretAgainstClaim(params.suppliedSecret)) {
          return {
            ok: false,
            statusCode: 401,
            motivo: 'Senha de bootstrap local ausente ou inválida.',
          };
        }
      }
    }

    const cleanId = params.operadorId.trim().slice(0, 48);
    if (!/^[a-zA-Z0-9._:-]{3,48}$/.test(cleanId)) {
      return {
        ok: false,
        statusCode: 403,
        motivo: 'Identificador de sessão inválido.',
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
    if (this.ambiente !== 'desenvolvimento' && this.ambiente !== 'preview_externo') {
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

function isValidHostSyntax(hostHeader: string): boolean {
  const trimmed = hostHeader.trim();
  if (!trimmed || trimmed.length > 255) return false;
  if (/[\s/@\\]/.test(trimmed)) return false;
  return true;
}

export function isLoopbackSocketAddress(remoteAddress: string | undefined): boolean {
  if (!remoteAddress) return false;
  const clean = remoteAddress.trim().toLowerCase();
  if (clean === '127.0.0.1' || clean === '::1') return true;
  if (clean.startsWith('::ffff:127.')) return true;
  return false;
}

export function isPeerTrustedProxy(
  remoteAddress: string | undefined,
  trustedProxies: readonly string[],
): boolean {
  if (!remoteAddress || trustedProxies.length === 0) return false;
  const cleanRemote = remoteAddress.trim().toLowerCase().replace(/^::ffff:/, '');
  for (const entry of trustedProxies) {
    const rule = entry.trim().toLowerCase();
    if (!rule || rule === '*') continue;
    if (rule === 'loopback' && isLoopbackSocketAddress(remoteAddress)) {
      return true;
    }
    const cleanRule = rule.replace(/^::ffff:/, '');
    if (net.isIP(cleanRule) !== 0 && cleanRemote === cleanRule) {
      return true;
    }
  }
  return false;
}

export function validateRequestHostAndOrigin(params: {
  method: string;
  hostHeader: string | undefined;
  forwardedHostHeader: string | undefined;
  originHeader: string | undefined;
  refererHeader: string | undefined;
  allowedHosts: readonly string[];
  socketRemoteAddress?: string | undefined;
  trustedProxies?: readonly string[];
  requireOriginOnMutation?: boolean;
}): { ok: boolean; motivo: string; effectiveHost?: string; trustedProxyUsed: boolean } {
  if (!params.hostHeader || !isValidHostSyntax(params.hostHeader)) {
    return { ok: false, motivo: 'Cabeçalho Host ausente ou malformado.', trustedProxyUsed: false };
  }

  const rawHostOnly = stripPort(params.hostHeader);
  const allowedNormalized = params.allowedHosts.map((h) => h.trim().toLowerCase());
  const trustedProxyUsed = isPeerTrustedProxy(
    params.socketRemoteAddress,
    params.trustedProxies ?? [],
  );

  let effectiveHost = rawHostOnly;

  // SOMENTE aceita X-Forwarded-Host se o peer TCP direto for explicitamente confiável.
  // Se um cliente comum adulterar X-Forwarded-Host, o cabeçalho é ignorado (nunca usado para liberar Host/Origin).
  if (trustedProxyUsed && params.forwardedHostHeader) {
    const parts = params.forwardedHostHeader
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length !== 1 || !isValidHostSyntax(parts[0])) {
      return {
        ok: false,
        motivo: 'Cabeçalho X-Forwarded-Host ambíguo ou malformado.',
        trustedProxyUsed,
      };
    }
    effectiveHost = stripPort(parts[0]);
  }

  if (!allowedNormalized.includes(effectiveHost)) {
    return {
      ok: false,
      motivo: `Host não permitido pela política do servidor: ${effectiveHost}.`,
      trustedProxyUsed,
    };
  }

  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(params.method.toUpperCase());
  if (isMutation) {
    const candidate = params.originHeader || params.refererHeader;
    if (params.originHeader === 'null') {
      return {
        ok: false,
        motivo: 'Origem "null" bloqueada em operações mutáveis.',
        trustedProxyUsed,
      };
    }
    if (!candidate) {
      if (params.requireOriginOnMutation) {
        return {
          ok: false,
          motivo: 'Cabeçalho Origin/Referer obrigatório neste ambiente para operações mutáveis.',
          trustedProxyUsed,
        };
      }
    } else {
      let candidateHost: string;
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return {
            ok: false,
            motivo: 'Protocolo inválido no cabeçalho Origin/Referer.',
            trustedProxyUsed,
          };
        }
        candidateHost = parsed.hostname.toLowerCase();
      } catch {
        return {
          ok: false,
          motivo: 'Cabeçalho Origin/Referer malformado.',
          trustedProxyUsed,
        };
      }

      const expectedHost = effectiveHost.replace(/^\[|\]$/g, '');
      if (candidateHost !== expectedHost) {
        return {
          ok: false,
          motivo: `Origem cruzada bloqueada: ${candidateHost}.`,
          trustedProxyUsed,
        };
      }
    }
  }

  return { ok: true, motivo: 'Host e Origin válidos.', effectiveHost, trustedProxyUsed };
}
