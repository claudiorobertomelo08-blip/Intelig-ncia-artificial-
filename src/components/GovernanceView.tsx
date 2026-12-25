import { useState } from 'react';
import { Power, RotateCcw, ShieldCheck } from 'lucide-react';
import type {
  RuntimeAdapterMode,
  RuntimeStatusSummary,
  SelfCheckResult,
} from '../gx/types/contracts.ts';

interface GovernanceViewProps {
  status: RuntimeStatusSummary | null;
  selfCheck: SelfCheckResult | null;
  runningSelfCheck: boolean;
  canKillSwitch: boolean;
  canChangeRuntime: boolean;
  canResetCb: boolean;
  canSelfCheck: boolean;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onError: (message: string | null) => void;
  onRunSelfCheck: () => void;
  onStatusUpdated: (next: RuntimeStatusSummary) => void;
  onAuditChanged: () => void;
}

export function GovernanceView({
  status,
  selfCheck,
  runningSelfCheck,
  canKillSwitch,
  canChangeRuntime,
  canResetCb,
  canSelfCheck,
  authFetch,
  onError,
  onRunSelfCheck,
  onStatusUpdated,
  onAuditChanged,
}: GovernanceViewProps) {
  const [killReason, setKillReason] = useState('Pausa manual preventiva de validação');
  const [busy, setBusy] = useState(false);

  const toggleKillSwitch = async () => {
    if (!status) return;
    setBusy(true);
    onError(null);
    try {
      const nextGlobal = !status.kill_switch.global;
      const res = await authFetch('/api/gx/v1/governance/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          global: nextGlobal,
          motivo: nextGlobal ? killReason.trim() || 'Kill switch acionado manualmente.' : '',
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        onError(err?.mensagem ?? 'Falha ao atualizar kill switch.');
        return;
      }
      const statusRes = await authFetch('/api/gx/v1/status');
      if (statusRes.ok) {
        onStatusUpdated((await statusRes.json()) as RuntimeStatusSummary);
      }
      onAuditChanged();
    } finally {
      setBusy(false);
    }
  };

  const changeRuntimeMode = async (mode: RuntimeAdapterMode) => {
    setBusy(true);
    onError(null);
    try {
      const res = await authFetch('/api/gx/v1/governance/runtime-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.mensagem ?? 'Falha ao alterar modo de runtime.');
        return;
      }
      onStatusUpdated(data as RuntimeStatusSummary);
      onAuditChanged();
    } finally {
      setBusy(false);
    }
  };

  const resetCircuitBreaker = async () => {
    setBusy(true);
    onError(null);
    try {
      const res = await authFetch('/api/gx/v1/governance/reset-circuit-breaker', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.mensagem ?? 'Falha ao rearmar disjuntor.');
        return;
      }
      onStatusUpdated(data as RuntimeStatusSummary);
      onAuditChanged();
    } finally {
      setBusy(false);
    }
  };

  const killActive = status?.kill_switch.global === true;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Controles independentes e verificação
        </h1>
        <p className="text-sm text-slate-600">
          Mecanismos externos ao modelo protegidos por RBAC no servidor: desligamento imediato,
          degradação segura, escolha de adaptador e bateria de 14 verificações internas.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900">Kill switch global</h2>
              <p className="text-xs text-slate-600 leading-5">
                Quando acionado, a Camada 03 bloqueia imediatamente todas as novas solicitações antes
                de chegar à orquestração ou ao runtime.
              </p>
            </div>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                killActive ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {killActive ? 'Bloqueado' : 'Liberado'}
            </span>
          </div>

          <input
            type="text"
            value={killReason}
            onChange={(e) => setKillReason(e.target.value)}
            aria-label="Motivo do kill switch"
            placeholder="Motivo operacional registrado na auditoria"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || !status || !canKillSwitch}
              title={!canKillSwitch ? 'Requer permissão governance:kill_switch' : undefined}
              onClick={toggleKillSwitch}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium transition-colors disabled:opacity-45 ${
                killActive
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-red-700 text-white hover:bg-red-800'
              }`}
            >
              <Power className="h-3.5 w-3.5" aria-hidden="true" />
              {killActive ? 'Reabilitar processamento' : 'Acionar kill switch'}
            </button>
            <button
              type="button"
              disabled={busy || !canResetCb || status?.circuit_breaker.estado === 'fechado'}
              title={!canResetCb ? 'Requer permissão governance:reset_cb' : undefined}
              onClick={resetCircuitBreaker}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Rearmar disjuntor
            </button>
          </div>

          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Circuit breaker: {status?.circuit_breaker.estado ?? 'fechado'} · Falhas consecutivas:{' '}
            {status?.circuit_breaker.falhas_consecutivas ?? 0}
          </p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">Modo do adaptador de runtime</h2>
            <p className="text-xs text-slate-600 leading-5">
              Alterne entre simulação local determinística e tentativa de conexão ao endpoint privado
              do Ollama (
              <span className="font-mono">
                {status?.ollama_endpoint_configurado ?? 'http://127.0.0.1:11434'}
              </span>
              ).
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1 w-fit">
            <button
              type="button"
              disabled={busy || !canChangeRuntime || status?.simulacao_habilitada === false}
              onClick={() => changeRuntimeMode('simulated')}
              className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 ${
                status?.runtime_modo !== 'ollama'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Simulado local
            </button>
            <button
              type="button"
              disabled={busy || !canChangeRuntime}
              onClick={() => changeRuntimeMode('ollama')}
              className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 ${
                status?.runtime_modo === 'ollama'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tentar Ollama privado
            </button>
          </div>

          <dl className="divide-y divide-slate-100 text-xs pt-2">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Ambiente do servidor</dt>
              <dd className="font-mono font-medium text-slate-900">
                {status?.ambiente_servidor ?? 'desenvolvimento'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Memória persistente</dt>
              <dd className="font-medium text-slate-900">Desativada (diretriz Missão 01)</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Dependência de IA comercial</dt>
              <dd className="font-medium text-slate-900">Nenhuma (RN-GX-161)</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Auto-verificação dos 14 controles centrais
            </h2>
            <p className="text-xs text-slate-600">
              Executada em instância isolada no servidor, sem alterar o estado do laboratório.
            </p>
          </div>
          <button
            type="button"
            disabled={runningSelfCheck || !canSelfCheck}
            title={!canSelfCheck ? 'Requer permissão governance:self_check' : undefined}
            onClick={onRunSelfCheck}
            className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172D6B] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {runningSelfCheck ? 'Executando...' : 'Executar bateria de testes'}
          </button>
        </div>

        {!selfCheck ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Clique em &ldquo;Executar bateria de testes&rdquo; para rodar as 14 verificações
            isoladas de contrato, segurança, SSRF, pré-ferramenta e fail-closed de produção.
          </div>
        ) : (
          <div>
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-900 tabular-nums">
                Resultado real: {selfCheck.aprovados}/{selfCheck.total} aprovados
                {selfCheck.reprovados > 0 ? ` · ${selfCheck.reprovados} reprovados` : ''}
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {new Date(selfCheck.executado_em).toLocaleTimeString('pt-BR')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="py-2.5 px-6 w-20">ID</th>
                    <th className="py-2.5 px-3">Verificação</th>
                    <th className="py-2.5 px-3">Categoria</th>
                    <th className="py-2.5 px-3">Evidência</th>
                    <th className="py-2.5 px-6 text-right">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selfCheck.itens.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-6 font-mono text-slate-500">{item.id}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{item.titulo}</td>
                      <td className="py-2.5 px-3 text-slate-600">{item.categoria}</td>
                      <td className="py-2.5 px-3 text-slate-600">{item.detalhe}</td>
                      <td
                        className={`py-2.5 px-6 text-right font-semibold whitespace-nowrap ${
                          item.aprovado ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {item.aprovado ? 'Aprovado' : 'Falhou'}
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
