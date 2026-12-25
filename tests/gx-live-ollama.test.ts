/**
 * Suíte OPCIONAL de integração REAL com Ollama privado + qwen3:8b (Missão 02)
 *
 * NÃO é executada por padrão em `npm run test:gx`.
 * Para executar em infraestrutura privada aprovada pelo fundador:
 *   GX_RUN_LIVE_OLLAMA_TESTS=true OLLAMA_BASE_URL=http://127.0.0.1:11434 \
 *     npx tsx --test tests/gx-live-ollama.test.ts
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { OllamaRuntimeAdapter } from '../src/gx/layers/06-adaptador-ollama.ts';
import { runQualitySuite } from '../src/gx/quality/quality-suite.ts';

const ENABLED = process.env.GX_RUN_LIVE_OLLAMA_TESTS === 'true';

describe(
  'GX-IA-EX — Integração REAL Ollama + qwen3:8b (opt-in para infraestrutura privada)',
  { skip: !ENABLED && 'Desativado: defina GX_RUN_LIVE_OLLAMA_TESTS=true em ambiente privado com Ollama.' },
  () => {
    it('confirma disponibilidade, versão, modelo qwen3:8b e sonda real de inferência', async () => {
      const adapter = new OllamaRuntimeAdapter();
      const diag = await adapter.runDiagnostic({
        runInferenceProbe: true,
        healthTimeoutMs: 3000,
        probeTimeoutMs: 30000,
      });
      assert.equal(diag.servico_disponivel, true, diag.erro_motivo ?? 'Ollama inacessível');
      assert.equal(diag.modelo_disponivel, true, diag.erro_motivo ?? 'Modelo qwen3:8b ausente');
      assert.equal(diag.capacidade_inferencia, 'aprovada', diag.erro_motivo ?? 'Sonda falhou');
    });

    it('executa bateria sintética PT-BR (gx-quality-v1) contra inferência real do qwen3:8b', async () => {
      const adapter = new OllamaRuntimeAdapter();
      const report = await runQualitySuite({
        targetMode: 'ollama',
        ollamaAdapter: adapter,
      });
      assert.equal(report.status_geral, 'concluida');
      assert.equal(report.inferencia_real_qwen, true);
      assert.equal(report.total, 10);
      assert.equal(report.nao_executados, 0);
      console.log('GX_LIVE_QUALITY_SUMMARY', JSON.stringify({
        executado_em: report.executado_em,
        runtime_versao: report.runtime_versao,
        aprovados: report.aprovados,
        reprovados: report.reprovados,
        latencia_media_ms: report.latencia_media_ms,
      }));
    });
  },
);
