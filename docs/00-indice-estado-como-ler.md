# 00 — Índice, estado do projeto e como ler

> GX-IA-EX — Inteligência Própria · Documentação integral · 25/12/2026. Produzida na continuidade autorizada pelo fundador após a Missão 01 (estudo, revisão, complemento funcional/econômico e auditoria independente realizada). Estado: **pacote documental aprovado pelo fundador, transferido e conferido no repositório oficial GitHub**. Transferência registrada no commit `5077ba06232f7ec6d66b974093106cab2f9795eb`; este repositório é o registro oficial versionado da documentação. Nada programado, instalado, contratado ou gasto; a aprovação documental e a transferência não autorizam desenvolvimento ou entrada em produção.

## O que é este pacote

Concepção, arquitetura e especificação técnica da inteligência central do Grupo X, preparada como referência real para a futura desenvolvedora (Google AI Studio, ferramenta de desenvolvimento indicada pelo fundador — não pilar de produção nem hospedagem automática do Ollama): arquitetura completa, ordem de construção, responsabilidades, dependências, interfaces e contratos, requisitos verificáveis, critérios de segurança, testes e definição de concluído por etapa (capítulo 16).

## Decisões consolidadas que regem todo o pacote [DECISÃO CONSOLIDADA]

1. **Pilares:** Ollama como runtime de partida; Qwen 3:8B (`qwen3:8b`) como modelo de referência inicial. Arquitetura própria construída ao redor.
2. **Central, compartilhada e delimitada:** uma infraestrutura reutilizável pelos produtos do Grupo X; capacidade compartilhada, dados e contextos não livremente compartilhados.
3. **Sob demanda:** acionada por funcionalidades específicas; não é agente geral permanentemente ativo.
4. **Contexto restrito:** só o contexto autorizado do produto, usuário e operação; sabe ≠ pode; sem acesso livre aos bancos dos produtos.
5. **Sem pesquisa externa autônoma:** conhecimento interno autorizado é a referência; externa só como capacidade específica autorizada.
6. **Autonomia delimitada:** raciocinar e recomendar não é autoridade para executar.
7. **Direção econômica:** independência de cobrança por interação; cotas comerciais por usuário não são requisito arquitetural (controles técnicos de concorrência, capacidade, recursos e antiabuso continuam necessários). Dimensionamento e estimativa de custos são estudo técnico (pendência documental), distintos de orçamento e autorização de gastos.
8. **Segurança sem promessa de risco zero.**
9. **Nome oficial:** GX-IA-EX — Inteligência Própria. Fundador é a autoridade final.
10. **Endpoint do runtime protegido:** proibida exposição pública direta do Ollama; acesso somente pelo núcleo/gateway da GX-IA-EX, com autenticação entre serviços e rede protegida (capítulos 03, 05, 08, 09 e 16; RN-GX-160).
11. **Gemini permitido no desenvolvimento, proibido como dependência de execução:** a desenvolvedora pode usar o Gemini dentro do Google AI Studio como ferramenta auxiliar de desenvolvimento, análise, geração de código, depuração e testes; isso não autoriza `GEMINI_API_KEY`, Gemini API ou outro serviço comercial de IA como dependência obrigatória da GX-IA-EX entregue para atender solicitações (RN-GX-161).
12. **Topologia explícita:** aplicação, central GX-IA-EX e runtime comunicam-se por interface segura e versionada e rede definida/protegida; não se presume acesso de aplicação em nuvem a Ollama privado (RN-GX-162).

## Como ler — classificações

- **[DECISÃO CONSOLIDADA]** decisão do fundador; não reabrir sem nova decisão expressa.
- **[PROPOSTA]** desenho/recomendação técnica aguardando avaliação; não é aprovação.
- **[ALTERNATIVA]** caminho viável comparado, não escolhido.
- **[RISCO]** ameaça conhecida com mitigação proposta.
- **[PENDÊNCIA]** questão aberta, com alternativas e recomendação quando depende do fundador (registro consolidado no capítulo 15, P-GX-01–12).
- **[SUPERADO]** histórico; não é orientação vigente.

Regras de negócio **RN-GX-01–163**, critérios de aceitação **CA-GX-01–163**, contratos/casos **CT-GX-01–83** (79 registros originais auditados + 4 casos de teste da harmonização final) são numerados e verificáveis ao longo dos capítulos. Especificação conceitual não é artefato executável: OpenAPI/AsyncAPI definitivos e modelo físico pertencem à etapa de desenvolvimento autorizado (capítulo 16); nada aqui declara como existente o que não foi produzido, e a desenvolvedora não inventa regra nem decide pelo fundador — lacuna real é registrada e submetida.

## Índice dos capítulos

| 18 | Registro de decisões aprovadas pelo fundador (25/12/2026) | Deliberações sobre pendências, diretriz econômica e ARKA EX como referência controlada |

| Cap. | Título | O que responde |
|---|---|---|
| 01 | Identidade, propósito e princípios | O que é, finalidade, o que não é, princípios, glossário |
| 02 | Capacidades e limites | Catálogo de capacidades, classes de ação, incerteza e recusa honesta |
| 03 | Arquitetura geral e componentes | Componentes, responsabilidades, fluxo completo solicitação→resposta |
| 04 | Núcleo de inteligência e orquestração | Estados da tarefa, contexto/prompt, filas, saída estruturada, validação |
| 05 | Ollama, Qwen 3:8B, execução e operação | Runtime×modelo, quantização, hardware por cenário, atualização/rollback |
| 06 | Memória e gestão do conhecimento | Curto/longo prazo, recuperação contextual, retenção e apagamento |
| 07 | Ferramentas e execução de tarefas | Catálogo, credenciais, aprovação, sandbox, idempotência |
| 08 | Política, segurança e governança | Prompt injection, vazamento, LGPD, incidentes, falhar seguro |
| 09 | Identidade, permissões e isolamento | Cadeia de autorização, isolamento, classes de dado, testes cross-tenant |
| 10 | Integrações, interfaces e contratos | Como produtos solicitam, ficha do consumidor, degradação sem IA |
| 11 | Auditoria, rastreabilidade e observabilidade | Auditoria de decisão, métricas, custo por tarefa, prestação de contas |
| 12 | Tratamento de falhas e recuperação | Taxonomia de falhas, retry, circuit breaker, kill switch |
| 13 | Operação, manutenção e custos | Operação central, controles técnicos, custo por cenário (estudo técnico) |
| 14 | Testes, validação e critérios de aceitação | Avaliação em PT-BR, regressão, red team, limiares |
| 15 | Riscos, pendências e decisões | Registro vivo: decisões, propostas, riscos, P-GX-01–12, superados |
| 16 | Preparação para desenvolvimento | Etapas E0–E7, dependências, entregáveis, definição de pronto |
| Anexo | Fontes classificadas | 41 entradas/40 únicas, verificação e mapa tema→fontes |

## Histórico e método

Missão 01 (estudo das referências, revisão com pilares, complemento funcional/econômico, harmonização) preservada como histórico no projeto; este pacote é a produção integral autorizada em 25/12/2026. Método documental: Muse documenta no Notion → ChatGPT audita independentemente → Muse corrige → fundador avalia e aprova → transferência para o GitHub oficial, com leitura de volta e registro versionado. O Notion preserva a concepção e o histórico; o GitHub é o espelho oficial versionado do pacote aprovado. Desenvolvimento, instalação, integração e entrada em produção continuam dependendo de autorização expressa do fundador.
