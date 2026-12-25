export function ReportView() {
  const pendencias = [
    { codigo: 'P-GX-01', tema: 'Primeiras tarefas reais e escopo inicial da GX-IA-EX', estado: 'Aguardando fundador' },
    { codigo: 'P-GX-02', tema: 'Ordem efetiva dos produtos consumidores (ARKA EX apenas referência)', estado: 'Parcial' },
    { codigo: 'P-GX-04', tema: 'Catálogo definitivo de ferramentas e matriz por risco', estado: 'Parcial' },
    { codigo: 'P-GX-06', tema: 'Conjuntos de avaliação e limiares de qualidade por tarefa', estado: 'Parcial' },
    { codigo: 'P-GX-07', tema: 'Validação jurídica/LGPD e conferência da licença do artefato qwen3:8b', estado: 'Aguardando validação' },
    { codigo: 'P-GX-08', tema: 'Medições reais e dimensionamento em hardware representativo', estado: 'Aguardando runtime' },
    { codigo: 'P-GX-09', tema: 'Orçamento e autorização de eventual gasto', estado: 'Bloqueado' },
    { codigo: 'P-GX-12', tema: 'Nome final e atribuição formal da função de segurança independente', estado: 'Aguardando fundador' },
  ];

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <p className="text-xs text-slate-500">
          Referência: github.com/claudiorobertomelo08-blip/GX-ia-ex- · main @ 4bb4473 · Branch alvo: missao-01-fundacao-tecnica
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Registro da Missão 01 e preparação para entrega
        </h1>
        <p className="text-sm text-slate-600">
          Leitura confirmada do repositório oficial (README.md e 20 arquivos em docs/), sem
          colisões de nomes e sem criação de repositório duplicado. Nenhum commit, push ou merge foi
          executado.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Implementado e verificado</h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>Dez camadas separadas sob <span className="font-mono text-xs">src/gx/</span>.</li>
            <li>Máquina de estados explícita com bloqueio de transições ilegais.</li>
            <li>Política independente com kill switch, bloqueio de segredos C4 e classes A/B/C.</li>
            <li>Adaptador privado Ollama (anti-SSRF) e interface para <span className="font-mono text-xs">qwen3:8b</span>.</li>
            <li>Simulação local determinística e degradação segura (HTTP 503).</li>
            <li>API <span className="font-mono text-xs">/api/gx/v1/*</span> com bloqueio 403 contra bypass ao Ollama.</li>
            <li>Zero uso de <span className="font-mono text-xs">GEMINI_API_KEY</span> ou <span className="font-mono text-xs">@google/genai</span> em código, <span className="font-mono text-xs">package.json</span> e <span className="font-mono text-xs">bun.lock</span>.</li>
            <li>Pacote renomeado para <span className="font-mono text-xs">gx-ia-ex</span> com remoção de resíduos do template.</li>
          </ul>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Atenções e ainda não testado</h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>Runtime real <strong>Ollama</strong> e inferência real do <strong>Qwen 3:8B</strong>.</li>
            <li>Autenticação externa de operadores para aprovação humana Classe B ainda não validada (não expor publicamente).</li>
            <li>Tarefas reais de negócio e integração com produtos do Grupo X.</li>
            <li>Testes de carga real e auditoria externa de segurança.</li>
          </ul>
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
                  <td className="py-3 px-6 text-right text-xs font-medium text-slate-600 whitespace-nowrap">
                    {item.estado}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Sincronização manual sem duplicar o repositório
        </h2>
        <p className="text-sm text-slate-600">
          O ambiente atual não é um repositório Git vinculado à <span className="font-mono text-xs">main</span> existente.
          O manifesto completo e os SHAs preservados estão em{' '}
          <span className="font-mono text-xs">docs-missao-01/RELATORIO-MISSAO-01.md</span>.
        </p>
        <pre className="rounded-md bg-slate-950 p-4 text-xs leading-relaxed text-slate-100 overflow-x-auto font-mono">
{`git clone https://github.com/claudiorobertomelo08-blip/GX-ia-ex-.git
cd GX-ia-ex-
git checkout main && git pull origin main
git checkout -b missao-01-fundacao-tecnica
# Copiar: src/, tests/, docs-missao-01/, server.ts, .env.example, .gitignore,
# package.json, tsconfig.json, vite.config.ts, index.html, metadata.json
# Preservar intactos: README.md e docs/
git status && git diff --stat
git add src tests docs-missao-01 server.ts .env.example .gitignore package.json tsconfig.json vite.config.ts index.html metadata.json
git commit -m "Missão 01: fundação técnica modular da GX-IA-EX (modo simulado)"
git push -u origin missao-01-fundacao-tecnica`}
        </pre>
      </section>
    </div>
  );
}
