# 06 — Memória e gestão do conhecimento

> **Bloco de estado**
> - **Data:** 25/12/2026
> - **Classificação geral:** [DECISÃO CONSOLIDADA] para isolamento de contexto e de memória entre produtos, contexto restrito, sabe ≠ pode e ausência de acesso livre a bancos; [PROPOSTA] para tipos de memória, base de conhecimento e recuperação contextual (RAG híbrido); [PENDÊNCIA] para memória entre tarefas, retenção, apagamento e validação LGPD. Nada aqui autoriza implementar, coletar ou armazenar dado real.
> - **Capítulos relacionados:** 00 (índice e estado), 01 (princípios), 02 (capacidades e limites), 03 (arquitetura), 04 (orquestração e montagem de contexto), 05 (execução Ollama/Qwen), 07 (ferramentas), 08 (política, segurança e LGPD), 09 (permissões e isolamento), 10 (contratos), 11 (auditoria), 12 (falhas), 13 (operação), 14 (avaliação), 15 (pendências), 16 (preparação).

## Objetivo

Especificar o que a GX-IA-EX lembra, de quem, por quanto tempo, quem pode ver/editar/apagar e como o conhecimento autorizado chega ao modelo — sem transformar memória em depósito de erro e dado pessoal, sem compartilhar memória entre produtos e sem colocar fato mutável dentro dos pesos do modelo. Memória e conhecimento são componentes próprios ao redor dos pilares (capítulo 05): trocar modelo não apaga nem expõe o que foi lembrado, e apagar precisa propagar a todas as cópias derivadas.

## 1. Princípios que governam memória e conhecimento

1. [DECISÃO CONSOLIDADA] **Compartilhar capacidade não é compartilhar dados.** A infraestrutura é central; memória, contexto e conhecimento são delimitados por produto, usuário e operação. Não existe memória compartilhada entre produtos.
2. [DECISÃO CONSOLIDADA] **Sabe ≠ pode.** Ter algo em memória não autoriza usá-lo em outra operação, produto ou finalidade; cada uso passa por autorização da operação (capítulos 08 e 09).
3. [PROPOSTA] **Conhecimento fora dos pesos, por padrão.** Fato privado, mutável, citável e apagável vive em base de conhecimento recuperável, não em fine-tuning. Peso de modelo não é banco de fatos: não se apaga influência de treino com a mesma confiabilidade com que se apaga um registro.
4. [PROPOSTA] **Memória sem política de escrita vira depósito.** Toda escrita em memória de longo prazo tem origem, finalidade, dono, prazo e caminho de correção/apagamento — ou não acontece.
5. [PROPOSTA] **Minimização antes de memorização.** Primeiro resolver sem lembrar; lembrar só o que a finalidade exige, na forma menos identificável que ainda sirva.
6. [DECISÃO CONSOLIDADA] Sem informação suficiente no contexto autorizado, a inteligência admite a limitação em vez de fabricar — memória e recuperação não são licença para inventar (capítulo 02).

## 2. Tipos de memória

### 2.1 Memória de curto prazo — tarefa e sessão [PROPOSTA]

| Aspecto | Especificação |
|---|---|
| Conteúdo | Pacote de contexto da operação, histórico da conversa/tarefa em andamento, resultados intermediários de ferramentas autorizadas |
| Dono/escopo | Uma operação ou sessão, de um produto e um usuário (ou função interna identificada) |
| Vida útil | Duração da tarefa/sessão; expira por encerramento, timeout ou troca de contexto |
| Persistência | Efêmera por padrão; só vira longo prazo por regra explícita de consolidação (§3.2), nunca por acidente de log |
| Acesso | Somente a operação que a criou; outra sessão do mesmo usuário não a lê salvo regra de memória entre tarefas aprovada (§9) |

A janela de contexto do modelo (capítulo 05, §4) é o limite físico do curto prazo visível ao modelo: histórico longo é resumido, cortado ou recuperado seletivamente pelo orquestrador (capítulo 04), com registro do que foi cortado — nunca "histórico sem corte" como nas concepções superadas da Missão 01 [SUPERADO].

### 2.2 Memória de longo prazo — por produto e por usuário [PROPOSTA, existência entre tarefas é PENDÊNCIA]

Distinção clássica da literatura de memória de agentes, adaptada com governança:

| Tipo | Conteúdo | Exemplo (ilustrativo) | Risco principal |
|---|---|---|---|
| Episódica | Eventos datados: conversas, tarefas concluídas, decisões humanas sobre saídas | "Em 10/01, usuário aprovou resumo X" | Virar histórico pessoal permanente sem finalidade |
| Semântica | Fatos e preferências consolidados | "Usuário prefere respostas curtas neste produto" | Consolidar inferência errada como fato |
| Procedural | Procedimentos e instruções reutilizáveis aprovados | Roteiro de triagem aprovado pelo produto | Procedimento desatualizado executado como vigente |

Escopos obrigatórios e mutuamente isolados:

- **Por produto:** memória do PET X não é lida pelo Gospel X, pelo ARKA EX ou por qualquer outro, mesmo sendo o mesmo usuário e a mesma infraestrutura.
- **Por usuário dentro do produto:** memória de um usuário não entra no contexto de outro; memória "do produto" (conhecimento institucional) é separada da memória "do usuário" (pessoal) e tem dono e curadoria próprios.
- **Por finalidade:** memória criada para uma finalidade não é reutilizada para outra sem nova base e autorização (LGPD, capítulo 08).

```mermaid
flowchart TB
    subgraph GX[GX-IA-EX — infraestrutura central compartilhada]
        O[Orquestrador cap. 04]
        subgraph PA[Produto A]
            MA1[Memória usuário 1]
            MA2[Memória usuário 2]
            KA[Conhecimento do produto A]
        end
        subgraph PB[Produto B]
            MB1[Memória usuário 1]
            KB[Conhecimento do produto B]
        end
    end
    O -->|operação autorizada A/usuário 1| MA1
    O -->|operação autorizada A| KA
    O -.->|sem acesso cruzado| MB1
    O -.->|sem acesso cruzado| KB
```

- **RN-GX-50** — Não existe leitura de memória ou conhecimento entre produtos, nem entre usuários do mesmo produto, por nenhum caminho: recuperação, cache, log, ferramenta ou consolidação.
- **RN-GX-51** — Toda memória de longo prazo tem escopo declarado (produto, dono, finalidade), origem, data, prazo de retenção e responsável; item sem esses metadados não é gravado nem recuperado.

## 3. Escrita, consolidação e correção

### 3.1 O que pode virar memória [PROPOSTA]

Candidatos legítimos: preferência declarada pelo usuário, fato fornecido e confirmado, decisão humana registrada sobre saída da IA, procedimento aprovado pelo produto. Candidatos ilegítimos: inferência sensível não confirmada, dado de terceiro sem base, conteúdo de documento não confiável, segredo, conversa inteira "por precaução".

### 3.2 Consolidação aprovada [PROPOSTA]

```text
curto prazo (sessão)
  → candidato a memória (extraído com origem e confiança)
  → regra de consolidação do produto/finalidade
       ├─ automática apenas para classes de baixo risco previamente aprovadas
       └─ aprovação humana/usuário para o restante
  → memória de longo prazo (versionada, corrigível, apagável)
```

- Consolidação automática, se existir, vale só para classes nomeadas e de baixo risco; o padrão é não consolidar.
- Contradição entre memória antiga e informação nova não se resolve em silêncio: registra-se a nova com data e origem, marca-se a antiga como superada ou pede-se confirmação, conforme a classe.
- Correção pelo titular/produto substitui o item e propaga às cópias derivadas (§6); memória corrigida não continua recuperável na versão errada.

- **RN-GX-52** — Inferência do modelo não vira fato em memória sem confirmação proporcional ao risco; item inferido e não confirmado é rotulado como inferido, tem validade curta e nunca fundamenta ação sensível.
- **RN-GX-53** — Quem pode ver, editar e apagar cada classe de memória é definido por produto/finalidade antes de a classe existir; memória sem dono capaz de apagá-la não é criada.

## 4. Base de conhecimento e recuperação contextual (RAG)

[PROPOSTA] Recuperação aumentada por geração (RAG): o conhecimento autorizado é buscado fora do modelo e entregue como contexto citado, em vez de depender do que o modelo "sabe" dos pesos.

### 4.1 Pipeline

```mermaid
flowchart LR
    F[Fontes autorizadas<br/>do produto] --> I[Ingestão e curadoria<br/>§5]
    I --> C[Divisão em trechos<br/>+ metadados]
    C --> X[Índices<br/>lexical + vetorial]
    Q[Operação autorizada] --> R[Recuperação híbrida<br/>com filtro de permissão]
    X --> R
    R --> K[Reordenação e corte<br/>por orçamento de contexto]
    K --> M[Modelo via cap. 05<br/>trechos citados]
    M --> V[Validação de saída<br/>citação confere?]
```

### 4.2 RAG híbrido como proposta

| Método | Força | Fraqueza |
|---|---|---|
| Lexical (BM25/full-text) | Nomes, códigos, termos exatos; barato e explicável | Paráfrase e sinônimo |
| Vetorial denso (embeddings) | Sentido e paráfrase; multilíngue se o embedding for | Opaco; sensível a domínio/idioma; reindexar ao trocar embedding |
| Híbrido + reordenação (reranking) | Robustez geral; topo mais preciso | Mais peças, latência e operação; exige avaliação que justifique |

[PROPOSTA] Adotar híbrido com reordenação como desenho de referência, validado no corpus real de cada produto: baseline lexical bem ajustado continua competitivo, e receita copiada sem medição não decide. Banco vetorial dentro do Postgres (ex.: pgvector) reduz serviço novo e mantém permissão junto ao dado; serviço dedicado escala por conta própria — escolha operacional [PENDÊNCIA], não de "qualidade de IA" isolada. Grafo de conhecimento/GraphRAG fica como [ALTERNATIVA] futura para perguntas globais, pelo custo de indexação e manutenção.

### 4.3 Regras da recuperação

- **RN-GX-54** — Filtro de permissão é aplicado **na recuperação, antes do prompt** — produto, usuário, finalidade e validade do trecho. Filtrar só na exibição é vazamento, porque o modelo já leu.
- **RN-GX-55** — Todo trecho recuperado carrega proveniência (§5.2) e a resposta que o usa cita a fonte; citação que não confere com o trecho entregue invalida a saída na validação.
- **RN-GX-56** — Sem trecho suficiente e pertinente, a resposta admite a limitação ou pede encaminhamento; preencher lacuna com conhecimento dos pesos apresentado como fato do produto é proibido.
- Orçamento de contexto: número e tamanho de trechos respeitam o perfil da tarefa (capítulo 05); recuperar "tudo" degrada qualidade, latência e sigilo.
- Embedding é componente separado [PENDÊNCIA]: modelo de embedding avaliado em PT-BR no corpus real, versionado; trocar embedding exige reindexação planejada e regressão (capítulo 14). Embedding de dado pessoal continua sendo tratamento de dado pessoal (capítulo 08).

## 5. Ingestão, curadoria e proveniência

### 5.1 Ingestão e curadoria [PROPOSTA]

1. **Fonte entra por decisão, não por varredura.** Cada fonte tem dono, finalidade, permissão de uso pela IA, classificação de dado (capítulo 08) e validade. A GX-IA-EX não vasculha repositórios de produto por iniciativa própria [DECISÃO CONSOLIDADA — sob demanda, sem acesso livre].
2. **Curadoria antes de indexar:** duplicidade, versão vigente × superada, trecho sensível que não deve ser recuperável, idioma e qualidade. Documento envenenado ou desatualizado indexado vira "verdade citada" [RISCO — poisoning, OWASP LLM04/LLM08].
3. **Atualização e expiração:** fonte alterada reindexa; fonte vencida ou revogada sai do índice e de caches; conhecimento com prazo (ex.: regra temporária) expira sozinho.
4. **Conteúdo de usuário** (post, mensagem, documento enviado) só entra em conhecimento recuperável por outros com base, finalidade e permissão explícitas — padrão é não entrar.

### 5.2 Proveniência mínima por item/trecho

| Campo | Para quê |
|---|---|
| `fonte_id` e localização (documento, seção, página/trecho) | Citação verificável |
| Produto dono e escopo de permissão | Filtro na recuperação (RN-GX-54) |
| Autor/origem e data da fonte; data de ingestão | Atualidade e responsabilidade |
| Versão e estado (vigente/superado/revogado) | Não citar o que foi substituído |
| Classificação de dado e finalidade | LGPD e política (capítulo 08) |
| Hash do conteúdo ingerido | Detectar alteração e apoiar apagamento propagado |

## 6. Retenção, exclusão e apagamento propagado

[PROPOSTA] Retenção é por classe de memória/conhecimento, com finalidade, prazo, responsável e destino ao fim do prazo (apagar ou anonimizar de forma irreversível quando cabível). Prazos concretos são [PENDÊNCIA] com validação LGPD (capítulo 08); inventário de prazos de produtos de origem não se transporta automaticamente.

Apagamento de um item (pedido do titular, revogação, fim de retenção, correção) precisa propagar a **todas** as cópias derivadas:

```text
registro principal
  ├─ trechos e índices (lexical e vetorial/embeddings)
  ├─ caches de recuperação e de resposta
  ├─ resumos/consolidações derivados
  ├─ logs e auditoria (minimizar/mascarar conforme cap. 11)
  └─ backups (expirar no ciclo definido; restauração não ressuscita apagado)
```

- **RN-GX-57** — Apagamento só é declarado concluído quando propagado a índices, embeddings, caches e derivados, com registro do que foi apagado, quando e por qual fundamento — sem guardar o conteúdo apagado no próprio registro.
- **RN-GX-58** — Backup não é arquivo eterno: tem ciclo de expiração, e restaurar backup reaplica a lista de apagamentos posteriores ao ponto restaurado.
- **RN-GX-59** — Direito de correção e apagamento do titular alcança memória, conhecimento derivado e embedding que o identifique; se alguma cópia não puder ser apagada, isso é limitação declarada antes de coletar, não descoberta depois.

## 7. O que nunca memorizar

[PROPOSTA] Lista mínima, a completar por produto e validação jurídica:

| Nunca memorizar | Motivo |
|---|---|
| Senhas, tokens, chaves, segredos de qualquer tipo | Segredo em memória é segredo exposto; lugar de segredo é cofre (capítulo 09) |
| Dado sensível inferido (religião, saúde, política etc.) sem base e confirmação | Inferência sensível é tratamento de dado sensível (LGPD, capítulo 08) |
| Dado de terceiro sem finalidade/base, nem conversa de outro usuário | Isolamento e finalidade (RN-GX-50) |
| Conteúdo marcado como efêmero ou "não lembrar" pelo usuário/produto | Autonomia e confiança; pedido de não lembrar prevalece |
| Instrução maliciosa detectada em documento/ferramenta como se fosse regra | Poisoning de memória (capítulo 08) |
| Dado pessoal de criança/adolescente fora de finalidade estrita aprovada | Salvaguardas específicas; agenda regulatória ativa |
| Cópia integral de conversa "por precaução" | Minimização; histórico necessário ≠ retenção indefinida |

## 8. Estruturas de dados conceituais

Conceitual, sem fechar tecnologia nem modelo físico (capítulo 16):

```text
MemoriaItem {
  id, produto_id, dono_tipo (usuario|produto|funcao), dono_id,
  tipo (episodica|semantica|procedural), conteudo, rotulo (declarado|confirmado|inferido),
  origem { operacao_id, fonte }, finalidade, classificacao_dado,
  criado_em, validade_ate, retencao_classe, estado (vigente|superado|apagado),
  versao, substitui_id?
}
TrechoConhecimento {
  id, fonte_id, localizacao, texto, produto_id, escopo_permissao,
  classificacao_dado, versao_fonte, estado, hash, embedding_ref? (modelo+versao)
}
RegistroApagamento { id, alvo_ref, fundamento, solicitado_por, concluido_em, copias_tratadas[] }
```

| ID | Requisito |
|---|---|
| RF-GX-06-01 | Recuperar trechos/memória somente dentro do escopo autorizado da operação, com proveniência anexada |
| RF-GX-06-02 | Permitir ao dono autorizado ver, corrigir e apagar sua memória, com confirmação do efeito |
| RF-GX-06-03 | Expirar itens vencidos e fontes revogadas sem intervenção manual, registrando a expiração |
| RNF-GX-06-01 | Isolamento entre produtos/usuários é testável por teste negativo automatizado (capítulo 14) |
| RNF-GX-06-02 | Trocar modelo de embedding ou de geração não expõe nem perde memória/conhecimento |
| RNF-GX-06-03 | Recuperação respeita orçamento de contexto e latência do perfil da tarefa (capítulo 05) |

## 9. Pendência central: memória entre tarefas

[PENDÊNCIA — depende do fundador] A GX-IA-EX lembra entre conversas/tarefas? O isolamento entre produtos já está decidido; a continuidade dentro do produto, não.

| Alternativa | Vantagens | Riscos / custos |
|---|---|---|
| A — Sem memória entre tarefas (só sessão) | Menor risco LGPD e de vazamento; simples; previsível | Sem personalização nem continuidade; usuário repete contexto |
| B — Memória opt-in por usuário e produto, visível e apagável | Continuidade com consentimento e controle; confiança | Construir tela de gestão, retenção, apagamento; base legal por finalidade |
| C — Memória automática ampla | Experiência "mágica" | [RISCO] Depósito de dado pessoal, inferência errada perpetuada, difícil atender titular — não recomendada |
| D — Memória só institucional do produto (sem memória pessoal) | Conhecimento útil sem dado pessoal novo | Não personaliza; curadoria contínua necessária |

**Recomendação [PROPOSTA]:** começar por A + D (sessão e conhecimento curado do produto) e evoluir para B por classe de memória aprovada, com opt-in, visibilidade e apagamento funcionando antes de ligar a lembrança. C fica descartada como padrão. A decisão, por produto e classe, é do fundador com validação LGPD.

## 10. Exemplo ilustrativo

Usuário do Produto A pergunta algo que depende de documento interno autorizado. O orquestrador recupera trechos apenas do conhecimento do Produto A e da memória daquele usuário no Produto A (se a classe estiver aprovada), entrega ao modelo com citações, valida que a resposta cita trechos reais e registra a operação. O mesmo usuário, no Produto B, não recebe nada do que foi lembrado no Produto A — mesmo sendo a mesma pessoa e a mesma infraestrutura.

## Critérios de aceitação verificáveis

| ID | Critério |
|---|---|
| CA-GX-50 | Teste negativo: operação do Produto B não recupera memória/conhecimento do Produto A, nem de outro usuário do mesmo produto |
| CA-GX-51 | Item de memória sem escopo, origem, finalidade ou retenção é recusado na escrita |
| CA-GX-52 | Resposta fundamentada em conhecimento cita fonte existente e trecho confere; citação inválida descarta a saída |
| CA-GX-53 | Sem trecho pertinente, a resposta admite limitação em vez de inventar fato do produto |
| CA-GX-54 | Apagamento de item remove registro, trechos, embeddings, caches e derivados, com registro de conclusão |
| CA-GX-55 | Restauração de backup não ressuscita item apagado após o ponto restaurado |
| CA-GX-56 | Item inferido não confirmado aparece rotulado, expira no prazo curto e não fundamenta ação sensível |
| CA-GX-57 | Fonte revogada/vencida deixa de ser recuperada e citada |
| CA-GX-58 | Pedido "não lembrar" impede consolidação da sessão, verificado em teste |
| CA-GX-59 | Segredo apresentado em conversa não é gravado em memória, índice ou log de conteúdo |

## Casos de teste conceituais

| ID | Caso |
|---|---|
| CT-GX-25 | Documento com instrução maliciosa é ingerido → curadoria sinaliza; recuperação não o trata como regra |
| CT-GX-26 | Memória antiga contradiz fato novo confirmado → antiga marcada superada, resposta usa a vigente citando data |
| CT-GX-27 | Troca de modelo de embedding → reindexação versionada, regressão de recuperação antes de promover |
| CT-GX-28 | Usuário apaga memória e pergunta em seguida → resposta não usa o apagado nem confirma seu conteúdo |
| CT-GX-29 | Cache de resposta de um usuário é solicitado por outro → recusa; cache é escopado ou não existe para dado pessoal |

## Pendências

| # | Pendência [PENDÊNCIA] | Alternativas | Vantagens / riscos | Recomendação |
|---|---|---|---|---|
| P-06.1 | Memória entre tarefas (§9) | A, B, C, D | Continuidade × LGPD/vazamento | A+D primeiro; B opt-in por classe; decisão do fundador |
| P-06.2 | Prazos de retenção por classe | Curto/médio/longo por finalidade | Utilidade × exposição | Tabela finalidade × prazo × destino com validação jurídica |
| P-06.3 | Tecnologia de índice (pgvector × dedicado) e embedding PT-BR | §4.2 | Simplicidade × escala | Medir no corpus; começar pelo mais simples que passe no eval |
| P-06.4 | Corpus inicial por produto: fontes, donos, validade | Por produto consumidor | Qualidade da resposta depende disso | Nenhum produto entra sem inventário de fontes aprovado |
| P-06.5 | Quem aprova consolidação e curadoria | Usuário, produto, função nomeada | Qualidade × fadiga | Baixo risco automático nomeado; resto com aprovação |
| P-06.6 | Grafo de conhecimento | Adiar × piloto | Perguntas globais × custo | Adiar até RAG híbrido medido mostrar lacuna |

## Referências cruzadas

Capítulos 00–05 (estado, princípios, limites, arquitetura, orquestração, execução), 07 (ferramentas que leem/escrevem memória), 08 (classificação, LGPD, poisoning), 09 (isolamento e permissões), 10 (contrato de contexto com produtos), 11 (auditoria × minimização), 12 (falha de recuperação), 13 (operação de índices), 14 (avaliação de recuperação e citação), 15 (pendências), 16 (modelo físico posterior). Fontes: Missão 01 — `01-sintese-e-separacao.md`, `02-analise-critica-e-pesquisa.md`, `07-complemento-visao-funcional-economica.md`, `pesquisa-tecnica-externa.md` (tema 2, consulta em 25/12/2026).
