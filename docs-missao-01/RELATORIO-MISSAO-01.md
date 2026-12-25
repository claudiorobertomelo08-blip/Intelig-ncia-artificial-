# Relatório Consolidado da Missão 01 — Fundação Técnica (Endurecida)

- **Data:** 25/12/2026
- **Produto:** GX-IA-EX — Inteligência Própria
- **Organização:** Grupo X Soluções Tecnológicas de Impacto
- **Versão da fundação (Missão 01 encerrada):** `0.1.2-missao-01-hardened` (contrato `gx-v1-foundation`)
- **Documentação oficial de referência (preservada intacta):** `https://github.com/claudiorobertomelo08-blip/GX-ia-ex-` (`main @ 4bb4473`)
- **Repositório operacional oficial:** `https://github.com/claudiorobertomelo08-blip/Intelig-ncia-artificial-` (`main @ 978d5352778c58313598767d301ffabc480e7796`, 57/57 SHA-1 coincidentes antes da Missão 02)
- **Branch `missao-01-fundacao-tecnica`:** **inexistente** (`404` tanto em `Intelig-ncia-artificial-` quanto em `GX-ia-ex-`); todo o histórico está consolidado na `main`.
- **Harmonização de contagem de testes (17 vs 13):** no commit inicial `b43c099` (`tests/gx-foundation.test.ts`, 296 linhas) havia **17** blocos `it(...)`. A partir do endurecimento `dc65557` (706 linhas) e `978d535` (878 linhas), os cenários foram ampliados e consolidados em **13** blocos `it(...)` mais abrangentes (além das 14 verificações `self-check` em `src/gx/runtime.ts`).
- **Visibilidade do repositório:** **intencionalmente público** nesta fase por decisão expressa do fundador (não é pendência; proibido incluir senhas, tokens, credenciais ou dados pessoais reais).
- **Escopo autorizado:** Missão 01 — Fundação Técnica e endurecimento de segurança/documentação. **Sem publicação em produção**, sem gasto, sem dados reais, sem conexão com produtos reais (incluindo ARKA EX) e sem operações de escrita no GitHub.

---

## 1. Achados desta auditoria de continuidade e correções realizadas

1. **Emissão de sessões privilegiadas sem token em pré-visualizações externas (corrigido):**
   - Criado o perfil `preview_externo` (ativado automaticamente quando `APP_URL` não é loopback).
   - Sem `GX_DEV_OPERATOR_TOKEN` forte (`>= 16` chars), `preview_externo` libera **somente `observador`** (demais funções retornam `403`).
   - Em `desenvolvimento` local via loopback sem `GX_DEV_OPERATOR_TOKEN`, funções privilegiadas ficam bloqueadas até o claim único de senha administrativa efêmera em memória (`scrypt`, salt aleatório de 16 bytes, mín. 12 chars, `409` em repetição, proibido com `X-Forwarded-*` ou fora de loopback).
2. **Confiança incondicional em proxy reverso e `X-Forwarded-Host` (corrigido):**
   - Substituído `trust proxy = 1` por `GX_TRUSTED_PROXIES` explícito (padrão `[]` fora de `preview_externo` e `['loopback']` em `preview_externo`; rejeita `*`).
   - `X-Forwarded-Host` agora é ignorado quando o peer TCP direto não está na lista confiável, e valores múltiplos separados por vírgula são rejeitados (`403`).
3. **Kill switch após pausa de tarefa Classe B (corrigido):**
   - `resolveHumanApproval` agora reavalia `this.policy.evaluate(...)` imediatamente antes de executar uma tarefa Classe B aprovada, impedindo bypass se o kill switch for acionado enquanto a tarefa aguardava aprovação.
4. **Crescimento ilimitado do cache de idempotência (corrigido):**
   - `idempotencyCache` limitado a 200 entradas em memória com descarte das mais antigas.
5. **Rate limit dedicado de autenticação, cabeçalhos e tratamento de erros (corrigido):**
   - Rate limit específico (`GX_AUTH_RATE_LIMIT_PER_MIN`, padrão `15/min/IP`) em `/api/gx/v1/auth/local-session` e `/api/gx/v1/auth/claim-dev-admin`.
   - Adicionados `Permissions-Policy` e `Cross-Origin-Resource-Policy: same-origin` e handler final sanitizado de erros JSON em `/api/*` (sem vazar stack trace).
6. **Detecção ampliada de segredos C4 (corrigido):**
   - Camada 03 ampliada para detectar `github_pat_`, `AKIA[0-9A-Z]{16}`, `gxd_<36hex>.<24hex>` e JWT (`eyJ...`).
7. **Harmonização documental (corrigido):**
   - `README.md` atualizado para refletir a fundação implementada mantendo preservação integral de `docs/00..18` e `docs/registro-de-transferencia.md`.
   - `docs-missao-01/GUIA-PUBLICACAO-HOMOLOGACAO.md` atualizado com `preview_externo`, `GX_TRUSTED_PROXIES`, `GX_AUTH_RATE_LIMIT_PER_MIN`, `claim-dev-admin` e a nota sobre `"start": "node server.ts"` vs `tsx`.
   - Criado `docs-missao-01/PROPOSTA-PROXIMA-ETAPA.md` com proposta objetiva para a validação controlada com Ollama + `qwen3:8b` privado (sem inventar hardware, infra ou orçamento).

---

## 2. Evidências reais verificadas nesta rodada

### A. Testes internos executados neste ambiente (AI Studio)
- `compile_applet` (build de produção Vite): **sucesso**.
- `lint_applet` (`tsc --noEmit`): **0 erros**.
- `npm run test:gx` (`tests/gx-foundation.test.ts`): **13/13 testes aprovados, 0 falhas** (incluindo os novos testes de `preview_externo`, token fraco `< 16` chars, claim único `scrypt`, `isPeerTrustedProxy`, rejeição de `X-Forwarded-Host` não confiável/múltiplo, novos padrões C4 e bloqueio por kill switch após pausa Classe B).
- `bun install --frozen-lockfile`: **sem alterações** (242 pacotes checados).
- `bun audit`: **0 vulnerabilidades** (212 pacotes checados).
- Varredura de `@google/genai` e `GEMINI_API_KEY` em `src`, `server.ts`, `package.json`, `bun.lock`, `index.html`, `tsconfig.json`, `vite.config.ts`: **ZERO_MATCHES**.
- Varredura de segredos reais no workspace (chaves privadas, `sk-`, `ghp_`, `github_pat_`, `AIza`, `AKIA`, `gxd_`, JWT): **apenas fixtures sintéticas de teste** (`src/gx/runtime.ts`, `src/components/types.ts` e `tests/gx-foundation.test.ts`, ex.: `sk-SYNTHETICTESTKEY...`, `AKIAIOSFODNN7EXAMPLE`). Único arquivo `.env*` presente: `.env.example`.
- Verificação HTTP ao vivo em `http://127.0.0.1:3000` (após `restart_dev_server`, operando automaticamente em `preview_externo`):
  - `GET /` -> `200`.
  - `GET /api/gx/v1/health` (loopback e `Host` do preview) -> `200`, `ambiente: "preview_externo"`, `auth_bootstrap_modo: "somente_observador_preview"`, `privileged_roles_enabled: false`, `allowed_roles: ["observador"]`, `dev_admin_claim_allowed: false`, `producao_homologada: false`.
  - `GET /api/gx/v1/status`, `POST /api/gx/v1/tasks`, `DELETE /api/gx/v1/audit`, `POST /api/gx/v1/governance/kill-switch` sem token -> `401`.
  - `Host: evil.example`, `X-Forwarded-Host: a.example, b.example`, `Origin: https://evil.example`, `Origin: null` -> `403`.
  - Bypass Ollama (`/api/generate`, `/api/tags`, `/ollama/api/chat`) -> `403`.
  - JSON malformado (`POST /api/gx/v1/tasks`) -> `400` sanitizado (sem stack trace).
  - `POST /api/gx/v1/auth/claim-dev-admin` em `preview_externo` -> `403`.
  - `POST /api/gx/v1/auth/local-session` para `administrador_governanca`, `aprovador_humano`, `operador_validacao` sem token forte -> `403`.
  - `POST /api/gx/v1/auth/local-session` para `observador` -> `201`; `GET /status` -> `200`; `POST /tasks`, `POST /governance/kill-switch`, `DELETE /audit` -> `403`; `POST /auth/logout` -> `200`; token revogado -> `401`.
  - Rate limit de autenticação -> `429` após exceder 15 chamadas/minuto.
  - Cabeçalhos confirmados na API: `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Content-Type-Options: nosniff`.

### B. Testes que dependem de infraestrutura externa (ainda não executados)
- Execução real do adaptador Ollama (Camada 06) e `OllamaQwenProvider` (Camada 07) contra daemon **Ollama + `qwen3:8b`** em host privado.
- Testes de carga, latência, memória/CPU/GPU e queda real de processo (`P-GX-08`).
- Validação de proxy reverso TLS definitivo, firewall e bloqueio externo da porta `11434`.

### C. Homologação real (ainda pendente)
- Provedor corporativo real de autenticação de operadores (OIDC/JWT/mTLS/IdP) com `homologadoParaProducao = true`.
- Auditoria externa de segurança / teste de intrusão.
- Trilha externa imutável de auditoria e rate limit distribuído.
- Definições formais do fundador (`P-GX-01`, `P-GX-02`, `P-GX-04`, `P-GX-06`, `P-GX-07`, `P-GX-09`, `P-GX-12`).

---

## 3. Documentos oficiais preservados

Todos os 20 arquivos em `docs/` (`00` a `18` + `registro-de-transferencia.md`) permanecem **inalterados** em relação ao pacote aprovado (`GX-ia-ex- main @ 4bb4473`) e à baseline `dc65557`.

## 4. Nota sobre `package.json` (`start`) e sincronização Git

- `"start": "node server.ts"` foi mantido por contrato da plataforma, mas `server.ts` contém declarações TypeScript (`declare global`) e requer `tsx` (ex.: `npm run dev`) ou compilação prévia fora da plataforma.
- As alterações desta rodada (`0.1.2-missao-01-hardened`) existem **no workspace local** e ainda não foram enviadas ao GitHub — a sincronização a partir da baseline `dc65557` é conduzida diretamente pelo fundador.

## 5. Riscos remanescentes

- **Não pronta para produção:** sem autenticação corporativa homologada, sem Ollama/Qwen real e sem auditoria externa.
- **Auditoria e rate limit em memória:** reinicialização do processo limpa eventos e contadores.
- **Heurística de prompt injection:** defesa complementar, não garantia absoluta.
- **Cabeçalhos de frame/CSP na API:** `X-Frame-Options` e `CSP` não estão ativos nas respostas verificadas em preview local; devem ser endurecidos na borda/proxy definitivo.
