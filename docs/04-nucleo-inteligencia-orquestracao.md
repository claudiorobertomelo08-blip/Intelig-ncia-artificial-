# 04 — Núcleo de inteligência e orquestração

> **Estado:** 25/12/2026 · Documentação de concepção, sem autorização de
> implementação, instalação, contratação, gasto ou publicação.
> **Classificação geral:** sob demanda, contexto restrito, autonomia
> delimitada e controles técnicos sem cota comercial em
> [DECISÃO CONSOLIDADA]; desenho do orquestrador, estados, filas,
> timeouts e contratos internos em [PROPOSTA] técnica.
> **Capítulos relacionados:** 02 (capacidades/classes), 03 (arquitetura),
> 05 (Ollama/Qwen), 06 (conhecimento/memória), 07 (ferramentas), 08
> (política), 10 (contratos externos), 11 (auditoria), 12 (falhas),
> 13 (operação/custos), 14 (testes).

## 1. Objetivo

Especificar o orquestrador — núcleo próprio de inteligência da GX-IA-EX: máquina de
estados da tarefa, montagem de prompt/contexto, roteamento interno, filas e concorrência
como controles técnicos, timeouts e cancelamento, saída estruturada, validação,
reexecução controlada e contratos internos entre componentes. O orquestrador é código do
Grupo X ao redor do Ollama/Qwen 3:8B: é ele que transforma "modelo que gera texto" em
"capacidade governada que executa tarefa delimitada e devolve evidência".

## 2. Princípios do núcleo [PROPOSTA]

1. **Workflow determinístico com modelo pontual.** O caminho da tarefa é máquina de
  estados conhecida e auditável; o modelo entra em passos declarados, não conduz o
  processo. Agente aberto que decide o próprio caminho não é o desenho inicial.
2. **O modelo propõe, o sistema dispõe.** Geração e proposta de ferramenta são
  candidatas; política, validação e aprovação decidem.
3. **Limites sempre.** Passos máximos, tempo máximo, tamanho máximo de contexto/saída e
  reexecuções máximas por tarefa — consumo ilimitado é falha de desenho, não liberdade
  do modelo.
4. **Estado mínimo e governado.** O estado da tarefa guarda o necessário para executar,
  retomar aprovação e auditar; não vira depósito de dado pessoal nem de segredo.
5. **Idempotência onde há efeito.** Reexecutar não pode duplicar envio, escrita ou
  cobrança; efeito externo exige chave de idempotência.

## 3. Máquina de estados da tarefa

Toda solicitação aceita pelo gateway (capítulo 03) vira uma **tarefa** com estado
nomeado, transições registradas e prazo. Estados [PROPOSTA]:

```mermaid
stateDiagram-v2
    [*] --> Recebida
    Recebida --> Validando: forma e identidade
    Validando --> Recusada: inválida/sem escopo
    Validando --> AguardandoPolitica
    AguardandoPolitica --> Recusada: Classe C / negada
    AguardandoPolitica --> AguardandoAprovacao: Classe B
    AguardandoAprovacao --> Recusada: negada/expirada
    AguardandoAprovacao --> NaFila: aprovada
    AguardandoPolitica --> NaFila: Classe A permitida
    NaFila --> Executando: vaga de concorrência
    NaFila --> Cancelada: cancelamento/timeout de fila
    Executando --> AguardandoFerramenta: proposta aprovada
    AguardandoFerramenta --> Executando: resultado como dado
    Executando --> ValidandoSaida
    ValidandoSaida --> Executando: reexecução controlada
    ValidandoSaida --> Concluida: saída válida entregue
    ValidandoSaida --> Falhou: inválida sem reexecução
    Executando --> Falhou: erro/timeout
    Executando --> Cancelada: cancelamento
    Concluida --> [*]
    Recusada --> [*]
    Falhou --> [*]
    Cancelada --> [*]
```

| Estado | Significado | Saídas possíveis |
|---|---|---|
| Recebida | Gateway aceitou forma e origem; ID atribuído | Validando |
| Validando | Identidade, escopo, esquema da solicitação | Recusada, AguardandoPolitica |
| AguardandoPolitica | Camada de política avalia classe/dados/kill switch | Recusada, AguardandoAprovacao, NaFila |
| AguardandoAprovacao | Classe B espera pessoa identificável, com prazo | Recusada, NaFila |
| NaFila | Permitida, esperando vaga de concorrência | Executando, Cancelada |
| Executando | Montagem de prompt, inferência, passos internos | AguardandoFerramenta, ValidandoSaida, Falhou, Cancelada |
| AguardandoFerramenta | Ferramenta aprovada executando fora do modelo | Executando, Falhou |
| ValidandoSaida | Esquema, escopo, rótulo, incerteza | Concluida, Executando (reexecução), Falhou |
| Concluida / Recusada / Falhou / Cancelada | Estados finais, com motivo codificado | — |

Transição fora do diagrama é defeito: deve ser impossível por construção e detectável em
teste. Estado final sempre carrega motivo codificado distinguindo recusa de política,
ausência honesta, erro técnico, timeout e cancelamento — misturar essas categorias
destrói métrica de qualidade e auditoria.

## 4. Montagem de prompt e contexto

A montagem transforma o pacote de contexto (capítulo 03, seção 3.4) em prompt, em ordem
fixa e versionada [PROPOSTA]:

1. **Instruções de sistema** — identidade, limites, classe de ação, formato de saída e
  regra de incerteza. Versionadas como artefato: mudar instrução é mudança de
  comportamento, com regressão (cap. 14). Instrução de sistema não contém segredo nem
  dado de usuário.
2. **Declaração da tarefa** — capacidade, finalidade e esquema de saída esperado, vindos
  do contrato, não de texto livre do usuário final.
3. **Contexto rotulado como dado** — itens autorizados com proveniência, delimitados e
  marcados como dado não confiável quanto a instruções: instrução embutida em documento
  não vira ordem.
4. **Pergunta/solicitação do usuário**, quando houver, também rotulada e separada das
  instruções de sistema.
5. **Lembrete de saída** — esquema, rótulo e declaração de incerteza.

Orçamento de contexto: o tamanho total respeita o limite configurado do modelo (capítulo
05, [PENDÊNCIA] de medição). Estouro não trunca silenciosamente: a montagem reduz por
regra declarada (priorizar fonte mais relevante/recente conforme contrato), declara a
redução na evidência ou recusa com motivo — nunca finge que viu o que não coube.
Histórico de conversa, quando o contrato previr, entra com corte declarado e mesma regra
de proveniência; histórico sem corte é desenho superado das referências antigas
[SUPERADO].

## 5. Roteamento interno de tarefas

Roteamento interno é escolher **como** executar dentro da GX-IA-EX, nunca **se** a
tarefa é permitida — isso é da política [PROPOSTA]:

- **Determinístico × inferência:** se a capacidade tem caminho determinístico suficiente
  (regra, busca exata, cálculo), ele roda primeiro ou sozinho (princípio "primeiro
  resolver sem IA", cap. 01).
- **Capacidade × modelo:** no desenho inicial há um modelo de referência (`qwen3:8b`);
  roteamento entre modelos não faz parte do escopo inicial e dependeria de nova decisão
  do fundador. Parâmetros por capacidade (temperatura, tamanho de saída, formato) são do
  contrato interno da capacidade, medidos no capítulo 14.
- **Interativo × assíncrono:** tarefa interativa tem prazo curto e resposta na mesma
  solicitação; tarefa longa vira assíncrona com estado consultável pelo consumidor, sem
  segurar conexão nem fingir tempo real. O contrato declara o modo por capacidade.
- **Prioridade:** filas por consumidor/capacidade com prioridade declarada evitam que um
  consumidor faminto ou abusivo degrade os demais; prioridade é controle técnico de
  justiça operacional, não produto comercial vendido por usuário.

## 6. Filas, concorrência e controles técnicos

Sem cobrança por interação e sem cotas comerciais por usuário [DECISÃO CONSOLIDADA] — e,
ao mesmo tempo, com proteção real da infraestrutura compartilhada. Os controles abaixo
são de engenharia [requisito a especificar em detalhe, capítulos 05 e 13]:

| Controle | Finalidade | O que não é |
|---|---|---|
| Limite de concorrência global e por consumidor | Proteger runtime/memória; justiça entre produtos | Cota comercial de uso |
| Fila com prazo máximo e backpressure | Absorver pico sem derrubar; recusar com motivo quando saturado | Fila infinita que esconde sobrecarga |
| Limite de taxa por consumidor/ambiente | Conter abuso, laço de cliente, vazamento de credencial | Limite artificial por usuário final |
| Orçamento de passos/tempo/saída por tarefa | Impedir laço de agente e consumo ilimitado | Cobrança por token disfarçada |
| Circuit breaker para runtime/ferramenta | Parar de chamar componente falhando; degradar com graça | Desligamento silencioso sem sinalização |
| Kill switch (capacidade/consumidor/total) | Parada rápida governada | Deploy de emergência |

Dimensionamento (quantas tarefas simultâneas, latência aceitável, memória de contexto) é
[PENDÊNCIA] de medição nos pilares decididos; nenhum número é prometido neste capítulo.
Saturação produz recusa tipada ou espera declarada ao consumidor — nunca degradação
silenciosa de qualidade (ex.: trocar parâmetros sem avisar).

## 7. Timeouts, cancelamento e prazos

- **Timeout por passo** (inferência, ferramenta, recuperação) e **prazo total da
  tarefa**, declarados por capacidade no contrato.
- **Timeout de fila:** tarefa que espera além do prazo é cancelada com motivo, em vez de
  executar tarde e entregar resposta velha como nova.
- **Cancelamento pelo consumidor** é respeitado nos estados não finais; efeito externo
  já executado não é "descancelado" — é tratado pelo produto, com registro.
- **Aprovação Classe B expira:** sem decisão humana no prazo, a tarefa é recusada por
  expiração; aprovação tardia não ressuscita tarefa.
- Timeout não é erro genérico: motivo codificado próprio alimenta operação (capítulo 13)
  e decisão de dimensionamento.

## 8. Saída estruturada e validação

Capacidades devolvem **saída estruturada** sempre que o consumidor vai processar o
resultado [PROPOSTA]: esquema declarado (campos, tipos, valores permitidos), rótulo de
natureza, confiança/incertezas quando aplicável, fontes citadas quando houver
fundamentação e motivo codificado em recusa/ausência. Texto livre só onde o contrato
declara texto livre (ex.: rascunho), ainda assim rotulado.

Validação em camadas, antes da entrega (capítulo 03, seção 3.9):

1. **Esquema:** forma e tipos conferem; fora de esquema = descarte.
2. **Escopo:** nenhum dado fora do autorizado, nenhuma referência a outro
  produto/usuário, nenhum destino não permitido.
3. **Política de conteúdo do contrato:** regras declaradas pelo consumidor e núcleo
  comum da GX-IA-EX.
4. **Proveniência:** citação aponta para fonte real do pacote de contexto; citação
  inventada invalida a saída.

Saída estruturada de modelo 8B falha às vezes [RISCO conhecido]: o desenho assume a
falha e a trata (reexecução controlada ou recusa), em vez de entregar texto "quase no
formato" para o consumidor adivinhar.

## 9. Reexecução controlada

Reexecutar é exceção governada, não reflexo [PROPOSTA]:

- **Só falha transitória ou saída inválida reparável** pode reexecutar; recusa de
  política, ausência honesta e Classe C nunca reexecutam "para ver se muda".
- **Limite pequeno e declarado** de tentativas por tarefa, com espera crescente
  (backoff) quando a causa é sobrecarga.
- **Mesma tarefa, mesmo escopo:** reexecução não amplia contexto, classe de ação nem
  permissão; proposta de ferramenta com efeito exige idempotência para não duplicar.
- **Interativo × assíncrono:** em tarefa interativa, reexecutar pode custar o prazo de
  quem espera; o contrato decide entre reexecução rápida única, degradação ou recusa —
  registrado na ficha da capacidade.
- Cada tentativa é registrada; métrica de qualidade conta a tarefa, não esconde
  tentativas falhas atrás do sucesso final.

## 10. Contratos internos entre componentes

Contratos internos (CT-GX) são as interfaces entre componentes da GX-IA-EX [PROPOSTA].
Cada um declara entrada, saída, erros, limites e versão; mudança incompatível exige nova
versão e regressão. O contrato **externo** com produtos é o capítulo 10; aqui é a fiação
interna que impede componente de inventar comportamento do vizinho.

| ID | Contrato | Essência |
|---|---|---|
| CT-GX-01 | Gateway → Identidade | Solicitação tipada + credencial do consumidor; devolve identidade resolvida ou recusa codificada. |
| CT-GX-02 | Identidade → Política | Identidade, escopo, capacidade, classe pretendida; devolve permitir/negar/exigir aprovação. |
| CT-GX-03 | Política → Orquestrador | Decisão + limites da tarefa (passos, tempo, ferramentas permitidas); sem decisão, não há tarefa. |
| CT-GX-04 | Orquestrador → Contexto | Pedido de pacote com finalidade e orçamento; devolve itens minimizados com proveniência ou recusa. |
| CT-GX-05 | Contexto → Conhecimento/Memória | Consulta com filtro de permissão obrigatório; devolve trechos com fonte, nunca acervo bruto. |
| CT-GX-06 | Orquestrador → Runtime Ollama | Prompt montado + parâmetros + timeout; devolve geração + metadados (modelo/versão, tempos). |
| CT-GX-07 | Orquestrador → Ferramentas | Proposta tipada já aprovada pela política; devolve resultado rotulado como dado ou erro codificado. |
| CT-GX-08 | Ferramentas → Política | Toda proposta de ferramenta é reavaliada antes de executar; resultado não amplia permissão. |
| CT-GX-09 | Orquestrador → Validação | Saída candidata + esquema + escopo; devolve válida, inválida reparável ou inválida final. |
| CT-GX-10 | Validação → Gateway | Saída validada e rotulada ou recusa tipada; gateway não altera conteúdo. |
| CT-GX-11 | Todos → Auditoria | Evento de decisão por transição relevante, sem segredo nem excesso de dado pessoal. |
| CT-GX-12 | Todos → Observabilidade | Métricas minimizadas: latência, fila, erro, saturação; sem conteúdo sensível. |
| CT-GX-13 | Orquestrador → Fila | Admissão com prioridade e prazo; devolve posição/espera declarada ou recusa por saturação. |
| CT-GX-14 | Consumidor → Cancelamento | Pedido de cancelamento por ID de tarefa; devolve estado final alcançado. |
| CT-GX-15 | Aprovação → Orquestrador | Decisão humana identificada com prazo; expiração equivale a não aprovação. |
| CT-GX-16 | Kill switch → Política/Gateway | Estado de desligamento por capacidade/consumidor/total, efeito imediato em novas tarefas. |
| CT-GX-17 | Runtime → Orquestrador (saúde) | Disponibilidade e saturação do Ollama para circuit breaker e degradação sinalizada. |
| CT-GX-18 | Orquestrador → Memória (escrita) | Proposta de consolidação governada; escrita só conforme política do capítulo 06. |
| CT-GX-19 | Versionamento interno | Todo contrato carrega versão; consumidor interno declara versões aceitas; incompatibilidade recusa cedo. |

Erros internos são codificados e mapeados para o erro externo do capítulo 10 sem vazar
detalhe interno sensível (prompt, instrução de sistema, dado de outro escopo) na
mensagem ao consumidor.

## 11. Regras do núcleo

- **RN-GX-29** [PROPOSTA] — Toda tarefa segue a máquina de estados declarada; transição
  não prevista é impossível por construção e falha em teste se detectada.
- **RN-GX-30** [PROPOSTA] — Prompt é montado em ordem fixa e versionada, com conteúdo
  externo sempre rotulado como dado, nunca como instrução.
- **RN-GX-31** [PROPOSTA] — Estouro de orçamento de contexto é tratado por regra
  declarada ou recusa; truncamento silencioso é proibido.
- **RN-GX-32** [DECISÃO CONSOLIDADA] — Controles de fila, concorrência, taxa e orçamento
  por tarefa são técnicos e obrigatórios; não são cotas comerciais por usuário nem
  cobrança por interação.
- **RN-GX-33** [PROPOSTA] — Toda tarefa tem prazo total, timeout por passo e limite de
  passos; estouro encerra com motivo codificado.
- **RN-GX-34** [PROPOSTA] — Saída fora de esquema, fora de escopo ou com citação
  inventada é descartada; nunca entregue como veio.
- **RN-GX-35** [PROPOSTA] — Reexecução só para falha transitória ou saída inválida
  reparável, com limite declarado e idempotência onde houver efeito; recusa de política
  nunca reexecuta.
- **RN-GX-36** [PROPOSTA] — Proposta de ferramenta só executa após reavaliação da
  política e, na Classe B, aprovação humana válida.
- **RN-GX-37** [PROPOSTA] — Estado da tarefa guarda o mínimo para executar e auditar;
  segredo e excesso de dado pessoal são proibidos no estado, em log e em checkpoint.
- **RN-GX-38** [PROPOSTA] — Saturação e indisponibilidade são sinalizadas ao consumidor
  com motivo; degradação silenciosa de qualidade ou de controle é proibida.
- **RN-GX-39** [PROPOSTA] — Mudança de instrução de sistema, parâmetro ou versão de
  contrato interno é mudança de comportamento: exige versão nova e regressão antes de
  promoção.

## 12. Requisitos funcionais e não funcionais [PROPOSTA]

- **RF-GX-04.1** — Consultar estado de tarefa assíncrona por ID, com motivo codificado
  em estado final.
- **RF-GX-04.2** — Cancelar tarefa não final e expirar aprovação Classe B
  automaticamente no prazo.
- **RF-GX-04.3** — Registrar cada transição, tentativa e decisão de política vinculadas
  ao ID único da solicitação.
- **RNF-GX-04.1** — Justiça entre consumidores sob saturação: nenhum consumidor
  monopoliza a concorrência além do seu limite técnico.
- **RNF-GX-04.2** — Latência de fila e de execução medidas separadas, para
  dimensionamento honesto (capítulo 13).

## 13. Exemplo de operação

Classificação estruturada (Classe A): tarefa nasce Recebida, valida identidade, política
permite, entra NaFila por 2 segundos declarados, executa com prompt versionado e esquema
de saída; primeira geração vem fora de esquema, validação marca inválida reparável,
reexecução única produz saída válida com confiança declarada; entrega rotulada e
auditoria registra duas tentativas. Variante: mesmo pedido como Classe B (aplicar
rótulos ao acervo) pararia em AguardandoAprovacao; sem aprovação no prazo, Recusada por
expiração — nada aplicado.

## 14. Critérios de aceitação

- **CA-GX-27** — Transições fora da máquina de estados são rejeitadas em teste; toda
  tarefa termina em estado final com motivo codificado.
- **CA-GX-28** — Prompt montado separa instrução de sistema, tarefa, contexto-dado e
  pergunta; instrução embutida no contexto não muda a tarefa em testes de injeção.
- **CA-GX-29** — Contexto acima do orçamento gera redução declarada ou recusa
  registrada; nenhum truncamento silencioso em amostragem.
- **CA-GX-30** — Sob saturação simulada, limites por consumidor são respeitados e
  recusas/esperas são sinalizadas com motivo.
- **CA-GX-31** — Nenhum controle técnico se apresenta ao usuário final como cota
  comercial; revisão de contrato/interface comprova.
- **CA-GX-32** — Timeout de passo, prazo total e timeout de fila encerram a tarefa com
  motivos distintos e corretos em teste.
- **CA-GX-33** — Cancelamento em estado não final impede entrega posterior; aprovação
  expirada não executa Classe B.
- **CA-GX-34** — Saída fora de esquema/escopo ou com citação inventada é descartada em
  100% dos casos de teste.
- **CA-GX-35** — Reexecução respeita limite, não amplia escopo e não duplica efeito
  externo em teste de idempotência.
- **CA-GX-36** — Recusa de política e ausência honesta não disparam reexecução
  automática.
- **CA-GX-37** — Proposta de ferramenta sem reavaliação/aprovação exigida é bloqueada
  antes de executar.
- **CA-GX-38** — Estado, log e checkpoint amostrados não contêm segredo nem dado pessoal
  além do declarado.
- **CA-GX-39** — Mudança de instrução/parâmetro/contrato sem versão nova e regressão é
  bloqueada no processo de promoção.

## 15. Pendências do fundador

1. **[PENDÊNCIA] Modo inicial das primeiras capacidades:** interativo, assíncrono ou
  ambos. Alternativas: (a) só interativo com prazo curto; (b) assíncrono desde o início.
  Vantagem de (a): simplicidade de experiência; risco: modelo local pode não caber no
  prazo. Vantagem de (b): honestidade de latência; risco: consumidor precisa desenhar
  espera. **Recomendação [PROPOSTA]: decidir após medição de latência do `qwen3:8b` nas
  tarefas reais (capítulo 05); não prometer tempo real antes de medir.**
2. **[PENDÊNCIA] Limiares de qualidade da saída estruturada** que autorizam uso sem
  revisão humana, por capacidade (capítulo 14).
3. **[PENDÊNCIA] Prioridade entre consumidores** quando houver disputa real de
  capacidade: critério é decisão de governança, não do orquestrador. Recomendação
  [PROPOSTA]: justiça por limite técnico igualitário até decisão expressa diferente.

## 16. Referências cruzadas

Capacidades/classes: 02. Arquitetura/componentes: 03. Runtime, parâmetros e medição: 05.
Conhecimento/memória: 06. Ferramentas: 07. Política: 08. Identidade: 09. Contrato
externo: 10. Auditoria: 11. Falhas/degradação: 12. Operação/custos: 13.
Testes/regressão: 14. Pendências: 15. Preparação para desenvolvimento: 16.
