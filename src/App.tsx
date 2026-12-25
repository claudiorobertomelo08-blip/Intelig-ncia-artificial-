import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  FileText,
  FlaskConical,
  Layers,
  Menu,
  RefreshCw,
  Shield,
  X,
} from 'lucide-react';
import type {
  AuditEvent,
  RuntimeStatusSummary,
  SelfCheckResult,
} from './gx/types/contracts.ts';
import { AuditView } from './components/AuditView.tsx';
import { GovernanceView } from './components/GovernanceView.tsx';
import { LabView } from './components/LabView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ReportView } from './components/ReportView.tsx';
import type { NavSection } from './components/types.ts';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'visao-geral', label: 'Visão geral', icon: Layers },
  { id: 'laboratorio', label: 'Laboratório', icon: FlaskConical },
  { id: 'auditoria', label: 'Auditoria', icon: ClipboardCheck },
  { id: 'controles', label: 'Controles e testes', icon: Shield },
  { id: 'relatorio', label: 'Registro e pendências', icon: FileText },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('visao-geral');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [status, setStatus] = useState<RuntimeStatusSummary | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [selfCheck, setSelfCheck] = useState<SelfCheckResult | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [runningSelfCheck, setRunningSelfCheck] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/gx/v1/status');
      if (res.ok) {
        setStatus((await res.json()) as RuntimeStatusSummary);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const res = await fetch('/api/gx/v1/audit?limit=100');
      if (res.ok) {
        const data = (await res.json()) as { eventos: AuditEvent[] };
        setAuditEvents(Array.isArray(data.eventos) ? data.eventos : []);
      }
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  const runSelfCheck = useCallback(async () => {
    setRunningSelfCheck(true);
    try {
      const res = await fetch('/api/gx/v1/self-check', { method: 'POST' });
      if (res.ok) {
        setSelfCheck((await res.json()) as SelfCheckResult);
      }
    } finally {
      setRunningSelfCheck(false);
    }
  }, []);

  const clearAudit = useCallback(async () => {
    await fetch('/api/gx/v1/audit', { method: 'DELETE' });
    setAuditEvents([]);
    await loadStatus();
  }, [loadStatus]);

  // Carga inicial única sob demanda (sem polling contínuo — P-GX-11).
  useEffect(() => {
    void loadStatus();
    void loadAudit();
  }, [loadStatus, loadAudit]);

  const currentNav = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const handleSelectNav = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] text-slate-900">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            GX-IA-EX
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === section;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-[#1E3A8A]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-6 py-4 space-y-1 text-xs text-slate-500">
          <p className="font-medium text-slate-700">Missão 01 · Fundação</p>
          <p className="font-mono">Ollama · qwen3:8b</p>
          <p>Sem memória persistente</p>
        </div>
      </aside>

      {/* Drawer mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold tracking-tight text-slate-900">GX-IA-EX</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="p-2 text-slate-600 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === section;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                      active
                        ? 'bg-slate-100 text-[#1E3A8A]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Conteúdo principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 hidden sm:inline">Fundação</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void loadStatus();
                void loadAudit();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Atualizar estado
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 py-8 sm:px-6 lg:px-10">
          {section === 'visao-geral' && (
            <OverviewView status={status} loading={loadingStatus} onNavigate={setSection} />
          )}

          {section === 'laboratorio' && (
            <LabView
              onAfterRun={() => {
                void loadStatus();
                void loadAudit();
              }}
            />
          )}

          {section === 'auditoria' && (
            <AuditView
              events={auditEvents}
              loading={loadingAudit}
              onRefresh={() => void loadAudit()}
              onClear={() => void clearAudit()}
            />
          )}

          {section === 'controles' && (
            <GovernanceView
              status={status}
              selfCheck={selfCheck}
              runningSelfCheck={runningSelfCheck}
              onRunSelfCheck={() => void runSelfCheck()}
              onStatusUpdated={setStatus}
              onAuditChanged={() => void loadAudit()}
            />
          )}

          {section === 'relatorio' && <ReportView />}
        </main>
      </div>
    </div>
  );
}
