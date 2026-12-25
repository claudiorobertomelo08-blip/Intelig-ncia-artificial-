import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Cpu,
  FileText,
  FlaskConical,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  RefreshCw,
  Shield,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AuditEvent,
  AuthenticatedOperator,
  DeploymentEnv,
  OperatorPermission,
  OperatorRole,
  RuntimeStatusSummary,
  SelfCheckResult,
} from './gx/types/contracts.ts';
import { AuditView } from './components/AuditView.tsx';
import { GovernanceView } from './components/GovernanceView.tsx';
import { LabView } from './components/LabView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ReportView } from './components/ReportView.tsx';
import { RuntimeView } from './components/RuntimeView.tsx';
import { ToolsView } from './components/ToolsView.tsx';
import type { NavSection } from './components/types.ts';

interface HealthPayload {
  ok: boolean;
  ambiente: DeploymentEnv;
  auth_dev_bootstrap_enabled: boolean;
  auth_bootstrap_modo:
    | 'token_env'
    | 'claim_loopback_scrypt'
    | 'somente_observador_preview'
    | 'producao_nao_configurada';
  requires_dev_secret: boolean;
  dev_admin_claim_allowed: boolean;
  dev_admin_claimed: boolean;
  privileged_roles_enabled: boolean;
  allowed_roles: OperatorRole[];
  producao_homologada: boolean;
  simulacao_habilitada: boolean;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'visao-geral', label: 'Visão geral', icon: Layers },
  { id: 'runtime', label: 'Runtime e qualidade', icon: Cpu },
  { id: 'ferramentas', label: 'Ferramentas (dry-run)', icon: Wrench },
  { id: 'laboratorio', label: 'Laboratório', icon: FlaskConical },
  { id: 'auditoria', label: 'Auditoria', icon: ClipboardCheck },
  { id: 'controles', label: 'Controles e testes', icon: Shield },
  { id: 'relatorio', label: 'Registro e pendências', icon: FileText },
];

const ROLE_OPTIONS: Array<{ value: OperatorRole; label: string; resumo: string }> = [
  {
    value: 'administrador_governanca',
    label: 'administrador_governanca',
    resumo: 'Acesso completo de validação local, kill switch, self-check e aprovação Classe B.',
  },
  {
    value: 'aprovador_humano',
    label: 'aprovador_humano',
    resumo: 'Consulta estado/auditoria e aprova ou nega operações Classe B.',
  },
  {
    value: 'operador_validacao',
    label: 'operador_validacao',
    resumo: 'Submete cenários sintéticos e executa auto-verificação.',
  },
  {
    value: 'observador',
    label: 'observador',
    resumo: 'Somente leitura de estado, tarefas e auditoria sanitizada.',
  },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('visao-geral');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Estado público mínimo de saúde do servidor
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  // Sessão Bearer mantida ESTRITAMENTE em memória React (nunca localStorage/sessionStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [operator, setOperator] = useState<AuthenticatedOperator | null>(null);
  const [sessionExpiry, setSessionExpiry] = useState<string | null>(null);

  // Formulário de abertura de sessão efêmera local
  const [operatorIdInput, setOperatorIdInput] = useState('operador_validacao_01');
  const [roleInput, setRoleInput] = useState<OperatorRole>('observador');
  const [devSecretInput, setDevSecretInput] = useState('');
  const [claimPasswordInput, setClaimPasswordInput] = useState('');
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Estado operacional autenticado
  const [status, setStatus] = useState<RuntimeStatusSummary | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [selfCheck, setSelfCheck] = useState<SelfCheckResult | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [runningSelfCheck, setRunningSelfCheck] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const hasPermission = useCallback(
    (perm: OperatorPermission) => Boolean(operator?.permissoes.includes(perm)),
    [operator],
  );

  const clearLocalSession = useCallback(() => {
    setSessionToken(null);
    setOperator(null);
    setSessionExpiry(null);
    setStatus(null);
    setAuditEvents([]);
    setSelfCheck(null);
    setActionError(null);
  }, []);

  const authFetch = useCallback(
    async (input: string, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers);
      if (sessionToken) {
        headers.set('Authorization', `Bearer ${sessionToken}`);
      }
      const res = await fetch(input, { ...init, headers });
      if (res.status === 401) {
        clearLocalSession();
        setAuthError('Sessão encerrada ou expirada no servidor. Inicie uma nova sessão local.');
      }
      return res;
    },
    [sessionToken, clearLocalSession],
  );

  const loadHealth = useCallback(async () => {
    setHealthError(null);
    try {
      const res = await fetch('/api/gx/v1/health');
      if (!res.ok) {
        setHealthError('Servidor respondeu com falha ao consultar /api/gx/v1/health.');
        return;
      }
      const payload = (await res.json()) as HealthPayload;
      setHealth(payload);
      if (payload.allowed_roles && payload.allowed_roles.length > 0) {
        setRoleInput((prev) =>
          payload.allowed_roles.includes(prev) ? prev : payload.allowed_roles[0],
        );
      }
    } catch {
      setHealthError('Não foi possível conectar ao servidor local GX-IA-EX.');
    }
  }, []);

  const loadStatus = useCallback(async () => {
    if (!sessionToken) return;
    setLoadingStatus(true);
    try {
      const res = await authFetch('/api/gx/v1/status');
      if (res.ok) {
        setStatus((await res.json()) as RuntimeStatusSummary);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [sessionToken, authFetch]);

  const loadAudit = useCallback(async () => {
    if (!sessionToken) return;
    setLoadingAudit(true);
    try {
      const res = await authFetch('/api/gx/v1/audit?limit=100');
      if (res.ok) {
        const data = (await res.json()) as { eventos: AuditEvent[] };
        setAuditEvents(Array.isArray(data.eventos) ? data.eventos : []);
      }
    } finally {
      setLoadingAudit(false);
    }
  }, [sessionToken, authFetch]);

  const runSelfCheck = useCallback(async () => {
    if (!sessionToken) return;
    setRunningSelfCheck(true);
    setActionError(null);
    try {
      const res = await authFetch('/api/gx/v1/self-check', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data?.mensagem ?? 'Sem permissão para executar auto-verificação.');
        return;
      }
      setSelfCheck(data as SelfCheckResult);
      await loadAudit();
    } finally {
      setRunningSelfCheck(false);
    }
  }, [sessionToken, authFetch, loadAudit]);

  const clearAudit = useCallback(async () => {
    if (!sessionToken) return;
    setActionError(null);
    const res = await authFetch('/api/gx/v1/audit', { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data?.mensagem ?? 'Sem permissão para limpar auditoria.');
      return;
    }
    await loadAudit();
    await loadStatus();
  }, [sessionToken, authFetch, loadAudit, loadStatus]);

  const handleClaimLocalAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    setClaimMessage(null);
    try {
      const res = await fetch('/api/gx/v1/auth/claim-dev-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senha_bootstrap: claimPasswordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.mensagem ?? 'Falha ao registrar bootstrap administrativo local.');
        return;
      }
      setClaimMessage(
        'Credencial de bootstrap registrada em memória (scrypt). Use-a abaixo para abrir sessão privilegiada.',
      );
      setDevSecretInput(claimPasswordInput);
      setClaimPasswordInput('');
      await loadHealth();
    } catch {
      setAuthError('Falha de rede ao registrar bootstrap administrativo local.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOpenDevSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const body: Record<string, string> = {
        operador_id: operatorIdInput.trim(),
        funcao: roleInput,
      };
      if (devSecretInput.trim().length > 0) {
        body.dev_token = devSecretInput.trim();
      }
      const res = await fetch('/api/gx/v1/auth/local-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.mensagem ?? 'Falha ao iniciar sessão local.');
        return;
      }
      setSessionToken(data.token as string);
      setOperator(data.operador as AuthenticatedOperator);
      setSessionExpiry(data.expira_em as string);
      setDevSecretInput('');
      setActionError(null);
    } catch {
      setAuthError('Falha de rede ao tentar autenticar com o servidor local.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (sessionToken) {
        await fetch('/api/gx/v1/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
      }
    } finally {
      clearLocalSession();
    }
  };

  // Consulta pública inicial sob demanda (sem polling contínuo — P-GX-11)
  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  // Carrega dados operacionais apenas após sessão válida em memória
  useEffect(() => {
    if (sessionToken) {
      void loadStatus();
      void loadAudit();
    }
  }, [sessionToken, loadStatus, loadAudit]);

  const currentNav = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const handleSelectNav = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    setActionError(null);
  };

  if (!sessionToken || !operator) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-8 space-y-6">
          <div className="space-y-2 border-b border-slate-200 pb-5">
            <p className="text-xs font-medium text-slate-500">
              GX-IA-EX · Missão 02 · Fronteira de autenticação
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Acesso ao console técnico local
            </h1>
            <p className="text-sm text-slate-600 leading-6">
              Todas as rotas <span className="font-mono text-xs">/api/gx/v1/*</span> exigem
              autenticação e autorização verificadas no servidor. O token de desenvolvimento fica
              apenas em memória desta aba e nunca é salvo em armazenamento local.
            </p>
          </div>

          {healthError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {healthError}
            </p>
          )}

          {health && (
            <dl className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-slate-50 px-4 py-1 text-xs">
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Perfil do servidor</dt>
                <dd className="font-mono font-medium text-slate-900">{health.ambiente}</dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Modo de bootstrap</dt>
                <dd className="font-mono text-slate-900">{health.auth_bootstrap_modo}</dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Funções privilegiadas</dt>
                <dd
                  className={`font-medium ${
                    health.privileged_roles_enabled ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {health.privileged_roles_enabled ? 'Protegidas por credencial' : 'Bloqueadas'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Homologação para produção</dt>
                <dd className="font-medium text-amber-700">
                  {health.producao_homologada ? 'Homologado' : 'Não homologado'}
                </dd>
              </div>
            </dl>
          )}

          {health && health.ambiente === 'preview_externo' && !health.privileged_roles_enabled && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 leading-5">
              Em <span className="font-mono">preview_externo</span> sem{' '}
              <span className="font-mono">GX_DEV_OPERATOR_TOKEN</span> (&ge; 16 caracteres)
              definido no servidor, funções privilegiadas permanecem bloqueadas. Somente acesso de
              leitura (<span className="font-mono">observador</span>) está disponível.
            </div>
          )}

          {claimMessage && (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {claimMessage}
            </p>
          )}

          {health && health.dev_admin_claim_allowed && (
            <form
              onSubmit={handleClaimLocalAdmin}
              className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3"
            >
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-slate-800">
                  Bootstrap administrativo único (somente loopback local)
                </p>
                <p className="text-xs text-slate-600 leading-5">
                  Defina uma senha temporária em memória (&ge; 12 caracteres) para liberar funções
                  privilegiadas nesta estação sem gravar nada em disco.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  required
                  minLength={12}
                  value={claimPasswordInput}
                  onChange={(e) => setClaimPasswordInput(e.target.value)}
                  placeholder="Senha temporária (&ge; 12 chars)"
                  autoComplete="new-password"
                  className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  Registrar bootstrap
                </button>
              </div>
            </form>
          )}

          {health && !health.auth_dev_bootstrap_enabled ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-5">
              A emissão de sessão local efêmera está desabilitada neste ambiente ({health.ambiente}
              ). Configure e homologue um provedor real de identidade antes de acessar o console.
            </div>
          ) : (
            <form onSubmit={handleOpenDevSession} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="gx-operator-id"
                  className="block text-xs font-medium text-slate-700"
                >
                  Identificador do operador local
                </label>
                <input
                  id="gx-operator-id"
                  type="text"
                  required
                  value={operatorIdInput}
                  onChange={(e) => setOperatorIdInput(e.target.value)}
                  pattern="[a-zA-Z0-9._:\-]{3,48}"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="gx-role-select" className="block text-xs font-medium text-slate-700">
                  Função (RBAC) permitida pelo servidor
                </label>
                <select
                  id="gx-role-select"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value as OperatorRole)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                >
                  {ROLE_OPTIONS.filter(
                    (opt) => !health || health.allowed_roles.includes(opt.value),
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">
                  {ROLE_OPTIONS.find((o) => o.value === roleInput)?.resumo}
                </p>
              </div>

              {(health?.requires_dev_secret ||
                (health?.dev_admin_claimed &&
                  (roleInput === 'aprovador_humano' ||
                    roleInput === 'administrador_governanca'))) && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="gx-dev-secret"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {health?.requires_dev_secret
                      ? 'Token de bootstrap (GX_DEV_OPERATOR_TOKEN)'
                      : 'Senha de bootstrap registrada em memória'}
                  </label>
                  <input
                    id="gx-dev-secret"
                    type="password"
                    required
                    value={devSecretInput}
                    onChange={(e) => setDevSecretInput(e.target.value)}
                    autoComplete="off"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
              )}

              {authError && (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#172D6B] disabled:opacity-60 transition-colors"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {authBusy ? 'Iniciando sessão...' : 'Iniciar sessão local efêmera'}
              </button>
            </form>
          )}

          <p className="text-xs text-slate-500 leading-5">
            Aviso obrigatório: sessão efêmera exclusiva de desenvolvimento em memória. Não constitui
            autenticação de produção nem autoriza exposição pública.
          </p>
        </div>
      </div>
    );
  }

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

        <div className="border-t border-slate-200 px-5 py-4 space-y-3 text-xs">
          <div className="space-y-0.5 text-slate-500">
            <p className="font-medium text-slate-800 truncate" title={operator.operador_id}>
              {operator.operador_id}
            </p>
            <p className="font-mono text-[11px] text-slate-600 truncate" title={operator.funcao}>
              {operator.funcao}
            </p>
            <p className="text-[11px] text-amber-700">Sessão dev em memória</p>
            {sessionExpiry && (
              <p className="text-[11px] text-slate-400 tabular-nums">
                Expira {new Date(sessionExpiry).toLocaleTimeString('pt-BR')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Encerrar sessão
          </button>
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
            <div className="border-t border-slate-200 p-4 space-y-2 text-xs">
              <p className="font-mono text-slate-800 truncate">{operator.operador_id}</p>
              <p className="font-mono text-[11px] text-slate-500 truncate">{operator.funcao}</p>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Encerrar sessão
              </button>
            </div>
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

        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 py-8 sm:px-6 lg:px-10 space-y-6">
          {actionError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 flex items-center justify-between gap-3">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="font-medium underline shrink-0"
              >
                Dispensar
              </button>
            </div>
          )}

          {section === 'visao-geral' && (
            <OverviewView
              status={status}
              operator={operator}
              loading={loadingStatus}
              onNavigate={setSection}
            />
          )}

          {section === 'runtime' && (
            <RuntimeView
              status={status}
              canRunDiagnostics={hasPermission('governance:self_check')}
              authFetch={authFetch}
              onError={setActionError}
              onRefreshStatus={() => void loadStatus()}
              onAuditChanged={() => void loadAudit()}
            />
          )}

          {section === 'ferramentas' && (
            <ToolsView
              operator={operator}
              canSubmit={hasPermission('tasks:submit')}
              authFetch={authFetch}
              onAfterRun={() => {
                void loadStatus();
                void loadAudit();
              }}
            />
          )}

          {section === 'laboratorio' && (
            <LabView
              operator={operator}
              canSubmit={hasPermission('tasks:submit')}
              canApproveClassB={hasPermission('tasks:approve_class_b')}
              authFetch={authFetch}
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
              canClear={hasPermission('audit:clear')}
              onRefresh={() => void loadAudit()}
              onClear={() => void clearAudit()}
            />
          )}

          {section === 'controles' && (
            <GovernanceView
              status={status}
              selfCheck={selfCheck}
              runningSelfCheck={runningSelfCheck}
              canKillSwitch={hasPermission('governance:kill_switch')}
              canChangeRuntime={hasPermission('governance:runtime_mode')}
              canResetCb={hasPermission('governance:reset_cb')}
              canSelfCheck={hasPermission('governance:self_check')}
              authFetch={authFetch}
              onError={setActionError}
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
