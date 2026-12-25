# Relatório Técnico — Missão 03 (Catálogo de Ferramentas e Execução Controlada)

## 1. Identificação e baseline

- **Produto:** GX-IA-EX — Inteligência Própria (Grupo X Soluções Tecnológicas de Impacto)
- **Repositório operacional oficial:** `claudiorobertomelo08-blip/Intelig-ncia-artificial-` (branch `main`, intencionalmente público por decisão expressa do fundador)
- **Baseline de código anterior à Missão 03:** `c04b97df0cfd0aac4cad5e4f16629db3e198501d` (Missão 02)
- **Referência documental oficial:** `claudiorobertomelo08-blip/GX-ia-ex-` (`main @ 4bb4473`, pasta `docs/00..18` + `registro-de-transferencia.md` preservada integralmente)
- **Status desta rodada:** implementada, endurecida e validada **no workspace local**; **não sincronizada no GitHub** (aguarda revisão do ChatGPT e sincronização/decisão do fundador)

> **Correção documental aplicada em paralelo (Parte 1):** apenas o arquivo `docs-missao-02/RELATORIO-MISSAO-02.md` foi ajustado para registrar `c04b97df0cfd0aac4cad5e4f16629db3e198501d` (`c04b97d`) como o commit que contém a Missão 02 (identificando `978d535` como baseline anterior) e remover a sincronização manual daquela rodada da lista de pendências do fundador.

---

## 2. Correção final de segurança em `execute()` (auditoria + endurecimento)

### 2.1. Problema identificado
Na auditoria do mecanismo de autorização de ferramentas (`ToolAuthorizationTicket`, `src/gx/layers/05-nucleo-orquestracao.ts`, `src/gx/security/operator-auth.ts` e `src/gx/layers/09-ferramentas.ts`), foi confirmado que:
- `ToolAuthorizationTicket` era apenas um objeto declarativo sem `ticket_id`, sem `usuario_ref`, sem `expira_em`, sem vínculo com registro interno imutável e sem controle anti-replay.
- `ControlledToolRegistry.execute()` considerava um ticket Classe B autorizado apenas porque campos declarativos como `aprovado_por_operador_id`, `metodo_autenticacao`, `produto_id`, `operacao_id` e `ferramenta_id` estavam preenchidos — um chamador podia forjar um objeto literal e obter `ok: true, executado: true` em `simulador_notificacao_externa`.
- Não existia (e continua não existindo) autoridade externa confiável e homologada (OIDC/mTLS/IdP ou autoridade criptográfica de aprovação) para comprovar autorizações Classe B; o único provedor funcional é `LocalDevSessionAuthProvider` (`homologadoParaProducao = false`).
- `execute()` utilizava uma função legada mais fraca (`validateArguments`) em vez do validador estrito de esquema (`validateParametersAgainstSchema`).
- Dois testes antigos de `tests/gx-foundation.test.ts` (linhas 201–214 e 353–408) esperavam sucesso em execução Classe B com objeto declarativo / sessão sintética.

### 2.2. Correção adotada (sem assinatura improvisada)
1. **Contrato estrutural (`src/gx/types/contracts.ts`):** `ToolAuthorizationTicket` estendido com `ticket_id`, `usuario_ref` e `expira_em` (mantendo retrocompatibilidade de tipo, porém exigidos em tempo de execução).
2. **Registro interno imutável de uso único (`src/gx/layers/09-ferramentas.ts`):**
   - `ControlledToolRegistry` mantém `#issuedTickets` (privado em memória, limite de 256 entradas) alimentado exclusivamente por `issueInternalTicket(...)` — chamado em `src/gx/layers/05-nucleo-orquestracao.ts`.
   - Nenhuma assinatura criptográfica improvisada foi criada: o controle interno garante origem do processo, integridade contra adulteração, validade/expiração (`expira_em_ms`) e uso único síncrono (**anti-replay**).
3. **Ordem estrita de verificação em `execute()`:**
   1. Catálogo (nega ferramenta desconhecida).
   2. Classe `C` / risco `proibido` (sempre bloqueada).
   3. Trava `exige_aprovacao_fundador` (bloqueada; apenas `dry-run`).
   4. `verifyAndConsumeTicket(ticket)`: rejeita ticket ausente/forjado, campos inesperados, desconhecido, reutilizado (anti-replay), expirado ou adulterado.
   5. Isolamento por produto consumidor.
   6. Vínculo estrito com operação e ferramenta autorizadas.
   7. Vínculo `usuario_ref` e contexto.
   8. RBAC efetivo do operador autenticado via `operatorHasPermission` (`src/gx/security/operator-auth.ts`), preservando segregação de funções em Classe B e vínculo `operador_id === usuario_ref` para não-admin em Classe A.
   9. Validação estrita de parâmetros via `validateParametersAgainstSchema` (função legada `validateArguments` removida) + varredura de segredos C4.
   10. **Bloqueio por padrão (`default deny`) em Classe B:** valida presença/permissão `tasks:approve_class_b` do aprovador em `ROLE_PERMISSIONS`, rejeita `sessao_dev_efemera` e **nega incondicionalmente** mesmo que o chamador declare `provedor_externo`, pois não existe autoridade externa verificável configurada nesta missão.
   11. **Classe A:** somente simulação local (`simulado: true`, `efeito_externo_real: false`, `nao_confiavel: true`, `origem: 'ferramenta_simulada'`).
4. **Atualização de regressão (`tests/gx-foundation.test.ts`):** os dois casos antigos que esperavam sucesso Classe B com ticket declarativo/sem autoridade real foram atualizados para comprovar o novo contrato *fail-closed* (`default deny`), mantendo todas as demais verificações de 403/409/404, Camada 10 pré-ferramenta e segredos C4.

---

## 3. Resumo dos recursos da Missão 03

- **Catálogo tipado (5 ferramentas sintéticas, `efeito_externo_real: false`, `execucao_automatica_permitida: false`):**
  - `resumo_estruturado_interno` (Classe `A`, risco `baixo`, simulação local / dry-run)
  - `classificador_texto_interno` (Classe `A`, risco `baixo`, simulação local / dry-run)
  - `simulador_notificacao_externa` (Classe `B`, risco `alto`, execução bloqueada por `default deny`)
  - `preparador_alteracao_sensivel` (Classe `B`, risco `alto`, `exige_aprovacao_fundador: true`, apenas `dry-run`)
  - `exportacao_cruzada_proibida` (Classe `C`, risco `proibido`, bloqueada em `dry-run` e `execute()`)
- **API e auditoria sanitizada (`server.ts`):** `GET /api/gx/v1/tools` (`status:read`), `POST /api/gx/v1/tools/dry-run` (`tasks:submit`) e evento `decisao_ferramenta` sem gravar valores brutos dos parâmetros.
- **Console técnico (`src/components/ToolsView.tsx`, `src/components/types.ts`, `src/App.tsx`):** aba **Ferramentas (dry-run)** com catálogo e simulador das 8 verificações independentes.

---

## 4. Arquivos criados e modificados

### Criados
- `src/components/ToolsView.tsx`
- `tests/gx-tools-mission03.test.ts`
- `docs-missao-03/RELATORIO-MISSAO-03.md`

### Modificados
- `docs-missao-02/RELATORIO-MISSAO-02.md` (exclusivamente Parte 1)
- `src/gx/types/contracts.ts` (`decisao_ferramenta` + `ticket_id`, `usuario_ref`, `expira_em` em `ToolAuthorizationTicket`)
- `src/gx/layers/09-ferramentas.ts` (catálogo tipado, schema estrito, `prepareDryRun`, `issueInternalTicket`, `verifyAndConsumeTicket`, remoção de `validateArguments`, `default deny` Classe B)
- `src/gx/layers/05-nucleo-orquestracao.ts` (uso de `issueInternalTicket` e envio de `operator` e `usuarioRef` em `execute`)
- `server.ts` (`GET /api/gx/v1/tools` e `POST /api/gx/v1/tools/dry-run` com auditoria sanitizada)
- `src/components/types.ts` (`'ferramentas'` em `NavSection`)
- `src/App.tsx` (navegação e renderização de `ToolsView`)
- `package.json` (`scripts.test:gx` incluindo `tests/gx-tools-mission03.test.ts`)
- `tests/gx-foundation.test.ts` (2 asserções antigas atualizadas para o contrato *fail-closed* Classe B)

---

## 5. Resultados reais das verificações

- **Suíte completa (`npm run test:gx`):** **40/40 aprovados**, 0 falhas, 0 cancelados, 0 pulados
  - Missão 01 (`tests/gx-foundation.test.ts`): **13/13**
  - Missão 02 (`tests/gx-runtime-mission02.test.ts`): **7/7**
  - Missão 03 (`tests/gx-tools-mission03.test.ts`): **20/20** (`T01..T20`)
- **`npm run test:gx:live`:** `SKIP` limpo offline (`GX_RUN_LIVE_OLLAMA_TESTS` desativado; nenhuma inferência real executada).
- **Build (`vite build` via `compile_applet`):** sucesso.
- **TypeScript / lint (`tsc --noEmit` via `lint_applet`):** sucesso, 0 erros.
- **Dependências (`bun install --frozen-lockfile`):** sem alterações (`242` pacotes).
- **Auditoria de dependências (`bun audit`):** `No vulnerabilities found` (`212` pacotes).
- **Varredura de `@google/genai`, `GEMINI_API_KEY` e segredos reais** (executada na etapa anterior da Missão 03; nenhum manifesto ou dependência alterado desde então): zero `@google/genai`/`GEMINI_API_KEY` e zero segredos reais (apenas fixtures sintéticas de teste).
- **Smoke tests HTTP ao vivo anteriores (`http://127.0.0.1:3000`, `preview_externo`):** `/` `200`, `/api/gx/v1/health` `200`, `GET /api/gx/v1/tools` sem auth `401` e com `observador` `200` (5 ferramentas, `efeito_externo_real: false`, zero produtos reais), `POST /api/gx/v1/tools/dry-run` sem auth `401` e com `observador` `403`, logout `200`.

### Cobertura dos 12 cenários obrigatórios de rejeição + caminho positivo
| Requisito | Teste | Resultado |
| --- | --- | --- |
| 1. Ticket forjado | `T12` (+ `gx-foundation` teste 8) | Rejeitado (`ok: false`, `executado: false`) |
| 1b. Ticket adulterado (integridade) | `T13` | Rejeitado (`integridade`) |
| 2. Ticket expirado (relógio real) | `T14` | Rejeitado (`expirado`) |
| 3. Ticket reutilizado (anti-replay) | `T15` | 1ª simulação Classe A aceita; 2ª rejeitada (`anti-replay`) |
| 4. Aprovador inexistente ou não autorizado | `T16` | Rejeitado (sem aprovador, função sem `tasks:approve_class_b`, `sessao_dev_efemera` e `provedor_externo` falso → `default deny`) |
| 5. Operador autenticado sem permissão | `T17` | Rejeitado (`observador` sem `tasks:submit`) |
| 6. Ticket de outro produto | `T18` | Rejeitado |
| 7. Ticket de outra operação | `T18` | Rejeitado |
| 8. Ticket de outra ferramenta | `T18` | Rejeitado |
| 9. Usuário ou contexto incompatível | `T18` | Rejeitado |
| 10. Parâmetros inválidos | `T03`, `T19` | Rejeitado |
| 11. Tentativa de executar Classe C | `T10` | Rejeitado (`dry-run` e `execute`) |
| 12. Contorno de aprovação do fundador | `T09` | Rejeitado em `execute()` (apenas `dry-run` com pendências) |
| Caminho positivo permitido | `T08`, `T20` | Somente simulação local Classe A (`simulado: true`, `efeito_externo_real: false`) |

---

## 6. Diferença entre simulação local e validação real + limitações remanescentes

- **Simulação local (comprovada nesta missão):** `issueInternalTicket` + `#issuedTickets` garantem integridade em memória dentro do mesmo processo Node.js, expiração, uso único (anti-replay), isolamento de escopo, validação estrita de esquema, RBAC por função e `default deny` incondicional para Classe B e Classe C.
- **Validação real (NÃO existente / NÃO comprovada):** ainda não há provedor de identidade homologado para produção (OIDC/mTLS/IdP), não há autoridade criptográfica/externa verificável de aprovação humana, não há registro persistente anti-replay entre reinícios/réplicas e não há runtime Ollama + `qwen3:8b` conectado. Nenhum mock foi usado para alegar autenticação, autorização ou integração real.
- **Smoke test HTTP com `tasks:submit`:** no perfil `preview_externo` sem `GX_DEV_OPERATOR_TOKEN` (≥ 16 chars), apenas `observador` é permitido ao vivo; portanto o fluxo autenticado de `POST /api/gx/v1/tools/dry-run` e os caminhos de `execute()` foram comprovados via testes automatizados locais.

---

## 7. Situação final da Missão 03

- **Conclusão técnica no escopo seguro da Missão 03 (catálogo sintético + `dry-run` + `execute()` com *fail-closed* / *default deny*):** **SIM**, a Missão 03 pode ser considerada **tecnicamente concluída para este estágio de fundação local**, pois todos os controles obrigatórios foram implementados, comprovados por 40/40 testes automatizados, build, TypeScript e auditoria, e **nenhuma execução Classe B, Classe C ou ação do fundador pode ocorrer sem autoridade confiável**.
- **Prontidão para execução real / produção / Classe B liberada:** **NÃO** (permanece bloqueada até decisão e homologação do fundador).

---

## 8. Arquivos para sincronização manual pelo fundador

A partir de `main @ c04b97df0cfd0aac4cad5e4f16629db3e198501d` em `claudiorobertomelo08-blip/Intelig-ncia-artificial-`, sincronize estes **12 arquivos** (sem `node_modules/`, `dist/` ou `.env` reais):

1. `docs-missao-02/RELATORIO-MISSAO-02.md`
2. `src/gx/types/contracts.ts`
3. `src/gx/layers/05-nucleo-orquestracao.ts`
4. `src/gx/layers/09-ferramentas.ts`
5. `server.ts`
6. `src/components/types.ts`
7. `src/components/ToolsView.tsx`
8. `src/App.tsx`
9. `package.json`
10. `tests/gx-foundation.test.ts`
11. `tests/gx-tools-mission03.test.ts`
12. `docs-missao-03/RELATORIO-MISSAO-03.md`

Nenhum commit, push, merge, publicação ou deploy foi realizado pelo assistente. Missão 04 não iniciada.
