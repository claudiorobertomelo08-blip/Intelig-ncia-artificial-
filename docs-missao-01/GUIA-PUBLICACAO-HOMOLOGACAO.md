# Guia de Preparação, Homologação e Publicação Futura — GX-IA-EX (Missão 01)

- **Produto:** GX-IA-EX — Inteligência Própria (Grupo X Soluções Tecnológicas de Impacto)
- **Escopo deste guia:** preparação técnica **sem publicação, sem contratação de infraestrutura e sem gasto**.
- **Aviso obrigatório:** a Missão 01 **não está pronta para produção nem para exposição pública**. A inicialização em `GX_ENV="producao"` recusa subir automaticamente (*fail-closed*) enquanto não houver provedor real de autenticação de operadores homologado.

---

## 1. Separação de ambientes

| Ambiente (`GX_ENV`) | Sessão dev efêmera | Controles de simulação | Comportamento do startup | Uso permitido |
|---|---|---|---|---|
| `desenvolvimento` | Habilitada em memória (`LocalDevSessionAuthProvider`); funções privilegiadas exigem `GX_DEV_OPERATOR_TOKEN` **ou** claim único via loopback (`scrypt`) | Habilitados (a menos que `GX_ALLOW_SIMULATION="false"`) | Sobe em `127.0.0.1` por padrão; `trust proxy` desligado salvo `GX_TRUSTED_PROXIES` | Estação local isolada e validação técnica sintética |
| `preview_externo` | Auto-ativado quando `APP_URL` não é loopback; sem `GX_DEV_OPERATOR_TOKEN` forte (`>= 16` chars), libera **somente `observador`** | Controlados pelo servidor (`GX_ALLOW_SIMULATION`) | `trust proxy` padrão `loopback` (desativável com `GX_TRUSTED_PROXIES="none"`) | Pré-visualização controlada em ambiente de desenvolvimento remoto (sem dados reais) |
| `homologacao` | **Bloqueada (403)** | **Forçadamente desativados** | Exige provedor real de identidade (`UnconfiguredProductionAuthProvider` retorna `503`); `trust proxy` desligado por padrão | Pré-validação controlada após conectar IdP/OIDC/mTLS e Ollama privado |
| `producao` | **Bloqueada (403)** | **Proibidos** | **`assertStartupPolicy` encerra o processo (*fail-closed*)**; `trust proxy` desligado por padrão | Apenas após concluir homologação externa, auditoria e aprovação formal do fundador |

Nenhum campo enviado pelo cliente (`ambiente`, `simulacao`, `aprovador_ref`, etc.) consegue sobrescrever a política definida no servidor. Cabeçalhos `X-Forwarded-*` são ignorados quando o peer TCP direto não consta em `GX_TRUSTED_PROXIES`.

---

## 2. Variáveis de ambiente documentadas (`.env.example`)

- `GX_ENV`: `"desenvolvimento"` | `"preview_externo"` | `"homologacao"` | `"producao"`.
- `GX_BIND_HOST` / `PORT`: padrão seguro `127.0.0.1:3000`.
- `APP_URL`: URL externa do ambiente (valores não-loopback elevam automaticamente para `preview_externo` caso `GX_ENV` esteja ausente ou em `desenvolvimento`).
- `GX_ALLOWED_HOSTS`: hosts adicionais aceitos pelo filtro de `Host`/`Origin` (separados por vírgula; `*` é rejeitado).
- `GX_TRUSTED_PROXIES`: lista explícita de proxies reversos confiáveis (ex.: `loopback`, IPs ou CIDRs; `*` é rejeitado; `none` desativa completamente). Padrão: `[]` fora de `preview_externo` e `['loopback']` em `preview_externo`.
- `GX_DEV_OPERATOR_TOKEN`: segredo exigido em tempo constante para sessões dev em `/api/gx/v1/auth/local-session`. Em `preview_externo`, funções privilegiadas exigem comprimento mínimo de **16 caracteres**.
- `GX_DEV_SESSION_TTL_MS`: tempo de vida em ms da sessão efêmera local (padrão `1800000`, 30 min).
- `GX_AUTH_RATE_LIMIT_PER_MIN`: limite de requisições por minuto por IP nas rotas de autenticação (padrão `15`).
- `GX_ALLOW_SIMULATION`: controla simulação apenas fora de `homologacao`/`producao`.
- `GX_RUNTIME_MODE`: `"simulated"` (padrão Missão 01) | `"ollama"`.
- `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `GX_OLLAMA_ALLOWLIST`, `GX_OLLAMA_ALLOWED_PORTS`: configuração privada do adaptador Ollama (padrão `http://127.0.0.1:11434`, `qwen3:8b`, porta `11434`).
- `GX_MAX_CONCURRENCY`, `GX_MAX_CONTEXT_CHARS`, `GX_INTERACTIVE_TIMEOUT_MS`, `GX_ASYNC_TIMEOUT_MS`, `GX_AUDIT_BUFFER_SIZE`, `GX_RATE_LIMIT_PER_MIN`: limites técnicos de proteção operacional.

Nenhuma credencial real ou chave de IA comercial externa deve ser inserida no `.env.example` ou no repositório.

---

## 3. Instalação e execução local

```bash
# 1. Instalar dependências preservando o lockfile
bun install --frozen-lockfile

# 2. Copiar variáveis de exemplo (ajuste se necessário, sem gravar segredos reais)
cp .env.example .env

# 3. Executar testes automatizados da fundação
npm run test:gx

# 4. Verificar tipagem e build
npm run lint
npm run build

# 5. Executar servidor local (desenvolvimento)
npm run dev
```

Para encerrar corretamente, utilize `SIGINT` (`Ctrl+C`) ou `SIGTERM`: o servidor executa encerramento gracioso (`server.close()` com timeout de segurança de 5s).

> **Observação sobre `package.json` (`"start": "node server.ts"`):** mantido por compatibilidade com o contrato de execução da plataforma. Como `server.ts` contém declarações TypeScript (`declare global { namespace Express ... }`), fora de um executor compatível com TypeScript utilize `tsx server.ts` (ou compile antes para JavaScript).

---

## 4. Procedimento futuro de configuração privada do Ollama + `qwen3:8b`

**Status:** `IMPLEMENTADO, MAS NÃO HOMOLOGADO EXTERNAMENTE` (não foi instalado nem testado com runtime real nesta etapa).

1. Provisionar máquina ou servidor privado sem exposição pública da porta `11434`.
2. Instalar o Ollama a partir da distribuição oficial verificada e configurar `OLLAMA_HOST=127.0.0.1:11434` (ou interface interna privada restrita por firewall/VPC).
3. Baixar e registrar o digest/checksum e a licença aplicável do artefato `qwen3:8b` (`ollama pull qwen3:8b` — pendente de validação jurídica `P-GX-07`).
4. Ajustar `GX_RUNTIME_MODE="ollama"`, `OLLAMA_BASE_URL="http://127.0.0.1:11434"`, `GX_OLLAMA_ALLOWLIST="127.0.0.1,localhost,::1"` e `GX_OLLAMA_ALLOWED_PORTS="11434"`.
5. Garantir que nenhum proxy reverso encaminhe `/ollama/*`, `/api/generate`, `/api/chat` ou `/api/tags` diretamente do cliente externo.
6. Executar bateria de avaliação em português, latência, consumo de RAM/CPU/GPU e resiliência (timeout, queda do processo, saída inválida).

---

## 5. Adaptadores substituíveis e fronteiras

| Interface / Módulo | Implementação atual (Missão 01) | Como substituir em etapas futuras |
|---|---|---|
| `OperatorAuthProvider` (`src/gx/security/operator-auth.ts`) | `LocalDevSessionAuthProvider` (`desenvolvimento`/`preview_externo`) e `UnconfiguredProductionAuthProvider` (fail-closed `503`) | Implementar OIDC/JWT com JWKS, mTLS ou IdP corporativo com `homologadoParaProducao = true` após homologação |
| `OllamaRuntimeAdapter` (`src/gx/layers/06-adaptador-ollama.ts`) | Cliente HTTP/HTTPS nativo com anti-SSRF, bloqueio `3xx`, anti-DNS rebinding e limite de 256 KB | Manter políticas de rede e ajustar transporte privado/mTLS se o Ollama rodar em host interno dedicado |
| `ModelProvider` (`src/gx/layers/07-modelo-qwen.ts`) | `SimulatedQwenProvider` e `OllamaQwenProvider` | Plugável sem alterar orquestrador, política independente ou contrato `/api/gx/v1/*` |
| `IsolatedMemoryBoundary` (`src/gx/layers/08-memoria-conhecimento.ts`) | Memória persistente bloqueada (`persistenciaAtiva = false`) | Ativar apenas em missão autorizada com isolamento estrito por `produto_id` e retenção aprovada |
| `ControlledToolRegistry` (`src/gx/layers/09-ferramentas.ts`) | Simulador Classe B (`simulador_notificacao_externa`) | Registrar ferramentas reais com escopo mínimo, argumentos tipados, ticket do núcleo e validação prévia da Camada 10 |

---

## 6. Resumo do contrato da API `/api/gx/v1/*`

| Método e rota | Permissão exigida | Observações |
|---|---|---|
| `GET /api/gx/v1/health` | Pública (mínima) | Sem dados sensíveis; informa ambiente, `auth_bootstrap_modo`, `privileged_roles_enabled`, `allowed_roles` e status de claim local |
| `POST /api/gx/v1/auth/claim-dev-admin` | Somente `desenvolvimento` loopback direto | Define senha administrativa efêmera em memória (`scrypt`, mín. 12 chars, uso único, `409` em repetição); bloqueado com `X-Forwarded-*` ou em `preview_externo` (`403`) |
| `POST /api/gx/v1/auth/local-session` | `desenvolvimento` / `preview_externo` | Rate limit dedicado (`GX_AUTH_RATE_LIMIT_PER_MIN`); chaves estritas (`operador_id`, `funcao`, `dev_token` opcional); em `preview_externo` sem token forte libera apenas `observador` |
| `GET /api/gx/v1/auth/me` | `status:read` | Identidade e permissões verificadas no servidor |
| `POST /api/gx/v1/auth/logout` | Aberta (revoga Bearer) | Remove sessão efêmera da memória e registra auditoria |
| `GET /api/gx/v1/status` | `status:read` | Estado consolidado, ambiente, provedor auth, `auth_bootstrap_modo`, `trusted_proxies_ativos`, kill switch, disjuntor e diagnóstico Ollama |
| `POST /api/gx/v1/tasks` | `tasks:submit` | Executa as 10 camadas; rejeita aprovação inline e chaves extras |
| `GET /api/gx/v1/tasks` | `tasks:read` | Tarefas em memória da sessão atual |
| `POST /api/gx/v1/tasks/:taskId/approval` | `tasks:approve_class_b` | Aceita somente `aprovado` e `justificativa`; identidade vem da sessão; reavalia política/kill switch antes de executar; trava `409` contra duplicidade |
| `GET /api/gx/v1/audit` | `audit:read` | Aceita somente query param `limit` (`1..200`) |
| `DELETE /api/gx/v1/audit` | `audit:clear` | Limpa buffer e grava imediatamente meta-evento `auditoria_limpa` |
| `POST /api/gx/v1/governance/kill-switch` | `governance:kill_switch` | Chaves estritas; grava operador e motivo na auditoria |
| `POST /api/gx/v1/governance/runtime-mode` | `governance:runtime_mode` | Bloqueia `"simulated"` quando simulação está desativada |
| `POST /api/gx/v1/governance/reset-circuit-breaker` | `governance:reset_cb` | Não aceita corpo com parâmetros extras |
| `POST /api/gx/v1/self-check` | `governance:self_check` | Roda as 14 verificações isoladas da fundação |
| `/ollama/*`, `/api/generate`, `/api/chat`, `/api/tags` | Bloqueadas (`403`) | Impede bypass direto ao runtime Ollama (`RN-GX-160`) |

---

## 7. Critérios de homologação (ainda `PENDENTE`)

1. Provedor real de autenticação de operadores implementado, testado e aprovado contra negação de acesso, expiração, revogação e elevação de privilégio.
2. Runtime real **Ollama** + **Qwen 3:8B (`qwen3:8b`)** executando em infraestrutura privada com digest e licença verificados (`P-GX-07`).
3. Auditoria externa de segurança (incluindo revisão de rede, SSRF, proxy reverso, rate limit distribuído e logging externo).
4. Testes de carga real e resiliência em hardware representativo (`P-GX-08`).
5. Definição formal do fundador sobre tarefas reais (`P-GX-01`), catálogo de ferramentas (`P-GX-04`), orçamento (`P-GX-09`) e nome final da função de segurança (`P-GX-12`).

---

## 8. Checklist pré-publicação (para fase futura)

- [ ] `GX_ENV="producao"` e `GX_ALLOW_SIMULATION="false"` configurados fora do código.
- [ ] Provedor real de autenticação com `homologadoParaProducao = true` integrado.
- [ ] `GX_ALLOWED_HOSTS` restrito exatamente aos domínios reais autorizados.
- [ ] TLS terminado em proxy reverso confiável e rate limit/WAF aplicado na borda.
- [ ] Ollama acessível apenas em rede privada, sem rota pública e com porta `11434` filtrada.
- [ ] Auditoria sanitizada exportada para destino seguro externo (sem segredos C4 nem prompts integrais).
- [ ] Política jurídica/LGPD e licença do `qwen3:8b` formalizadas.
- [ ] Autorização expressa do fundador para publicação e eventual gasto.

---

## 9. Procedimento de rollback e recuperação

1. **Contenção imediata (sem redeploy):** acionar kill switch global via `POST /api/gx/v1/governance/kill-switch` com operador `administrador_governanca` (`{ "global": true, "motivo": "Contenção preventiva" }`), retornando `503` seguro para todas as novas tarefas.
2. **Isolamento de adaptador:** se houver instabilidade do Ollama, alternar/isolar o serviço privado mantendo o circuit breaker aberto ou encerrar o listener graciosamente (`SIGTERM`).
3. **Reversão de versão:** restaurar o artefato/release anterior verificado, confirmar `GET /api/gx/v1/health`, validar `401` em rotas autenticadas e `403` em bypass `/api/generate`.
4. **Higiene pós-incidente:** revogar sessões/credenciais afetadas, revisar trilha de auditoria sanitizada e manter memória persistente desativada até conclusão da análise de causa raiz.
