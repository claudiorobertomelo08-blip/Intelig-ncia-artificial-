# 12 — Tratamento de falhas e recuperação

> **Estado:** concepção/documentação em 25/12/2026. Nada programado, instalado, contratado, publicado ou gasto. Nenhum comportamento aqui foi testado em sistema real; prazos e limiares são proposta ou pendência.
> **Classificações:** [DECISÃO CONSOLIDADA] · [PROPOSTA] · [ALTERNATIVA] · [RISCO] · [PENDÊNCIA] · [SUPERADO].

## 1. Objetivo

Definir como a GX-IA-EX **falha de maneira segura, honesta e recuperável** — sem inventar resposta, sem duplicar efeito, sem derrubar a função essencial dos produtos e sem esconder indisponibilidade atrás de silêncio ou de texto plausível.

[DECISÃO CONSOLIDADA] Segurança sem promessa de risco zero; a inteligência é projetada para reduzir riscos, reconhecê-los e falhar de maneira segura. Sob demanda, contexto restrito, autonomia delimitada e sem pesquisa externa autônoma: falha nunca autoriza a inteligência a "se virar" fora do escopo — por exemplo, buscar na internet, abrir banco de produto ou executar ação sensível para compensar.

Falha aqui inclui não só cair, mas **responder errado com confiança**: saída inventada ou sem fundamento é falha de primeira classe, não detalhe de qualidade.

## 2. Taxonomia de falhas

| Família | Exemplos conceituais | Detecção proposta | Resposta padrão |
|---|---|---|---|
| Modelo (Qwen 3:8B) | Saída inventada, fora de formato, truncada, em idioma errado, recusa indevida | Validação de esquema/política; avaliação (cap. 14) | Descartar ou declarar incerteza; nunca entregar como veio |
| Runtime (Ollama) | Processo parado, modelo não carregado, memória insuficiente, travamento | Saúde do serviço, prazo estourado | Indisponível tipado; circuit breaker; recuperação (seção 7) |
| Ferramenta | Ferramenta fora do ar, erro, retorno malformado, destino negado | Erro tipado da ferramenta; validação do retorno | Parar a etapa; não improvisar destino alternativo |
| Contexto | Campo ausente, classe proibida, contexto grande demais, dado desatualizado | Validação prévia (caps. 09 e 10) | Recusar ou pedir contexto válido; não completar por conta própria |
| Validação/autorização | Permissão negada, política vetou, saída reprovada | Cadeia do cap. 09; validador de saída | Negação segura registrada (cap. 11) |
| Sobrecarga | Fila cheia, concorrência no teto, recurso esgotado, loop de solicitações | Métricas e limites técnicos (caps. 10 e 11) | `limite_tecnico`, fila justa, alerta; sem cota comercial |
| Integração | Versão incompatível, chave de idempotência reutilizada com outro conteúdo | Contrato (cap. 10) | Erro padronizado; não adivinhar intenção |
| Auditoria | Não conseguiu registrar decisão sensível | Falha de escrita de auditoria | Falhar seguro: não executar sem prova (cap. 11) |

[RISCO] Falha em cascata: retry agressivo de vários produtos contra runtime caído transforma queda em avalanche na volta. Backoff, circuit breaker e fila justa existem para quebrar cascata, não por elegância.

```mermaid
flowchart TD
    S[Solicitação autorizada] --> E{Executou dentro do prazo<br/>e com saída válida?}
    E -- Sim --> R[Resposta tipada ao produto]
    E -- Não --> F{Família da falha}
    F -- Transitória e idempotente --> T[Retry limitado com backoff<br/>conforme modo — seção 3]
    F -- Sem fundamento / incerta --> U[Declarar incerteza ou recusar<br/>sem inventar — seção 5]
    F -- Autorização / contexto / política --> N[Negação segura registrada]
    F -- Runtime / sobrecarga --> C[Circuit breaker + degradação<br/>seções 4 e 6]
    T --> E
    C --> D[Produto degrada; função essencial segue]
    U --> D
    N --> D
```

## 3. Timeout e retry: interativo × assíncrono

Lição da Missão 01 [RISCO]: retry genérico sem distinguir modo duplica custo, muda a resposta e não atende quem espera. A distinção é regra, não ajuste fino.

| Aspecto | Interativo (alguém esperando) | Assíncrono (fila/tarefa) |
|---|---|---|
| Prazo | Curto e declarado na solicitação; vencido, degrada | Mais longo, com estados visíveis da tarefa |
| Retry automático | No máximo limitado e só se couber no prazo útil; em geral, degradar é melhor | Permitido com backoff, teto de tentativas e idempotência |
| Resposta parcial | Só se tipada como parcial/incerta; nunca disfarçada de completa | Estado "em andamento" honesto; resultado só ao concluir |
| Cancelamento | Produto/usuário pode desistir; tarefa cancelada libera recurso | Cancelável enquanto não executou efeito |
| Custo de repetir | Alto para a experiência; repetir pode mudar a resposta | Controlado por chave de idempotência e teto |

Regras comuns [PROPOSTA]:

- Retry só para falha **transitória** (rede, runtime reiniciando, sobrecarga momentânea). Negação, contexto inválido, sem fundamento e saída reprovada por política **não** se resolvem repetindo igual.
- Retry exige idempotência (cap. 10); efeito colateral sem chave registrada não se repete.
- Backoff com variação (jitter conceitual) para produtos não voltarem todos no mesmo instante.
- Teto total de tentativas e de tempo por tarefa; estourado, desfecho tipado e registro — nunca loop infinito.
- Valores de prazo/tentativas por operação são [PENDÊNCIA] de medição (caps. 05, 13 e 14); o contrato declara os campos, não números inventados.

## 4. Circuit breaker

[PROPOSTA] Quando uma dependência falha repetidamente, parar de chamá-la por um tempo é proteção, não desistência.

```text
FECHADO ──(falhas acima do limiar)──▶ ABERTO ──(tempo de respiro)──▶ MEIO-ABERTO
   ▲                                                                      │
   └──────────────(sonda com sucesso)──────────────┘   sonda falhou ──▶ ABERTO
```

| Estado | Comportamento |
|---|---|
| Fechado | Fluxo normal, contando falhas por família |
| Aberto | Recusa rápida com `indisponivel`; produto degrada sem esperar timeout; alerta (cap. 11) |
| Meio-aberto | Poucas sondas controladas; sucesso fecha, falha reabre |

- Escopo do breaker: por dependência e, quando fizer sentido, por operação — uma operação doente não precisa derrubar as demais; runtime caído, por outro lado, é falha comum e deve abrir para todos.
- Breaker aberto é estado **comunicado** aos produtos (cap. 10), nunca silêncio.
- Limiares e tempos são [PENDÊNCIA] operacional; critério e responsável ficam registrados antes de produção (cap. 13).

## 5. Resposta incerta ou sem fundamento

[DECISÃO CONSOLIDADA] Sem informação suficiente no contexto autorizado, a inteligência admite a limitação, informa a incerteza ou solicita encaminhamento — em vez de fabricar. Sem pesquisa externa autônoma para "completar" a resposta.

| Situação | Desfecho tipado | O que o produto faz |
|---|---|---|
| Contexto não contém a informação | `sem_fundamento` | Mostra limitação; oferece caminho manual/humano |
| Contexto contraditório | Concluída com incerteza declarada, citando a contradição sem expor dado alheio | Humano decide; não esconder o conflito |
| Confiança baixa na classificação | Sugestão rotulada como incerta, ou abstenção conforme operação | Revisão humana antes de efeito |
| Saída fora de esquema/política | `saida_invalida`, saída descartada | Trata como ausência de sugestão |
| Pergunta fora da finalidade autorizada | Recusa por escopo | Não redireciona para outra finalidade por conta própria |

[RISCO] Confiança declarada sem calibração vira número decorativo. Indicador de confiança só ganha significado após avaliação própria em PT-BR (cap. 14); até lá, incerteza qualitativa honesta vale mais que percentual inventado.

## 6. Degradação graciosa

[PROPOSTA forte, refs. 1 e 5] Degradar é comportamento desenhado na ficha do consumidor (cap. 10), não improviso durante o incidente.

Ordem de preferência ao degradar:

1. Alternativa determinística do produto (regra, busca comum, formulário manual).
2. Resultado anterior válido, rotulado com idade e origem — nunca como se fosse novo. [PROPOSTA; só onde a ficha permitir]
3. Fila assíncrona com promessa honesta de prazo, quando a tarefa não é urgente.
4. Recurso de IA oculto/indisponível com explicação curta, mantendo a função essencial.

Nunca degradar para: resposta inventada, saída bruta sem validação, dado de outro escopo, ação sensível sem aprovação, ou tela essencial quebrada porque a IA caiu.

Exemplo: classificação automática indisponível ⇒ itens caem em fila de triagem humana do produto; o que não acontece é classificar "no chute" para a fila parecer vazia.

## 7. Recuperação e reprocessamento

| Cenário | Recuperação proposta |
|---|---|
| Runtime/modelo reiniciou | Sondas de saúde; breaker meio-aberto; retomar gradual, sem avalanche |
| Tarefa assíncrona interrompida | Retomar do estado registrado ou reprocessar com mesma chave de idempotência |
| Ferramenta falhou após efeito parcial | Consultar registro de efeito antes de repetir; compensação é decisão do dono da operação, não improviso do modelo |
| Contexto inválido corrigido pelo produto | Nova solicitação autorizada; não "consertar" contexto em silêncio |
| Versão defeituosa de modelo/instrução | Rollback para versão anterior vigente e revalidação (caps. 05, 10 e 14) |
| Credencial comprometida | Revogar, rotacionar, auditar uso no período (caps. 09 e 11) |
| Fila acumulada pós-incidente | Drenar por prioridade e prazo útil; tarefa vencida expira em vez de executar à toa |

Fila de tarefas mortas (dead-letter conceitual) [PROPOSTA]: tarefa que esgotou tentativas vai para fila de análise com contexto mínimo e motivo, dono nomeado e prazo de tratamento — não some, não volta sozinha para a fila principal e não carrega dado sensível desnecessário.

Reprocessamento nunca muda finalidade, escopo ou permissão originais; se algo disso mudou, é solicitação nova, com nova autorização (cap. 09).

## 8. Kill switch

[PROPOSTA, exigência do consumidor na ref. 5] Desligar é operação normal, rápida e reversível por quem tem autoridade — não gambiarra de incidente.

| Escopo | Quando | Quem aciona [PROPOSTA] |
|---|---|---|
| Operação | Uma operação apresenta defeito/risco | Operação da GX-IA-EX ou dono do contrato; fundador sempre pode |
| Produto | Produto com integração defeituosa ou credencial sob suspeita | Idem; demais produtos seguem |
| Ferramenta | Ferramenta comprometida ou abusada | Operação; tarefas que dependem dela degradam |
| Tudo | Incidente grave, risco a dado, ordem do fundador | Fundador ou operação em emergência registrada |

Regras: acionamento e religamento são auditados (cap. 11) com motivo e responsável; produto recebe `indisponivel` tipado, não timeout mudo; religar exige verificação mínima (sonda + causa tratada ou aceita por escrito); kill switch é exercitado em homologação antes de produção e periodicamente (cap. 14). [PENDÊNCIA] Quem exatamente pode acionar cada escopo em emergência, fora do horário comercial (plantão, cap. 13).

## 9. Comunicação honesta de indisponibilidade

| Para quem | O que comunicar | O que não comunicar |
|---|---|---|
| Produto (sistema) | Estado tipado, escopo afetado, previsão se conhecida, conduta esperada | Interno sensível, dado de outro produto |
| Operação do produto | Impacto, degradação ativa, o que fazer, correlation ids de exemplo | Segredo, contexto de usuário |
| Usuário final (via produto) | Explicação curta e verdadeira: recurso indisponível, alternativa disponível | "Erro misterioso", promessa de prazo sem base, culpa inventada |
| Fundador | Causa conhecida/hipótese marcada como hipótese, impacto, decisão necessária | Certeza que ainda não existe |

- Indisponibilidade planejada (manutenção, troca de versão) é anunciada antes, com janela e degradação esperada.
- Incidente com possível exposição de dado segue plano próprio e validação jurídica/LGPD (cap. 08), incluindo avaliação de notificação — comunicação de falha comum não substitui esse plano.
- Pós-incidente [PROPOSTA]: registro do que aconteceu, impacto, causa, correção e o que muda para não repetir; sem caça a culpado e sem apagar a linha do tempo (auditoria, cap. 11).

## 10. Estados da tarefa assíncrona

```mermaid
stateDiagram-v2
    [*] --> Recebida
    Recebida --> Autorizada: cadeia do cap. 09 ok
    Recebida --> Negada: elo inválido
    Autorizada --> EmExecucao
    EmExecucao --> Concluida: saída válida
    EmExecucao --> ConcluidaComIncerteza: fundamento parcial
    EmExecucao --> FalhaTransitoria: retry cabe no prazo
    FalhaTransitoria --> EmExecucao: backoff + idempotência
    FalhaTransitoria --> Esgotada: teto de tentativas/tempo
    EmExecucao --> Indisponivel: breaker aberto / kill switch
    Autorizada --> Expirada: prazo útil vencido
    Esgotada --> Analise: fila de tarefas mortas
    Concluida --> [*]
    Negada --> [*]
    Expirada --> [*]
```

Estado é visível ao produto pelo contrato (cap. 10); tarefa não desaparece sem desfecho tipado.

## 11. Regras de negócio

| ID | Regra | Classe |
|---|---|---|
| RN-GX-110 | Falha nunca autoriza sair do escopo: sem pesquisa externa autônoma, sem acesso livre a banco, sem ação sensível compensatória | [DECISÃO CONSOLIDADA] |
| RN-GX-111 | Sem fundamento no contexto autorizado, declara-se incerteza ou recusa; não se inventa | [DECISÃO CONSOLIDADA] |
| RN-GX-112 | Retry só em falha transitória, com idempotência, backoff e teto; modo interativo degrada antes de repetir | [PROPOSTA] |
| RN-GX-113 | Negação, contexto inválido e reprovação de política não se resolvem com retry igual | [PROPOSTA] |
| RN-GX-114 | Circuit breaker recusa rápido e comunica estado; não deixa produto esperando timeout mudo | [PROPOSTA] |
| RN-GX-115 | Degradação é desenhada por operação na ficha; função essencial do produto não depende da IA | [PROPOSTA] forte |
| RN-GX-116 | Reprocessamento preserva finalidade, escopo e permissão; mudança disso é solicitação nova | [PROPOSTA] |
| RN-GX-117 | Kill switch por operação/produto/ferramenta/tudo é operação normal, auditada e exercitada | [PROPOSTA] |
| RN-GX-118 | Indisponibilidade é comunicada com honestidade, sem prazo inventado nem silêncio | [PROPOSTA] |
| RN-GX-119 | Tarefa esgotada vai para análise com dono e motivo; nenhuma tarefa some sem desfecho tipado | [PROPOSTA] |

## 12. Requisitos e critérios de aceitação

Requisitos [PROPOSTA]: sonda de saúde do runtime/modelo; relógio de prazo por tarefa; registro de efeito antes de retry com efeito colateral; fila justa entre produtos; exercício periódico de kill switch e de degradação.

| ID | Critério verificável |
|---|---|
| CA-GX-110 | Runtime parado gera `indisponivel` tipado e degradação do produto, sem travar função essencial |
| CA-GX-111 | Falha transitória assíncrona repete com backoff e mesma chave, sem efeito duplicado |
| CA-GX-112 | Interativo vencido degrada dentro do prazo, sem retry que estoure a espera |
| CA-GX-113 | Negação/contexto inválido não gera retry automático |
| CA-GX-114 | Breaker abre sob falha repetida, recusa rápido, sonda e fecha após recuperação |
| CA-GX-115 | Pergunta sem fundamento no contexto recebe recusa/incerteza tipada, sem invenção |
| CA-GX-116 | Saída fora de esquema é descartada e tratada como ausência de sugestão |
| CA-GX-117 | Kill switch por operação/produto/tudo funciona, audita e religa com verificação |
| CA-GX-118 | Tarefa esgotada aparece na fila de análise com motivo, dono e contexto mínimo |
| CA-GX-119 | Indisponibilidade planejada e incidente são comunicados no formato da seção 9 |

## 13. Pendências do fundador

### 13.1 [PENDÊNCIA] Nível de disponibilidade prometido aos produtos

| Alternativa | Vantagens | Riscos |
|---|---|---|
| A. Sem promessa formal no início; degradação bem desenhada e comunicação honesta | Não promete o que a infraestrutura ainda não mediu | Produto pode planejar como se fosse garantido |
| B. Meta interna de disponibilidade/latência, sem compromisso contratual | Orienta dimensionamento e alerta | Meta sem dono vira número esquecido |
| C. Compromisso formal por produto (nível de serviço) | Previsibilidade para o consumidor | Exige infraestrutura, plantão e custo correspondentes [PENDÊNCIA cap. 13] |

**Recomendação [PROPOSTA]:** B agora, C só após medição real e dimensionamento aprovado. Prometer disponibilidade antes de medir Ollama + Qwen 3:8B na carga real seria falsa precisão.

### 13.2 Outras pendências

- [PENDÊNCIA] Prazos, tetos de retry e limiares de breaker por operação (medição, caps. 05 e 14).
- [PENDÊNCIA] Plantão e autoridade de emergência para kill switch (cap. 13).
- [PENDÊNCIA] Prioridade entre produtos sob sobrecarga: quem degrada primeiro é decisão de governança, não do acaso da fila.
- [PENDÊNCIA] Plano de incidente com exposição de dado e notificação (cap. 08, validação jurídica).

## 14. Referências cruzadas

| Capítulo | Relação |
|---|---|
| 00–02 | Estado, princípios e autonomia delimitada sob falha |
| 03–04 | Componentes, fila e orquestração da recuperação |
| 05 | Runtime/modelo, saúde, rollback de versão |
| 06–07 | Memória e ferramentas sob falha; efeito parcial |
| 08–09 | Incidente, LGPD, negação segura e revogação |
| 10 | Erros tipados, idempotência, degradação na ficha |
| 11 | Alertas, auditoria do incidente e pós-incidente |
| 13 | Plantão, capacidade, custo da resiliência |
| 14 | Testes de falha, degradação e kill switch como portão |
| 15 | Registro de incidentes relevantes e decisões |
| 16 | Implementação só em etapa autorizada |

Fontes: Missão 01 — `07-complemento-visao-funcional-economica.md`, `01-sintese-e-separacao.md` (refs. 1, 2 e 5), `02-analise-critica-e-pesquisa.md` (retry interativo × assíncrono; cascata) e `pesquisa-tecnica-externa.md` (segurança de agentes; fontes lidas em 25/12/2026). Nenhuma fonte web nova foi necessária.
