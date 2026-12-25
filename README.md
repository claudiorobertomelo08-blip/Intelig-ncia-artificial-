# GX-IA-EX — Inteligência Própria

Infraestrutura central de inteligência do Grupo X: uma inteligência própria, compartilhada entre os produtos do grupo e delimitada por produto, usuário e operação. Não é um chatbot genérico nem um agente permanentemente ativo — funciona **sob demanda**, acionada por funcionalidades específicas, recebendo somente o contexto autorizado de cada solicitação.

## Finalidade deste repositório

Este repositório é o **registro oficial versionado** do pacote documental integral da GX-IA-EX, aprovado formalmente pelo fundador em 25/12/2026 após concepção, arquitetura, documentação, harmonização e auditoria independente. A fonte de concepção e das decisões é o projeto no Notion (GX-IA-EX — Inteligência Própria); este GitHub guarda a versão aprovada, com histórico.

> **Documentação aprovada não significa sistema implementado.** Nada aqui foi programado, instalado ou colocado em produção. O desenvolvimento é etapa posterior e depende de autorização expressa do fundador.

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
