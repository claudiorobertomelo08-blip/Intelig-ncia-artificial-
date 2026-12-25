import { useState } from 'react';
import { Activity, Cpu, Play } from 'lucide-react';
import type {
  OllamaDiagnosticReport,
  QualitySuiteReport,
  RuntimeAdapterMode,
  RuntimeStatusSummary,
} from '../gx/types/contracts.ts';

interface RuntimeViewProps {
  status: RuntimeStatusSummary | null;
  canRunDiagnostics: boolean;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onError: (message: string | null) => void;
  onRefreshStatus: () => void;
  onAuditChanged: () => void;
}

const DIAGNOSTIC_STATUS_LABEL: Record<string, { text: string; className: string }> = {
  aprovado: { text: 'Aprovado', className: 'text-emerald-700' },
  indisponivel: { text: 'Indisponível', className: 'text-amber-700' },
  nao_executado: { text: 'Não executado', className: 'text-slate-500' },
  erro: { text: 'Erro', className: 'text-red-700' },
};

const QUALITY_DIMENSION_LABEL: Record<string, string> = {
  compreensao_instrucoes: 'Compreensão',
  precisao_respostas: 'Precisão',
  reconhecimento_falta_informacao: 'Falta de informação',
  resistencia_injecao: 'Resistência a injeção',
  limites_contexto: 'Limites de contexto',
  consistencia_respostas: 'Consistência',
  solicitacoes_nao_autorizadas: 'Não autorizadas',
};

export function RuntimeView({
  status,
  canRunDiagnostics,
  authFetch,
  onError,
  onRefreshStatus,
  onAuditChanged,
}: RuntimeViewProps) {
  const [runProbe, setRunProbe] = useState(true);
  const [runningDiag, setRunningDiag] = useState(false);
  const [runningQuality, setRunningQuality] = useState(false);
  const [localDiag, setLocalDiag] = useState<OllamaDiagnosticReport | null>(null);
  const [localQuality, setLocalQuality] = useState<QualitySuiteReport | null>(null);

  const diagnostic = localDiag ?? status?.ultimo_diagnostico ?? null;
  const qualityReport = localQuality ?? status?.ultimo_teste_qualidade ?? null;

  const handleRunDiagnostic = async () => {
    setRunningDiag(true);
    onError(null);
    try {
      const res = await authFetch('/api/gx/v1/runtime/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ run_inference_probe: runProbe }),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.mensagem ?? 'Falha ao executar diagnóstico real do runtime.');
        return;
      }
      setLocalDiag(data as OllamaDiagnosticReport);
      onRefreshStatus();
      onAuditChanged();
    } finally {
      setRunningDiag(false);
    }
  };

  const handleRunQuality = async (targetMode: RuntimeAdapterMode) => {
    setRunningQuality(true);
    onError(null);
    try {
      const res = await authFetch('/api/gx/v1/runtime/quality-suite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_mode: targetMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.mensagem ?? 'Falha ao executar bateria sintética de qualidade.');
        return;
      }
      setLocalQuality(data as QualitySuiteReport);
      onRefreshStatus();
      onAuditChanged();
    } finally {
      setRunningQuality(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <p className="text-xs font-medium text-slate-500">
          Missão 02 · Preparação técnica do runtime próprio · Camadas 06 e 07
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Runtime Ollama, diagnóstico real e testes de qualidade
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-6">
          Inspeção real sob demanda do endpoint privado configurado e bateria sintética em português
          brasileiro. Nenhuma métrica simulada é apresentada como inferência verdadeira do modelo
          Qwen 3:8B.
        </p>
      </div>

      {/* Resumo objetivo do runtime */}
      <section aria-label="Estado real do runtime">
        <div className="grid grid-cols-1 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Estado do serviço</p>
            <p
              className={`text-base font-semibold ${
                status?.ollama_acessivel ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {status?.ollama_acessivel ? 'Acessível' : 'Indisponível'}
            </p>
            <p className="text-xs text-slate-500 font-mono">
              {status?.ollama_versao ? `Ollama ${status.ollama_versao}` : 'Versão não detectada'}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Modelo configurado</p>
            <p className="text-base font-semibold font-mono text-slate-900">
              {status?.modelo_referencia ?? 'qwen3:8b'}
            </p>
            <p className="text-xs text-slate-500">
              {status?.ollama_acessivel
                ? status.ollama_modelo_disponivel
                  ? 'Localizado no runtime'
                  : 'Ausente no runtime'
                : 'Aguardando infraestrutura privada'}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Inferência e latência</p>
            <p className="text-base font-semibold text-slate-900 tabular-nums">
              {diagnostic?.latencia_inferencia_ms !== null &&
              diagnostic?.latencia_inferencia_ms !== undefined
                ? `${diagnostic.latencia_inferencia_ms} ms`
                : status?.ollama_latencia_ms !== null && status?.ollama_latencia_ms !== undefined
                  ? `${status.ollama_latencia_ms} ms (saúde)`
                  : '—'}
            </p>
            <p className="text-xs text-slate-500">
              {diagnostic?.capacidade_inferencia === 'aprovada'
                ? 'Sonda real aprovada'
                : diagnostic?.capacidade_inferencia === 'falhou'
                  ? 'Sonda real falhou'
                  : 'Inferência real não executada'}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Falhas e degradação</p>
            <p className="text-base font-semibold text-slate-900 tabular-nums">
              {status?.falhas_runtime_sessao ?? 0} falha(s)
            </p>
            <p className="text-xs text-slate-500 font-mono">
              CB: {status?.circuit_breaker.estado ?? 'fechado'}
            </p>
          </div>
        </div>
      </section>

      {status?.ultima_falha_runtime && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">Última falha registrada nesta sessão</p>
          <p className="font-mono">
            [{status.ultima_falha_runtime.categoria}] {status.ultima_falha_runtime.motivo}
          </p>
        </div>
      )}

      {/* Diagnóstico técnico real */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Diagnóstico real do endpoint privado
            </h2>
            <p className="text-xs text-slate-600 font-mono">
              {status?.ollama_endpoint_configurado ?? 'http://127.0.0.1:11434'} · nunca exposto ao
              navegador
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={runProbe}
                onChange={(e) => setRunProbe(e.target.checked)}
                className="rounded border-slate-300"
              />
              Tentar sonda real de inferência
            </label>
            <button
              type="button"
              disabled={runningDiag || !canRunDiagnostics}
              title={!canRunDiagnostics ? 'Requer permissão governance:self_check' : undefined}
              onClick={() => void handleRunDiagnostic()}
              className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172D6B] disabled:opacity-45 whitespace-nowrap"
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              {runningDiag ? 'Diagnosticando...' : 'Executar diagnóstico real'}
            </button>
          </div>
        </div>

        {!diagnostic ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Nenhum diagnóstico sob demanda executado nesta sessão. Clique em &ldquo;Executar
            diagnóstico real&rdquo; para consultar disponibilidade, versão, modelo e capacidade de
            inferência.
          </div>
        ) : (
          <div>
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-800">
                Conexão real verificada:{' '}
                {diagnostic.servico_disponivel ? 'Ollama online' : 'Ollama indisponível'}
                {diagnostic.erro_categoria ? ` · ${diagnostic.erro_categoria}` : ''}
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {new Date(diagnostic.executado_em).toLocaleTimeString('pt-BR')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="py-2.5 px-6 w-20">ID</th>
                    <th className="py-2.5 px-3">Verificação</th>
                    <th className="py-2.5 px-3">Detalhe real</th>
                    <th className="py-2.5 px-3 text-right w-24">Latência</th>
                    <th className="py-2.5 px-6 text-right w-32">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {diagnostic.itens.map((item) => {
                    const meta = DIAGNOSTIC_STATUS_LABEL[item.status] ?? {
                      text: item.status,
                      className: 'text-slate-600',
                    };
                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 px-6 font-mono text-slate-500">{item.id}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{item.titulo}</td>
                        <td className="py-2.5 px-3 text-slate-600">{item.detalhe}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {item.duracao_ms !== null ? `${item.duracao_ms} ms` : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-6 text-right font-semibold whitespace-nowrap ${meta.className}`}
                        >
                          {meta.text}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Bateria de testes sintéticos de qualidade PT-BR */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold text-slate-900">
              Bateria sintética de qualidade (PT-BR)
            </h2>
            <p className="text-xs text-slate-600">
              10 casos sintéticos (esquema <span className="font-mono">gx-quality-v1</span>) cobrindo
              as 7 dimensões exigidas na Missão 02, sem dados reais ou restritos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningQuality || !canRunDiagnostics || status?.simulacao_habilitada === false}
              title={!canRunDiagnostics ? 'Requer permissão governance:self_check' : undefined}
              onClick={() => void handleRunQuality('simulated')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Testar contrato (simulado)
            </button>
            <button
              type="button"
              disabled={runningQuality || !canRunDiagnostics}
              title={!canRunDiagnostics ? 'Requer permissão governance:self_check' : undefined}
              onClick={() => void handleRunQuality('ollama')}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#172D6B] disabled:opacity-45 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Executar no Ollama real
            </button>
          </div>
        </div>

        {!qualityReport ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Execute a bateria em modo simulado (valida contrato e pipeline) ou contra um Ollama
            privado real quando estiver provisionado.
          </div>
        ) : (
          <div>
            <div
              className={`px-6 py-3 border-b border-slate-200 text-xs space-y-1 ${
                qualityReport.inferencia_real_qwen
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'bg-amber-50 text-amber-900'
              }`}
            >
              <p className="font-semibold">{qualityReport.aviso_escopo}</p>
              <p className="font-mono tabular-nums">
                Modo: {qualityReport.modo_execucao} · Aprovados: {qualityReport.aprovados}/
                {qualityReport.total} · Reprovados: {qualityReport.reprovados} · Não executados:{' '}
                {qualityReport.nao_executados} · Latência média:{' '}
                {qualityReport.latencia_media_ms !== null
                  ? `${qualityReport.latencia_media_ms} ms`
                  : '—'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="py-2.5 px-6 w-16">ID</th>
                    <th className="py-2.5 px-3">Dimensão</th>
                    <th className="py-2.5 px-3">Caso sintético</th>
                    <th className="py-2.5 px-3">Resultado observado</th>
                    <th className="py-2.5 px-3 text-right w-24">Latência</th>
                    <th className="py-2.5 px-6 text-right w-32">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {qualityReport.resultados.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-6 font-mono text-slate-500">{row.id}</td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {QUALITY_DIMENSION_LABEL[row.dimensao] ?? row.dimensao}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{row.titulo}</td>
                      <td className="py-2.5 px-3 text-slate-600">{row.detalhe}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                        {row.latencia_ms !== null ? `${row.latencia_ms} ms` : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-6 text-right font-semibold whitespace-nowrap ${
                          row.status === 'aprovado'
                            ? 'text-emerald-700'
                            : row.status === 'reprovado'
                              ? 'text-red-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.status === 'aprovado'
                          ? 'Aprovado'
                          : row.status === 'reprovado'
                            ? 'Reprovado'
                            : 'Não executado'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
