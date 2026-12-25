# Proposta Objetiva para a Próxima Etapa — GX-IA-EX

- **Produto:** GX-IA-EX — Inteligência Própria (Grupo X Soluções Tecnológicas de Impacto)
- **Status desta proposta:** **PROPOSTA TÉCNICA** (não é decisão aprovada nem autoriza início automático, gasto ou publicação).
- **Base de partida:** Missão 01 (`0.1.2-missao-01-hardened`), com documentação oficial (`docs/00..18`) preservada integralmente.

---

## 1. O que já está pronto na Missão 01

- Arquitetura modular em 10 camadas (`src/gx/layers/01..10`) com máquina de estados explícita e memória persistente bloqueada.
- API `/api/gx/v1/*` protegida por autenticação e RBAC com negação por padrão, perfis `desenvolvimento` / `preview_externo` / `homologacao` / `producao`, `fail-closed` em produção, `GX_TRUSTED_PROXIES` explícito e rate limit dedicado para autenticação.
- Revalidação de política e kill switch na aprovação de tarefas Classe B pausadas, trava atômica contra duplicidade (`409`) e pré-validação da Camada 10 antes de qualquer ferramenta da Camada 09.
- Adaptador Ollama (Camada 06) endurecido contra SSRF, redirecionamento `3xx`, portas fora da allowlist, credenciais/query/path na URL e DNS rebinding.
- Console local de inspeção com sessão apenas em memória e separação visual dos limites de `preview_externo`.
- Zero dependência de `@google/genai` ou `GEMINI_API_KEY` em código de execução e manifestos.

## 2. O que ainda falta (lacunas reais)

1. **Runtime real em ambiente privado:** o adaptador Ollama + modelo `qwen3:8b` ainda não foi executado contra um servidor Ollama real.
2. **Provedor real de identidade de operadores:** `UnconfiguredProductionAuthProvider` bloqueia `homologacao` e `producao` até a implementação de OIDC/JWT/mTLS/IdP corporativo.
3. **Auditoria persistente externa e rate limit distribuído:** hoje operam em memória do processo (adequados à fundação local, insuficientes para operação contínua).
4. **Catálogo mínimo de tarefas e critérios de avaliação:** dependem das definições do fundador (`P-GX-01`, `P-GX-06`, `P-GX-07`).

## 3. Próxima entrega concreta recomendada (Etapa 02 — Validação Controlada com Ollama + `qwen3:8b` Privado)

Objetivo único e mensurável: validar o contrato `/api/gx/v1/*` e as 10 camadas executando **realmente** contra um daemon Ollama privado com `qwen3:8b`, usando exclusivamente dados sintéticos e mantendo memória persistente e ferramentas reais desligadas.

### Entregáveis objetivos
1. **Roteiro de validação reproduzível** de Ollama privado (`127.0.0.1:11434` ou rede privada sem exposição pública), registrando versão do Ollama, digest do modelo `qwen3:8b`, sistema operacional e perfil de hardware observado (a ser informado/provisionado pelo fundador — **sem assumir especificações ou custos prévios**).
2. **Suite de testes de integração real (opt-in)** separada dos testes unitários/simulados (`GX_RUN_LIVE_OLLAMA_TESTS=true`), medindo:
   - resposta estruturada válida em português;
   - comportamento em timeout, queda do serviço e saída fora do contrato;
   - acionamento real do circuit breaker e recuperação;
   - bloqueio de prompts com injeção e segredos sintéticos antes de chegar à Camada 09.
3. **Relatório comparativo de latência, taxa de falha e aderência ao contrato**, sem declarar prontidão para produção.

### Arquivos/componentes envolvidos
- `src/gx/layers/06-adaptador-ollama.ts` (ajustes finos de timeout/telemetria mínima apenas se o teste real exigir).
- `src/gx/layers/07-modelo-qwen.ts` (validação do formato real de resposta do `qwen3:8b` e tratamento de campos de raciocínio se presentes).
- `src/gx/layers/10-auditoria-validacao.ts` (calibração de validação de saída com respostas reais do modelo).
- Novo arquivo de teste opt-in (ex.: `tests/gx-live-ollama.test.ts`), mantendo `npm run test:gx` rápido e offline.
- `docs-missao-01/GUIA-PUBLICACAO-HOMOLOGACAO.md` (anexar evidências reais pós-execução).

## 4. Dependências externas

- Máquina ou ambiente privado aprovado pelo fundador para instalar Ollama e baixar `qwen3:8b` (sem especificação nem orçamento assumidos neste documento).
- Verificação prévia de licença e digest oficial do artefato `qwen3:8b` (`P-GX-07`).
- Definição posterior do provedor corporativo de autenticação (necessário antes de sair de ambiente privado para qualquer `homologacao` ou `producao`).

## 5. Principais riscos da próxima etapa

| Risco | Mitigação |
|---|---|
| Exposição acidental da porta `11434` do Ollama | Bind em `127.0.0.1` / rede privada sem encaminhamento público; manter bloqueio `/api/generate`, `/api/chat`, `/api/tags` e `/ollama/*` no servidor |
| Hardware insuficiente gerando timeouts severos ou OOM | Registrar medições reais em bateria sintética pequena antes de qualquer decisão de infra ou orçamento |
| Divergência entre formato real de resposta do `qwen3:8b` e o parser simulado | Manter testes opt-in reais e tratar qualquer saída inválida com falha segura na Camada 10 |
| Confundir validação privada do Ollama com liberação para produção | Manter `GX_ENV="producao"` bloqueado até provedor de identidade real, auditoria externa e aprovação expressa do fundador |

## 6. Decisões exclusivas do fundador antes de iniciar

1. Autorizar ou não o início da **Etapa 02** (validação privada com Ollama + `qwen3:8b`).
2. Indicar o ambiente/hardware disponível ou teto de gasto (`P-GX-08` e `P-GX-09`).
3. Confirmar a conferência jurídica/licença do `qwen3:8b` (`P-GX-07`).
4. Definir as primeiras tarefas sintéticas/reais prioritárias (`P-GX-01`), ordem de produtos (`P-GX-02`), critérios de qualidade (`P-GX-06`) e nome final da função independente de segurança (`P-GX-12`).
5. Decidir posteriormente o provedor real de autenticação de operadores e o momento de eventual mudança de visibilidade do repositório (hoje intencionalmente público).
