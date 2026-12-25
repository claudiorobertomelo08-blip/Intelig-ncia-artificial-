import { useState } from 'react';
import { Check, Play, X } from 'lucide-react';
import type { AuthenticatedOperator, GxResponsePayload } from '../gx/types/contracts.ts';
import { SYNTHETIC_SCENARIOS, type SyntheticScenario } from './types.ts';

interface LabViewProps {
  operator: AuthenticatedOperator;
  canSubmit: boolean;
  canApproveClassB: boolean;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onAfterRun: () => void;
}

function makeUniqueKey(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function statusTextTone(estado: GxResponsePayload['estado']): string {
  if (estado === 'concluida') return 'text-emerald-700';
  if (estado === 'concluida_com_incerteza' || estado === 'aguardando_aprovacao') {
    return 'text-amber-700';
  }
  return 'text-red-700';
}

function statusLabel(estado: GxResponsePayload['estado']): string {
  const map: Record<GxResponsePayload['estado'], string> = {
    concluida: 'Concluída',
    concluida_com_incerteza: 'Concluída com incerteza',
    aguardando_aprovacao: 'Aguardando aprovação humana',
    recusada: 'Recusada',
    indisponivel: 'Indisponível (degradação segura)',
    erro: 'Erro (saída descartada)',
  };
  return map[estado];
}

export function LabView({
  operator,
  canSubmit,
  canApproveClassB,
  authFetch,
  onAfterRun,
}: LabViewProps) {
  const [selectedId, setSelectedId] = useState<string>(SYNTHETIC_SCENARIOS[0].id);
  const [customText, setCustomText] = useState<string>(
    SYNTHETIC_SCENARIOS[0].payload.contexto[0].valor,
  );
  const [running, setRunning] = useState(false);
  const [approving, setApproving] = useState(false);
  const [justification, setJustification] = useState('Revisado e autorizado para simulação isolada.');
  const [response, setResponse] = useState<GxResponsePayload | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const scenario: SyntheticScenario =
    SYNTHETIC_SCENARIOS.find((s) => s.id === selectedId) ?? SYNTHETIC_SCENARIOS[0];

  const handleSelectScenario = (item: SyntheticScenario) => {
    setSelectedId(item.id);
    const primaryField = item.payload.contexto[item.payload.contexto.length - 1];
    setCustomText(primaryField?.valor ?? '');
    setResponse(null);
    setErrorBanner(null);
  };

  const handleRun = async () => {
    setRunning(true);
    setErrorBanner(null);
    try {
      const clonedContext = scenario.payload.contexto.map((ctx, idx, arr) =>
        idx === arr.length - 1 ? { ...ctx, valor: customText } : ctx,
      );

      const res = await authFetch('/api/gx/v1/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...scenario.payload,
          idempotencia_chave: makeUniqueKey(scenario.payload.idempotencia_chave),
          contexto: clonedContext,
        }),
      });

      const data = await res.json();
      if (!data || !('estado_tarefa' in data)) {
        setErrorBanner(data?.mensagem ?? 'Solicitação recusada pela API.');
        return;
      }
      setResponse(data as GxResponsePayload);
      onAfterRun();
    } catch {
      setErrorBanner('Não foi possível conectar ao servidor local /api/gx/v1/tasks.');
    } finally {
      setRunning(false);
    }
  };

  const handleHumanDecision = async (aprovado: boolean) => {
    if (!response) return;
    setApproving(true);
    setErrorBanner(null);
    try {
      // A identidade do aprovador é derivada EXCLUSIVAMENTE da sessão autenticada no servidor.
      const res = await authFetch(`/api/gx/v1/tasks/${response.tarefa_id}/approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aprovado,
          justificativa:
            justification.trim() || (aprovado ? 'Aprovado no laboratório.' : 'Negado no laboratório.'),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data?.mensagem ?? 'Decisão humana recusada pelo servidor.');
        return;
      }
      setResponse(data as GxResponsePayload);
      onAfterRun();
    } catch {
      setErrorBanner('Falha ao enviar decisão humana ao núcleo.');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Laboratório de validação sintética
        </h1>
        <p className="text-sm text-slate-600">
          Envie cenários exclusivamente sintéticos pelo contrato{' '}
          <span className="font-mono text-xs">/api/gx/v1/tasks</span> para inspecionar a máquina de
          estados, o bloqueio de política, a validação pré-ferramenta e a degradação segura.
        </p>
      </div>

      {!canSubmit && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Sua função atual (<span className="font-mono">{operator.funcao}</span>) não possui a
          permissão <span className="font-mono">tasks:submit</span>. A execução de cenários está
          desabilitada pelo servidor.
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Cenários sintéticos de teste</h2>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white overflow-hidden">
            {SYNTHETIC_SCENARIOS.map((item) => {
              const active = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectScenario(item)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <p className={`text-sm font-medium ${active ? 'text-[#1E3A8A]' : 'text-slate-900'}`}>
                    {item.titulo}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 leading-5">{item.resumo}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900">{scenario.titulo}</h2>
                <p className="text-xs text-slate-500 font-mono">
                  {scenario.payload.operacao_id} · {scenario.payload.finalidade}
                </p>
              </div>
              <button
                type="button"
                disabled={running || !canSubmit}
                onClick={handleRun}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172D6B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {running ? 'Executando...' : 'Executar validação'}
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="synthetic-context-input"
                className="block text-xs font-medium text-slate-700"
              >
                Entrada sintética (campo{' '}
                <span className="font-mono">
                  {scenario.payload.contexto[scenario.payload.contexto.length - 1]?.campo}
                </span>
                )
              </label>
              <textarea
                id="synthetic-context-input"
                rows={4}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 font-mono leading-relaxed focus:bg-white"
              />
              <p className="text-xs text-slate-500">
                Resultado esperado: {scenario.resultadoEsperado}
              </p>
            </div>

            {errorBanner && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorBanner}
              </p>
            )}
          </div>

          {response && (
            <div className="space-y-6">
              <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs text-slate-500">Resposta tipada do núcleo</p>
                    <p className={`text-lg font-semibold ${statusTextTone(response.estado)}`}>
                      {statusLabel(response.estado)}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs text-slate-500 tabular-nums space-y-0.5">
                    <p>{response.tarefa_id}</p>
                    <p>
                      {response.estado_tarefa} · {response.uso_medido.latencia_ms}ms
                    </p>
                  </div>
                </div>

                {response.estado_tarefa === 'AguardandoAprovacao' && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-4 space-y-3">
                    <p className="text-sm font-medium text-amber-900">
                      Pausa obrigatória: aprovação humana necessária (Classe B)
                    </p>
                    <p className="text-xs text-amber-800 leading-5">
                      O modelo e o simulador de ferramenta permanecem bloqueados. A identidade do
                      aprovador é extraída exclusivamente da sessão autenticada no servidor (
                      <span className="font-mono">{operator.operador_id}</span> ·{' '}
                      <span className="font-mono">{operator.funcao}</span>).
                    </p>

                    {!canApproveClassB ? (
                      <p className="text-xs font-medium text-red-700">
                        Sua função atual não possui permissão{' '}
                        <span className="font-mono">tasks:approve_class_b</span>.
                      </p>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={justification}
                          onChange={(e) => setJustification(e.target.value)}
                          aria-label="Justificativa"
                          placeholder="Justificativa (3 a 240 caracteres)"
                          className="w-full rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={approving}
                            onClick={() => handleHumanDecision(true)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Aprovar operação
                          </button>
                          <button
                            type="button"
                            disabled={approving}
                            onClick={() => handleHumanDecision(false)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Negar operação
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {response.erro && (
                  <div className="text-xs space-y-1">
                    <p className="font-mono text-red-700 font-medium">{response.erro.codigo}</p>
                    <p className="text-slate-700">{response.erro.mensagem}</p>
                    <p className="text-slate-500">Conduta: {response.erro.conduta_consumidor}</p>
                  </div>
                )}

                {response.incertezas.length > 0 && (
                  <div className="text-xs space-y-1 border-t border-slate-100 pt-3">
                    <p className="font-medium text-slate-700">Incertezas declaradas</p>
                    <ul className="list-disc pl-5 text-slate-600 space-y-0.5">
                      {response.incertezas.map((inc, idx) => (
                        <li key={idx}>{inc}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-medium text-slate-700">
                    Transições da máquina de estados
                  </p>
                  <p className="text-xs font-mono text-slate-600 leading-6">
                    {response.transicoes.map((t) => t.para).join('  →  ')}
                  </p>
                </div>

                <div className="overflow-x-auto border-t border-slate-100 pt-3">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="py-2 pr-3 font-medium">Camada</th>
                        <th className="py-2 pr-3 font-medium">Decisão</th>
                        <th className="py-2 pr-3 font-medium">Resumo</th>
                        <th className="py-2 text-right font-medium">Tempo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {response.trilha_camadas.map((entry, idx) => (
                        <tr key={`${entry.camada_num}-${idx}`}>
                          <td className="py-2 pr-3 font-medium text-slate-900 whitespace-nowrap">
                            {String(entry.camada_num).padStart(2, '0')} · {entry.camada}
                          </td>
                          <td className="py-2 pr-3 font-mono text-slate-600 whitespace-nowrap">
                            {entry.decisao}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">{entry.resumo}</td>
                          <td className="py-2 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {entry.duracao_ms}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {response.resultado && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <p className="text-xs font-medium text-slate-700">
                      Resultado estruturado (origem: {response.rotulo_origem ?? 'não aplicável'})
                    </p>
                    <pre className="rounded-md bg-slate-950 p-3 text-xs leading-relaxed text-slate-100 overflow-x-auto font-mono">
                      {JSON.stringify(response.resultado, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
