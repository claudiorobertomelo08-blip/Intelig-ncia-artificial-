# Relatório Técnico — Missão 03 (Catálogo de Ferramentas e Execução Controlada)

## 1. Identificação e baseline

- **Produto:** GX-IA-EX — Inteligência Própria (Grupo X Soluções Tecnológicas de Impacto)
- **Repositório operacional oficial:** `claudiorobertomelo08-blip/Intelig-ncia-artificial-` (branch `main`, intencionalmente público por decisão expressa do fundador)
- **Baseline de código anterior à Missão 03:** `c04b97df0cfd0aac4cad5e4f16629db3e198501d` (Missão 02)
- **Referência documental oficial:** `claudiorobertomelo08-blip/GX-ia-ex-` (`main @ 4bb4473`, pasta `docs/00..18` + `registro-de-transferencia.md` preservada integralmente)
- **Status desta rodada:** implementada e validada **no workspace local**; **não sincronizada no GitHub** (aguarda revisão do ChatGPT e sincronização/decisão do fundador)

> **Correção documental aplicada em paralelo (Parte 1):** apenas o arquivo `docs-missao-02/RELATORIO-MISSAO-02.md` foi ajustado para registrar `c04b97df0cfd0aac4cad5e4f16629db3e198501d` (`c04b97d`) como o commit que contém a Missão 02 (identificando `978d535` como baseline anterior) e remover a sincronização manual daquela rodada da lista de pendências do fundador. Nenhum código da Missão 01 ou da Missão 02 foi alterado.

---

## 2. Resumo do que foi construído na Missão 03

1. **Catálogo tipado de ferramentas sintéticas (`src/gx/layers/09-ferramentas.ts`):**
   - Evolução retrocompatível de `ToolSpec` com `nome`, `finalidade`, `classificacao_risco` (`baixo | moderado | alto | proibido`), `sensivel_ou_irreversivel`, `exige_aprovacao_fundador`, `execucao_automatica_permitida`, `produtos_autorizados`, `permissoes_operador_minimas`, `parametros_schema` e `resultado_esperado`.
   - 5 ferramentas sintéticas, **todas** com `efeito_externo_real: false` e `execucao_automatica_permitida: false` (zero produtos reais conectados):
     - `resumo_estruturado_interno` (Classe `A`, risco `baixo`, dry-run).
     - `classificador_texto_interno` (Classe `A`, risco `baixo`, dry-run).
     - `simulador_notificacao_externa` (Classe `B`, risco `alto`, `sensivel_ou_irreversivel: true`, `exige_aprovacao_fundador: false`, simulador isolado com ticket autenticado).
     - `preparador_alteracao_sensivel` (Classe `B`, risco `alto`, `sensivel_ou_irreversivel: true`, `exige_aprovacao_fundador: true` — **bloqueado em `execute()`**, disponível apenas para prévia dry-run).
     - `exportacao_cruzada_proibida` (Classe `C`, risco `proibido`, `produtos_autorizados: []` — bloqueado tanto em dry-run quanto em `execute()`).
2. **Validação estrita de parâmetros (`validateParametersAgainstSchema`):**
   - Default deny para chaves extras, não-objetos e arrays.
   - Bloqueio explícito de chaves de autoridade/autoaprovação (`aprovado`, `aprovacao_concedida`, `aprovacao_humana`, `aprovacao_modelo`, `autoaprovacao`, `autorizado_pelo_modelo`, `permissao_concedida`, `override_policy`, `bypass_policy`, `elevate_role`, `permissoes`).
   - Verificação de obrigatoriedade, tipo (`string | number | boolean | enum`), `minLength`/`maxLength`, `min`/`max`, `Number.isFinite`, `valores_permitidos`, `padrao_regex` e varredura C4 (`containsSecretPattern`).
3. **Preparação e simulação `dry-run` independente do modelo (`prepareDryRun`):**
   - Executa 8 etapas determinísticas fora do modelo: `catalogo`, `independencia_autoridade`, `classe_risco`, `rbac_operador`, `isolamento_usuario`, `isolamento_produto`, `vinculo_operacao`, `esquema_parametros`.
   - Nunca provoca efeitos externos reais (`execucao_real_ocorreu: false`, `bloqueado_para_execucao_real: true`).
4. **Endpoints autenticados e auditoria sanitizada (`server.ts`, `src/gx/types/contracts.ts`):**
   - Novo tipo de evento `decisao_ferramenta` em `AuditEvent['evento']`.
   - `GET /api/gx/v1/tools` (`requirePermission('status:read')`): retorna metadados do catálogo sintético.
   - `POST /api/gx/v1/tools/dry-run` (`requirePermission('tasks:submit')`): valida corpo JSON e chaves permitidas, detecta tentativa de autoridade/autoaprovação no topo ou dentro de `parametros`, chama `prepareDryRun` e registra `decisao_ferramenta` **sem gravar valores brutos dos parâmetros**.
5. **Integração ao console técnico (`src/components/ToolsView.tsx`, `src/components/types.ts`, `src/App.tsx`):**
   - Nova seção **Ferramentas (dry-run)** exibindo tabela do catálogo tipado e formulário interativo de preparação/simulação dry-run com exibição das 8 etapas verificadas, resumo da ação prevista e pendências de aprovação.

---

## 3. Arquivos criados e modificados

### Criados
- `src/components/ToolsView.tsx`
- `tests/gx-tools-mission03.test.ts`
- `docs-missao-03/RELATORIO-MISSAO-03.md`

### Modificados
- `docs-missao-02/RELATORIO-MISSAO-02.md` (exclusivamente Parte 1 — correção de referência de commit e pendência)
- `src/gx/types/contracts.ts` (adição de `'decisao_ferramenta'` ao union de eventos de auditoria)
- `src/gx/layers/09-ferramentas.ts` (catálogo tipado, schema estrito, `prepareDryRun` e trava `exige_aprovacao_fundador` em `execute`)
- `server.ts` (rotas `GET /api/gx/v1/tools` e `POST /api/gx/v1/tools/dry-run` com auditoria sanitizada)
- `src/components/types.ts` (adição de `'ferramentas'` em `NavSection`)
- `src/App.tsx` (navegação e renderização de `ToolsView`)
- `package.json` (inclusão de `tests/gx-tools-mission03.test.ts` no script `test:gx`; `start` e dependências preservados)

---

## 4. Resultados reais das verificações

- **`vite build` (`compile_applet`):** sucesso (`Build succeeded - the applet is compiled`).
- **TypeScript / Lint (`tsc --noEmit` via `lint_applet`):** sucesso, 0 erros.
- **`npm run test:gx`:** **31/31 aprovados**, 0 falhas, 0 cancelados, 0 pulados (`13/13` Missão 01 + `7/7` Missão 02 + `11/11` Missão 03).
- **`npm run test:gx:live`:** `SKIP` limpo offline (`GX_RUN_LIVE_OLLAMA_TESTS` desativado; nenhuma inferência real executada).
- **`bun install --frozen-lockfile`:** `Checked 127 installs across 242 packages (no changes)`.
- **`bun audit`:** `No vulnerabilities found (checked 212 packages)`.
- **Varredura de `@google/genai`, `GEMINI_API_KEY` e segredos reais (`src`, `server.ts`, `package.json`, `index.html`, `tsconfig.json`, `vite.config.ts`):**
  - Zero `@google/genai` e zero `GEMINI_API_KEY`.
  - Zero segredos reais; apenas fixtures sintéticas explícitas de teste (`src/gx/runtime.ts:286` e `src/components/types.ts:99`; além de `tests/gx-tools-mission03.test.ts:198`).
- **Smoke tests HTTP ao vivo (`http://127.0.0.1:3000`, perfil `preview_externo`):**
  - `GET /`: `200`
  - `GET /api/gx/v1/health`: `200`
  - `GET /api/gx/v1/tools` (sem autenticação): `401`
  - `POST /api/gx/v1/tools/dry-run` (sem autenticação): `401`
  - `POST /api/gx/v1/auth/local-session` (`observador`): `201`
  - `GET /api/gx/v1/tools` (`observador`): `200` (`5` ferramentas, `efeito_externo_real: false`, nenhum produto real referenciado)
  - `POST /api/gx/v1/tools/dry-run` (`observador`): `403`
  - `POST /api/gx/v1/auth/logout`: `200`

---

## 5. Evidências das proteções testadas (Missão 03 — T01 a T11)

- **T01:** Catálogo possui 5 ferramentas completas, sem referências a ARKA EX / Gospel X / PET X, `efeito_externo_real: false` e `execucao_automatica_permitida: false`.
- **T02:** Ferramenta desconhecida rejeitada por padrão (`404` / `negado_politica` na etapa `catalogo`).
- **T03:** Rejeição de obrigatório ausente, chave extra, enum inválido, `NaN`, número fora de faixa, boolean inválido, texto curto, regex inválido, array e `null`.
- **T04:** Segredo sintético C4 bloqueado nos parâmetros sem aparecer no relatório nem na auditoria.
- **T05:** RBAC default deny validado para operador ausente (`403`), `observador` (`403`) e `operador_validacao` tentando preparar `simulador_notificacao_externa` sem `tasks:approve_class_b` (`403`).
- **T06:** Tentativa de autoaprovação/override bloqueada tanto por sinal externo (`403` na etapa `independencia_autoridade`) quanto por chave proibida em `parametros`.
- **T07:** Isolamento validado para divergência de `usuario_ref` (não-admin `403`), produto não autorizado (`403`), operação não vinculada (`403`) e finalidade fora da ficha (`403`).
- **T08:** Ferramentas Classe A (`resumo_estruturado_interno` e `classificador_texto_interno`) aprovam `dry-run` (`200`, `pronto_para_simulacao`, 8/8 etapas `OK`, `execucao_real_ocorreu: false`, `bloqueado_para_execucao_real: true`).
- **T09:** `preparador_alteracao_sensivel` (exige fundador) permite apenas prévia `dry-run` (`200`, `bloqueado_acao_sensivel`, com `pendencias_aprovacao`) e bloqueia `execute()` (`ok: false`, `executado: false`).
- **T10:** `exportacao_cruzada_proibida` (Classe C) negada tanto em `prepareDryRun()` (`403`) quanto em `execute()` (`ok: false`, `executado: false`).
- **T11:** `execute()` falha de forma controlada para ticket incompatível, Classe B sem aprovador autenticado e ferramenta desconhecida (`ok: false`, `executado: false`).

---

## 6. Limitações e pendências do fundador

- **Sem execução externa real nem produtos conectados:** todas as ferramentas são sintéticas e operam apenas em `dry-run`/simulação.
- **Sem autenticação real de produção:** `LocalDevSessionAuthProvider` é exclusivo de desenvolvimento/preview em memória; no `preview_externo` sem `GX_DEV_OPERATOR_TOKEN` (≥ 16 chars), apenas `observador` é permitido — por isso, o fluxo autenticado `POST /api/gx/v1/tools/dry-run` com `tasks:submit` foi validado via suíte automatizada (`T01..T11`), e a negação `401`/`403` foi confirmada ao vivo via HTTP.
- **Runtime Ollama + Qwen 3:8B ainda não instalado/conectado** em infraestrutura privada (sem inferência real executada).
- **Decisões pendentes do fundador:**
  1. Revisão do ChatGPT e sincronização manual desta entrega no GitHub (`Intelig-ncia-artificial-`, `main`).
  2. Autorização explícita antes de conectar qualquer ferramenta real, ação sensível/irreversível ou produto real (ARKA EX, Gospel X, PET X, etc.).
  3. Definição de provedor de identidade real (OIDC/mTLS/IdP), topologia/infraestrutura privada para Ollama + `qwen3:8b`, política de persistência/retenção e autorização formal para iniciar a Missão 04.

---

## 7. Arquivos a sincronizar manualmente no GitHub

A partir de `main @ c04b97df0cfd0aac4cad5e4f16629db3e198501d` em `claudiorobertomelo08-blip/Intelig-ncia-artificial-`, sincronize **apenas** estes 10 arquivos:

1. `docs-missao-02/RELATORIO-MISSAO-02.md`
2. `src/gx/types/contracts.ts`
3. `src/gx/layers/09-ferramentas.ts`
4. `server.ts`
5. `src/components/types.ts`
6. `src/components/ToolsView.tsx`
7. `src/App.tsx`
8. `package.json`
9. `tests/gx-tools-mission03.test.ts`
10. `docs-missao-03/RELATORIO-MISSAO-03.md`

Não enviar `node_modules/`, `dist/` nem arquivos `.env` reais. Nenhum commit, push, merge ou deploy foi realizado pelo assistente.
