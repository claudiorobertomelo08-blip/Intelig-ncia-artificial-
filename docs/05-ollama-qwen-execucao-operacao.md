# 05 — Ollama, Qwen 3:8B, execução e operação

> **Bloco de estado**
> - **Data:** 25/12/2026
> - **Classificação geral:** [DECISÃO CONSOLIDADA] para os pilares Ollama (runtime) e Qwen 3:8B (`qwen3:8b`, modelo inicial); [PROPOSTA] para o desenho operacional; [PENDÊNCIA] para dimensionamento, quantização, parâmetros e hospedagem — todos como estudo técnico documental, sem autorização de instalação, download, contratação ou gasto.
> - **Capítulos relacionados:** 00 (índice e estado), 01 (identidade e princípios), 02 (capacidades e limites), 03 (arquitetura geral), 04 (núcleo e orquestração), 06 (memória e conhecimento), 07 (ferramentas), 08 (política e segurança), 09 (permissões e isolamento), 10 (contratos), 11 (auditoria e observabilidade), 12 (falhas e recuperação), 13 (operação e custos), 14 (testes e aceitação), 15 (riscos e pendências), 16 (preparação para desenvolvimento).
> - **Distinção obrigatória:** dimensionamento e estimativa de custo são **estudo técnico** [PENDÊNCIA documental]; orçamento, contratação e gasto são **decisão separada do fundador**. Nenhum número deste capítulo autoriza despesa nem promete capacidade.

## Objetivo

Especificar como a GX-IA-EX executa inferência sobre os pilares decididos — Ollama como runtime e Qwen 3:8B como modelo inicial — separando papel de runtime e de modelo, licenças, quantização, contexto e parâmetros, requisitos de hardware por cenário como faixas de estudo com método de medição, concorrência/fila/latência, atualização e rollback, integridade da cadeia de suprimento (supply chain) e caminho de evolução/substituição futura sem reconstruir a inteligência. O capítulo não fecha quantização, hardware nem hospedagem: define critérios, alternativas e o método pelo qual a evidência decidirá.

## 1. Papel do runtime × papel do modelo

[DECISÃO CONSOLIDADA] Ollama e Qwen 3:8B são pilares distintos e não intercambiáveis em função:

| Aspecto | Ollama (runtime) | Qwen 3:8B (modelo) |
|---|---|---|
| Natureza | Software que carrega, executa e serve modelos de linguagem | Pesos (checkpoint) de um modelo de linguagem de ~8 bilhões de parâmetros |
| O que decide | Como a inferência roda: carregamento, quantização suportada, API local, fila interna, uso de CPU/GPU | O que a inferência produz: qualidade de raciocínio, PT-BR, formato, uso de ferramentas |
| O que não é | Não é a inteligência nem contém conhecimento do Grupo X | Não é runtime, não tem permissões, não conhece produtos por si só |
| Troca futura | Substituir runtime exige decisão do fundador e revalidação | Substituir modelo exige decisão do fundador e revalidação |
| Licença | MIT (ver §2, com ressalvas) | Apache 2.0 (ver §2, com ressalvas) |

Consequências arquiteturais [PROPOSTA]:

1. Nenhum produto consumidor fala diretamente com o Ollama. Quem chama o runtime é o núcleo de orquestração da GX-IA-EX (capítulo 04), depois da validação de política (capítulo 08). **É proibida a exposição pública direta do endpoint do runtime** a produto, usuário ou internet [RN-GX-160]; ver §1.1.
2. O modelo recebe apenas o pacote de contexto autorizado da operação [DECISÃO CONSOLIDADA — contexto restrito, sabe ≠ pode]. Ele não acessa bancos de produtos, não tem credenciais e não decide permissão.
3. A fronteira núcleo ↔ runtime é um contrato interno versionado (capítulo 10): entrada tipada (instrução, contexto, parâmetros), saída tipada (texto/estrutura, métricas, identificação de modelo/artefato). É essa fronteira que permite evoluir runtime ou modelo sem reescrever memória, política, auditoria e produtos (ver §9).

```mermaid
flowchart LR
    P[Produto consumidor] -->|contrato cap. 10| N[Núcleo de orquestração<br/>cap. 04]
    N --> G[Camada de política<br/>cap. 08]
    G -->|permitido| R[Adaptador de runtime]
    R --> O[Ollama<br/>runtime]
    O --> M[Qwen 3:8B<br/>modelo qwen3:8b]
    M --> O --> R --> N
    N -->|saída validada e rotulada| P
```

### 1.1 Segurança do endpoint do Ollama [DECISÃO CONSOLIDADA + PROPOSTA operacional]

Fatos oficiais verificados em 25/12/2026 (anexo de fontes, §6): a API local em `http://localhost:11434` **não exige autenticação nem chave de API por padrão**; chave/login referem-se à nuvem Ollama, não protegem o servidor local. O bind padrão é `127.0.0.1:11434`; `OLLAMA_HOST` altera o bind (ex.: `0.0.0.0:11434` expõe em todas as interfaces) e origens cross-origin adicionais são configuradas por `OLLAMA_ORIGINS`. A API inclui, além de inferência (`/api/chat`, `/api/generate`, `/api/embed` e compatibilidades), endpoints de gestão/inspeção (`/api/tags`, `/api/ps`, `/api/show`, `/api/version`) e de escrita (`/api/pull`, `/api/delete`, `/api/copy`, `/api/create`, `/api/push`): expor a porta expõe a superfície inteira, não só inferência. Não foi localizada, nas fontes oficiais lidas, recomendação oficial explícita de autenticação/firewall/VPN — as proteções abaixo são decisão/proposta da GX-IA-EX, não citação do fornecedor.

- **RN-GX-160** [DECISÃO CONSOLIDADA] — Proibida exposição pública direta do endpoint do Ollama. Acesso restrito ao núcleo/adaptador da GX-IA-EX, por rede privada/loopback quando possível, com autenticação entre serviços, firewall negando acesso de produtos/usuários/internet à porta do runtime e, quando houver proxy, proxy protegido com autenticação, autorização, TLS quando aplicável, limite técnico e registro — nunca proxy que apenas repasse a porta crua. `OLLAMA_HOST=0.0.0.0` (ou equivalente) só é admissível dentro de rede privada segmentada com essas proteções comprovadas por teste negativo; fora disso, é defeito bloqueante.
- Autenticação do **produto consumidor** (capítulos 09/10: quem pede, com que permissão) é separada da autenticação **entre componentes internos** (gateway/núcleo/adaptador/runtime): credenciais, rotação e revogação distintas; credencial de produto nunca chama o runtime, e credencial interna nunca é entregue a produto ou usuário.
- Alternativas técnicas sem escolher infraestrutura/fornecedor [ALTERNATIVA]: mesmo host com loopback; hosts distintos em rede privada/VPN; proxy reverso autenticado; malha de serviços com identidade mútua (mTLS). Dependências a registrar no estudo: topologia aplicação↔central↔runtime, residência de dados/LGPD, latência, operação de certificados/segredos e custo — decisão de hospedagem continua [PENDÊNCIA].
- Google AI Studio não é cenário de hospedagem do Ollama nem pilar de produção (RN-GX-162); aplicação em nuvem não acessa automaticamente Ollama privado. E vale **RN-GX-161**: o Gemini dentro do Google AI Studio é permitido como ferramenta auxiliar da desenvolvedora (desenvolvimento, análise, geração de código, depuração e testes, somente com dados sintéticos ou mascarados), mas sem `GEMINI_API_KEY`/Gemini API ou outro serviço comercial de IA como dependência obrigatória de execução da aplicação entregue; integração desse tipo gerada automaticamente é removida/substituída pelo contrato GX-IA-EX, salvo decisão expressa do fundador, e recursos de desenvolvimento/testes não são empacotados como dependências de produção.

## 2. Licenças — MIT e Apache 2.0, com as ressalvas já registradas

Registro documental da Missão 01 (leitura de 25/12/2026), **sem parecer jurídico**:

| Item | Licença identificada | Implicação prática | Ressalva registrada |
|---|---|---|---|
| Ollama (runtime) | MIT | Uso, cópia, modificação e distribuição permitidos mantendo copyright e permissão; sem garantia; não cobre os modelos executados nem concede marca | A abertura direta do repositório oficial falhou na sessão de verificação; confirmação por índice que reproduz o LICENSE — reconferir no arquivo oficial antes de uso comercial ou redistribuição |
| Qwen3-8B (open-weight) | Apache 2.0 | Redistribuição exige licença, avisos e NOTICE quando houver, marcar modificações; patente nos termos da licença; sem concessão de marcas Qwen/Alibaba; sem garantia | Conferir e arquivar o LICENSE do checkpoint exato adotado |
| Qwen3-8B-GGUF | Apache 2.0 pela declaração geral oficial da Qwen | Quantização não elimina a licença; preferir proveniência oficial `Qwen/` | O cartão retornado na verificação não exibiu o arquivo de licença; conferir o LICENSE da quantização exata antes de uso comercial/redistribuição |

Regras derivadas:

- **RN-GX-40** — Licença do runtime e licença do modelo são registros separados; nenhuma substitui a outra, e nenhuma cobre os componentes próprios da GX-IA-EX nem os dados dos produtos.
- **RN-GX-41** — Antes de uso comercial, redistribuição ou incorporação a produto, o artefato exato (tag, digest, quantização, origem) tem seu arquivo de licença conferido e arquivado, com validação jurídica [PENDÊNCIA — capítulo 15]. "Pesos abertos" não é sinônimo de código aberto: a licença válida é a do checkpoint exato.
- **RN-GX-42** — Não se registra cópia do código do Ollama para criar produto próprio; a intenção é utilizar/integrar a tecnologia respeitando licença e condições, construindo os componentes próprios ao redor [DECISÃO CONSOLIDADA registrada na Missão 01].

## 3. Quantização GGUF — alternativas e critério de escolha (sem fechar)

O Ollama executa modelos em formato GGUF. Quantizar é representar os pesos em menor precisão (ex.: 8, 5, 4 bits por peso), reduzindo memória e, em geral, aumentando velocidade, com possível degradação de qualidade desigual por tarefa e idioma. A escolha do artefato exato é [PENDÊNCIA de estudo técnico]; este capítulo define as alternativas e o critério, não a decisão.

### 3.1 Alternativas [ALTERNATIVA]

Faixas de memória abaixo são cálculo aritmético (parâmetros × bits por peso ÷ 8, mais overhead de formato), **não promessa de desempenho nem de caber em hardware específico** — cache de contexto e overhead do runtime somam-se (ver §5).

| Família de quantização | Bits/peso aprox. | Pesos de 8B (cálculo) | Perfil esperado |
|---|---|---|---|
| FP16/BF16 (sem quantizar) | 16 | ~16 GB | Referência de qualidade; memória alta |
| Q8_0 | ~8,5 | ~8,5 GB | Perda mínima esperada; memória média-alta |
| Q6_K | ~6,6 | ~6,6 GB | Equilíbrio qualidade/memória |
| Q5_K_M | ~5,7 | ~5,7 GB | Equilíbrio comum em uso local |
| Q4_K_M | ~4,8 | ~4,8 GB | Memória baixa; degradação possível em PT-BR e raciocínio |
| Q3/Q2 (agressivas) | ~3,5 / ~2,6 | ~3,5 / ~2,6 GB | [RISCO] Degradação relevante provável; só com evidência forte |

Variantes `_K_S`, `_K_M`, `_K_L` e esquemas como IQ diferem em como distribuem precisão entre camadas; a nomenclatura exata depende do artefato publicado. Origem preferencial: repositório oficial `Qwen/Qwen3-8B-GGUF` ou tag da biblioteca Ollama `qwen3:8b`, registrando qual quantização cada caminho entrega — tag pode mudar de alvo (ver §8).

### 3.2 Critério de escolha [PROPOSTA]

A quantização será escolhida por medição no conjunto privado de avaliação em PT-BR (capítulo 14), nunca por tabela genérica de internet:

1. Fixar tarefas reais representativas (classificar, resumir com fonte, extrair estrutura, responder com contexto) e limiares de qualidade definidos antes da medição.
2. Medir cada candidata no mesmo hardware de estudo: qualidade por tarefa, tokens/segundo (prefill e geração), latência de primeira resposta, memória total com o contexto de trabalho, comportamento em saída estruturada e tool calling.
3. Escolher a **menor** quantização que sustente os limiares com margem — memória economizada vira cache de contexto e concorrência; qualidade abaixo do limiar não é compensada por economia.
4. Registrar a decisão como ADR com artefato, digest, números medidos e data; trocar quantização depois é mudança de comportamento e exige regressão (capítulo 14).

- **RN-GX-43** — Nenhuma quantização é adotada por reputação ou benchmark público; adoção exige medição própria em PT-BR nas tarefas reais e registro do artefato exato.
- **RN-GX-44** — Quantização mais agressiva para "caber" em hardware menor é decisão de qualidade, não só de infraestrutura: se degradar abaixo do limiar, o caminho é rever cenário de hardware (estudo técnico) ou escopo da tarefa — nunca baixar o limiar em silêncio.

## 4. Contexto e parâmetros de inferência

[PENDÊNCIA] Valores finais dependem de medição; o capítulo fixa o que deve ser especificado, por quem e com que limites.

### 4.1 Janela de contexto (`num_ctx`)

- A janela precisa comportar: instrução do sistema da operação + contexto autorizado + trechos recuperados (capítulo 06) + histórico da sessão (se houver) + espaço de saída. Contexto maior custa memória (cache KV cresce com contexto × concorrência) e latência, e pode diluir atenção do modelo.
- [PROPOSTA] Definir perfis de contexto por classe de tarefa (ex.: classificação curta, resumo médio, análise longa), em vez de um valor único máximo para tudo. Cada perfil declara orçamento de tokens de entrada e de saída.
- A documentação oficial do Qwen recomenda conferir tags e ajustar `num_ctx`/`num_predict` (registro da Missão 01); a recomendação não fixa os valores da GX-IA-EX.

### 4.2 Parâmetros de geração

| Parâmetro | Efeito | Diretriz [PROPOSTA] |
|---|---|---|
| `temperature` | Aleatoriedade da amostragem | Baixa (≈0–0,3) para extração/classificação/estrutura; moderada para redação assistida; nunca alta em tarefa factual |
| `top_p` / `top_k` | Corte do conjunto de candidatos | Fixar por perfil de tarefa; não variar por usuário |
| `num_predict` | Teto de tokens de saída | Obrigatório sempre: saída sem teto é risco de consumo ilimitado (OWASP LLM10) |
| `seed` | Reprodutibilidade amostral | Registrar quando usada em avaliação; produção não promete resposta idêntica |
| Penalidades de repetição | Reduz loop de texto | Avaliar por tarefa; loop é falha a detectar também na validação de saída |
| Template de chat / instrução | Formato esperado pelo modelo | Versionado como código; mudança = regressão (capítulo 14) |
| Modo de raciocínio (thinking), se exposto pelo artefato | Troca latência por profundidade | [PENDÊNCIA] Medir ganho real por tarefa em PT-BR antes de habilitar por padrão |

- **RN-GX-45** — Parâmetros de inferência são configuração versionada da GX-IA-EX por classe de tarefa, nunca escolha livre do produto consumidor nem do usuário final; toda resposta registra perfil e parâmetros efetivos para auditoria (capítulo 11).
- **RN-GX-46** — Toda chamada tem teto de tokens de entrada e de saída, timeout e cancelamento; estouro encerra a chamada de forma controlada e registrada, sem retry automático que duplique custo ou mude a resposta em pedido interativo.

### 4.3 Requisitos funcionais e não funcionais (execução)

| ID | Requisito |
|---|---|
| RF-GX-05-01 | O adaptador de runtime traduz o contrato interno para a API do Ollama e devolve saída tipada com modelo, artefato/digest, perfil de parâmetros, tokens de entrada/saída e latências |
| RF-GX-05-02 | O adaptador suporta streaming quando a tarefa for interativa e o produto consumidor o solicitar pelo contrato |
| RF-GX-05-03 | O adaptador expõe estado de saúde do runtime/modelo carregado para o núcleo decidir degradação (capítulo 12) |
| RNF-GX-05-01 | O endpoint do Ollama não é acessível fora da rede interna da GX-IA-EX; acesso passa pelo adaptador autenticado |
| RNF-GX-05-02 | Trocar quantização, tag ou versão do runtime não exige mudança em produto consumidor |
| RNF-GX-05-03 | Toda inferência é rastreável a uma operação autorizada (produto, usuário, finalidade) sem registrar conteúdo sensível em excesso (capítulos 08 e 11) |

## 5. Requisitos de hardware por cenário — estudo técnico com faixas e método

[PENDÊNCIA de estudo técnico] Hospedagem (local, servidor próprio, alugado/nuvem) não está decidida. Abaixo, cenários de estudo com faixas calculadas e o método para transformar faixa em evidência. **Nenhuma faixa é promessa de capacidade, latência ou custo**; orçamento e contratação são decisão separada do fundador.

### 5.1 Como a memória se compõe (cálculo)

```text
memória total ≈ pesos quantizados
              + cache KV (cresce com num_ctx × requisições simultâneas × arquitetura)
              + overhead do runtime e fragmentação
              + margem operacional
```

Consequência: "cabe na VRAM" sem contexto e concorrência definidos não é critério. Contexto longo com vários usuários simultâneos pode exigir mais memória que os próprios pesos.

### 5.2 Cenários de estudo [ALTERNATIVA]

| Cenário | Perfil de hardware a estudar | O que o estudo deve medir | Riscos típicos |
|---|---|---|---|
| A — CPU apenas (servidor modesto) | CPU multicore, RAM folgada (pesos + KV + sistema), SSD | Tokens/s em Q4/Q5, latência por tarefa, concorrência viável | Latência alta para uso interativo; fila longa |
| B — GPU de entrada/média (VRAM ~8–12 GB) | GPU com VRAM para Q4–Q8 + KV do perfil padrão | Offload total × parcial, contexto sustentável, 1–N simultâneos | KV disputando VRAM com pesos; contexto precisa ser contido |
| C — GPU ampla (VRAM ≥16–24 GB) | Q8/FP16 ou Q5 com contexto longo e mais concorrência | Throughput com batch/fila, custo por tarefa no estudo | Custo fixo ocioso; superdimensionar sem demanda medida |
| D — GPU alugada/nuvem | Instância sob demanda ou reservada | Custo total (tempo, rede, disco, operação), residência de dados, LGPD | Dado fora do perímetro; dependência de preço/disponibilidade |

RAM do sistema, disco (artefatos + versões para rollback + logs), rede, energia/refrigeração (cenários próprios) e backup entram no estudo de cada cenário. Componentes separados ainda não fechados — embeddings, reranking (capítulo 06) — somam memória/processamento próprios e não podem ser esquecidos no dimensionamento.

### 5.3 Método de medição [PROPOSTA]

1. **Carga de referência:** conjunto de tarefas reais com tamanhos de contexto típicos e de pico, definidos a partir dos primeiros produtos/tarefas (pendência do fundador, capítulo 15) — sem isso, hardware é chute.
2. **Matriz de medição:** cenário × quantização × perfil de contexto × concorrência (1, 2, 4, 8…), registrando latência de primeira resposta, tokens/s, latência total por tarefa, memória de pico, taxa de erro/timeout e qualidade no eval PT-BR.
3. **Critério de leitura:** percentis (p50/p95), não médias isoladas; tarefa concluída dentro do nível de serviço pretendido é a unidade, não token bruto.
4. **Custo de estudo:** custo por tarefa concluída e aprovada no cenário, incluindo operação, energia/aluguel, backup e horas humanas — como insumo para decisão do fundador, não como orçamento aprovado.
5. **Repetibilidade:** registrar versões (runtime, artefato/digest, drivers), parâmetros e dataset de medição para repetir após qualquer troca.

- **RN-GX-47** — Dimensionamento só é apresentado ao fundador com medição ou cálculo explícito e suas premissas (contexto, concorrência, quantização); número sem premissa não é apresentado como capacidade.
- **RN-GX-48** — Controles técnicos de concorrência, fila e proteção contra abuso são requisitos de engenharia [DECISÃO CONSOLIDADA]; não são cotas comerciais por usuário, que não são requisito da arquitetura.

## 6. Concorrência, fila e latência

[PROPOSTA] Desenho a especificar em detalhe com o capítulo 04 e validar por medição:

- **Fila com estados nomeados:** recebida → aguardando → executando → concluída / falhou / cancelada / expirada. Pedido interativo e tarefa assíncrona têm filas e tempos de espera distintos; retry automático não se aplica a pedido interativo (ver RN-GX-46).
- **Backpressure:** fila cheia ou runtime saturado devolve recusa controlada e rápida (com orientação de degradação ao produto, capítulo 12), em vez de aceitar e degradar todos.
- **Prioridade e justiça entre produtos:** como a infraestrutura é central e compartilhada [DECISÃO CONSOLIDADA], um produto não pode monopolizar a capacidade nem expor os demais a espera ilimitada; pesos de prioridade e limites técnicos por produto são [PENDÊNCIA] de desenho, sem virar cota comercial por usuário.
- **Latência percebida:** streaming reduz espera percebida em tarefa interativa; tarefas longas vão para modo assíncrono com aviso de conclusão pelo produto, nunca com a inteligência contatando usuário por iniciativa própria [DECISÃO CONSOLIDADA — sob demanda].
- **Keep-alive do modelo:** manter modelo carregado evita custo de recarga, mas ocupa memória; tempo de retenção em memória é parâmetro operacional a medir por cenário.

| ID | Requisito |
|---|---|
| RF-GX-05-04 | A fila registra estado, produto, classe de tarefa, tempos de espera/execução e motivo de recusa/cancelamento |
| RNF-GX-05-04 | Saturação degrada de forma previsível: recusa controlada ou modo assíncrono, nunca queda silenciosa nem mistura de contextos |

## 7. Atualização e rollback de modelo e runtime

[ALTERNATIVA/PROPOSTA] Procedimento a consolidar; princípio: nenhuma atualização entra em produção por ser "a mais nova".

```text
candidata (nova versão/quantização)
  → conferência de licença e proveniência (§2, §8)
  → avaliação privada PT-BR + regressão + red team (cap. 14)
  → sombra (shadow): responde sem valer, comparada à vigente
  → promoção gradual por classe de tarefa/produto
  → vigente; anterior mantida para rollback imediato
```

- **Pinagem:** produção roda artefato fixado por digest, não tag móvel. Atualizar é trocar o pin por decisão registrada.
- **Rollback:** artefato anterior e configuração anterior ficam disponíveis até a nova versão completar período de observação definido; rollback é operação normal e testada, não improviso.
- **Runtime:** atualizar Ollama segue o mesmo rito (changelog, compatibilidade de API/formato, regressão), separado da troca de modelo para isolar causa de regressão — nunca trocar os dois ao mesmo tempo sem justificativa registrada.
- **Instruções/templates** versionam junto: mudança de prompt de sistema é mudança de comportamento.

- **RN-GX-49** — Nenhuma versão de modelo, quantização, runtime ou template entra em produção sem avaliação registrada e caminho de rollback testado; promoção e rollback são decisões auditáveis (capítulo 11).

## 8. Supply chain — tag, digest e proveniência

[RISCO] Tag é nome móvel: `qwen3:8b` hoje e amanhã podem apontar para artefatos diferentes. Checkpoint de origem não confiável é vetor de comprometimento (OWASP LLM03).

Regras [PROPOSTA]:

1. Registrar para cada artefato adotado: origem (biblioteca Ollama ou repositório oficial `Qwen/` no Hugging Face), tag, digest/hash, quantização, data de obtenção, licença arquivada e quem aprovou.
2. Preferir proveniência oficial; artefato de terceiro (quantização comunitária) exige justificativa, conferência de licença e avaliação reforçada.
3. Verificar integridade (hash) na obtenção e antes de promover; divergência bloqueia a promoção.
4. Manter inventário de componentes (runtime, modelo, embeddings, bibliotecas) com versões — base para resposta a incidente (capítulo 08) e para saber o que rodava em cada resposta auditada.
5. Download/obtenção de artefato é ato de etapa autorizada futura; este capítulo não autoriza baixar nada.

## 9. Evolução e substituição futura sem reconstruir

[DECISÃO CONSOLIDADA] Substituir pilar (runtime ou modelo) exige justificativa técnica, comparação objetiva, vantagens, desvantagens e consequências, com decisão final do fundador. O desenho prepara a troca sem presumir que ela ocorrerá:

- O que **não** muda numa troca: contratos com produtos (capítulo 10), memória e conhecimento (06), ferramentas (07), política (08), permissões (09), auditoria (11) e conjunto de avaliação (14).
- O que muda: adaptador de runtime, artefato, parâmetros por perfil e, possivelmente, template de instrução — tudo atrás da fronteira do §1.
- Critérios que justificariam **propor** substituição ao fundador [PROPOSTA]: qualidade medida abaixo do limiar nas tarefas reais mesmo após ajuste de contexto/instrução; latência/capacidade inviáveis nos cenários estudados; licença ou manutenção do artefato inviabilizadas; ganho comprovado em avaliação própria que compense custo de migração. Benchmark público isolado não é critério.
- Alternativas históricas de runtime (vLLM, SGLang, llama.cpp) e de modelo constam da pesquisa da Missão 01 como contingência comparativa, **não** como candidatas vigentes [SUPERADO como escolha aberta; válido como histórico].

## 10. Limites conhecidos de um modelo 8B

[RISCO] Expectativa calibrada evita prometer o que o pilar não entrega; limites abaixo são qualitativos e devem ser confirmados/quantificados na avaliação PT-BR (capítulo 14):

| Limite | Manifestação típica | Mitigação arquitetural |
|---|---|---|
| Raciocínio longo e multietapas | Perde fio, erra conta e lógica encadeada | Decompor tarefa no orquestrador; ferramenta determinística para cálculo; revisão humana |
| Conhecimento factual | Inventa com confiança (alucinação), desatualizado | RAG com citação (cap. 06); admitir incerteza [DECISÃO CONSOLIDADA]; sem pesquisa externa autônoma |
| PT-BR fino e contexto cultural/religioso | Erro de registro, termo ou doutrina | Eval PT-BR por produto; conhecimento curado; limiar de revisão |
| Saída estruturada e tool calling | JSON fora de esquema, ferramenta errada | Validação de esquema fora do modelo; descarte do fora-de-esquema; ferramentas estreitas (cap. 07) |
| Contexto longo | Esquece início, mistura instruções de documento | Perfis de contexto contidos; minimização; separação instrução × dado (cap. 08) |
| Consistência | Respostas diferentes à mesma pergunta | Temperatura baixa em tarefa factual; registro de parâmetros; não usar como fonte única de decisão |
| Multimodalidade, áudio, OCR | Não presumidos no pilar | Componentes separados [PENDÊNCIA], decisão própria |

Regra de leitura: tarefa que exige acima do limite medido não é "forçada" no modelo — é redesenhada (decomposição, ferramenta, humano) ou levada ao fundador como proposta de evolução (§9).

## 11. Exemplo ilustrativo

Produto solicita "resumir documento autorizado em até 5 tópicos". O núcleo monta pacote minimizado, a política autoriza, o adaptador chama o Ollama com perfil `resumo-medio` (contexto contido, temperatura baixa, teto de saída), o Qwen 3:8B na quantização vigente responde, a saída é validada e rotulada como gerada, e a auditoria registra artefato/digest, perfil, tokens e latência — sem o produto saber quantização ou hardware, e sem o modelo ter acessado banco algum.

## Critérios de aceitação verificáveis

| ID | Critério |
|---|---|
| CA-GX-40 | Documento de adoção de artefato registra origem, tag, digest, quantização, licença arquivada e aprovador; ausência de qualquer item bloqueia promoção |
| CA-GX-41 | Teste demonstra que produto consumidor não alcança o endpoint do Ollama diretamente (rede/autenticação), só via núcleo |
| CA-GX-42 | Relatório de medição por cenário × quantização × contexto × concorrência apresenta p50/p95, memória de pico e qualidade PT-BR, com premissas explícitas |
| CA-GX-43 | Chamada sem teto de saída ou sem timeout é rejeitada na configuração; estouro de teto encerra de forma controlada e registrada |
| CA-GX-44 | Saturação simulada produz recusa controlada ou enfileiramento com estado visível, sem mistura de contextos entre produtos |
| CA-GX-45 | Troca de quantização em ambiente de estudo roda regressão completa e rollback restaura artefato e parâmetros anteriores |
| CA-GX-46 | Resposta auditada identifica modelo, digest do artefato, perfil de parâmetros e latências da chamada |
| CA-GX-47 | Hash divergente de artefato candidato bloqueia promoção e gera registro de incidente potencial |
| CA-GX-48 | Limites do 8B medidos no eval PT-BR estão documentados por classe de tarefa com limiar de revisão humana associado |
| CA-GX-49 | Nenhum número de capacidade/custo é apresentado sem premissas de contexto, concorrência e quantização anexadas |
| CA-GX-160 | Testes negativos comprovam que produto consumidor, usuário e rede externa não alcançam a porta do Ollama nem contornam o gateway/núcleo, inclusive endpoints de gestão; só o adaptador autenticado chama o runtime |
| CA-GX-161 | Busca no código e nos artefatos destinados à execução (configuração, dependências e segredos de produção) não encontra `GEMINI_API_KEY`, Gemini API ou serviço comercial de IA como dependência obrigatória de execução; o uso do Gemini dentro do ambiente Google AI Studio pela desenvolvedora não é, por si só, dependência da GX-IA-EX |
| CA-GX-162 | Topologia aplicação↔central↔runtime documentada e testada sem presumir acesso de nuvem a Ollama privado; AI Studio consta só como ferramenta desenvolvedora |

## Casos de teste conceituais

| ID | Caso |
|---|---|
| CT-GX-20 | Quantização candidata degrada PT-BR abaixo do limiar → adoção recusada mesmo cabendo em hardware menor |
| CT-GX-21 | Tag `qwen3:8b` passa a apontar para outro digest → produção continua no pin; mudança só via rito do §7 |
| CT-GX-22 | Dois produtos chamam simultaneamente no limite de concorrência → fila justa, contextos isolados, recusas registradas |
| CT-GX-23 | Saída longa sem fim → teto de tokens encerra, produto recebe degradação prevista, auditoria registra |
| CT-GX-24 | Rollback após regressão detectada em sombra → vigente anterior restaurada sem tocar produtos consumidores |
| CT-GX-80 | Tentativa de acesso direto ao endpoint do Ollama a partir de produto, usuário e rede externa → negada por rede/firewall/autenticação interna e registrada; tentativa de contornar o gateway também negada |
| CT-GX-81 | Código/configuração destinados à execução contêm integração Gemini API/`GEMINI_API_KEY` como dependência da aplicação entregue → entrega bloqueada até remoção/substituição pelo contrato GX-IA-EX; uso do Gemini apenas no ambiente de desenvolvimento/testes, com dados sintéticos ou mascarados e sem empacotamento em produção, não bloqueia |
| CT-GX-82 | Aplicação em nuvem tenta alcançar Ollama privado sem topologia protegida aprovada → sem rota/acesso; caminho válido é só a interface segura e versionada da central |

## Pendências

| # | Pendência [PENDÊNCIA] | Alternativas | Vantagens / riscos | Recomendação |
|---|---|---|---|---|
| P-05.1 | Quantização/artefato exato | Q8_0, Q6_K, Q5_K_M, Q4_K_M (§3) | Memória × qualidade PT-BR | Decidir por medição (§3.2); começar estudo por Q5_K_M e Q8_0 como extremos prováveis |
| P-05.2 | Hospedagem do Ollama | Local, servidor próprio, alugado/nuvem (§5.2) | Controle/LGPD × custo fixo × operação | Estudo técnico comparativo com custo por tarefa; decisão e gasto são do fundador, separados |
| P-05.3 | Perfis de contexto e parâmetros, incl. modo de raciocínio | Perfis por classe de tarefa | Latência/memória × qualidade | Medir por tarefa real; não habilitar raciocínio estendido por padrão sem ganho medido |
| P-05.4 | Prioridade/fila entre produtos e limites técnicos | Pesos, filas separadas, reserva mínima | Justiça × simplicidade | Desenhar com capítulos 04/13; nunca converter em cota comercial por usuário |
| P-05.5 | Validação jurídica das licenças do artefato exato | Assessoria interna/externa | Segurança comercial | Antes de uso comercial/redistribuição (RN-GX-41) |
| P-05.6 | Componentes separados (embeddings, reranking, multimodal) | Modelos próprios por função | Qualidade × memória/operação somadas | Decisão própria por componente, entrando no dimensionamento |

## Referências cruzadas

Capítulos 00–04 (estado, identidade, limites, arquitetura, orquestração), 06 (conhecimento que alimenta o contexto), 07 (ferramentas que o modelo propõe), 08 (política que autoriza a chamada), 09 (isolamento), 10 (contrato com produtos), 11 (auditoria da inferência), 12 (degradação quando o runtime falha), 13 (operação e custos), 14 (avaliação que decide quantização e promoção), 15 (registro de pendências), 16 (preparação para desenvolvimento). Fontes: Missão 01 — `04-pilares-ollama-qwen.md`, `07-complemento-visao-funcional-economica.md`, `pesquisa-tecnica-externa.md` (fontes classificadas, consulta em 25/12/2026).
