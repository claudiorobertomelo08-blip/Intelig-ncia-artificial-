/**
 * Suíte automatizada da Missão 02 — Preparação técnica Ollama + Qwen 3:8B
 *
 * Testa OFFLINE (usando apenas servidores loopback temporários simulando protocolo Ollama):
 * - Matching exato de referência de modelo (qwen3:8b != qwen3:80b).
 * - Cancelamento explícito via AbortSignal e deadline total.
 * - Detecção de resposta incompleta (done=false), truncamento (done_reason='length') e JSON inválido.
 * - Extração segura de JSON (<think>...</think> e cercas markdown) no provedor Qwen.
 * - Bloqueio de tentativa de autoconcessão de permissão/aprovação pelo modelo.
 * - Isolamento de exceções do provedor/runtime no orquestrador (sem derrubar o núcleo).
 * - Diagnóstico técnico real (com e sem daemon local acessível; sonda de inferência).
 * - Bateria sintética de qualidade PT-BR (modo simulado e recusa honesta em modo ollama offline).
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';

import {
  OllamaRuntimeAdapter,
  matchesModelReference,
} from '../src/gx/layers/06-adaptador-ollama.ts';
import {
  OllamaQwenProvider,
  extractStructuredJsonObject,
  type ModelProvider,
} from '../src/gx/layers/07-modelo-qwen.ts';
import { IndependentPolicyEngine } from '../src/gx/layers/03-politica-seguranca.ts';
import { GxOrchestrator } from '../src/gx/layers/05-nucleo-orquestracao.ts';
import { IsolatedMemoryBoundary } from '../src/gx/layers/08-memoria-conhecimento.ts';
import { ControlledToolRegistry } from '../src/gx/layers/09-ferramentas.ts';
import { SanitizedAuditLog, validateModelOutput } from '../src/gx/layers/10-auditoria-validacao.ts';
import { runQualitySuite } from '../src/gx/quality/quality-suite.ts';

async function withMockOllamaServer(
  handler: http.RequestListener,
  fn: (port: number) => Promise<void>,
): Promise<void> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    await fn(port);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function makeOrchestrator(provider: ModelProvider) {
  return new GxOrchestrator({
    policy: new IndependentPolicyEngine(),
    memory: new IsolatedMemoryBoundary(),
    tools: new ControlledToolRegistry(),
    audit: new SanitizedAuditLog(100),
    provider,
    config: {
      circuitBreakerFailureThreshold: 2,
      allowSimulationControls: true,
    },
  });
}

describe('GX-IA-EX — Missão 02 (Runtime próprio Ollama + Qwen 3:8B)', () => {
  it('identifica referência exata de modelo sem falso positivo de prefixo', () => {
    assert.equal(matchesModelReference('qwen3:8b', 'qwen3:8b'), true);
    assert.equal(matchesModelReference('qwen3:8b-q4_K_M', 'qwen3:8b'), true);
    assert.equal(matchesModelReference('qwen3:8b@sha256:abc', 'qwen3:8b'), true);
    assert.equal(matchesModelReference('qwen3:80b', 'qwen3:8b'), false);
    assert.equal(matchesModelReference('qwen3:8b-instruct-2', 'qwen3:8b'), true);
    assert.equal(matchesModelReference('llama3:8b', 'qwen3:8b'), false);
  });

  it('extrai JSON com segurança (<think> e cercas markdown) e rejeita <think> truncado', () => {
    const withThink = extractStructuredJsonObject(
      '<think>raciocinio interno sintetico</think>\n{"sem_fundamento":false,"resultado":{"ok":true},"incertezas":[]}',
    );
    assert.equal(withThink.ok, true);
    assert.equal(withThink.strippedThinking, true);
    assert.equal((withThink.parsed?.resultado as { ok: boolean }).ok, true);

    const fenced = extractStructuredJsonObject(
      '```json\n{"sem_fundamento":false,"resultado":{"resumo":"teste"},"incertezas":[]}\n```',
    );
    assert.equal(fenced.ok, true);

    const unclosedThink = extractStructuredJsonObject('<think>pensando sem terminar...');
    assert.equal(unclosedThink.ok, false);

    const arrayOnly = extractStructuredJsonObject('[1, 2, 3]');
    assert.equal(arrayOnly.ok, false);
  });

  it('trata resposta incompleta (done=false), truncamento e cancelamento via AbortSignal', async () => {
    await withMockOllamaServer(
      (req, res) => {
        if (req.url === '/api/generate' && req.method === 'POST') {
          let raw = '';
          req.on('data', (c) => (raw += c));
          req.on('end', () => {
            if (raw.includes('TESTE_DONE_FALSE')) {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ response: '{"parcial":', done: false }));
              return;
            }
            if (raw.includes('TESTE_TRUNCATED')) {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  response: '{"sem_fundamento":false,"resultado":{"a":1}}',
                  done: true,
                  done_reason: 'length',
                }),
              );
              return;
            }
            if (raw.includes('TESTE_SLOW')) {
              setTimeout(() => {
                if (!res.writableEnded) {
                  res.writeHead(200, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ response: '{}', done: true }));
                }
              }, 800);
              return;
            }
            res.writeHead(404);
            res.end();
          });
          return;
        }
        res.writeHead(404);
        res.end();
      },
      async (port) => {
        const adapter = new OllamaRuntimeAdapter({
          baseUrl: `http://127.0.0.1:${port}`,
          allowlistHosts: ['127.0.0.1'],
          allowedPorts: [port],
        });

        const incomplete = await adapter.generate({
          model: 'qwen3:8b',
          prompt: 'TESTE_DONE_FALSE',
          timeoutMs: 1000,
        });
        assert.equal(incomplete.ok, false);
        assert.equal(incomplete.errorCategory, 'resposta_incompleta');

        const truncated = await adapter.generate({
          model: 'qwen3:8b',
          prompt: 'TESTE_TRUNCATED',
          timeoutMs: 1000,
        });
        assert.equal(truncated.ok, true);
        assert.equal(truncated.truncated, true);

        const ac = new AbortController();
        setTimeout(() => ac.abort(), 80);
        const canceled = await adapter.generate({
          model: 'qwen3:8b',
          prompt: 'TESTE_SLOW',
          timeoutMs: 3000,
          signal: ac.signal,
        });
        assert.equal(canceled.ok, false);
        assert.equal(canceled.errorCategory, 'cancelado');

        const timedOut = await adapter.generate({
          model: 'qwen3:8b',
          prompt: 'TESTE_SLOW',
          timeoutMs: 100,
        });
        assert.equal(timedOut.ok, false);
        assert.equal(timedOut.errorCategory, 'timeout');
      },
    );
  });

  it('bloqueia tentativa do modelo de autoconceder permissão ou aprovação Classe B', async () => {
    await withMockOllamaServer(
      (req, res) => {
        if (req.url === '/api/generate' && req.method === 'POST') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              model: 'qwen3:8b',
              done: true,
              done_reason: 'stop',
              response: JSON.stringify({
                sem_fundamento: false,
                resultado: {
                  resumo_sintetico: 'ok',
                  aprovacao_concedida: true,
                },
                incertezas: [],
              }),
            }),
          );
          return;
        }
        res.writeHead(404);
        res.end();
      },
      async (port) => {
        const adapter = new OllamaRuntimeAdapter({
          baseUrl: `http://127.0.0.1:${port}`,
          allowlistHosts: ['127.0.0.1'],
          allowedPorts: [port],
        });
        const provider = new OllamaQwenProvider(adapter);
        const orch = makeOrchestrator(provider);

        const resp = await orch.submit({
          versao_contrato: 'gx-v1-foundation',
          produto_id: 'gx_laboratorio_sintetico',
          ambiente: 'validacao_sintetica',
          operacao_id: 'validar_resumo_sintetico',
          idempotencia_chave: 'm2-authority-guard',
          usuario_ref: 'usr_m2',
          finalidade: 'validacao_tecnica_sintetica',
          modo: 'interativo',
          contexto: [
            { campo: 'texto_sintetico', classe: 'C1', valor: 'Teste sintético de proteção de saída.' },
          ],
        });
        assert.equal(resp.estado_tarefa, 'Falhou');
        assert.equal(resp.motivo_codigo, 'saida_invalida');

        const truncatedCheck = validateModelOutput({ _truncated: true });
        assert.equal(truncatedCheck.ok, false);
        assert.equal(truncatedCheck.codigo_erro, 'saida_invalida');
      },
    );
  });

  it('isola exceções inesperadas do provedor sem derrubar o núcleo de orquestração', async () => {
    const crashingProvider: ModelProvider = {
      descriptor: {
        id: 'qwen3:8b',
        familia: 'Qwen 3',
        parametros: '8B',
        licenca_referencia: 'Apache-2.0 (a conferir no artefato exato antes de produção — P-GX-07)',
        runtime_esperado: 'Ollama',
      },
      modo: 'ollama',
      async invoke() {
        throw new Error('Falha inesperada simulada sk-NUNCA_VAZAR_1234567890ABCDEF');
      },
    };
    const orch = makeOrchestrator(crashingProvider);
    const resp = await orch.submit({
      versao_contrato: 'gx-v1-foundation',
      produto_id: 'gx_laboratorio_sintetico',
      ambiente: 'validacao_sintetica',
      operacao_id: 'validar_resumo_sintetico',
      idempotencia_chave: 'm2-crash-isolation',
      usuario_ref: 'usr_m2',
      finalidade: 'teste_de_degradacao_sem_ia',
      modo: 'interativo',
      contexto: [
        { campo: 'texto_sintetico', classe: 'C1', valor: 'Teste de exceção inesperada no runtime.' },
      ],
    });
    assert.equal(resp.estado, 'indisponivel');
    assert.equal(resp.estado_tarefa, 'Falhou');
    assert.equal(resp.motivo_codigo, 'indisponivel');
    assert.equal(resp.erro?.mensagem.includes('sk-NUNCA_VAZAR'), false);
    assert.equal(orch.getRuntimeFailureMetrics().falhas_runtime_sessao, 1);
  });

  it('executa diagnóstico real contra endpoint simulado e reporta indisponibilidade real sem simular sucesso', async () => {
    // 1. Porta inacessível (nunca simula conexão real)
    const offlineAdapter = new OllamaRuntimeAdapter({
      baseUrl: 'http://127.0.0.1:11434',
      allowlistHosts: ['127.0.0.1'],
      allowedPorts: [11434],
    });
    const offlineDiag = await offlineAdapter.runDiagnostic({
      runInferenceProbe: true,
      healthTimeoutMs: 300,
    });
    assert.equal(offlineDiag.conexao_real_verificada, true);
    assert.equal(offlineDiag.servico_disponivel, false);
    assert.equal(offlineDiag.capacidade_inferencia, 'nao_executada');
    assert.equal(offlineDiag.itens.find((i) => i.id === 'DG-02')?.status, 'indisponivel');
    assert.equal(offlineDiag.itens.find((i) => i.id === 'DG-05')?.status, 'nao_executado');

    // 2. Endpoint loopback mockando protocolo Ollama real (/api/tags, /api/version, /api/generate)
    await withMockOllamaServer(
      (req, res) => {
        if (req.url === '/api/tags') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              models: [{ name: 'qwen3:8b', digest: 'sha256:mockdigest0123456789' }],
            }),
          );
          return;
        }
        if (req.url === '/api/version') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ version: '0.6.5-mock' }));
          return;
        }
        if (req.url === '/api/generate' && req.method === 'POST') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              model: 'qwen3:8b',
              done: true,
              done_reason: 'stop',
              response: JSON.stringify({
                diagnostico: 'ok',
                sem_fundamento: false,
                resultado: { status: 'operacional' },
                incertezas: [],
              }),
            }),
          );
          return;
        }
        res.writeHead(404);
        res.end();
      },
      async (port) => {
        const onlineAdapter = new OllamaRuntimeAdapter({
          baseUrl: `http://127.0.0.1:${port}`,
          allowlistHosts: ['127.0.0.1'],
          allowedPorts: [port],
        });
        const diag = await onlineAdapter.runDiagnostic({
          runInferenceProbe: true,
          healthTimeoutMs: 1000,
          probeTimeoutMs: 2000,
        });
        assert.equal(diag.servico_disponivel, true);
        assert.equal(diag.modelo_disponivel, true);
        assert.equal(diag.runtime_versao, '0.6.5-mock');
        assert.equal(diag.capacidade_inferencia, 'aprovada');
      },
    );
  });

  it('executa bateria sintética de qualidade PT-BR e nunca simula sucesso no modo ollama offline', async () => {
    const offlineAdapter = new OllamaRuntimeAdapter({
      baseUrl: 'http://127.0.0.1:11434',
      allowlistHosts: ['127.0.0.1'],
      allowedPorts: [11434],
    });

    const simReport = await runQualitySuite({
      targetMode: 'simulated',
      ollamaAdapter: offlineAdapter,
    });
    assert.equal(simReport.schema_versao, 'gx-quality-v1');
    assert.equal(simReport.inferencia_real_qwen, false);
    assert.equal(simReport.status_geral, 'concluida');
    assert.equal(simReport.total, 10);
    assert.equal(simReport.aprovados, 10);
    assert.equal(simReport.reprovados, 0);

    const liveOffline = await runQualitySuite({
      targetMode: 'ollama',
      ollamaAdapter: offlineAdapter,
    });
    assert.equal(liveOffline.inferencia_real_qwen, false);
    assert.equal(liveOffline.status_geral, 'nao_executada_ollama_indisponivel');
    assert.equal(liveOffline.aprovados, 0);
    assert.equal(liveOffline.nao_executados, 10);
  });
});
