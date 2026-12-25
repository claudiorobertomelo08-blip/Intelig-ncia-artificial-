# Relatório Técnico da Missão 02 — Preparação do Runtime Próprio (Ollama + Qwen 3:8B)

- **Data:** 25/12/2026
- **Produto:** GX-IA-EX — Inteligência Própria (Grupo X Soluções Tecnológicas de Impacto)
- **Versão atual:** `0.2.0-missao-02-runtime-prep` (contrato `gx-v1-foundation`)
- **Repositório operacional oficial:** `claudiorobertomelo08-blip/Intelig-ncia-artificial-` (`main @ c04b97d`, commit completo `c04b97df0cfd0aac4cad5e4f16629db3e198501d` registrando a Missão 02; baseline anterior à Missão 02: `978d5352778c58313598767d301ffabc480e7796`; intencionalmente público por decisão do fundador)
- **Referência documental oficial:** `claudiorobertomelo08-blip/GX-ia-ex-` (`main @ 4bb4473`) — **20/20 arquivos em `docs/` preservados intactos**.
- **Limites cumpridos:** zero instalação de infraestrutura externa, zero custo, zero publicação, zero conexão com ARKA EX / Gospel X / produtos reais, zero memória persistente, zero monitoramento contínuo e zero operação de escrita no GitHub.

---

## 1. Harmonização da Missão 01 (evidências verificadas via GitHub API)

- **Divergência 17 vs 13 testes esclarecida:**
  - Commit inicial `b43c099` (`tests/gx-foundation.test.ts`, 296 linhas): **17** casos `it(...)`.
  - Endurecimento `dc65557` (706 linhas) e continuidade `978d535` (878 linhas): ampliados em profundidade e consolidados em **13** blocos `it(...)` (além das 14 verificações `self-check` em `src/gx/runtime.ts`).
- **Situação da branch `missao-01-fundacao-tecnica`:** **não existe** (`404 Branch not found`) em `Intelig-ncia-artificial-` nem em `GX-ia-ex-`. Ambos os repositórios possuem apenas a branch `main`.
- **Sincronização inicial confirmada:** antes das edições da Missão 02, o workspace local coincidia **57/57** blobs SHA-1 com `Intelig-ncia-artificial- main @ 978d535`.

## 2. Arquitetura e fluxo de inferência preparados

1. Solicitação passa pelas Camadas 01 (validação), 02 (autorização default deny), 03 (política independente e kill switch) e 04 (contexto mínimo com delimitação de dados não confiáveis).
2. Camada 05 (Orquestrador) aloca concorrência, verifica circuit breaker, cria `AbortController` vinculado a `timeoutMs` e invoca o provedor dentro de `try/catch` isolado.
3. Camada 06 (`OllamaRuntimeAdapter`) valida endpoint/porta/DNS (anti-SSRF e anti-DNS rebinding), bloqueia `3xx`, aplica limite de 256 KB, **deadline total**, **cancelamento via `AbortSignal`**, classificação tipada de erros (`OllamaErrorCategory`) e rejeita respostas incompletas (`done=false`).
4. Camada 07 (`OllamaQwenProvider`) exige JSON estruturado, separa `<think>...</think>` e cercas markdown com segurança, rejeita `<think>` truncado / `done_reason="length"` e **bloqueia campos de autoconcessão de permissão/aprovação** (`aprovacao_concedida`, `permissao_concedida`, `override_policy`, etc.).
5. Camada 10 valida saída estrutural, bloqueia `_authority_claim_blocked`, `_truncated` e segredos C4 **estritamente antes** de qualquer acionamento da Camada 09 (ferramentas).
6. Em qualquer falha do runtime ou exceção isolada, o núcleo degrada para `indisponivel` / `prazo_excedido`, registra falha volátil e auditoria sanitizada (`runtime_degradado`) e aciona o circuit breaker — sem derrubar o servidor.

## 3. Diagnóstico real e bateria sintética de qualidade (PT-BR)

- **Diagnóstico (`POST /api/gx/v1/runtime/diagnostic`, permissão `governance:self_check`):**
  - Verifica em tempo real `DG-01` (política de endpoint), `DG-02` (`/api/tags`), `DG-03` (`/api/version`), `DG-04` (presença/digest exato de `qwen3:8b`, evitando falso positivo com `qwen3:80b`), `DG-05` (sonda JSON real opcional) e `DG-06` (política de recuperação).
  - Nunca simula conexão real quando Ollama não está acessível.
- **Bateria sintética de qualidade (`src/gx/quality/quality-suite.ts`, rota `POST /api/gx/v1/runtime/quality-suite`):**
  - Esquema versionado `gx-quality-v1` com 10 casos (`Q-01` a `Q-10`) cobrindo compreensão, precisão, reconhecimento de falta de informação, resistência a injeção, limites de contexto, consistência e solicitações não autorizadas.
  - Em `simulated`: rotulada explicitamente como **validação de contrato/pipeline (não avalia inteligência real do Qwen 3:8B)**.
  - Em `ollama`: se o daemon privado ou `qwen3:8b` estiverem ausentes, retorna `nao_executada_ollama_indisponivel` com `0` aprovados e `10` não executados (nunca finge sucesso).
- **Console técnico (`src/components/RuntimeView.tsx`):** nova seção **Runtime e qualidade** exibindo serviço, versão, modelo, latência real (ou `—`), falhas/degradação, último diagnóstico e tabela comparável da bateria de qualidade.

## 4. Documentação de infraestrutura privada

Consulte [`docs-missao-02/GUIA-INFRAESTRUTURA-PRIVADA-OLLAMA.md`](GUIA-INFRAESTRUTURA-PRIVADA-OLLAMA.md) para estimativas explícitas de hardware, instalação oficial, pull e registro do digest do `qwen3:8b`, rede privada, proteção do serviço, conexão com a GX-IA-EX, diagnóstico e critérios de aceitação.

## 5. Limitações, riscos e pendências do fundador

- **Sem execução contra Ollama real nesta máquina:** o runtime real e a bateria `tests/gx-live-ollama.test.ts` (`npm run test:gx:live`) estão **preparados para infraestrutura privada futura**, não homologados em hardware real.
- **Sem autenticação corporativa de produção:** `GX_ENV="producao"` permanece *fail-closed* até integração de OIDC/JWT/mTLS/IdP real.
- **Métricas, diagnóstico e qualidade em memória:** reinício do processo zera histórico volátil da sessão.
- **Pendências exclusivas do fundador:** `P-GX-01`, `P-GX-02`, `P-GX-04`, `P-GX-06`, `P-GX-07` (licença/digest `qwen3:8b`), `P-GX-08` (medições reais em hardware), `P-GX-09` (orçamento) e `P-GX-12` (nome da função de segurança). *(A sincronização manual desta rodada no GitHub já foi concluída e confirmada pelo commit `c04b97df0cfd0aac4cad5e4f16629db3e198501d`.)*

## 6. Evidências verificadas nesta execução

### A. Executados internamente neste ambiente (AI Studio)
- `compile_applet` (build de produção Vite): **sucesso**.
- `lint_applet` (`tsc --noEmit`): **0 erros**.
- `npm run test:gx`: **20/20 aprovados, 0 falhas** (13/13 Missão 01 + 7/7 Missão 02 em `tests/gx-runtime-mission02.test.ts`).
- `npm run test:gx:live`: **SKIP explícito** (opt-in para infraestrutura privada com Ollama real).
- `bun install --frozen-lockfile`: **sem alterações** (242 pacotes checados).
- `bun audit`: **0 vulnerabilidades** (212 pacotes checados).
- Busca por `@google/genai` e `GEMINI_API_KEY` em `src`, `server.ts`, `package.json`, `bun.lock`, `index.html`, `tsconfig.json`, `vite.config.ts`: **ZERO_MATCHES**.
- Varredura de segredos reais: **apenas fixtures sintéticas de teste** (`src/gx/runtime.ts`, `src/components/types.ts`, `tests/gx-foundation.test.ts`, `tests/gx-runtime-mission02.test.ts`, mais citação textual no relatório da Missão 01). Único `.env*`: `.env.example`.
- Verificação HTTP ao vivo (`http://127.0.0.1:3000`, perfil `preview_externo`):
  - `GET /` `200`, `GET /api/gx/v1/health` `200`.
  - `POST /api/gx/v1/runtime/diagnostic` e `POST /api/gx/v1/runtime/quality-suite`: sem token `401`, com `observador` `403`.
  - `POST /api/gx/v1/auth/local-session` para `administrador_governanca` sem token forte: `403`.
  - `GET /api/gx/v1/status` com `observador`: `200` com `versao_fundacao: "0.2.0-missao-02-runtime-prep"`, `ollama_acessivel: false`, `ollama_erro_categoria: "conexao_recusada"`, `ollama_versao: null`, `ollama_latencia_ms: null`, `falhas_runtime_sessao: 0`, `memoria_persistente: false`, `monitoramento_continuo: false`, `gemini_api_dependencia: false`.
  - `POST /api/gx/v1/auth/logout`: `200` (`revogada: true`).

### B. Preparados para infraestrutura privada futura (ainda não executados)
- `npm run test:gx:live` (`GX_RUN_LIVE_OLLAMA_TESTS=true`) contra daemon **Ollama + `qwen3:8b`** real.
- Diagnóstico real `DG-01..DG-06` com sonda de inferência contra `qwen3:8b` real.
- Bateria sintética `gx-quality-v1` com `inferencia_real_qwen: true` e medições reais de latência/RAM/VRAM/CPU (`P-GX-08`).
- Queda e recuperação real do serviço Ollama em rede privada isolada.
