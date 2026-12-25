export function ReportView() {
  const pendencias = [
    { codigo: 'P-GX-01', tema: 'Primeiras tarefas reais e escopo inicial da GX-IA-EX', estado: 'PENDENTE' },
    { codigo: 'P-GX-02', tema: 'Ordem efetiva dos produtos consumidores (ARKA EX apenas referência)', estado: 'PENDENTE' },
    { codigo: 'P-GX-04', tema: 'Catálogo definitivo de ferramentas e matriz por risco', estado: 'PENDENTE' },
    { codigo: 'P-GX-06', tema: 'Limiares finais de qualidade por tarefa após execução real no Qwen 3:8B', estado: 'PENDENTE' },
    { codigo: 'P-GX-07', tema: 'Validação jurídica/LGPD e conferência da licença/digest do qwen3:8b', estado: 'PENDENTE' },
    { codigo: 'P-GX-08', tema: 'Medições reais e dimensionamento em hardware representativo', estado: 'PENDENTE' },
    { codigo: 'P-GX-09', tema: 'Orçamento e autorização de eventual gasto', estado: 'PENDENTE' },
    { codigo: 'P-GX-12', tema: 'Nome final e atribuição formal da função de segurança independente', estado: 'PENDENTE' },
  ];

  const estadoControles = [
    {
      item: 'Harmonização Missão 01: baseline 978d535 (57/57 SHA-1) e diferença 17→13 testes esclarecida',
      status: 'CONCLUÍDO',
    },
    {
      item: '10 camadas, RBAC, proxies explícitos, Classe B atômica e kill switch pós-pausa',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Adaptador Ollama: AbortSignal, deadline total, /api/version, done=false e SSRF/DNS',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Provedor Qwen 3:8B: extração JSON (<think>/cercas), truncamento e bloqueio de autoridade',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Diagnóstico real sob demanda e bateria sintética de qualidade PT-BR (gx-quality-v1)',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Provedor real de autenticação de operadores (OIDC/mTLS/IdP)',
      status: 'NÃO HOMOLOGADO EXTERNAMENTE',
    },
    {
      item: 'Inferência real Ollama + qwen3:8b em infraestrutura privada',
      status: 'PREPARADO · NÃO EXECUTADO',
    },
    {
      item: 'Auditoria externa de segurança, carga real e publicação em produção',
      status: 'PENDENTE',
    },
  ];

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <p className="text-xs text-slate-500">
          Repositório oficial: Intelig-ncia-artificial- (main @ 978d535) · Branch missao-01-fundacao-tecnica inexistente
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Registro consolidado — Missões 01 e 02
        </h1>
        <p className="text-sm text-slate-600">
          A fundação da Missão 01 permanece preservada sem reconstrução. A Missão 02 preparou
          tecnicamente o runtime Ollama + qwen3:8b sem instalar infraestrutura externa, sem gerar
          custos, sem conectar produtos reais e sem alterar a visibilidade pública intencional do
          repositório.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Classificação honesta dos controles (Missões 01 e 02)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-6">Controle ou frente</th>
                <th className="py-2.5 px-6 text-right whitespace-nowrap">Classificação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {estadoControles.map((row) => (
                <tr key={row.item}>
                  <td className="py-3 px-6 text-slate-800">{row.item}</td>
                  <td className="py-3 px-6 text-right font-mono text-[11px] font-medium text-slate-700 whitespace-nowrap">
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Decisões e pendências aguardando o fundador
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-6 w-28">Código</th>
                <th className="py-2.5 px-4">Tema</th>
                <th className="py-2.5 px-6 text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {pendencias.map((item) => (
                <tr key={item.codigo}>
                  <td className="py-3 px-6 font-mono text-xs text-slate-700">{item.codigo}</td>
                  <td className="py-3 px-4 text-slate-800">{item.tema}</td>
                  <td className="py-3 px-6 text-right font-mono text-[11px] font-medium text-slate-600 whitespace-nowrap">
                    {item.estado}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-2 text-sm text-slate-600 leading-6">
        <h2 className="text-base font-semibold text-slate-900">Documentação técnica atualizada</h2>
        <p>
          Consulte <span className="font-mono text-xs text-slate-900">docs-missao-02/RELATORIO-MISSAO-02.md</span>{' '}
          e <span className="font-mono text-xs text-slate-900">docs-missao-02/GUIA-INFRAESTRUTURA-PRIVADA-OLLAMA.md</span>{' '}
          para a arquitetura do runtime, diagnóstico, testes sintéticos e estimativas de
          infraestrutura privada. O pacote oficial <span className="font-mono text-xs text-slate-900">docs/00..18</span>{' '}
          permanece preservado integralmente.
        </p>
      </section>
    </div>
  );
}
