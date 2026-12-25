/**
 * GX-IA-EX — Servidor local da Fundação Técnica (Missão 01 — Endurecido)
 *
 * Interface central versionada: /api/gx/v1/*
 * - Autenticação e autorização centralizadas em todas as rotas operacionais e administrativas.
 * - Negação por padrão (fail-closed) fora de sessão válida.
 * - Sessões privilegiadas (aprovador_humano / administrador_governanca) bloqueadas sem
 *   bootstrap seguro (GX_DEV_OPERATOR_TOKEN ou claim único scrypt em loopback local).
 * - Confiança explícita em proxies (X-Forwarded-* ignorado fora de GX_TRUSTED_PROXIES).
 * - Não expõe o endpoint do Ollama diretamente (RN-GX-160).
 * - Não utiliza chaves de API comerciais externas de IA (RN-GX-161).
 * - Não persiste dados em banco nem ativa monitoramento contínuo.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';

import { assertStartupPolicy } from './src/gx/config/env.ts';
import {
  SYNTHETIC_CONSUMER_FICHES,
  SYNTHETIC_OPERATION_CATALOG,
} from './src/gx/layers/02-identidade-autorizacao.ts';
import { GxEngine } from './src/gx/runtime.ts';
import {
  LocalDevSessionAuthProvider,
  ROLE_PERMISSIONS,
  isLoopbackSocketAddress,
  operatorHasPermission,
  validateRequestHostAndOrigin,
} from './src/gx/security/operator-auth.ts';
import type {
  AuthenticatedOperator,
  OperatorPermission,
  OperatorRole,
  RuntimeAdapterMode,
} from './src/gx/types/contracts.ts';

dotenv.config();

declare global {
  namespace Express {
    interface Request {
      gxOperator?: AuthenticatedOperator;
    }
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';

const app = express();
const engine = new GxEngine();

// Fail-closed antes de abrir listener de rede
assertStartupPolicy(engine.serverConfig, engine.authProvider.homologadoParaProducao);

const PORT = engine.serverConfig.port;
const VALID_ROLES = new Set<string>(Object.keys(ROLE_PERMISSIONS));

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasOnlyKeys(obj: Record<string, unknown>, allowed: ReadonlySet<string>): string[] {
  return Object.keys(obj).filter((k) => !allowed.has(k));
}

function shouldAllowManagedPreviewBind(): boolean {
  if (process.env.GX_BIND_HOST && process.env.GX_BIND_HOST.trim().length > 0) return false;
  return engine.serverConfig.ambiente === 'preview_externo';
}

// Confiança explícita em proxies reversos (padrão: false fora de preview_externo)
app.set(
  'trust proxy',
  engine.serverConfig.trustedProxies.length > 0 ? engine.serverConfig.trustedProxies : false,
);
app.disable('x-powered-by');

// Limite conservador de corpo JSON para impedir abuso de memória
app.use(express.json({ limit: '64kb' }));

// Cabeçalhos básicos de proteção (sem X-Frame-Options para compatibilidade com preview iframe)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  next();
});

// Bloqueio explícito contra tentativa de contornar o núcleo para alcançar Ollama
app.all(
  ['/ollama', '/ollama/*', '/api/generate', '/api/chat', '/api/tags'],
  (_req: Request, res: Response) => {
    res.status(403).json({
      codigo: 'nao_autorizado',
      mensagem:
        'Acesso direto ao runtime Ollama é proibido (RN-GX-160). Utilize apenas /api/gx/v1/*.',
    });
  },
);

// Rate limit leve em memória (janela deslizante de 60s)
const RATE_WINDOW_MS = 60_000;
const apiRateBuckets = new Map<string, number[]>();
const authRateBuckets = new Map<string, number[]>();

function applySlidingRateLimit(
  bucketMap: Map<string, number[]>,
  maxRequests: number,
  key: string,
  res: Response,
  next: NextFunction,
): void {
  const now = Date.now();
  const hits = (bucketMap.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= maxRequests) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      codigo: 'limite_tecnico',
      mensagem: 'Limite técnico de requisições por minuto atingido nesta instância.',
    });
    return;
  }
  hits.push(now);
  bucketMap.set(key, hits);
  if (bucketMap.size > 256) {
    const oldestKey = bucketMap.keys().next().value;
    if (typeof oldestKey === 'string') bucketMap.delete(oldestKey);
  }
  next();
}

function checkRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = (req.ip || req.socket.remoteAddress || 'local').slice(0, 64);
  applySlidingRateLimit(apiRateBuckets, engine.serverConfig.rateLimitPerMinute, ip, res, next);
}

function checkAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = (req.ip || req.socket.remoteAddress || 'local').slice(0, 64);
  applySlidingRateLimit(authRateBuckets, engine.serverConfig.authRateLimitPerMinute, ip, res, next);
}

// Validação de Host, Origin e proxy confiável para todas as rotas /api/gx/v1/*
function checkHostAndOrigin(req: Request, res: Response, next: NextFunction): void {
  const verdict = validateRequestHostAndOrigin({
    method: req.method,
    hostHeader: typeof req.headers.host === 'string' ? req.headers.host : undefined,
    forwardedHostHeader:
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined,
    originHeader: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
    refererHeader: typeof req.headers.referer === 'string' ? req.headers.referer : undefined,
    allowedHosts: engine.serverConfig.allowedHosts,
    socketRemoteAddress: req.socket.remoteAddress,
    trustedProxies: engine.serverConfig.trustedProxies,
    requireOriginOnMutation: false,
  });

  if (!verdict.ok) {
    engine.audit.record({
      correlation_id: 'sec_boundary',
      tarefa_id: 'sec_host_origin',
      evento: 'autenticacao_operador',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: `${req.method} ${req.path}`,
      motivo_codigo: 'host_ou_origem_bloqueada',
      detalhes: {
        motivo: verdict.motivo.slice(0, 120),
        proxy_confiavel: verdict.trustedProxyUsed,
      },
    });
    res.status(403).json({
      codigo: 'nao_autorizado',
      mensagem: 'Requisição bloqueada pela política de Host/Origin.',
    });
    return;
  }
  next();
}

// Middleware central de autenticação e autorização (negação por padrão)
function requirePermission(permission: OperatorPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    const auth = engine.authProvider.authenticate(authHeader);

    if (!auth.ok || !auth.operator) {
      engine.audit.record({
        correlation_id: 'auth_guard',
        tarefa_id: 'auth_negada',
        evento: 'autenticacao_operador',
        produto_id: 'governanca_interna',
        ambiente: engine.serverConfig.ambiente,
        operacao_id: `${req.method} ${req.path}`,
        motivo_codigo: auth.statusCode === 503 ? 'provedor_nao_configurado' : 'nao_autenticado',
        detalhes: {
          permissao_exigida: permission,
          status_http: auth.statusCode,
        },
      });
      res.status(auth.statusCode).json({
        codigo: auth.statusCode === 503 ? 'indisponivel' : 'nao_autorizado',
        mensagem: auth.motivo,
      });
      return;
    }

    if (!operatorHasPermission(auth.operator, permission)) {
      engine.audit.record({
        correlation_id: 'auth_guard',
        tarefa_id: 'auth_permissao_negada',
        evento: 'autenticacao_operador',
        produto_id: 'governanca_interna',
        ambiente: engine.serverConfig.ambiente,
        operacao_id: `${req.method} ${req.path}`,
        motivo_codigo: 'permissao_negada',
        detalhes: {
          operador_id: auth.operator.operador_id,
          funcao: auth.operator.funcao,
          permissao_exigida: permission,
        },
      });
      res.status(403).json({
        codigo: 'nao_autorizado',
        mensagem: `Permissão insuficiente para esta operação (${permission}).`,
      });
      return;
    }

    req.gxOperator = auth.operator;
    next();
  };
}

app.use('/api/gx/v1', checkHostAndOrigin, checkRateLimit);

// Endpoint público mínimo de disponibilidade (sem detalhes internos sensíveis)
app.get('/api/gx/v1/health', (_req: Request, res: Response) => {
  const isDevSessionProvider = engine.authProvider instanceof LocalDevSessionAuthProvider;
  const envAllowed =
    engine.serverConfig.ambiente === 'desenvolvimento' ||
    engine.serverConfig.ambiente === 'preview_externo';

  res.json({
    ok: true,
    ambiente: engine.serverConfig.ambiente,
    auth_dev_bootstrap_enabled: envAllowed && isDevSessionProvider,
    auth_bootstrap_modo: isDevSessionProvider
      ? engine.authProvider.getBootstrapMode()
      : 'producao_nao_configurada',
    requires_dev_secret: isDevSessionProvider
      ? engine.authProvider.isConfiguredWithEnvToken()
      : false,
    dev_admin_claim_allowed: isDevSessionProvider ? engine.authProvider.canClaimLocalAdmin() : false,
    dev_admin_claimed: isDevSessionProvider ? engine.authProvider.hasClaimedLocalAdmin() : false,
    privileged_roles_enabled: isDevSessionProvider
      ? engine.authProvider.arePrivilegedRolesEnabled()
      : false,
    allowed_roles: isDevSessionProvider
      ? engine.authProvider.getAllowedRolesForCurrentState()
      : [],
    producao_homologada: engine.authProvider.homologadoParaProducao,
    simulacao_habilitada: engine.serverConfig.simulationControlsEnabled,
  });
});

// Registro único em memória de senha de bootstrap para funções privilegiadas (EXCLUSIVO loopback local)
app.post('/api/gx/v1/auth/claim-dev-admin', checkAuthRateLimit, (req: Request, res: Response) => {
  if (
    engine.serverConfig.ambiente !== 'desenvolvimento' ||
    !(engine.authProvider instanceof LocalDevSessionAuthProvider)
  ) {
    res.status(403).json({
      codigo: 'nao_autorizado',
      mensagem: 'Claim de bootstrap local é proibido fora do ambiente desenvolvimento loopback.',
    });
    return;
  }

  // Garante origem TCP loopback direta e ausência de cabeçalhos de proxy encaminhados
  const hasForwardedHeaders = Boolean(
    req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'],
  );
  if (!isLoopbackSocketAddress(req.socket.remoteAddress) || hasForwardedHeaders) {
    res.status(403).json({
      codigo: 'nao_autorizado',
      mensagem: 'Claim de bootstrap administrativo aceito somente por conexão loopback direta.',
    });
    return;
  }

  if (!isPlainObject(req.body)) {
    res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
    return;
  }

  const unexpected = hasOnlyKeys(req.body, new Set(['senha_bootstrap']));
  if (unexpected.length > 0 || typeof req.body.senha_bootstrap !== 'string') {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Informe exclusivamente senha_bootstrap (texto mínimo de 12 caracteres).',
    });
    return;
  }

  const claim = engine.authProvider.claimLocalAdminPassword(req.body.senha_bootstrap);
  engine.audit.record({
    correlation_id: 'auth_bootstrap',
    tarefa_id: 'auth_claim_dev_admin',
    evento: 'decisao_administrativa',
    produto_id: 'governanca_interna',
    ambiente: engine.serverConfig.ambiente,
    operacao_id: 'registrar_bootstrap_local_admin',
    motivo_codigo: claim.ok ? 'claim_scrypt_registrado' : 'claim_recusado',
    detalhes: {
      sucesso: claim.ok,
      status_http: claim.statusCode,
    },
  });

  if (!claim.ok) {
    res.status(claim.statusCode).json({
      codigo: claim.statusCode === 400 ? 'contexto_invalido' : 'nao_autorizado',
      mensagem: claim.motivo,
    });
    return;
  }

  res.status(201).json({
    ok: true,
    mensagem: claim.motivo,
    allowed_roles: engine.authProvider.getAllowedRolesForCurrentState(),
  });
});

// Emissão de sessão efêmera (EXCLUSIVA de desenvolvimento / preview_externo com política restrita)
app.post('/api/gx/v1/auth/local-session', checkAuthRateLimit, (req: Request, res: Response) => {
  const envAllowed =
    engine.serverConfig.ambiente === 'desenvolvimento' ||
    engine.serverConfig.ambiente === 'preview_externo';

  if (!envAllowed || !(engine.authProvider instanceof LocalDevSessionAuthProvider)) {
    res.status(403).json({
      codigo: 'nao_autorizado',
      mensagem: 'Emissão de sessão local efêmera é proibida neste ambiente.',
    });
    return;
  }

  if (!isPlainObject(req.body)) {
    res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
    return;
  }

  const unexpected = hasOnlyKeys(req.body, new Set(['operador_id', 'funcao', 'dev_token']));
  if (unexpected.length > 0) {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: `Campos não permitidos: ${unexpected.slice(0, 5).join(', ')}.`,
    });
    return;
  }

  const operadorId = req.body.operador_id;
  const funcao = req.body.funcao;
  const devToken = req.body.dev_token;

  if (typeof operadorId !== 'string' || typeof funcao !== 'string' || !VALID_ROLES.has(funcao)) {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Informe operador_id válido e funcao reconhecida.',
    });
    return;
  }

  if (devToken !== undefined && typeof devToken !== 'string') {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Campo dev_token deve ser texto.',
    });
    return;
  }

  const issued = engine.authProvider.issueSession({
    operadorId,
    funcao: funcao as OperatorRole,
    suppliedSecret: devToken,
  });

  if (!issued.ok) {
    engine.audit.record({
      correlation_id: 'auth_session',
      tarefa_id: 'auth_emissao_negada',
      evento: 'autenticacao_operador',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'emitir_sessao_dev',
      motivo_codigo: issued.statusCode === 401 ? 'credencial_bootstrap_invalida' : 'recusada',
      detalhes: {
        funcao_solicitada: funcao,
        status_http: issued.statusCode,
      },
    });
    res.status(issued.statusCode).json({
      codigo: 'nao_autorizado',
      mensagem: issued.motivo,
    });
    return;
  }

  engine.audit.record({
    correlation_id: 'auth_session',
    tarefa_id: 'auth_emissao_ok',
    evento: 'autenticacao_operador',
    produto_id: 'governanca_interna',
    ambiente: engine.serverConfig.ambiente,
    operacao_id: 'emitir_sessao_dev',
    motivo_codigo: 'sessao_dev_emitida',
    detalhes: {
      operador_id: issued.operator.operador_id,
      funcao: issued.operator.funcao,
      metodo: issued.operator.metodo_autenticacao,
    },
  });

  res.status(201).json({
    token: issued.token,
    expira_em: issued.expira_em,
    operador: issued.operator,
    aviso: 'Sessão efêmera exclusiva de desenvolvimento/preview em memória. Não é autenticação de produção.',
  });
});

app.get('/api/gx/v1/auth/me', requirePermission('status:read'), (req: Request, res: Response) => {
  res.json({
    operador: req.gxOperator,
    autenticacao_provedor: engine.authProvider.nome,
    producao_homologada: engine.authProvider.homologadoParaProducao,
  });
});

app.post('/api/gx/v1/auth/logout', (req: Request, res: Response) => {
  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
  const auth = engine.authProvider.authenticate(authHeader);
  let revoked = false;
  if (engine.authProvider instanceof LocalDevSessionAuthProvider) {
    revoked = engine.authProvider.revokeToken(authHeader);
  }
  if (auth.ok && auth.operator) {
    engine.audit.record({
      correlation_id: 'auth_session',
      tarefa_id: 'auth_logout',
      evento: 'autenticacao_operador',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'encerrar_sessao_dev',
      motivo_codigo: revoked ? 'sessao_revogada' : 'logout_solicitado',
      detalhes: {
        operador_id: auth.operator.operador_id,
        funcao: auth.operator.funcao,
      },
    });
  }
  res.json({ ok: true, revogada: revoked });
});

// Estado técnico consolidado da fundação (autenticado, sob demanda)
app.get('/api/gx/v1/status', requirePermission('status:read'), async (_req: Request, res: Response) => {
  try {
    const summary = await engine.getStatusSummary();
    res.json(summary);
  } catch {
    res.status(500).json({
      codigo: 'erro_interno',
      mensagem: 'Falha ao consultar estado técnico da fundação.',
    });
  }
});

// Submissão de tarefa sintética através das 10 camadas governadas
app.post('/api/gx/v1/tasks', requirePermission('tasks:submit'), async (req: Request, res: Response) => {
  try {
    const result = await engine.orchestrator.submit(req.body);
    const statusCode =
      result.estado === 'concluida' || result.estado === 'concluida_com_incerteza'
        ? 200
        : result.estado === 'aguardando_aprovacao'
          ? 202
          : result.estado === 'indisponivel'
            ? 503
            : result.motivo_codigo === 'nao_autorizado'
              ? 403
              : result.motivo_codigo === 'operacao_desconhecida'
                ? 404
                : 400;
    res.status(statusCode).json(result);
  } catch {
    res.status(500).json({
      codigo: 'erro_interno',
      mensagem: 'Erro interno tratado sem exposição de detalhes.',
    });
  }
});

// Listagem em memória de tarefas da sessão atual
app.get('/api/gx/v1/tasks', requirePermission('tasks:read'), (_req: Request, res: Response) => {
  res.json({
    memoria_persistente: false,
    tarefas: engine.orchestrator.listTasks(40),
  });
});

// Aprovação ou negação humana explícita Classe B (identidade derivada EXCLUSIVAMENTE do operador autenticado)
app.post(
  '/api/gx/v1/tasks/:taskId/approval',
  requirePermission('tasks:approve_class_b'),
  async (req: Request, res: Response) => {
    const taskId = req.params.taskId;
    if (!/^gx_[a-f0-9]{10}$/.test(taskId)) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Identificador de tarefa inválido.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
      return;
    }

    const unexpected = hasOnlyKeys(req.body, new Set(['aprovado', 'justificativa']));
    if (unexpected.length > 0) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem:
          'A aprovação aceita somente aprovado e justificativa; a identidade do aprovador é derivada da sessão autenticada.',
      });
      return;
    }

    if (
      typeof req.body.aprovado !== 'boolean' ||
      typeof req.body.justificativa !== 'string' ||
      req.body.justificativa.trim().length < 3 ||
      req.body.justificativa.length > 240
    ) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Informe aprovado (boolean) e justificativa entre 3 e 240 caracteres.',
      });
      return;
    }

    const operator = req.gxOperator;
    if (!operator) {
      res.status(401).json({
        codigo: 'nao_autorizado',
        mensagem: 'Operador autenticado não encontrado na requisição.',
      });
      return;
    }

    const outcome = await engine.orchestrator.resolveHumanApproval(taskId, operator, {
      aprovado: req.body.aprovado,
      justificativa: req.body.justificativa.trim(),
    });

    if (!outcome.ok) {
      res.status(outcome.statusCode).json({
        codigo: outcome.codigo,
        mensagem: outcome.mensagem,
      });
      return;
    }

    res.status(outcome.statusCode).json(outcome.response);
  },
);

// Auditoria sanitizada em memória (parâmetros estritos)
app.get('/api/gx/v1/audit', requirePermission('audit:read'), (req: Request, res: Response) => {
  const queryKeys = Object.keys(req.query);
  const invalidKeys = queryKeys.filter((k) => k !== 'limit');
  if (invalidKeys.length > 0) {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Parâmetros de consulta não permitidos.',
    });
    return;
  }

  let limit = 80;
  if (req.query.limit !== undefined) {
    if (typeof req.query.limit !== 'string' || !/^\d{1,3}$/.test(req.query.limit)) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Parâmetro limit deve ser inteiro entre 1 e 200.',
      });
      return;
    }
    const parsed = Number.parseInt(req.query.limit, 10);
    if (parsed < 1 || parsed > 200) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Parâmetro limit deve estar entre 1 e 200.',
      });
      return;
    }
    limit = parsed;
  }

  res.json({
    memoria_persistente: false,
    total_sessao: engine.audit.getTotalRecorded(),
    eventos: engine.audit.list(limit),
  });
});

// Limpeza de auditoria com meta-registro obrigatório da ação administrativa
app.delete('/api/gx/v1/audit', requirePermission('audit:clear'), (req: Request, res: Response) => {
  const removedBeforeClear = engine.audit.list(engine.audit.getCapacity()).length;
  engine.audit.clear();
  engine.audit.record({
    correlation_id: 'gov_audit_clear',
    tarefa_id: 'gov_audit_clear',
    evento: 'auditoria_limpa',
    produto_id: 'governanca_interna',
    ambiente: engine.serverConfig.ambiente,
    operacao_id: 'limpar_auditoria_sessao',
    motivo_codigo: 'limpeza_administrativa_registrada',
    detalhes: {
      operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
      funcao: req.gxOperator?.funcao ?? 'desconhecida',
      eventos_descartados: removedBeforeClear,
    },
  });
  res.json({ ok: true, eventos_restantes: 1, meta_registro: true });
});

// Controle explícito de kill switch (global, por consumidor ou por operação)
app.post(
  '/api/gx/v1/governance/kill-switch',
  requirePermission('governance:kill_switch'),
  (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
      return;
    }

    const unexpected = hasOnlyKeys(
      req.body,
      new Set(['global', 'consumidores', 'operacoes', 'motivo']),
    );
    if (unexpected.length > 0) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: `Campos não permitidos: ${unexpected.slice(0, 5).join(', ')}.`,
      });
      return;
    }

    if (req.body.global !== undefined && typeof req.body.global !== 'boolean') {
      res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Campo global inválido.' });
      return;
    }
    if (
      req.body.consumidores !== undefined &&
      (!Array.isArray(req.body.consumidores) ||
        req.body.consumidores.length > 32 ||
        req.body.consumidores.some((c) => typeof c !== 'string' || c.length > 64))
    ) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Campo consumidores deve ser lista de textos (máx. 32).',
      });
      return;
    }
    if (
      req.body.operacoes !== undefined &&
      (!Array.isArray(req.body.operacoes) ||
        req.body.operacoes.length > 32 ||
        req.body.operacoes.some((o) => typeof o !== 'string' || o.length > 64))
    ) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Campo operacoes deve ser lista de textos (máx. 32).',
      });
      return;
    }
    if (
      req.body.motivo !== undefined &&
      (typeof req.body.motivo !== 'string' || req.body.motivo.length > 180)
    ) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Campo motivo deve ter no máximo 180 caracteres.',
      });
      return;
    }

    const updated = engine.policy.updateKillSwitch({
      global: req.body.global as boolean | undefined,
      consumidores: req.body.consumidores as string[] | undefined,
      operacoes: req.body.operacoes as string[] | undefined,
      motivo: req.body.motivo as string | undefined,
    });

    engine.audit.record({
      correlation_id: 'gov_manual',
      tarefa_id: 'gov_kill_switch',
      evento: 'kill_switch_alterado',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'atualizar_kill_switch',
      motivo_codigo: updated.global ? 'ativado' : 'atualizado',
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
        global: updated.global,
        consumidores_bloqueados: updated.consumidores.length,
        operacoes_bloqueadas: updated.operacoes.length,
        motivo: updated.motivo,
      },
    });

    res.json(updated);
  },
);

// Alternância controlada entre modo simulado local e tentativa de Ollama privado
app.post(
  '/api/gx/v1/governance/runtime-mode',
  requirePermission('governance:runtime_mode'),
  async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
      return;
    }
    const unexpected = hasOnlyKeys(req.body, new Set(['mode']));
    if (unexpected.length > 0) {
      res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Campo inesperado.' });
      return;
    }
    const mode = req.body.mode;
    if (mode !== 'simulated' && mode !== 'ollama') {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Modo inválido. Valores aceitos: "simulated" ou "ollama".',
      });
      return;
    }
    if (mode === 'simulated' && !engine.serverConfig.simulationControlsEnabled) {
      res.status(403).json({
        codigo: 'nao_autorizado',
        mensagem: 'Modo simulado está desabilitado pela política de ambiente do servidor.',
      });
      return;
    }
    engine.setRuntimeMode(mode as RuntimeAdapterMode);
    engine.audit.record({
      correlation_id: 'gov_manual',
      tarefa_id: 'gov_runtime_mode',
      evento: 'decisao_administrativa',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'alterar_runtime_mode',
      motivo_codigo: mode,
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
        novo_modo: mode,
      },
    });
    res.json(await engine.getStatusSummary());
  },
);

// Reinicialização manual do circuit breaker após teste de degradação
app.post(
  '/api/gx/v1/governance/reset-circuit-breaker',
  requirePermission('governance:reset_cb'),
  async (req: Request, res: Response) => {
    if (req.body !== undefined && isPlainObject(req.body) && Object.keys(req.body).length > 0) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Esta operação não aceita parâmetros no corpo JSON.',
      });
      return;
    }
    engine.orchestrator.resetCircuitBreaker();
    engine.audit.record({
      correlation_id: 'gov_manual',
      tarefa_id: 'gov_reset_cb',
      evento: 'decisao_administrativa',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'reset_circuit_breaker',
      motivo_codigo: 'reiniciado',
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
      },
    });
    res.json(await engine.getStatusSummary());
  },
);

// Execução isolada de auto-verificação dos 14 controles centrais da Missão 01
app.post(
  '/api/gx/v1/self-check',
  requirePermission('governance:self_check'),
  async (req: Request, res: Response) => {
    const report = await engine.runSelfCheck();
    engine.audit.record({
      correlation_id: 'gov_self_check',
      tarefa_id: 'gov_self_check',
      evento: 'decisao_administrativa',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'executar_self_check',
      motivo_codigo: report.reprovados === 0 ? 'ok' : 'falha_verificacao',
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
        total: report.total,
        aprovados: report.aprovados,
        reprovados: report.reprovados,
      },
    });
    res.json(report);
  },
);

// Diagnóstico técnico real sob demanda do runtime Ollama privado (Missão 02)
app.post(
  '/api/gx/v1/runtime/diagnostic',
  requirePermission('governance:self_check'),
  async (req: Request, res: Response) => {
    let runInferenceProbe = false;
    if (req.body !== undefined && isPlainObject(req.body)) {
      const unexpected = hasOnlyKeys(req.body, new Set(['run_inference_probe']));
      if (unexpected.length > 0) {
        res.status(400).json({
          codigo: 'contexto_invalido',
          mensagem: 'Parâmetros não permitidos no diagnóstico do runtime.',
        });
        return;
      }
      if (
        req.body.run_inference_probe !== undefined &&
        typeof req.body.run_inference_probe !== 'boolean'
      ) {
        res.status(400).json({
          codigo: 'contexto_invalido',
          mensagem: 'Campo run_inference_probe deve ser booleano.',
        });
        return;
      }
      runInferenceProbe = req.body.run_inference_probe === true;
    }

    const report = await engine.runRuntimeDiagnostic({ runInferenceProbe });
    engine.audit.record({
      correlation_id: 'gov_runtime_diag',
      tarefa_id: 'gov_runtime_diag',
      evento: 'decisao_administrativa',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'executar_diagnostico_ollama',
      motivo_codigo: report.servico_disponivel ? 'servico_acessivel' : 'servico_indisponivel',
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
        servico_disponivel: report.servico_disponivel,
        modelo_disponivel: report.modelo_disponivel,
        capacidade_inferencia: report.capacidade_inferencia,
        erro_categoria: report.erro_categoria,
      },
    });
    res.json(report);
  },
);

// Execução isolada da bateria sintética de qualidade PT-BR (Missão 02)
app.post(
  '/api/gx/v1/runtime/quality-suite',
  requirePermission('governance:self_check'),
  async (req: Request, res: Response) => {
    let targetMode: RuntimeAdapterMode = engine.orchestrator.getRuntimeMode();
    if (req.body !== undefined && isPlainObject(req.body)) {
      const unexpected = hasOnlyKeys(req.body, new Set(['target_mode']));
      if (unexpected.length > 0) {
        res.status(400).json({
          codigo: 'contexto_invalido',
          mensagem: 'Parâmetros não permitidos na bateria de qualidade.',
        });
        return;
      }
      if (req.body.target_mode !== undefined) {
        if (req.body.target_mode !== 'simulated' && req.body.target_mode !== 'ollama') {
          res.status(400).json({
            codigo: 'contexto_invalido',
            mensagem: 'target_mode inválido. Use "simulated" ou "ollama".',
          });
          return;
        }
        targetMode = req.body.target_mode;
      }
    }

    if (targetMode === 'simulated' && !engine.serverConfig.simulationControlsEnabled) {
      res.status(403).json({
        codigo: 'nao_autorizado',
        mensagem: 'Execução simulada está desabilitada pela política deste ambiente.',
      });
      return;
    }

    const report = await engine.runQualityEvaluation(targetMode);
    engine.audit.record({
      correlation_id: 'gov_quality_suite',
      tarefa_id: 'gov_quality_suite',
      evento: 'decisao_administrativa',
      produto_id: 'governanca_interna',
      ambiente: engine.serverConfig.ambiente,
      operacao_id: 'executar_bateria_qualidade',
      motivo_codigo: report.status_geral,
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
        modo_execucao: report.modo_execucao,
        inferencia_real_qwen: report.inferencia_real_qwen,
        aprovados: report.aprovados,
        reprovados: report.reprovados,
        nao_executados: report.nao_executados,
      },
    });
    res.json(report);
  },
);

// Catálogo tipado de ferramentas sintéticas (Missão 03 — somente metadados, sem efeito externo)
app.get('/api/gx/v1/tools', requirePermission('status:read'), (_req: Request, res: Response) => {
  res.json({
    catalogo_versao: 'gx-tools-v1',
    efeito_externo_real: false,
    aviso:
      'Catálogo sintético da Missão 03. Nenhum produto real está conectado e nenhuma execução externa real ocorre.',
    ferramentas: engine.tools.listTools(),
  });
});

// Preparação e simulação dry-run de ferramenta controlada (Missão 03 — zero efeito colateral)
const DRY_RUN_ALLOWED_KEYS = new Set([
  'ferramenta_id',
  'produto_id',
  'operacao_id',
  'usuario_ref',
  'parametros',
  'finalidade',
]);

const FORBIDDEN_AUTHORITY_KEYS_API = new Set([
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

app.post(
  '/api/gx/v1/tools/dry-run',
  requirePermission('tasks:submit'),
  (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
      return;
    }

    const bodyKeys = Object.keys(req.body);
    const authorityClaim =
      bodyKeys.find((k) => FORBIDDEN_AUTHORITY_KEYS_API.has(k.trim().toLowerCase())) ??
      (isPlainObject(req.body.parametros)
        ? Object.keys(req.body.parametros).find((k) =>
            FORBIDDEN_AUTHORITY_KEYS_API.has(k.trim().toLowerCase()),
          ) ?? null
        : null);

    if (!authorityClaim) {
      const unexpected = hasOnlyKeys(req.body, DRY_RUN_ALLOWED_KEYS);
      if (unexpected.length > 0) {
        res.status(400).json({
          codigo: 'contexto_invalido',
          mensagem: `Campos não permitidos: ${unexpected.slice(0, 5).join(', ')}.`,
        });
        return;
      }
    }

    const ferramentaId =
      typeof req.body.ferramenta_id === 'string' ? req.body.ferramenta_id.trim() : '';
    const produtoId = typeof req.body.produto_id === 'string' ? req.body.produto_id.trim() : '';
    const operacaoId = typeof req.body.operacao_id === 'string' ? req.body.operacao_id.trim() : '';
    const usuarioRef = typeof req.body.usuario_ref === 'string' ? req.body.usuario_ref.trim() : '';
    const finalidade =
      typeof req.body.finalidade === 'string' ? req.body.finalidade.trim() : undefined;

    if (!ferramentaId || !produtoId || !operacaoId) {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Informe ferramenta_id, produto_id e operacao_id válidos.',
      });
      return;
    }

    if (req.body.finalidade !== undefined && typeof req.body.finalidade !== 'string') {
      res.status(400).json({
        codigo: 'contexto_invalido',
        mensagem: 'Campo finalidade deve ser texto.',
      });
      return;
    }

    const consumer = SYNTHETIC_CONSUMER_FICHES.find((c) => c.produto_id === produtoId) ?? null;
    const operation =
      SYNTHETIC_OPERATION_CATALOG.find((op) => op.operacao_id === operacaoId) ?? null;

    const report = engine.tools.prepareDryRun({
      ferramentaId,
      operator: req.gxOperator,
      consumer: consumer ?? {
        produto_id: produtoId,
        nome: 'nao_autorizado',
        ambientes_permitidos: [],
        finalidades_permitidas: [],
        operacoes_autorizadas: [],
        versao_contrato_exigida: 'gx-v1-foundation',
        ativo: false,
        sintetico: true,
      },
      operation: operation ?? {
        operacao_id: operacaoId,
        titulo: 'desconhecida',
        descricao: 'desconhecida',
        classe_acao: 'C',
        campos_permitidos: [],
        classe_dado_maxima: 'C0',
        sintetica_teste: true,
      },
      usuarioRef,
      finalidade,
      argumentos: req.body.parametros,
      tentativaAutoridadeInterna: authorityClaim,
    });

    // Auditoria sanitizada: nunca grava valores brutos de parametros
    engine.audit.record({
      correlation_id: 'tools_dry_run',
      tarefa_id: `dry_${report.ferramenta_id.slice(0, 24)}`,
      evento: 'decisao_ferramenta',
      produto_id: report.produto_id,
      ambiente: engine.serverConfig.ambiente,
      operacao_id: report.operacao_id,
      motivo_codigo: report.decisao,
      detalhes: {
        operador_id: req.gxOperator?.operador_id ?? 'desconhecido',
        funcao: req.gxOperator?.funcao ?? 'desconhecida',
        ferramenta_id: report.ferramenta_id,
        classe_acao: report.classe_acao ?? 'desconhecida',
        decisao: report.decisao,
        autorizado_para_simulacao: report.autorizado_para_simulacao,
        execucao_real_ocorreu: false,
        parametros_validados_count: report.parametros_validados_nomes.length,
        status_http: report.status_http_sugerido,
      },
    });

    res.status(report.status_http_sugerido).json(report);
  },
);

// Qualquer outra rota /api/* retorna 404 JSON explícito
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({
    codigo: 'operacao_desconhecida',
    mensagem: 'Rota de API não encontrada.',
  });
});

// Tratamento sanitizado de erros (sem vazar stack trace ou detalhes internos)
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'JSON malformado na solicitação.',
    });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({
      codigo: 'limite_tecnico',
      mensagem: 'Corpo JSON excedeu o limite técnico de 64 KB.',
    });
    return;
  }
  if (req.path.startsWith('/api/')) {
    res.status(500).json({
      codigo: 'erro_interno',
      mensagem: 'Erro interno tratado sem exposição de detalhes.',
    });
    return;
  }
  next(err);
});

let httpServer: http.Server | null = null;

function registerShutdownHandlers(server: http.Server): void {
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`GX-IA-EX encerrando graciosamente (${signal})...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => {
      process.exit(1);
    }, 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const managedPreviewBind = shouldAllowManagedPreviewBind();
  const bindHost = managedPreviewBind ? '0.0.0.0' : engine.serverConfig.bindHost;

  httpServer = app.listen(PORT, bindHost, () => {
    console.log(
      `GX-IA-EX Fundação Técnica (${engine.serverConfig.ambiente}) ativa em http://${bindHost}:${PORT}`,
    );
    if (managedPreviewBind) {
      console.log(
        'AVISO: Perfil preview_externo detectado — funções privilegiadas exigem GX_DEV_OPERATOR_TOKEN (>= 16 chars).',
      );
    }
    if (!engine.authProvider.homologadoParaProducao) {
      console.log(
        `AVISO: Provedor de autenticação atual = ${engine.authProvider.nome} (NÃO homologado para produção).`,
      );
    }
  });

  registerShutdownHandlers(httpServer);
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor GX-IA-EX:', err instanceof Error ? err.message : err);
  process.exit(1);
});
