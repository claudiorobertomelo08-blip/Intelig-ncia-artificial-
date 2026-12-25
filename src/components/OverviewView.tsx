import { ArrowRight } from 'lucide-react';
import type { AuthenticatedOperator, RuntimeStatusSummary } from '../gx/types/contracts.ts';
import type { NavSection } from './types.ts';

interface OverviewViewProps {
  status: RuntimeStatusSummary | null;
  operator: AuthenticatedOperator;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

const ARCHITECTURE_LAYERS = [
  {
    numero: '01',
    nome: 'Entrada e validação',
    arquivo: '01-entrada-validacao.ts',
    papel: 'Allowlist estrita de chaves, versão de contrato, limites e rejeição de aprovação inline.',
    estado: 'Endurecida',
  },
  {
    numero: '02',
    nome: 'Identidade e autorização',
    arquivo: '02-identidade-autorizacao.ts',
    papel: 'Valida ficha do consumidor, operação catalogada, finalidade e teto de classe de dado.',
    estado: 'Ficha sintética',
  },
  {
    numero: '03',
    nome: 'Política independente',
    arquivo: '03-politica-seguranca.ts',
    papel: 'Aplica classes A/B/C, bloqueia segredos C4 e injection e executa kill switch fora do modelo.',
    estado: 'Ativa · nome pendente',
  },
  {
    numero: '04',
    nome: 'Contexto mínimo',
    arquivo: '04-contexto-minimo.ts',
    papel: 'Monta instruções versionadas em ordem fixa e delimita dados não confiáveis.',
    estado: 'Implementada',
  },
  {
    numero: '05',
    nome: 'Núcleo de orquestração',
    arquivo: '05-nucleo-orquestracao.ts',
    papel: 'Máquina de estados, trava atômica Classe B e validação de saída antes de ferramentas.',
    estado: 'Endurecida',
  },
  {
    numero: '06',
    nome: 'Adaptador do runtime Ollama',
    arquivo: '06-adaptador-ollama.ts',
    papel: 'SSRF, DNS rebinding, 3xx, deadline/abort, versão, erro tipado e diagnóstico real.',
    estado: 'Preparado (Missão 02)',
  },
  {
    numero: '07',
    nome: 'Modelo Qwen 3:8B',
    arquivo: '07-modelo-qwen.ts',
    papel: 'Extração JSON segura (<think>/truncamento), bloqueio de autoridade e fallback simulado.',
    estado: 'Preparado (Missão 02)',
  },
  {
    numero: '08',
    nome: 'Memória e conhecimento',
    arquivo: '08-memoria-conhecimento.ts',
    papel: 'Fronteira isolada entre produtos, bloqueada contra gravação persistente nesta etapa.',
    estado: 'Desativada (Missão 01)',
  },
  {
    numero: '09',
    nome: 'Ferramentas controladas',
    arquivo: '09-ferramentas.ts',
    papel: 'Exige ticket interno, vínculo consumidor/operação e argumentos tipados; saída não confiável.',
    estado: 'Apenas simulador',
  },
  {
    numero: '10',
    nome: 'Validação e auditoria',
    arquivo: '10-auditoria-validacao.ts',
    papel: 'Executa antes de ferramentas; descarta saída inválida/C4 e grava trilha sanitizada.',
    estado: 'Em memória',
  },
];

export function OverviewView({ status, operator, loading, onNavigate }: OverviewViewProps) {
  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-8">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium text-slate-500">
            Grupo X Soluções Tecnológicas de Impacto · Missão 02 · Runtime próprio Ollama + Qwen 3:8B
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Base modular da inteligência própria GX-IA-EX
          </h1>
          <p className="text-sm leading-6 text-slate-600">
            Arquitetura em dez camadas preparada tecnicamente para executar Ollama + qwen3:8b em
            infraestrutura privada, com diagnóstico real sob demanda, bateria sintética PT-BR e
            ausência total de dependência de IA comercial externa em tempo de execução.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('runtime')}
            className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172D6B] transition-colors whitespace-nowrap shrink-0"
          >
            Runtime e diagnóstico
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('laboratorio')}
            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Laboratório sintético
          </button>
        </div>
      </section>

      <section aria-label="Resumo operacional da fundação">
        <div className="grid grid-cols-1 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Ambiente e modo</p>
            <p className="text-base font-semibold text-slate-900">
              {loading && !status
                ? 'Consultando...'
                : status?.runtime_modo === 'ollama'
                  ? 'Ollama privado'
                  : 'Simulado local'}
            </p>
            <p className="text-xs text-slate-500 font-mono">
              {status?.ambiente_servidor ?? 'desenvolvimento'} ·{' '}
              {status?.versao_fundacao ?? '0.2.0-missao-02-runtime-prep'}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Autenticação atual</p>
            <p className="text-base font-semibold text-amber-700">
              {status?.autenticacao_producao_homologada ? 'Homologada' : 'Dev efêmera'}
            </p>
            <p className="text-xs text-slate-500 font-mono truncate" title={operator.funcao}>
              {operator.funcao}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Kill switch e disjuntor</p>
            <p
              className={`text-base font-semibold ${
                status?.kill_switch.global || status?.circuit_breaker.estado === 'aberto'
                  ? 'text-red-700'
                  : 'text-emerald-700'
              }`}
            >
              {status?.kill_switch.global
                ? 'Kill switch ativo'
                : status?.circuit_breaker.estado === 'aberto'
                  ? 'Disjuntor aberto'
                  : 'Liberado · fechado'}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              Concorrência {status?.concorrencia.ativas ?? 0}/{status?.concorrencia.limite_tecnico ?? 2}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Restrições obrigatórias</p>
            <p className="text-base font-semibold text-slate-900">Sem persistência</p>
            <p className="text-xs text-slate-500">
              Memória off · Monitoramento off · Sem IA externa
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Separação obrigatória das dez camadas
            </h2>
            <p className="text-sm text-slate-600">
              O runtime executa o modelo; governança, validação de saída e aprovação humana ocorrem
              fora do modelo.
            </p>
          </div>
          <p className="text-xs text-slate-500 font-mono">src/gx/layers/</p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 w-16">Ordem</th>
                <th className="py-3 px-4">Camada</th>
                <th className="py-3 px-4">Responsabilidade principal</th>
                <th className="py-3 px-4">Módulo</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Estado atual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {ARCHITECTURE_LAYERS.map((layer) => (
                <tr key={layer.numero} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                    {layer.numero}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {layer.nome}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{layer.papel}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {layer.arquivo}
                  </td>
                  <td className="py-3 px-4 text-right text-xs font-medium text-slate-700 whitespace-nowrap">
                    {layer.estado}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            Pilares tecnológicos consolidados
          </h3>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Runtime de execução</dt>
              <dd className="font-medium text-slate-900 text-right">
                Ollama (endpoint privado, sem exposição)
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Modelo de referência</dt>
              <dd className="font-mono text-slate-900 text-right">qwen3:8b (Qwen 3:8B)</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Endpoint configurado</dt>
              <dd className="font-mono text-xs text-slate-700 text-right">
                {status?.ollama_endpoint_configurado ?? 'http://127.0.0.1:11434'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Diagnóstico local</dt>
              <dd className="text-xs text-slate-600 text-right max-w-xs">
                {status?.ollama_motivo ?? 'Verificação realizada sob demanda ao atualizar estado.'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            Fronteira de segurança e limites técnicos
          </h3>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Provedor / modo de bootstrap</dt>
              <dd className="font-mono text-xs text-slate-900 text-right">
                {status?.auth_bootstrap_modo ?? 'carregando'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Proxies confiáveis (X-Forwarded-*)</dt>
              <dd className="text-slate-900 text-right">
                {status?.trusted_proxies_ativos
                  ? 'Somente lista explícita'
                  : 'Desabilitado (padrão seguro)'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Orçamento de contexto</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {status?.limites_tecnicos.max_contexto_chars ?? 6000} caracteres
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Buffer de auditoria sanitizada</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {status?.auditoria_total_sessao ?? 0} registros na sessão
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
