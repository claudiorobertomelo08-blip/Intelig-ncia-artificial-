import { useMemo, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import type { AuditEvent } from '../gx/types/contracts.ts';

interface AuditViewProps {
  events: AuditEvent[];
  loading: boolean;
  canClear: boolean;
  onRefresh: () => void;
  onClear: () => void;
}

export function AuditView({ events, loading, canClear, onRefresh, onClear }: AuditViewProps) {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'todos' | 'politica' | 'execucao' | 'auth'>('todos');
  const [selected, setSelected] = useState<AuditEvent | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      if (
        filterType === 'politica' &&
        ev.evento !== 'decisao_politica' &&
        ev.evento !== 'decisao_autorizacao' &&
        ev.evento !== 'kill_switch_alterado'
      ) {
        return false;
      }
      if (
        filterType === 'execucao' &&
        ev.evento !== 'execucao' &&
        ev.evento !== 'runtime_degradado' &&
        ev.evento !== 'saida_validada' &&
        ev.evento !== 'aprovacao_humana'
      ) {
        return false;
      }
      if (
        filterType === 'auth' &&
        ev.evento !== 'autenticacao_operador' &&
        ev.evento !== 'decisao_administrativa' &&
        ev.evento !== 'auditoria_limpa'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ev.tarefa_id.toLowerCase().includes(q) ||
        ev.correlation_id.toLowerCase().includes(q) ||
        ev.operacao_id.toLowerCase().includes(q) ||
        ev.evento.toLowerCase().includes(q) ||
        (ev.motivo_codigo ?? '').toLowerCase().includes(q)
      );
    });
  }, [events, query, filterType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Auditoria sanitizada em memória
          </h1>
          <p className="text-sm text-slate-600">
            Registra decisões, autenticações, ações administrativas e metadados mínimos da sessão.
            Limpar a sessão gera automaticamente o meta-registro <span className="font-mono text-xs">auditoria_limpa</span>.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Atualizar
          </button>
          <button
            type="button"
            disabled={!canClear}
            title={!canClear ? 'Requer permissão audit:clear' : undefined}
            onClick={() => {
              setSelected(null);
              onClear();
            }}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 disabled:opacity-45 disabled:hover:bg-white disabled:hover:text-slate-700 transition-colors whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Limpar sessão
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1 w-fit overflow-x-auto max-w-full">
          {(
            [
              ['todos', 'Todos'],
              ['politica', 'Política'],
              ['execucao', 'Execução e saída'],
              ['auth', 'Acesso e governança'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterType(id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterType === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por tarefa, correlação ou código..."
          aria-label="Filtrar eventos de auditoria"
          className="w-full sm:w-72 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">Nenhum evento de auditoria encontrado</p>
          <p className="text-xs text-slate-500">
            Execute um cenário sintético no Laboratório ou rode a auto-verificação para gerar
            registros sanitizados nesta sessão.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-3">Horário</th>
                  <th className="py-2.5 px-3">Evento</th>
                  <th className="py-2.5 px-3">Operação</th>
                  <th className="py-2.5 px-3">Tarefa</th>
                  <th className="py-2.5 px-3">Resultado</th>
                  <th className="py-2.5 px-3 text-right">Duração</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((ev) => {
                  const isActive = selected?.audit_id === ev.audit_id;
                  return (
                    <tr
                      key={ev.audit_id}
                      onClick={() => setSelected(ev)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(ev.em).toLocaleTimeString('pt-BR')}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {ev.evento}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {ev.operacao_id}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                        {ev.tarefa_id}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {ev.estado_final ?? ev.motivo_codigo ?? 'registrado'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-right text-slate-500 tabular-nums whitespace-nowrap">
                        {ev.duracao_ms}ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <aside className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-slate-900">Detalhes sanitizados</h2>
            {selected ? (
              <div className="space-y-3 text-xs">
                <div className="space-y-1 text-slate-600">
                  <p>
                    <span className="text-slate-400">Auditoria:</span>{' '}
                    <span className="font-mono text-slate-900">{selected.audit_id}</span>
                  </p>
                  <p>
                    <span className="text-slate-400">Correlação:</span>{' '}
                    <span className="font-mono text-slate-900">{selected.correlation_id}</span>
                  </p>
                  <p>
                    <span className="text-slate-400">Campos (somente nomes):</span>{' '}
                    <span className="font-mono text-slate-900">
                      {selected.campos_autorizados_nomes.length > 0
                        ? selected.campos_autorizados_nomes.join(', ')
                        : 'nenhum'}
                    </span>
                  </p>
                </div>
                <pre className="rounded-md bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100 overflow-x-auto font-mono">
                  {JSON.stringify(selected, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-5">
                Selecione uma linha na tabela para inspecionar o registro sanitizado completo.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
