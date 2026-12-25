import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lock, Play, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import type { AuthenticatedOperator } from '../gx/types/contracts.ts';
import type { ToolDryRunReport, ToolSpec } from '../gx/layers/09-ferramentas.ts';

interface ToolsViewProps {
  operator: AuthenticatedOperator;
  canSubmit: boolean;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onAfterRun: () => void;
}

interface CatalogResponse {
  catalogo_versao: string;
  efeito_externo_real: false;
  aviso: string;
  ferramentas: ToolSpec[];
}

function buildSampleParams(tool: ToolSpec): Record<string, string | number | boolean> {
  const sample: Record<string, string | number | boolean> = {};
  for (const param of tool.parametros_schema) {
    if (param.tipo === 'enum') {
      sample[param.nome] = param.valores_permitidos?.[0] ?? '';
    } else if (param.tipo === 'number') {
      sample[param.nome] = param.min ?? 10;
    } else if (param.tipo === 'boolean') {
      sample[param.nome] = false;
    } else if (param.padrao_regex) {
      sample[param.nome] = 'recurso_sintetico_01';
    } else {
      sample[param.nome] = `Valor sintético de validação para ${param.nome}.`;
    }
  }
  return sample;
}

function riskLabel(risk: ToolSpec['classificacao_risco']): { text: string; className: string } {
  if (risk === 'baixo') return { text: 'Baixo', className: 'text-emerald-700' };
  if (risk === 'moderado') return { text: 'Moderado', className: 'text-amber-700' };
  if (risk === 'alto') return { text: 'Alto', className: 'text-amber-800 font-medium' };
  return { text: 'Proibido', className: 'text-red-700 font-medium' };
}

function decisionSummary(decisao: ToolDryRunReport['decisao']): {
  title: string;
  className: string;
  icon: typeof CheckCircle2;
} {
  if (decisao === 'pronto_para_simulacao') {
    return {
      title: 'Pronto para simulação (dry-run autorizado)',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-900',
      icon: CheckCircle2,
    };
  }
  if (decisao === 'aguarda_aprovacao_humana') {
    return {
      title: 'Aguarda aprovação humana (Classe B)',
      className: 'border-amber-200 bg-amber-50 text-amber-900',
      icon: Lock,
    };
  }
  if (decisao === 'bloqueado_acao_sensivel') {
    return {
      title: 'Ação sensível bloqueada (aguarda fundador)',
      className: 'border-amber-300 bg-amber-50 text-amber-950',
      icon: ShieldAlert,
    };
  }
  return {
    title: 'Negado pela política independente',
    className: 'border-red-200 bg-red-50 text-red-900',
    icon: XCircle,
  };
}

export function ToolsView({ operator, canSubmit, authFetch, onAfterRun }: ToolsViewProps) {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedToolId, setSelectedToolId] = useState<string>('resumo_estruturado_interno');
  const [produtoId, setProdutoId] = useState<string>('gx_laboratorio_sintetico');
  const [operacaoId, setOperacaoId] = useState<string>('validar_resumo_sintetico');
  const [usuarioRef, setUsuarioRef] = useState<string>(operator.operador_id);
  const [finalidade, setFinalidade] = useState<string>('validacao_tecnica_sintetica');
  const [paramsText, setParamsText] = useState<string>('{}');

  const [running, setRunning] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [report, setReport] = useState<ToolDryRunReport | null>(null);

  const syncFormForTool = useCallback((tool: ToolSpec) => {
    setSelectedToolId(tool.ferramenta_id);
    setProdutoId('gx_laboratorio_sintetico');
    setOperacaoId(tool.operacoes_permitidas[0] ?? 'validar_resumo_sintetico');
    setFinalidade(tool.finalidade);
    setParamsText(JSON.stringify(buildSampleParams(tool), null, 2));
    setSubmitError(null);
    setReport(null);
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await authFetch('/api/gx/v1/tools');
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setLoadError(body?.mensagem ?? 'Falha ao carregar catálogo de ferramentas.');
        return;
      }
      const data = (await res.json()) as CatalogResponse;
      setCatalog(data);
      if (data.ferramentas.length > 0) {
        syncFormForTool(data.ferramentas[0]);
      }
    } catch {
      setLoadError('Erro de rede ao consultar /api/gx/v1/tools.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, syncFormForTool]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    setUsuarioRef(operator.operador_id);
  }, [operator.operador_id]);

  const handleSelectTool = (toolId: string) => {
    const found = catalog?.ferramentas.find((t) => t.ferramenta_id === toolId);
    if (found) {
      syncFormForTool(found);
    } else {
      setSelectedToolId(toolId);
    }
  };

  const handleDryRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setReport(null);

    let parsedParams: unknown;
    try {
      parsedParams = JSON.parse(paramsText);
    } catch {
      setSubmitError('JSON de parâmetros inválido. Revise a sintaxe antes de simular.');
      return;
    }

    setRunning(true);
    try {
      const res = await authFetch('/api/gx/v1/tools/dry-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ferramenta_id: selectedToolId,
          produto_id: produtoId,
          operacao_id: operacaoId,
          usuario_ref: usuarioRef.trim(),
          finalidade: finalidade.trim(),
          parametros: parsedParams,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!data) {
        setSubmitError('Resposta inválida do servidor.');
        return;
      }
      if (data && typeof data === 'object' && 'verificacoes' in data) {
        setReport(data as ToolDryRunReport);
      } else {
        setSubmitError(data.mensagem ?? `Requisição recusada (HTTP ${res.status}).`);
      }
      onAfterRun();
    } catch {
      setSubmitError('Falha de rede ao enviar simulação dry-run.');
    } finally {
      setRunning(false);
    }
  };

  const selectedTool = catalog?.ferramentas.find((t) => t.ferramenta_id === selectedToolId) ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Camada 09 · Missão 03 · Execução controlada
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Catálogo de ferramentas e dry-run
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-6">
            Ferramentas sintéticas tipadas com autorização independente do modelo, validação
            estrita de parâmetros e simulação sem efeitos externos reais.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCatalog()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Recarregar catálogo
        </button>
      </div>

      {loadError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {loadError}
        </div>
      )}

      {/* Catálogo tipado */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Ferramentas catalogadas ({catalog?.ferramentas.length ?? 0})
          </h2>
          <p className="text-xs text-slate-500">
            Efeito externo real: <span className="font-mono text-slate-800">false</span> · Produtos
            reais conectados: <span className="font-mono text-slate-800">0</span>
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Identificador</th>
                <th className="px-4 py-3 font-medium">Classe</th>
                <th className="px-4 py-3 font-medium">Risco</th>
                <th className="px-4 py-3 font-medium">Travamento</th>
                <th className="px-4 py-3 font-medium">Operações permitidas</th>
                <th className="px-4 py-3 font-medium">Modo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(catalog?.ferramentas ?? []).map((tool) => {
                const risk = riskLabel(tool.classificacao_risco);
                const selected = tool.ferramenta_id === selectedToolId;
                return (
                  <tr
                    key={tool.ferramenta_id}
                    onClick={() => handleSelectTool(tool.ferramenta_id)}
                    className={`cursor-pointer transition-colors ${
                      selected ? 'bg-slate-100/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-medium text-slate-900">{tool.ferramenta_id}</p>
                      <p className="text-slate-600 mt-0.5 max-w-sm leading-5">{tool.descricao}</p>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-slate-900">
                      {tool.classe_acao}
                    </td>
                    <td className={`px-4 py-3 align-top ${risk.className}`}>{risk.text}</td>
                    <td className="px-4 py-3 align-top text-slate-700">
                      {tool.classe_acao === 'C'
                        ? 'Bloqueio absoluto'
                        : tool.exige_aprovacao_fundador
                          ? 'Exige fundador'
                          : tool.sensivel_ou_irreversivel
                            ? 'Aprovação humana'
                            : 'Sem trava extra'}
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-slate-600">
                      {tool.operacoes_permitidas.join(', ')}
                    </td>
                    <td className="px-4 py-3 align-top text-slate-600 whitespace-nowrap">
                      Dry-run / simulado
                    </td>
                  </tr>
                );
              })}
              {!loading && (!catalog || catalog.ferramentas.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    Nenhuma ferramenta disponível.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Simulador dry-run */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleDryRun}
          className="lg:col-span-6 rounded-lg border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3 space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Preparar e simular execução (dry-run)
            </h2>
            <p className="text-xs text-slate-500">
              Exercita as 8 verificações independentes antes de qualquer ação. Nenhuma chamada
              externa é realizada.
            </p>
          </div>

          {!canSubmit && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              Sua sessão atual ({operator.funcao}) não possui a permissão{' '}
              <span className="font-mono">tasks:submit</span>. A leitura do catálogo está liberada,
              mas a simulação dry-run exige sessão com essa permissão.
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="gx-tool-select" className="block text-xs font-medium text-slate-700">
              Ferramenta
            </label>
            <select
              id="gx-tool-select"
              value={selectedToolId}
              onChange={(e) => handleSelectTool(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            >
              {(catalog?.ferramentas ?? []).map((t) => (
                <option key={t.ferramenta_id} value={t.ferramenta_id}>
                  {t.ferramenta_id} (Classe {t.classe_acao} · {t.classificacao_risco})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="gx-tool-product" className="block text-xs font-medium text-slate-700">
                Produto consumidor
              </label>
              <select
                id="gx-tool-product"
                value={produtoId}
                onChange={(e) => setProdutoId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              >
                <option value="gx_laboratorio_sintetico">gx_laboratorio_sintetico</option>
                <option value="produto_nao_autorizado">produto_nao_autorizado (teste negação)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gx-tool-op" className="block text-xs font-medium text-slate-700">
                Operação vinculada
              </label>
              <input
                id="gx-tool-op"
                type="text"
                value={operacaoId}
                onChange={(e) => setOperacaoId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="gx-tool-user" className="block text-xs font-medium text-slate-700">
                usuario_ref
              </label>
              <input
                id="gx-tool-user"
                type="text"
                value={usuarioRef}
                onChange={(e) => setUsuarioRef(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gx-tool-purpose" className="block text-xs font-medium text-slate-700">
                Finalidade
              </label>
              <input
                id="gx-tool-purpose"
                type="text"
                value={finalidade}
                onChange={(e) => setFinalidade(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gx-tool-params" className="block text-xs font-medium text-slate-700">
              Parâmetros tipados (JSON)
            </label>
            <textarea
              id="gx-tool-params"
              rows={6}
              value={paramsText}
              onChange={(e) => setParamsText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 leading-5"
            />
            {selectedTool && (
              <p className="text-[11px] text-slate-500">
                Campos esperados:{' '}
                <span className="font-mono">
                  {selectedTool.parametros_schema
                    .map((p) => `${p.nome}:${p.tipo}${p.obrigatorio ? '*' : ''}`)
                    .join(', ')}
                </span>
              </p>
            )}
          </div>

          {submitError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit || running}
            className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172D6B] disabled:opacity-50 transition-colors"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {running ? 'Verificando política...' : 'Preparar e simular (dry-run)'}
          </button>
        </form>

        {/* Relatório da simulação */}
        <div className="lg:col-span-6 rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3 space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">Resultado da verificação</h2>
            <p className="text-xs text-slate-500">
              Decisão emitida pela política independente fora do modelo.
            </p>
          </div>

          {!report ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Execute uma simulação dry-run ao lado para inspecionar as 8 etapas de autorização e
              validação de esquema.
            </p>
          ) : (
            (() => {
              const summary = decisionSummary(report.decisao);
              const Icon = summary.icon;
              return (
                <div className="space-y-4">
                  <div className={`rounded-md border p-3.5 flex items-start gap-2.5 ${summary.className}`}>
                    <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold">{summary.title}</p>
                      <p className="leading-5">{report.motivo}</p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div>
                      <dt className="text-slate-500">Decisão</dt>
                      <dd className="font-mono text-slate-900">{report.decisao}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">HTTP sugerido</dt>
                      <dd className="font-mono text-slate-900">{report.status_http_sugerido}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Execução real ocorreu</dt>
                      <dd className="font-mono text-emerald-700">
                        {String(report.execucao_real_ocorreu)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Bloqueado para execução real</dt>
                      <dd className="font-mono text-slate-900">
                        {String(report.bloqueado_para_execucao_real)}
                      </dd>
                    </div>
                  </dl>

                  {report.resumo_acao_prevista && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-700">Resumo da ação prevista</p>
                      <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 leading-5">
                        {report.resumo_acao_prevista}
                      </p>
                    </div>
                  )}

                  {report.pendencias_aprovacao.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-amber-800">
                        Pendências para liberação real
                      </p>
                      <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                        {report.pendencias_aprovacao.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-700">
                      Etapas verificadas ({report.verificacoes.length})
                    </p>
                    <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
                      {report.verificacoes.map((v) => (
                        <li
                          key={v.etapa}
                          className="px-3 py-2 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-mono font-medium text-slate-800">{v.etapa}</p>
                            <p className="text-slate-600 mt-0.5 leading-5">{v.detalhe}</p>
                          </div>
                          <span
                            className={`shrink-0 font-medium ${
                              v.aprovado ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {v.aprovado ? 'OK' : 'Negado'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </section>
    </div>
  );
}
