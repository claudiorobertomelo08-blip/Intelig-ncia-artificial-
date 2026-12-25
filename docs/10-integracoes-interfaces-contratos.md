# 10 — Integrações, interfaces e contratos

> **Estado:** concepção/documentação em 25/12/2026. Nada programado, instalado, contratado, publicado ou gasto. Nenhum produto está conectado; nenhum payload deste capítulo é artefato executável.
> **Classificações:** [DECISÃO CONSOLIDADA] · [PROPOSTA] · [ALTERNATIVA] · [RISCO] · [PENDÊNCIA] · [SUPERADO].

## 1. Objetivo

Definir **como um produto do Grupo X solicita a GX-IA-EX** — e o que ele pode esperar de volta — sem conhecer os internos da inteligência e sem a inteligência conhecer os internos do produto.

[DECISÃO CONSOLIDADA] A GX-IA-EX é infraestrutura central, compartilhada e delimitada, sob demanda, com contexto restrito, sem pesquisa externa autônoma, com autonomia delimitada, sem cobrança por interação e sem cotas comerciais por usuário como requisito. Ollama é o runtime e Qwen 3:8B (`qwen3:8b`) o modelo inicial — internos da GX-IA-EX, não obrigação do consumidor.

Do lado consumidor, a referência mais exigente é o capítulo 14 do PET X (Missão 6): a IA chega como serviço por contrato; o produto não pressupõe modelo, fornecedor nem hospedagem; exige porta única versionada, operações tipadas, contexto minimizado, resposta tipada com incertezas declaradas, credencial por produto/ambiente, kill switch e degradação graciosa. Este capítulo responde a esse contrato do lado da GX-IA-EX, como [PROPOSTA] a aprovar — o contrato concreto de cada produto continua [PENDÊNCIA] de apresentação e decisão expressa do fundador.

## 2. Forma da integração

```mermaid
flowchart LR
    subgraph Produto consumidor
        F[Funcionalidade] --> A[Adaptador do produto<br/>único ponto que conhece o contrato]
    end
    A -- solicitação tipada + credencial --> P
    subgraph GX-IA-EX
        P[Porta única versionada] --> Z[Autorização — cap. 09]
        Z --> O[Orquestração — cap. 04]
        O --> M[Ollama + Qwen 3:8B — cap. 05]
        M --> V[Validação de saída — cap. 08]
    end
    V -- resposta tipada ou erro padronizado --> A
    A --> F
```

Princípios da forma:

| Princípio | Classe |
|---|---|
| Porta única versionada da GX-IA-EX; nenhuma funcionalidade cria integração própria | [PROPOSTA] (refs. 1 e 5) |
| Adaptador no produto como único ponto que conhece o outro lado; idem, espelhado, na GX-IA-EX | [PROPOSTA] (ref. 5) |
| Contrato explícito: Entrada → Validação → Processamento → Saída → Evento → Consumidores autorizados | [PROPOSTA] (ref. 2, sem herdar o motor-ponte) |
| Primeiro resolver sem IA; função essencial do produto não depende da inteligência | [PROPOSTA] forte (refs. 1 e 5) |
| Ponte única para "inteligência da web" como arquitetura | [SUPERADO] — não herdar da ref. 2 |
| Produto dono do contexto sem filtro/minimização | [SUPERADO] — ref. 7, não reutilizar |

[RISCO] Acoplamento invisível: se o produto passar a pressupor comportamento, latência ou formato interno do Qwen 3:8B, trocar pilar vira reconstrução. O contrato promete **operação e qualidade medida** (cap. 14), nunca interno.

## 3. API conceitual

API **conceitual**: operações, tipos e semântica. Transporte, serialização e esquema executável (ex.: OpenAPI) pertencem à etapa autorizada de desenvolvimento (cap. 16) — declarar aqui não cria artefato.

### 3.1 Operações catalogadas, não texto livre genérico

[PROPOSTA] O produto não chama "o modelo"; chama uma **operação catalogada** da sua ficha de consumidor (seção 5), com entrada e saída tipadas. Operação fora do catálogo/ficha é negada (cap. 09).

| Família conceitual | Exemplo de operação | Natureza |
|---|---|---|
| Interpretar | Classificar intenção/tema de um texto | Interativa ou assíncrona |
| Organizar | Extrair campos estruturados de conteúdo autorizado | Assíncrona preferencial |
| Resumir | Resumo fiel com incertezas declaradas | Interativa ou assíncrona |
| Recomendar | Sugestões ordenadas com justificativa | Interativa |
| Rascunhar | Texto proposto, rotulado como gerado, para revisão humana | Interativa |

[DECISÃO CONSOLIDADA] Dentro da finalidade, a inteligência interpreta, analisa, organiza, resume, classifica e recomenda. Não altera dados/regras sem permissão, não concede acesso, não executa ação sensível nem opera externamente por iniciativa própria. Operação que peça isso não entra no catálogo.

### 3.2 Solicitação tipada

Campos conceituais obrigatórios (significado, não formato final):

| Campo | Significado | Regra |
|---|---|---|
| `versao_contrato` | Versão do contrato que o produto está usando | Sem versão reconhecida, negar (seção 7) |
| `operacao_id` | Operação catalogada da ficha | Fora da ficha, negar |
| `idempotencia_chave` | Chave do produto para não duplicar efeito | Seção 6 |
| `usuario_ref` | Referência ao usuário no produto (pseudonimizada quando possível) | Cap. 09; nunca credencial do usuário |
| `finalidade` | Para que a saída será usada | Finalidade nova = nova autorização |
| `contexto` | Pacote mínimo, classificado por campo | Cap. 09; referências por ID, sem acesso a banco |
| `modo` | Interativo ou assíncrono | Muda timeout/retry (cap. 12) |
| `prazo` | Até quando a resposta ainda serve | Vencido, não executar à toa |
| `correlation_id` | Rastreio ponta a ponta (pode ser gerado na porta) | Cap. 11 |

### 3.3 Resposta tipada

| Campo | Significado |
|---|---|
| `estado` | Concluída · concluída com incerteza · recusada · indisponível · erro (seção 4) |
| `resultado` | Saída no esquema da operação; fora de esquema é descartada, nunca entregue "como veio" |
| `rotulo_origem` | Gerada/sugerida/calculada/observada — proveniência visível ao produto |
| `incertezas` | O que não foi possível afirmar, e por quê (sem fundamento ≠ inventar) |
| `confianca` | Indicador conceitual a calibrar no cap. 14; não é promessa estatística até ser medido |
| `modelo_versao` | Identificação de modelo/versão e versão de instruções, para auditoria |
| `tarefa_id` / `correlation_id` | Referência para auditoria e suporte (cap. 11) |
| `uso_medido` | Recursos consumidos para medição interna — **não** é fatura nem cobrança por interação |

[DECISÃO CONSOLIDADA] Sem informação suficiente, a inteligência admite a limitação e declara incerteza em vez de fabricar resposta. "Não sei / não há fundamento no contexto" é resposta válida e tipada, não falha escondida.

### 3.4 Exemplos de payload — conceituais

> ⚠️ Exemplos **conceituais e ilustrativos**, para leitura humana da semântica. Não são esquema, não são executáveis, não devem ser copiados para código. Valores são fictícios.

```jsonc
// SOLICITAÇÃO (conceitual) — produto pede resumo delimitado
{
  "versao_contrato": "conceitual-1",
  "operacao_id": "resumir_texto_autorizado",
  "idempotencia_chave": "exemplo-0001",
  "usuario_ref": "usr_pseudonimizado",
  "finalidade": "exibir_resumo_ao_proprio_usuario",
  "modo": "interativo",
  "contexto": [
    { "campo": "texto", "classe": "C1", "valor": "<texto minimizado>" }
  ]
}
```

```jsonc
// RESPOSTA (conceitual) — sucesso com incerteza declarada
{
  "estado": "concluida_com_incerteza",
  "resultado": { "resumo": "<resumo gerado>" },
  "rotulo_origem": "gerada",
  "incertezas": ["trecho final truncado no contexto recebido"],
  "modelo_versao": "qwen3:8b (versão registrada na tarefa)",
  "tarefa_id": "tarefa_exemplo",
  "uso_medido": { "latencia_ms": 0, "tokens_entrada": 0, "tokens_saida": 0 }
}
```

```jsonc
// RESPOSTA (conceitual) — recusa honesta, sem invenção
{
  "estado": "recusada_sem_fundamento",
  "resultado": null,
  "incertezas": ["contexto autorizado não contém a informação pedida"],
  "tarefa_id": "tarefa_exemplo"
}
```

## 4. Erros padronizados

[PROPOSTA] Erro é parte do contrato, com código estável, significado e conduta esperada do produto. Mensagem de erro nunca vaza dado, existência de recurso alheio, segredo ou interno do modelo.

| Código conceitual | Significado | Conduta do produto |
|---|---|---|
| `nao_autorizado` | Cadeia de autorização negou (cap. 09) | Não repetir igual; não exibir detalhe ao usuário final |
| `operacao_desconhecida` | Operação fora do catálogo/ficha | Corrigir integração; não tentar variação |
| `contexto_invalido` | Campo fora da ficha, classe proibida ou esquema inválido | Corrigir montagem do contexto |
| `versao_nao_suportada` | Versão de contrato encerrada | Migrar conforme seção 7 |
| `limite_tecnico` | Concorrência/recurso no teto técnico (seção 8) | Aguardar/reduzir ritmo; não é cota comercial |
| `indisponivel` | Inteligência desligada, em manutenção ou circuit breaker aberto | Degradar (seção 9) |
| `prazo_excedido` | Não concluiu dentro do prazo útil | Interativo: degradar; assíncrono: cap. 12 |
| `sem_fundamento` | Contexto autorizado não sustenta resposta | Exibir limitação honesta; não fabricar |
| `saida_invalida` | Saída fora de esquema/política foi descartada | Tratar como indisponível para aquela tarefa |
| `erro_interno` | Falha não classificada, já registrada | Degradar; suporte pelo `correlation_id` |

## 5. Ficha do consumidor

[PROPOSTA] Nenhum produto consome sem ficha aprovada — é o portão de entrada do contrato, adaptando a ficha das refs. 1 e 2 e as exigências da ref. 5.

| Item da ficha | Conteúdo |
|---|---|
| Produto e dono | Nome, responsável pelo contrato no produto e na GX-IA-EX |
| Finalidades | Para que a inteligência será usada; o que está fora |
| Operações | Lista catalogada, modo interativo/assíncrono, esquema de entrada/saída |
| Campos de contexto | Por campo: classe de dado (cap. 09), minimização/mascaramento, obrigatoriedade |
| Permissões | Quem pode disparar cada operação; aprovação humana exigida |
| Saída e destino | Quem vê, rótulo de origem, o que o humano faz com ela |
| Degradação | Comportamento do produto sem IA, por operação (seção 9) |
| Limites técnicos | Concorrência, tamanho de contexto, prazos (seção 8) |
| Retenção | O que fica, onde, por quanto tempo (caps. 06 e 11) |
| Kill switch | Escopo e quem pode desligar (cap. 12) |
| Qualidade esperada | Critério mínimo e conjunto de avaliação (cap. 14) |
| Versão e vigência | Versão do contrato, data, revisões e responsáveis |

Mudança de finalidade, campo novo ou classe de dado mais sensível = revisão de ficha, não ajuste silencioso.

## 6. Idempotência

[PROPOSTA] Repetir a mesma solicitação não pode duplicar efeito, custo de processamento à toa nem gerar duas respostas divergentes tratadas como duas verdades.

- O produto envia `idempotencia_chave` por intenção; a GX-IA-EX reconhece repetição dentro de janela definida no contrato e devolve o mesmo desfecho (ou o estado em andamento).
- Retry só é seguro sobre operação idempotente; operação com efeito colateral (via ferramenta, cap. 07) exige chave e registro de efeito antes de qualquer repetição.
- Chave reutilizada com conteúdo diferente é erro, não nova tarefa disfarçada.
- Janela de retenção da chave é parâmetro de contrato [PENDÊNCIA de valor], equilibrando memória e proteção.

## 7. Versionamento

| Regra [PROPOSTA] | Detalhe |
|---|---|
| Versão explícita | Toda solicitação declara `versao_contrato`; resposta declara modelo/instruções usados |
| Compatibilidade | Mudança compatível não quebra consumidor; mudança incompatível cria versão nova |
| Convivência | Versões vizinhas convivem por período anunciado; encerramento tem aviso e prazo |
| Comportamento também versiona | Troca de modelo, instrução ou parâmetro que muda comportamento exige revalidação no conjunto de testes (cap. 14), mesmo sem mudar esquema |
| Sem surpresa | Nenhuma mudança de comportamento entra em produção sem registro (cap. 15) e comunicação aos consumidores |
| Rollback | Versão anterior restaurável enquanto vigente o período de convivência (caps. 05 e 13) |

[RISCO] Versionar só o esquema e deixar o comportamento derivar: o produto quebra sem erro de contrato. Por isso modelo/instrução fazem parte da versão observável.

## 8. Ambientes e limites técnicos

### 8.1 Ambientes [PROPOSTA]

| Ambiente | Uso | Dado | Credencial |
|---|---|---|---|
| Desenvolvimento | Construir adaptador e testes | Sintético/fictício | Própria, sem acesso a dado real |
| Homologação | Validar contrato, qualidade e degradação | Sintético ou anonimizado aprovado | Própria, isolada de produção |
| Produção | Operação real aprovada pelo fundador | Real, conforme ficha e LGPD | Própria, cofre, rotação (cap. 09) |

Ambiente não é etiqueta: é fronteira de credencial, dado, memória e auditoria. Promoção entre ambientes segue portões do cap. 14, incluindo testes cross-tenant (cap. 09).

### 8.2 Limites técnicos ≠ cotas comerciais

[DECISÃO CONSOLIDADA] Não há cobrança por interação nem cota comercial por usuário como requisito. [PROPOSTA] Continuam necessários limites **técnicos**, para a infraestrutura compartilhada funcionar:

| Limite técnico | Protege contra | Observação |
|---|---|---|
| Concorrência por produto/operação | Um produto faminto derrubar os demais | Justiça de fila, não preço |
| Tamanho de contexto e de saída | Consumo ilimitado, latência explosiva | Ligado ao cap. 05 (contexto do modelo) |
| Prazo por modo | Tarefa zumbi segurando recurso | Cap. 12 |
| Ritmo de solicitações | Loop defeituoso/abuso | Alerta antes de corte (cap. 11) |
| Orçamento de recurso por tarefa | Loop de ferramenta/inferência | Parada segura, registrada |

Valores concretos são [PENDÊNCIA] de estudo técnico/dimensionamento (caps. 05 e 13). Limite técnico atingido devolve `limite_tecnico` e alerta — nunca fatura, nunca punição comercial ao usuário final.

## 9. Degradação: produto funciona sem IA

[PROPOSTA forte, refs. 1 e 5] Nenhuma função essencial de produto fica refém da GX-IA-EX. Desligar a inteligência — por manutenção, falha, kill switch ou decisão do fundador — é operação normal prevista, não catástrofe.

| Situação | Comportamento esperado do produto |
|---|---|
| IA indisponível/desligada | Função essencial segue; recurso de IA some ou mostra alternativa determinística |
| Resposta incerta/sem fundamento | Exibe limitação honesta; oferece caminho manual/humano |
| Prazo excedido no interativo | Não trava a tela; degrada e, se fizer sentido, oferece assíncrono |
| Saída inválida descartada | Trata como ausência de sugestão; nunca exibe saída bruta |
| Kill switch acionado | Para de chamar; fila assíncrona segue regra do cap. 12 |

A ficha do consumidor declara a degradação **por operação** antes da conexão; operação sem degradação desenhada não entra em produção. Comunicação honesta de indisponibilidade é detalhada no cap. 12.

Exemplo: se o resumo inteligente cair, o produto mostra o texto original e a busca comum continuam; o que não pode é a tela principal deixar de abrir porque a IA não respondeu.

## 10. Onboarding de um produto consumidor

[PROPOSTA] Sequência conceitual; nenhuma etapa autoriza gasto, contratação ou dado real por si só — autorizações são do fundador, registradas no cap. 15.

```text
1. Intenção e finalidade declaradas pelo produto
2. Ficha do consumidor redigida (seção 5) e revisada
3. Classes de dado por campo classificadas (cap. 09) + validação LGPD quando aplicável
4. Operações catalogadas com esquemas e degradação por operação
5. Credencial de homologação emitida (escopo mínimo)
6. Adaptador do produto construído contra a porta versionada
7. Testes: contrato, cross-tenant, degradação, qualidade PT-BR (cap. 14)
8. Kill switch e alertas exercitados em homologação
9. Aprovação expressa do fundador para produção
10. Credencial de produção, promoção gradual, observação reforçada
11. Revisão periódica da ficha (finalidade, campos, qualidade, limites)
```

[PENDÊNCIA] Primeiros produtos, ordem de conexão e dono de cada contrato — decisão do fundador (questão 6 da Missão 01). [PROPOSTA] Começar por tarefa delimitada, com aprovação humana da saída, antes de exposição ampla a usuário final.

## 11. Contratos CT-GX

| ID | Contrato conceitual [PROPOSTA] |
|---|---|
| CT-GX-40 | Porta única versionada; nenhuma integração paralela de funcionalidade |
| CT-GX-41 | Operações catalogadas e tipadas; texto livre genérico não é operação |
| CT-GX-42 | Solicitação declara versão, operação, finalidade, modo, prazo e chave de idempotência |
| CT-GX-43 | Contexto é pacote mínimo classificado, com referências por ID e sem acesso a banco |
| CT-GX-44 | Resposta tipada com estado, rótulo de origem, incertezas e modelo/versão |
| CT-GX-45 | Saída fora de esquema ou de política é descartada, nunca entregue como veio |
| CT-GX-46 | Erros padronizados com código estável e conduta esperada; sem vazar dado/existência |
| CT-GX-47 | Idempotência: repetição com mesma chave não duplica efeito nem desfecho |
| CT-GX-48 | Versionamento com convivência anunciada e revalidação por mudança de comportamento |
| CT-GX-49 | Ficha do consumidor aprovada é pré-condição de qualquer consumo |
| CT-GX-50 | Credencial por produto × ambiente, escopo da ficha, cofre, rotação e revogação |
| CT-GX-51 | Ambientes isolados em credencial, dado, memória e auditoria |
| CT-GX-52 | Limites são técnicos e de proteção; sem cobrança por interação nem cota comercial |
| CT-GX-53 | Degradação por operação declarada na ficha; função essencial independe da IA |
| CT-GX-54 | Kill switch por operação/produto/tudo como operação normal (cap. 12) |
| CT-GX-55 | Medição de uso para gestão interna, nunca fatura por interação ao produto/usuário |
| CT-GX-56 | Mudança de finalidade/campo/classe exige revisão de ficha registrada |
| CT-GX-57 | Onboarding segue sequência com portões; produção só com aprovação do fundador |
| CT-GX-58 | Consumidor não pressupõe interno (modelo/hospedagem); GX-IA-EX não pressupõe interno do produto |
| CT-GX-59 | Contrato concreto por produto só vigora após apresentação e decisão expressa do fundador |

## 12. Regras de negócio

| ID | Regra | Classe |
|---|---|---|
| RN-GX-90 | Produto solicita operação catalogada da sua ficha; fora dela, negação | [PROPOSTA] |
| RN-GX-91 | Nenhuma funcionalidade cria integração própria fora da porta única | [PROPOSTA] |
| RN-GX-92 | Resposta fora de esquema/política é descartada, nunca exibida como veio | [PROPOSTA] |
| RN-GX-93 | Incerteza e falta de fundamento são respostas tipadas e honestas, não invenção | [DECISÃO CONSOLIDADA] |
| RN-GX-94 | Sem cobrança por interação e sem cota comercial por usuário como requisito | [DECISÃO CONSOLIDADA] |
| RN-GX-95 | Limites técnicos protegem a infraestrutura compartilhada e geram alerta, não fatura | [PROPOSTA] |
| RN-GX-96 | Função essencial do produto funciona com a IA desligada/indisponível | [PROPOSTA] forte |
| RN-GX-97 | Mudança de comportamento (modelo/instrução) revalida como mudança de contrato | [PROPOSTA] |
| RN-GX-98 | Repetição idempotente não duplica efeito, resposta nem medição | [PROPOSTA] |
| RN-GX-99 | Exemplo de payload em documentação é conceitual; esquema executável é etapa autorizada | [PROPOSTA] |

## 13. Requisitos e critérios de aceitação

Requisitos [PROPOSTA]: adaptador único por produto; validação de esquema dos dois lados; relógio/prazo respeitado; correlação ponta a ponta; registro de versão em toda resposta; exercício de kill switch em homologação antes de produção.

| ID | Critério verificável |
|---|---|
| CA-GX-90 | Operação fora da ficha é negada com `operacao_desconhecida`, sem executar modelo |
| CA-GX-91 | Solicitação sem versão reconhecida ou com contexto fora da ficha é recusada e registrada |
| CA-GX-92 | Saída fora de esquema é descartada; produto recebe estado tipado, nunca saída bruta |
| CA-GX-93 | Mesma chave de idempotência repetida devolve mesmo desfecho, sem efeito duplicado |
| CA-GX-94 | Versões vizinhas convivem; encerramento de versão é anunciado com prazo e migração |
| CA-GX-95 | Troca de modelo/instrução só promove após revalidação no conjunto de testes (cap. 14) |
| CA-GX-96 | Credencial de homologação não funciona em produção, e vice-versa |
| CA-GX-97 | Limite técnico atingido devolve `limite_tecnico` e alerta, sem cobrança nem cota comercial |
| CA-GX-98 | Com IA desligada, função essencial do produto segue e degradação declarada aparece |
| CA-GX-99 | Onboarding sem ficha aprovada ou sem aprovação do fundador não chega a produção |

## 14. Pendências do fundador

### 14.1 [PENDÊNCIA] Primeiros produtos e ordem

| Alternativa | Vantagens | Riscos |
|---|---|---|
| A. Um produto piloto, uma operação delimitada com revisão humana | Aprende com risco contido; valida contrato real | Aprendizado estreito; pode não revelar problema multi-produto |
| B. Dois produtos piloto em paralelo | Testa isolamento cross-produto desde cedo | Dobra superfície antes de o contrato amadurecer |
| C. Contrato genérico fechado antes de qualquer piloto | Desenho completo no papel | Contrato sem uso real tende a errar o essencial |

**Recomendação [PROPOSTA]:** A, escolhendo operação cuja degradação sem IA já exista no produto; o segundo produto entra logo após para exercitar isolamento. Ordem e produtos são decisão do fundador.

### 14.2 Outras pendências

- [PENDÊNCIA] Valores de limites técnicos, prazos e janela de idempotência (estudo técnico, caps. 05 e 13).
- [PENDÊNCIA] Transporte/serialização e esquema executável (cap. 16, etapa autorizada).
- [PENDÊNCIA] Qualidade mínima por operação e quem avalia (cap. 14).
- [PENDÊNCIA] Dono de cada contrato, dos dois lados, e cadência de revisão de ficha.

## 14.1 Topologia, AI Studio e proibição Gemini [DECISÃO CONSOLIDADA]

O contrato do produto consumidor é com a central GX-IA-EX, por interface segura e versionada — nunca com o endpoint do Ollama (RN-GX-160), que não tem exposição pública direta e só aceita o núcleo/adaptador autenticado. Google AI Studio é ferramenta desenvolvedora indicada pelo fundador: não é pilar obrigatório de produção, não hospeda automaticamente o Ollama e um adaptador construído nele não altera este contrato. Aplicação↔central↔runtime exige topologia de rede definida e protegida; não se presume acesso de aplicação em nuvem a Ollama privado (RN-GX-162). **RN-GX-161:** o Gemini dentro do Google AI Studio pode ser usado pela desenvolvedora como ferramenta auxiliar de desenvolvimento, análise, geração de código, depuração e testes (dados sintéticos ou mascarados), sem alterar este contrato; proibida, porém, dependência obrigatória de `GEMINI_API_KEY`, Gemini API ou outro serviço comercial de IA na aplicação entregue para atender solicitações, e recursos de desenvolvimento/testes não são empacotados como dependências de produção. Integração desse tipo gerada automaticamente é removida/substituída por este contrato, salvo decisão expressa posterior do fundador. Hospedagem/nuvem definitiva não está escolhida [PENDÊNCIA/ALTERNATIVA].

## 15. Referências cruzadas

| Capítulo | Relação |
|---|---|
| 00–02 | Estado, identidade, capacidades e limites de autonomia |
| 03–04 | Arquitetura e orquestração atrás da porta única |
| 05 | Ollama/Qwen 3:8B como interno substituível só por decisão do fundador |
| 06–07 | Memória/conhecimento e ferramentas que a operação pode acionar |
| 08–09 | Política de saída, autorização, isolamento e classes de dado |
| 11 | Auditoria, correlation id e medição sem cobrança |
| 12 | Timeout, retry, circuit breaker, kill switch e degradação |
| 13 | Operação, capacidade e custo total (não por interação) |
| 14 | Avaliação PT-BR, regressão e portões de promoção |
| 15 | Registro de decisões, fichas aprovadas e pendências |
| 16 | Esquema executável e modelo físico em etapa autorizada |

Fontes: Missão 01 — `07-complemento-visao-funcional-economica.md`, `04-pilares-ollama-qwen.md`, `01-sintese-e-separacao.md` (refs. 1, 2 e 5), `03-indice-plano-e-questoes.md` (questões 1 e 6) e `pesquisa-tecnica-externa.md` (observabilidade/custos, lida em 25/12/2026). Nenhuma fonte web nova foi necessária.


## 13. Diretriz aprovada: integração reutilizável por adaptador de produto [DECISÃO CONSOLIDADA — 25/12/2026]

O fundador aprovou o princípio de que a GX-IA-EX permanece uma inteligência central independente e que cada produto consumidor deverá receber somente as adaptações necessárias para solicitar e utilizar suas capacidades com segurança.

- A GX-IA-EX mantém uma porta/interface central, segura e versionada; não se cria uma integração paralela para cada funcionalidade.
- Cada produto consumidor terá um adaptador próprio, isolando os detalhes do contrato e evitando acoplamento aos componentes internos, ao runtime ou ao modelo da GX-IA-EX.
- O adaptador envia apenas contexto mínimo, classificado e autorizado para a finalidade aprovada; recebe resposta tipada, com estado, proveniência e incertezas.
- O próprio produto decide como apresentar a resposta e mantém sua lógica, dados e autoridade de negócio. A GX-IA-EX não ganha acesso direto ao banco nem autoridade para modificar o produto.
- Cada operação deve possuir ficha do consumidor, permissões, critérios de qualidade, tratamento de erros, limites e degradação sem IA.
- A indisponibilidade da inteligência não pode interromper as funções essenciais do produto.
- A implementação do adaptador exige análise e autorização específica para cada produto. A diretriz arquitetural não autoriza alterações de código, banco, infraestrutura, credenciais, fluxos ou produção de nenhum produto.

**Economia:** reutilizar a porta e o padrão de integração, construindo apenas o adaptador e as operações realmente necessárias em cada produto, é a direção preferencial de menor custo total. Não se deve antecipar integração nem construir conectores sem finalidade aprovada.

**ARKA EX:** permanece o primeiro produto de referência para estudo e validação controlada. Isso não o torna parte da GX-IA-EX nem autoriza sua alteração ou integração. Qualquer conexão real, inclusive em produção, depende de plano e autorização específica do fundador.

O contrato executável, os esquemas, a ficha concreta e o adaptador de cada produto permanecem artefatos da etapa de desenvolvimento autorizada; esta decisão consolida o princípio arquitetural, não declara implementação existente.
