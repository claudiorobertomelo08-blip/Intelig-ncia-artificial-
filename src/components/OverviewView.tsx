import { ArrowRight } from 'lucide-react';
import type { RuntimeStatusSummary } from '../gx/types/contracts.ts';
import type { NavSection } from './types.ts';

interface OverviewViewProps {
  status: RuntimeStatusSummary | null;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

const ARCHITECTURE_LAYERS = [
  {
    numero: '01',
    nome: 'Entrada e validação',
    arquivo: '01-entrada-validacao.ts',
    papel: 'Confere esquema, versão de contrato, limites de caracteres, prazo e identificadores.',
    estado: 'Implementada',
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
    papel: 'Aplica classes A/B/C, bloqueia segredos C4 e injection e executa o kill switch fora do modelo.',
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
    papel: 'Máquina de estados explícita, idempotência, concorrência técnica e circuit breaker.',
    estado: 'Implementada',
  },
  {
    numero: '06',
    nome: 'Adaptador do runtime Ollama',
    arquivo: '06-adaptador-ollama.ts',
    papel: 'Comunicação privada com allowlist anti-SSRF; nunca exposta ao navegador.',
    estado: 'Aguardando runtime',
  },
  {
    numero: '07',
    nome: 'Modelo Qwen 3:8B',
    arquivo: '07-modelo-qwen.ts',
    papel: 'Interface substituível para qwen3:8b, com provedor simulado local para Missão 01.',
    estado: 'Simulado local',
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
    papel: 'Registro delimitado; simulador Classe B exige aprovação humana identificável.',
    estado: 'Apenas simulador',
  },
  {
    numero: '10',
    nome: 'Validação e auditoria',
    arquivo: '10-auditoria-validacao.ts',
    papel: 'Descarta saída fora do esquema ou com segredo C4; registra trilha sanitizada em memória.',
    estado: 'Em memória',
  },
];

export function OverviewView({ status, loading, onNavigate }: OverviewViewProps) {
  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-8">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium text-slate-500">
            Grupo X Soluções Tecnológicas de Impacto · Missão 01 · Fundação Técnica
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Base modular da inteligência própria GX-IA-EX
          </h1>
          <p className="text-sm leading-6 text-slate-600">
            Incremento técnico executável com separação estrita em dez camadas, política independente
            do modelo, degradação segura e ausência total de dependência da Gemini API em tempo de
            execução. As tarefas reais de negócio continuam pendentes de decisão do fundador.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('laboratorio')}
            className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172D6B] transition-colors whitespace-nowrap shrink-0"
          >
            Abrir laboratório sintético
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('controles')}
            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Controles e testes
          </button>
        </div>
      </section>

      <section aria-label="Resumo operacional da fundação">
        <div className="grid grid-cols-1 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Modo de execução</p>
            <p className="text-base font-semibold text-slate-900">
              {loading && !status
                ? 'Consultando...'
                : status?.runtime_modo === 'ollama'
                  ? 'Ollama privado'
                  : 'Simulado local'}
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {status?.versao_contrato ?? 'gx-v1-foundation'}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Runtime e modelo de referência</p>
            <p className="text-base font-semibold text-slate-900">Ollama · qwen3:8b</p>
            <p className="text-xs text-slate-500">
              {status?.ollama_acessivel
                ? 'Runtime acessível localmente'
                : 'Runtime não acessível neste ambiente'}
            </p>
          </div>

          <div className="bg-white p-5 space-y-1">
            <p className="text-xs text-slate-500">Kill switch e circuit breaker</p>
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
              Memória off · Monitoramento off · Sem Gemini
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
              O runtime executa o modelo; a governança e a orquestração permanecem fora do modelo.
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
            Limites técnicos e fronteiras desta entrega
          </h3>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Orçamento de contexto</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {status?.limites_tecnicos.max_contexto_chars ?? 6000} caracteres
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Prazo padrão (interativo / assíncrono)</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {status?.limites_tecnicos.timeout_interativo_ms ?? 8000}ms /{' '}
                {status?.limites_tecnicos.timeout_assincrono_ms ?? 30000}ms
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">Integração com produtos reais</dt>
              <dd className="text-slate-900 font-medium text-right">
                Nenhuma (ARKA EX apenas referência)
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
