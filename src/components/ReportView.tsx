export function ReportView() {
  const pendencias = [
    { codigo: 'P-GX-01', tema: 'Primeiras tarefas reais e escopo inicial da GX-IA-EX', estado: 'PENDENTE' },
    { codigo: 'P-GX-02', tema: 'Ordem efetiva dos produtos consumidores (ARKA EX apenas referência)', estado: 'PENDENTE' },
    { codigo: 'P-GX-04', tema: 'Catálogo definitivo de ferramentas e matriz por risco', estado: 'PENDENTE' },
    { codigo: 'P-GX-06', tema: 'Conjuntos de avaliação e limiares de qualidade por tarefa', estado: 'PENDENTE' },
    { codigo: 'P-GX-07', tema: 'Validação jurídica/LGPD e conferência da licença do artefato qwen3:8b', estado: 'PENDENTE' },
    { codigo: 'P-GX-08', tema: 'Medições reais e dimensionamento em hardware representativo', estado: 'PENDENTE' },
    { codigo: 'P-GX-09', tema: 'Orçamento e autorização de eventual gasto', estado: 'PENDENTE' },
    { codigo: 'P-GX-12', tema: 'Nome final e atribuição formal da função de segurança independente', estado: 'PENDENTE' },
  ];

  const estadoControles = [
    {
      item: '10 camadas separadas, máquina de estados e política independente',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Autenticação e RBAC centralizados nas rotas /api/gx/v1/* (dev efêmera)',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Aprovação Classe B com trava atômica e rejeição de aprovação inline',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Camada 10 (validação de saída) estritamente antes da Camada 09 (ferramentas)',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Bloqueio SSRF, redirecionamento 3xx, IPv6-mapped e DNS rebinding no adaptador',
      status: 'TESTADO INTERNAMENTE',
    },
    {
      item: 'Provedor real de autenticação de operadores (OIDC/mTLS/IdP)',
      status: 'IMPLEMENTADO, MAS NÃO HOMOLOGADO EXTERNAMENTE',
    },
    {
      item: 'Runtime real Ollama + inferência real do modelo qwen3:8b',
      status: 'IMPLEMENTADO, MAS NÃO HOMOLOGADO EXTERNAMENTE',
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
          Docs oficiais: GX-ia-ex- (main @ 4bb4473) · Operacional: Intelig-ncia-artificial- (main)
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Registro da Missão 01 e estado de homologação
        </h1>
        <p className="text-sm text-slate-600">
          Endurecimento técnico aplicado após a auditoria inicial sem iniciar a Missão 02, sem
          publicação, sem gasto e sem alterar os arquivos oficiais em README.md e docs/. Nenhum
          commit, push ou merge foi executado neste ambiente.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Classificação honesta dos controles da Missão 01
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
          O relatório completo de auditoria e endurecimento está em{' '}
          <span className="font-mono text-xs text-slate-900">
            docs-missao-01/RELATORIO-MISSAO-01.md
          </span>
          . O guia de preparação para homologação e publicação futura (separação de ambientes,
          setup do Ollama com <span className="font-mono text-xs">qwen3:8b</span>, adaptadores
          substituíveis, checklist e rollback) está em{' '}
          <span className="font-mono text-xs text-slate-900">
            docs-missao-01/GUIA-PUBLICACAO-HOMOLOGACAO.md
          </span>
          .
        </p>
      </section>
    </div>
  );
}
