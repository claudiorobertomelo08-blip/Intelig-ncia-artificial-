# GX-IA-EX — Inteligência Própria

Infraestrutura central de inteligência do Grupo X: uma inteligência própria, compartilhada entre os produtos do grupo e delimitada por produto, usuário e operação. Não é um chatbot genérico nem um agente permanentemente ativo — funciona **sob demanda**, acionada por funcionalidades específicas, recebendo somente o contexto autorizado de cada solicitação.

## Finalidade deste repositório

Este repositório (`claudiorobertomelo08-blip/Intelig-ncia-artificial-`) é o repositório operacional oficial de código e documentação da **GX-IA-EX — Inteligência Própria**. O pacote documental integral aprovado formalmente pelo fundador em 25/12/2026 (origem: `claudiorobertomelo08-blip/GX-ia-ex-`, `main @ 4bb4473`) está preservado integralmente na pasta `docs/` (capítulos `00` a `18` e `registro-de-transferencia.md`).

> **Estado atual (Missão 01 — Fundação Técnica, `0.1.2-missao-01-hardened`):** a fundação arquitetural de 10 camadas, a API protegida `/api/gx/v1/*`, a fronteira de segurança/RBAC/proxy e o console local de inspeção estão implementados e testados internamente com dados sintéticos. **Este sistema ainda NÃO está pronto para produção nem para exposição pública**, não possui provedor corporativo de autenticação homologado nem Ollama + `qwen3:8b` executados em hardware privado real.

Este repositório é mantido **intencionalmente público** nesta fase por decisão expressa do fundador — nenhuma senha, token, chave privada, credencial ou dado pessoal real deve ser incluído. A sincronização oficial no GitHub é conduzida diretamente pelo fundador.

## Como executar localmente (Missão 01)

```bash
bun install --frozen-lockfile
cp .env.example .env
npm run test:gx
npm run lint
npm run build
npm run dev
```

Perfis de ambiente suportados (`GX_ENV`): `desenvolvimento`, `preview_externo` (ativado automaticamente quando `APP_URL` não é loopback), `homologacao` e `producao` (*fail-closed* sem provedor real de identidade).

- Em `preview_externo` sem `GX_DEV_OPERATOR_TOKEN` forte (mín. 16 caracteres), somente a função `observador` (somente leitura) é liberada.
- Em `desenvolvimento` local via loopback sem `GX_DEV_OPERATOR_TOKEN`, funções privilegiadas ficam bloqueadas até a definição de senha administrativa local efêmera (`scrypt`, uso único em memória).
- Consulte os documentos complementares da Missão 01 em:
  - [`docs-missao-01/RELATORIO-MISSAO-01.md`](docs-missao-01/RELATORIO-MISSAO-01.md)
  - [`docs-missao-01/GUIA-PUBLICACAO-HOMOLOGACAO.md`](docs-missao-01/GUIA-PUBLICACAO-HOMOLOGACAO.md)
  - [`docs-missao-01/PROPOSTA-PROXIMA-ETAPA.md`](docs-missao-01/PROPOSTA-PROXIMA-ETAPA.md)

**Nota sobre `package.json` (`start`):** o script `"start": "node server.ts"` permanece por contrato do ambiente de execução, porém `server.ts` usa sintaxe TypeScript (`declare global`) e exige `tsx` (ex.: `npm run dev`) ou compilação prévia em execução fora desse ambiente.

## Como navegar

Comece pelo [índice e como ler](docs/00-indice-estado-como-ler.md) e siga os capítulos na ordem:

| Documento | Conteúdo |
|---|---|
| [00 — Índice, estado e como ler](docs/00-indice-estado-como-ler.md) | Mapa do pacote, estado e regras de leitura |
| [01 — Identidade, propósito e princípios](docs/01-identidade-proposito-principios.md) | O que é a GX-IA-EX e seus princípios |
| [02 — Capacidades e limites](docs/02-capacidades-e-limites.md) | O que ela pode e o que não pode fazer |
| [03 — Arquitetura geral e componentes](docs/03-arquitetura-geral-e-componentes.md) | Componentes próprios ao redor dos pilares |
| [04 — Núcleo e orquestração](docs/04-nucleo-inteligencia-orquestracao.md) | Fluxo completo de uma solicitação |
| [05 — Ollama, Qwen 3:8B, execução e operação](docs/05-ollama-qwen-execucao-operacao.md) | Pilares, runtime, modelo e segurança do endpoint |
| [06 — Memória e conhecimento](docs/06-memoria-e-conhecimento.md) | Memória, base de conhecimento e contexto |
| [07 — Ferramentas e tarefas](docs/07-ferramentas-e-tarefas.md) | Ferramentas autorizadas e execução controlada |
| [08 — Política, segurança e governança](docs/08-politica-seguranca-governanca.md) | Prompt injection, vazamentos e governança |
| [09 — Identidade, permissões e isolamento](docs/09-identidade-permissoes-isolamento.md) | Isolamento entre produtos e usuários |
| [10 — Integrações, interfaces e contratos](docs/10-integracoes-interfaces-contratos.md) | Como os produtos solicitam a inteligência |
| [11 — Auditoria e observabilidade](docs/11-auditoria-observabilidade.md) | Logs, rastreabilidade e prestação de contas |
| [12 — Falhas e recuperação](docs/12-falhas-e-recuperacao.md) | Erros, indisponibilidade e degradação |
| [13 — Operação, manutenção e custos](docs/13-operacao-manutencao-custos.md) | Operação e direção econômica |
| [14 — Testes, validação e aceitação](docs/14-testes-validacao-aceitacao.md) | Critérios de aceitação e testes negativos |
| [15 — Riscos, pendências e decisões](docs/15-riscos-pendencias-decisoes.md) | Decisões, pendências do fundador e riscos |
| [16 — Preparação para desenvolvimento](docs/16-preparacao-desenvolvimento.md) | Plano de implementação por etapas e portões |
| [17 — Anexo de fontes classificadas](docs/17-anexo-fontes-classificadas.md) | Fontes, licenças e níveis de verificação |
| [18 — Registro de decisões aprovadas](docs/18-registro-decisoes-aprovadas-fundador-2026-12-25.md) | Deliberações do fundador, diretriz econômica e ARKA EX como referência controlada |

O registro desta transferência está em [docs/registro-de-transferencia.md](docs/registro-de-transferencia.md).

## Pilares técnicos aprovados

- **Ollama** — runtime de partida para disponibilizar e executar modelos de linguagem.
- **Qwen 3:8B (`qwen3:8b`)** — modelo de referência inicial.

A GX-IA-EX é construída **ao redor** desses pilares, com núcleo, orquestração, memória, conhecimento, ferramentas, permissões, segurança, auditoria, avaliação e interfaces próprios. Substituir um pilar exige justificativa técnica, comparação objetiva e nova decisão expressa do fundador.

## Classificações — leia antes de implementar

Cada conteúdo está classificado: **DECISÃO CONSOLIDADA** (decisão do fundador), **PROPOSTA**, **ALTERNATIVA**, **RISCO**, **PENDÊNCIA** e **SUPERADO**. Proposta, recomendação ou alternativa **não** é decisão aprovada, e silêncio não é aprovação. As pendências registradas serão reduzidas progressivamente nas próximas etapas; nenhuma decisão dependente do fundador pode ser tomada por inferência.

O pacote contém **163 regras (RN-GX-01–163), 163 critérios de aceitação (CA-GX-01–163) e 83 registros de contrato/teste (CT-GX-01–83)**, além das pendências e riscos do capítulo 15.

## Google AI Studio e Gemini

O **Google AI Studio** é o ambiente de desenvolvimento futuro indicado pelo fundador — ferramenta desenvolvedora, não pilar de produção nem hospedagem automática do Ollama. O **Gemini dentro do AI Studio pode ser usado como ferramenta auxiliar** de desenvolvimento, análise, geração de código, depuração e testes (com dados sintéticos ou mascarados). É **proibido**, porém, que a GX-IA-EX entregue dependa da Gemini API, de `GEMINI_API_KEY` ou de outro serviço comercial de IA para atender solicitações dos produtos: a execução permanece na arquitetura própria, Ollama e Qwen 3:8B.

## Autoridade

O fundador mantém a autoridade final sobre decisões estratégicas, aprovações e qualquer autorização de execução, gasto ou produção.
