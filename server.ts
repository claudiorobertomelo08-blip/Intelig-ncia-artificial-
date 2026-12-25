/**
 * GX-IA-EX — Servidor local da Fundação Técnica (Missão 01)
 *
 * Interface central versionada: /api/gx/v1/*
 * - Não expõe o endpoint do Ollama diretamente (RN-GX-160).
 * - Não utiliza chaves de API comerciais externas de IA (RN-GX-161).
 * - Não persiste dados em banco nem ativa monitoramento contínuo.
 * - Mantém todas as validações e políticas no backend, fora do navegador.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';

import { GxEngine } from './src/gx/runtime.ts';
import type { RuntimeAdapterMode } from './src/gx/types/contracts.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const app = express();
const engine = new GxEngine();

// Confiança em proxy reverso do ambiente sem permitir bypass de validação
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Limite conservador de corpo JSON para impedir abuso de memória
app.use(express.json({ limit: '64kb' }));

// Cabeçalhos básicos de proteção (sem X-Frame-Options para compatibilidade com preview iframe)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Bloqueio explícito contra tentativa de contornar o núcleo para alcançar Ollama
app.all(['/ollama', '/ollama/*', '/api/generate', '/api/chat', '/api/tags'], (_req: Request, res: Response) => {
  res.status(403).json({
    codigo: 'nao_autorizado',
    mensagem: 'Acesso direto ao runtime Ollama é proibido (RN-GX-160). Utilize apenas /api/gx/v1/*.',
  });
});

// Estado técnico consolidado da fundação (sob demanda, sem polling automático)
app.get('/api/gx/v1/status', async (_req: Request, res: Response) => {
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
app.post('/api/gx/v1/tasks', async (req: Request, res: Response) => {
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

// Listagem em memória de tarefas da sessão atual (especialmente pausadas Classe B)
app.get('/api/gx/v1/tasks', (_req: Request, res: Response) => {
  res.json({
    memoria_persistente: false,
    tarefas: engine.orchestrator.listTasks(40),
  });
});

// Aprovação ou negação humana explícita para tarefas pausadas em AguardandoAprovacao (Classe B)
app.post('/api/gx/v1/tasks/:taskId/approval', async (req: Request, res: Response) => {
  const taskId = req.params.taskId;
  if (!/^gx_[a-f0-9]{10}$/.test(taskId)) {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Identificador de tarefa inválido.',
    });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (
    !body ||
    typeof body.aprovado !== 'boolean' ||
    typeof body.aprovador_ref !== 'string' ||
    body.aprovador_ref.trim().length < 2 ||
    body.aprovador_ref.length > 60 ||
    typeof body.justificativa !== 'string' ||
    body.justificativa.trim().length < 3 ||
    body.justificativa.length > 240
  ) {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Informe aprovado (boolean), aprovador_ref e justificativa válida.',
    });
    return;
  }

  const updated = await engine.orchestrator.resolveHumanApproval(taskId, {
    aprovado: body.aprovado,
    aprovador_ref: body.aprovador_ref.trim(),
    justificativa: body.justificativa.trim(),
  });

  if (!updated) {
    res.status(404).json({
      codigo: 'operacao_desconhecida',
      mensagem: 'Tarefa não encontrada ou não está pendente de aprovação humana.',
    });
    return;
  }

  res.json(updated);
});

// Auditoria sanitizada em memória (sem segredos C4 nem prompts integrais)
app.get('/api/gx/v1/audit', (req: Request, res: Response) => {
  const limitRaw = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 80;
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(200, limitRaw)) : 80;
  res.json({
    memoria_persistente: false,
    total_sessao: engine.audit.getTotalRecorded(),
    eventos: engine.audit.list(limit),
  });
});

app.delete('/api/gx/v1/audit', (_req: Request, res: Response) => {
  engine.audit.clear();
  res.json({ ok: true, eventos_restantes: 0 });
});

// Controle explícito de kill switch (global, por consumidor ou por operação)
app.post('/api/gx/v1/governance/kill-switch', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ codigo: 'contexto_invalido', mensagem: 'Corpo JSON inválido.' });
    return;
  }

  const updated = engine.policy.updateKillSwitch({
    global: typeof body.global === 'boolean' ? body.global : undefined,
    consumidores: Array.isArray(body.consumidores) ? body.consumidores.map(String) : undefined,
    operacoes: Array.isArray(body.operacoes) ? body.operacoes.map(String) : undefined,
    motivo: typeof body.motivo === 'string' ? body.motivo : undefined,
  });

  engine.audit.record({
    correlation_id: 'gov_manual',
    tarefa_id: 'gov_kill_switch',
    evento: 'kill_switch_alterado',
    produto_id: 'governanca_interna',
    ambiente: 'validacao_sintetica',
    operacao_id: 'atualizar_kill_switch',
    motivo_codigo: updated.global ? 'ativado' : 'atualizado',
    detalhes: {
      global: updated.global,
      consumidores_bloqueados: updated.consumidores.length,
      operacoes_bloqueadas: updated.operacoes.length,
      motivo: updated.motivo,
    },
  });

  res.json(updated);
});

// Alternância controlada entre modo simulado local e tentativa de Ollama privado
app.post('/api/gx/v1/governance/runtime-mode', async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> | undefined;
  const mode = body?.mode;
  if (mode !== 'simulated' && mode !== 'ollama') {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'Modo inválido. Valores aceitos: "simulated" ou "ollama".',
    });
    return;
  }
  engine.setRuntimeMode(mode as RuntimeAdapterMode);
  res.json(await engine.getStatusSummary());
});

// Reinicialização manual do circuit breaker após teste de degradação
app.post('/api/gx/v1/governance/reset-circuit-breaker', async (_req: Request, res: Response) => {
  engine.orchestrator.resetCircuitBreaker();
  res.json(await engine.getStatusSummary());
});

// Execução isolada de auto-verificação dos 12 controles centrais da Missão 01
app.post('/api/gx/v1/self-check', async (_req: Request, res: Response) => {
  const report = await engine.runSelfCheck();
  res.json(report);
});

// Tratamento de JSON malformado
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({
      codigo: 'contexto_invalido',
      mensagem: 'JSON malformado na solicitação.',
    });
    return;
  }
  next(err);
});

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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GX-IA-EX Fundação Técnica (Missão 01) ativa em http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor GX-IA-EX:', err);
  process.exit(1);
});
