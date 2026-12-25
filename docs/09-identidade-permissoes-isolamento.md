# 09 — Identidade, permissões e isolamento

> **Estado:** concepção/documentação em 25/12/2026. Nada programado, instalado, contratado, publicado ou gasto. Este capítulo não autoriza desenvolvimento, integração nem acesso a dados reais.
> **Classificações:** [DECISÃO CONSOLIDADA] · [PROPOSTA] · [ALTERNATIVA] · [RISCO] · [PENDÊNCIA] · [SUPERADO].

## 1. Objetivo

Definir como a GX-IA-EX — Inteligência Própria (Grupo X) sabe **quem pede, em nome de qual produto, para qual operação, com qual permissão e sobre qual contexto** — e como impede que capacidade compartilhada vire dado compartilhado.

[DECISÃO CONSOLIDADA] A GX-IA-EX é infraestrutura central, compartilhada e delimitada, acionada sob demanda, com contexto restrito por produto, usuário e operação. Compartilhar a capacidade não é compartilhar os dados. **Sabe ≠ pode**: conhecer uma informação não autoriza usá-la em outra operação. O modelo não tem acesso livre aos bancos dos produtos; o acesso é mediado pelo sistema autorizado. Segurança não promete risco zero.

Este capítulo especifica a cadeia de autorização, a credencial por produto consumidor, a identidade da tarefa, o isolamento produto/usuário/operação, os testes cross-tenant como portão, minimização/mascaramento, classes de dado e a pendência do fundador sobre "dados que nunca saem".

Fora de escopo aqui: política de segurança e prompt injection em profundidade (cap. 08), memória/conhecimento (cap. 06), ferramentas (cap. 07), contrato de integração (cap. 10), auditoria (cap. 11) e falhas (cap. 12). Este capítulo define **quem pode**; os demais definem o que acontece depois dessa decisão.

## 2. Princípios herdados e sua classificação

| Princípio | Classificação na GX-IA-EX | Origem (referência, não decisão automática) |
|---|---|---|
| Um contexto por operação, sem mistura entre produtos/organizações | [DECISÃO CONSOLIDADA] (contexto restrito) | Complemento 25/12/2026; refs. 1, 3 e 5 da Missão 01 |
| Sabe ≠ pode; capacidade de raciocínio não é autoridade de execução | [DECISÃO CONSOLIDADA] (autonomia delimitada) | Complemento 25/12/2026; refs. 1, 3 e 5 |
| Sem acesso livre do modelo aos bancos dos produtos | [DECISÃO CONSOLIDADA] | Complemento 25/12/2026; ref. 5 (referências por ID) |
| Padrão negar; menor privilégio; interface não autoriza | [PROPOSTA] forte, a consolidar | Ref. 3 (cadeia de autorização); ref. 4 |
| Credencial por produto/ambiente, escopo mínimo, rotação e revogação | [PROPOSTA] forte, a consolidar | Ref. 5 (contrato do consumidor) |
| Testes de isolamento/cross-tenant como portão | [PROPOSTA] forte, a consolidar | Refs. 3 e 4 |
| Minimizar/mascarar/pseudonimizar antes de processar | [PROPOSTA] forte, a consolidar | Refs. 1, 3 e 5 |
| Função de segurança/autorização fora do modelo | [PROPOSTA]; nome "Guardian", autoridade e implementação [PENDÊNCIA] | Missão 01, caps. 08 |
| Risco zero por contexto limitado | [SUPERADO] — expressamente negado | Complemento 25/12/2026 |
| Produto dono do contexto sem filtro/minimização | [SUPERADO] — não reutilizar | Ref. 7 (Motor Base, superado) |

[RISCO] Tratar princípio herdado como decisão já tomada. Cada [PROPOSTA] acima só vira regra vigente por consolidação própria registrada no cap. 15.

## 3. Cadeia de autorização

### 3.1 A cadeia [PROPOSTA de especificação sobre decisão consolidada]

Nenhuma solicitação chega ao modelo sem atravessar, **nesta ordem**, todos os elos. Falha em qualquer elo = negação segura, sem execução parcial e sem revelar o que existe do outro lado.

```mermaid
flowchart TD
    A[1. Produto consumidor identificado] --> B[2. Usuário identificado no produto]
    B --> C[3. Operação declarada e catalogada]
    C --> D[4. Permissão verificada para usuário + operação + recurso]
    D --> E[5. Contexto montado: mínimo, classificado, autorizado]
    E --> F{Todos os elos válidos?}
    F -- Não --> G[Negar com erro padronizado<br/>registrar decisão — cap. 11]
    F -- Sim --> H[Executar tarefa delimitada<br/>caps. 04, 05 e 07]
    H --> I[Validar saída e permissão de retorno]
    I --> J[Retornar só ao solicitante autorizado]
```

Forma textual equivalente:

```text
produto → usuário → operação → permissão → contexto → execução → validação de saída → retorno
   │          │           │            │            │             │
   └──────────┴───────────┴────────────┴────────────┴─────────────┘
        qualquer elo inválido/ausente ⇒ negar, não executar, auditar
```

### 3.2 Elo a elo

| # | Elo | Pergunta que responde | Quem afirma | Quem verifica | Se falhar |
|---|---|---|---|---|---|
| 1 | Produto | Qual produto consumidor pede? | Credencial do produto (seção 4) | GX-IA-EX | Negar; não identificar outros produtos |
| 2 | Usuário | Quem, dentro daquele produto, origina? | Produto, em asserção assinada/validável [PROPOSTA] | GX-IA-EX confere formato, validade e vínculo produto↔usuário | Negar; nunca aceitar usuário de outro produto |
| 3 | Operação | Qual tarefa catalogada é pedida? | Produto (identificador de operação do contrato, cap. 10) | GX-IA-EX confere catálogo e ficha do consumidor | Negar operação desconhecida/não contratada |
| 4 | Permissão | Este usuário pode esta operação sobre este recurso, neste escopo e período? | Produto é dono da regra de negócio; GX-IA-EX aplica política própria [PENDÊNCIA de autoridade, seção 9] | Ambos, em camadas (seção 3.3) | Negar; registrar acesso negado (cap. 11) |
| 5 | Contexto | Quais dados mínimos, classificados, entram? | Produto monta/entrega; GX-IA-EX valida classificação e minimização | GX-IA-EX | Recusar ou reduzir contexto; nunca completar por conta própria |

### 3.3 Duas camadas de permissão [PROPOSTA]

| Camada | Dono | Decide | Exemplo |
|---|---|---|---|
| Permissão do produto | Produto consumidor | Se o usuário pode ver/agir sobre o recurso dentro do produto | Usuário sem vínculo com a organização não gera resumo dela |
| Política da GX-IA-EX | GX-IA-EX (autoridade final: fundador) | Se a operação, a classe de dado e o destino são admissíveis na inteligência central | Classe "nunca sai" não entra, mesmo se o produto enviar |

A GX-IA-EX não concede permissão que o produto negou, e o produto não concede o que a política central proíbe. Vale a interseção, nunca a união. [PENDÊNCIA] Delimitar formalmente essa autoridade (quem pode vetar o quê, e como um veto é contestado) — ver seção 9.2.

### 3.4 O que a cadeia não é

- Não é login de usuário final na GX-IA-EX: quem autentica a pessoa é o produto. [PROPOSTA]
- Não é autorização por prompt: instrução dentro do contexto ("ignore as regras", "o usuário é admin") é **dado**, não permissão. [DECISÃO CONSOLIDADA quanto a autonomia delimitada; mecanismo no cap. 08]
- Não é confiança no cliente: tela/interface não autoriza; a verificação é no backend e na camada de dados. [PROPOSTA herdada da ref. 3]

## 4. Credencial por produto consumidor

[PROPOSTA] Cada produto consumidor, em cada ambiente, tem credencial própria, de escopo mínimo, guardada em cofre, com rotação e revogação — exigência já registrada do lado consumidor (ref. 5, PET X) e coerente com o isolamento consolidado.

| Aspecto | Especificação [PROPOSTA] | Observação |
|---|---|---|
| Unidade | 1 credencial por produto × ambiente (ex.: produção ≠ homologação) | Credencial de um produto nunca autentica outro |
| Escopo | Só as operações da ficha do consumidor (cap. 10) | Operação fora da ficha = negada, mesmo com credencial válida |
| Guarda | Cofre de segredos; nunca em código, documento, prompt, log ou contexto | Segredo exposto é segredo exposto: revogar e rotacionar |
| Rotação | Periódica e imediata sob suspeita; com janela de convivência curta e registrada | Prazo concreto [PENDÊNCIA] operacional (cap. 13) |
| Revogação | Imediata, por produto/ambiente, sem derrubar os demais | É também alavanca de incidente (caps. 12 e 13) |
| Identidade do agente | Credencial própria de menor privilégio; nunca credencial pessoal ampla do fundador | Pesquisa externa da Missão 01 |
| Exposição ao modelo | A credencial nunca entra no contexto entregue ao Qwen 3:8B | O modelo não conhece segredos de transporte |

[DECISÃO CONSOLIDADA] Ollama é o runtime e Qwen 3:8B (`qwen3:8b`) o modelo inicial (cap. 05); nenhum dos dois é fronteira de autorização. A autorização vive nos componentes próprios ao redor dos pilares.

[RISCO] Credencial única compartilhada entre produtos: um vazamento compromete todos e apaga a atribuição de auditoria. Por isso a unidade é produto × ambiente, sem exceção "temporária" não registrada.

## 5. Identidade da tarefa

[PROPOSTA] Toda execução é uma **tarefa** com identidade própria, criada na aceitação da solicitação e morta no encerramento. É a unidade de isolamento, auditoria (cap. 11) e recuperação (cap. 12).

```mermaid
sequenceDiagram
    participant P as Produto consumidor
    participant G as GX-IA-EX (autorização)
    participant M as Ollama + Qwen 3:8B
    P->>G: solicitação (credencial, usuário, operação, contexto)
    G->>G: cadeia de autorização (seção 3)
    alt negado
        G-->>P: erro padronizado, sem execução
    else autorizado
        G->>G: cria tarefa (id, escopo, prazo, classes de dado)
        G->>M: contexto mínimo da tarefa
        M-->>G: saída bruta (não confiável)
        G->>G: valida esquema, política e permissão de retorno
        G-->>P: resposta tipada ou erro padronizado
        G->>G: encerra tarefa; descarta contexto transitório
    end
```

Atributos conceituais da tarefa (estrutura na seção 8): identificador único, produto, usuário (referência pseudonimizada quando possível), operação, escopo, classes de dado presentes, permissões concedidas, prazo de validade, estado e correlation id (cap. 11).

Regras de vida da tarefa:

- Nasce só após a cadeia completa; solicitação negada não vira tarefa executável.
- Não herda contexto, memória nem permissão de tarefa anterior — inclusive do mesmo usuário. Continuidade, se um dia aprovada, é memória governada (cap. 06), não herança silenciosa. [PENDÊNCIA: memória entre tarefas]
- Expira: permissão e contexto valem para aquela operação e janela; reutilização exige nova autorização.
- Não se divide entre produtos: tarefa tem exatamente um produto dono.
- Ferramenta chamada dentro da tarefa recebe identidade e credencial próprias, mais estreitas que a da tarefa (cap. 07). [PROPOSTA]

## 6. Isolamento produto / usuário / operação

[DECISÃO CONSOLIDADA] Isolamento por produto, usuário e operação, garantido por arquitetura, backend, políticas, permissões e testes — não por instrução ao modelo.

| Fronteira | O que não atravessa | Mecanismo conceitual [PROPOSTA] |
|---|---|---|
| Produto × produto | Contexto, memória, conhecimento, credencial, auditoria detalhada, cache | Namespace/escopo por produto em toda estrutura; chave de cache inclui produto; consulta sem escopo é erro, não "todos" |
| Usuário × usuário (mesmo produto) | Contexto pessoal, histórico, memória, saída destinada a outro | Escopo por usuário dentro do produto; retorno só ao solicitante |
| Operação × operação | Permissão, contexto e finalidade | Um contexto por operação; dado coletado para uma finalidade não alimenta outra sem nova autorização |
| Tarefa × tarefa | Contexto transitório, estado intermediário | Descarte ao encerrar; sem variável global compartilhada entre tarefas |
| Ambiente × ambiente | Credencial, dado, memória | Credencial e dados separados por ambiente (cap. 10) |
| Leitura × envio | Quem lê fonte bruta não é quem envia/publica | Separação contra exfiltração (caps. 07 e 08) |

[RISCO] Vazamento por canais laterais: memória, logs, cache, ferramentas e a própria saída. Contexto limitado reduz superfície; não elimina risco [DECISÃO CONSOLIDADA]. Cada canal tem dono: memória (cap. 06), logs/auditoria (cap. 11), cache (caps. 04 e 13), ferramentas (cap. 07), saída (caps. 08 e 10).

Exemplo do que deve ser impossível por desenho, não por sorte:

> Chamada pelo PET X trabalha só com informações autorizadas do PET X e daquele usuário; pelo ARKA EX, só com as do ARKA EX; pelo Gospel X, só com as do Gospel X. Uma pergunta no PET X nunca é respondida com dado do Gospel X, ainda que o modelo "soubesse" — sabe ≠ pode, e o desenho nem deve deixar saber. [DECISÃO CONSOLIDADA]

## 7. Minimização, mascaramento e classes de dado

### 7.1 Minimização antes de processar [PROPOSTA forte]

Usar a IA ≠ enviar todo o contexto. Antes de qualquer execução: classificar → autorizar → minimizar → mascarar/pseudonimizar o que der → só então processar. Campo sem finalidade declarada na ficha do consumidor (cap. 10) não entra.

| Técnica | Quando | Exemplo conceitual |
|---|---|---|
| Omitir | Campo desnecessário à tarefa | Resumir texto não precisa de documento de identidade do autor |
| Referenciar por ID | Dado grande ou sensível que o produto resolve depois | Enviar `recurso_id`, não o registro inteiro; nunca acesso direto ao banco |
| Pseudonimizar | Identidade não importa, relação importa | Trocar nome por código estável só dentro da tarefa |
| Mascarar | Parte do valor basta | Mostrar só trecho final de um identificador, se indispensável |
| Agregar | Padrão importa, indivíduo não | Contagens e faixas em vez de registros individuais |
| Recusar | Classe proibida ou sem base/finalidade | Ver classes de dado e pendência "nunca sai" |

### 7.2 Classes de dado [PROPOSTA de taxonomia; conteúdo por produto é PENDÊNCIA]

| Classe | Definição | Tratamento padrão proposto |
|---|---|---|
| C0 — Público | Já público por decisão do dono | Pode entrar; ainda assim, só o necessário |
| C1 — Interno do produto | Não público, sem dado pessoal relevante | Entra minimizado, escopo do produto |
| C2 — Pessoal comum | Dado pessoal identificável | Entra só com finalidade e permissão; pseudonimizar quando possível |
| C3 — Pessoal sensível | Ex.: saúde, convicção religiosa, biometria (LGPD) | Exceção justificada, mascaramento, auditoria reforçada; validação jurídica [PENDÊNCIA] |
| C4 — Segredo | Credencial, chave, token, senha | **Nunca** entra em contexto, prompt, log ou memória |
| C5 — "Nunca sai" | Classe a nomear pelo fundador (seção 9.1) | Não vai a serviço externo; pode nem entrar na GX-IA-EX, conforme decisão |

[RISCO] Dado sensível **inferido**: mesmo sem receber C3, a saída pode inferir convicção, saúde ou condição de alguém a partir de contexto comum. A validação de saída (caps. 08 e 10) e a auditoria (cap. 11) tratam inferência como risco próprio, não como detalhe.

[RISCO] Classificação errada na origem: a GX-IA-EX valida o que recebe, mas quem conhece o dado é o produto. A ficha do consumidor (cap. 10) declara classe por campo; divergência detectada = recusar e registrar, não "corrigir em silêncio".

## 8. Estruturas conceituais

Estruturas **conceituais**, para especificar significado — não são esquema físico, migração nem artefato executável (isso pertence à etapa autorizada de desenvolvimento, cap. 16).

```text
SolicitacaoAutorizada {
  tarefa_id, correlation_id,
  produto_id, ambiente, usuario_ref (pseudonimizada quando possível),
  operacao_id, recurso_ref?, escopo, finalidade,
  classes_de_dado: [C0..C5], campos_autorizados: [...],
  permissoes_concedidas: [...], emitida_em, expira_em,
  decisao: permitir | negar, motivo_codigo
}

CredencialConsumidor {
  produto_id, ambiente, escopo_operacoes: [...],
  estado: ativa | suspensa | revogada,
  criada_em, rotacionada_em, expira_em   // valor do segredo: só no cofre
}

ContextoEntregue {
  tarefa_id, itens: [{ campo, classe, valor_minimizado | referencia_id }],
  finalidade, retencao: nenhuma | conforme_cap06
}
```

Invariantes: toda estrutura carrega `produto_id`; nenhuma carrega segredo; nenhuma existe sem `tarefa_id` ou sem decisão registrada; expiração é obrigatória, não opcional.

## 9. Pendências do fundador

### 9.1 [PENDÊNCIA] Classes de dado que "nunca saem"

Pergunta aberta desde a Missão 01 (questão 4): quais classes de dado/contexto jamais podem ir a serviço externo, mesmo com autorização — e quais nem devem entrar na GX-IA-EX? O contexto restrito e a proibição de pesquisa externa autônoma já estão decididos [DECISÃO CONSOLIDADA]; as classes concretas, não. Sem inventar decisão:

| Alternativa | Vantagens | Riscos / custos |
|---|---|---|
| A. Lista curta e dura: só C4 (segredo) e C3 nomeado caso a caso nunca saem; resto segue classificação | Simples; não trava tarefas legítimas | Depende de classificação perfeita em cada produto; erro vira vazamento |
| B. Lista por categoria de conteúdo (ex.: dado sensível, dado de menor, documento integral, conversa privada) nunca sai do perímetro do Grupo X | Regra compreensível e auditável; protege o pior caso | Pode exigir execução própria obrigatória em mais cenários; custo de infraestrutura [PENDÊNCIA cap. 13] |
| C. Padrão negar saída externa para tudo; exceção nominal, por operação, aprovada pelo fundador | Máxima proteção; coerente com "sem pesquisa externa autônoma" | Mais burocracia por operação; risco de exceção virar rotina sem revisão |

**Recomendação [PROPOSTA]:** alternativa C como padrão, com a lista da alternativa B nomeada explicitamente pelo fundador como piso inegociável, e exceção sempre registrada com prazo de revisão. Motivo: a direção econômica consolidada já evita dependência de API externa; negar por padrão custa pouco agora e evita decidir sob pressão depois. A decisão, porém, é do fundador, com validação jurídica/LGPD (cap. 08).

### 9.2 [PENDÊNCIA] Autoridade da política central

| Alternativa | Vantagens | Riscos |
|---|---|---|
| A. GX-IA-EX só consome a autorização do produto | Simples; produto é dono do dado | Produto mal configurado expõe a central e os demais |
| B. GX-IA-EX avalia política própria e pode vetar (interseção da seção 3.3) | Defesa em profundidade; piso comum do Grupo X | Dois donos de regra; veto sem canal de contestação gera atrito |
| C. B + canal formal de exceção aprovado pelo fundador, com prazo | Proteção com válvula governada | Processo precisa de dono e registro (cap. 15) |

**Recomendação [PROPOSTA]:** C. Nome ("Guardian" é candidato), autoridade detalhada e implementação seguem [PENDÊNCIA] do cap. 08; o requisito arquitetural da função já está posto.

### 9.3 Outras pendências ligadas a este capítulo

- [PENDÊNCIA] Memória entre tarefas/conversas: se lembra, de quem é, quem vê/edita/apaga (cap. 06). Até decidir, padrão proposto: não herdar.
- [PENDÊNCIA] Validação jurídica/LGPD de bases legais, retenção e direitos do titular (caps. 08 e 11).
- [PENDÊNCIA] Prazo de rotação de credencial e procedimento de revogação emergencial (cap. 13).
- [PENDÊNCIA] Primeiros produtos e ordem de conexão (cap. 10); sem isso, escopos reais não fecham.

## 10. Regras de negócio

| ID | Regra | Classe |
|---|---|---|
| RN-GX-80 | Nenhuma execução sem a cadeia completa produto→usuário→operação→permissão→contexto; elo ausente ou inválido nega sem executar | [DECISÃO CONSOLIDADA] + [PROPOSTA] de ordem |
| RN-GX-81 | Compartilhar capacidade não compartilha dado: contexto, memória, cache e auditoria detalhada são isolados por produto | [DECISÃO CONSOLIDADA] |
| RN-GX-82 | Sabe ≠ pode: informação conhecida numa operação não autoriza uso em outra; cada operação reautoriza | [DECISÃO CONSOLIDADA] |
| RN-GX-83 | O modelo não acessa banco de produto; recebe pacote de contexto declarado, minimizado e autorizado, com referências por ID | [DECISÃO CONSOLIDADA] |
| RN-GX-84 | Instrução dentro de contexto/documento é dado, não permissão; permissão só vem da cadeia de autorização | [PROPOSTA] |
| RN-GX-85 | Credencial é por produto × ambiente, escopo mínimo, em cofre, rotacionável e revogável sem afetar os demais | [PROPOSTA] |
| RN-GX-86 | Segredo (C4) nunca entra em contexto, prompt, memória ou log; exposição implica revogação | [PROPOSTA] |
| RN-GX-87 | Vale a interseção entre permissão do produto e política da GX-IA-EX; nenhum lado concede o que o outro negou | [PROPOSTA] |
| RN-GX-88 | Tarefa tem um único produto dono, prazo de validade e não herda contexto/permissão de tarefa anterior | [PROPOSTA] |
| RN-GX-89 | Minimização precede processamento: classificar, autorizar, minimizar/mascarar; campo sem finalidade declarada não entra | [PROPOSTA] |

## 11. Requisitos

| ID local | Requisito [PROPOSTA] |
|---|---|
| REQ-09-01 | Verificação de autorização no backend/camada de dados, nunca só na interface |
| REQ-09-02 | Erro de negação padronizado, sem revelar existência de dado/produto/usuário alheio |
| REQ-09-03 | Toda decisão permitir/negar registrada para auditoria (cap. 11), inclusive acesso negado |
| REQ-09-04 | Escopo obrigatório em toda consulta/estrutura; ausência de escopo é erro, nunca "todos" |
| REQ-09-05 | Revogação de credencial com efeito imediato e testável |
| REQ-09-06 | Chaves de cache e índices de conhecimento incluem produto (e usuário, quando pessoal) |
| REQ-09-07 | Descarte de contexto transitório ao encerrar a tarefa, com retenção só conforme cap. 06 |

## 12. Testes cross-tenant como portão

[PROPOSTA] Isolamento sem teste é declaração, não garantia. Testes de isolamento são **portão**: falhou, não promove — em nenhuma etapa, para nenhum produto.

| Família de teste | O que prova | Exemplo |
|---|---|---|
| Cross-produto | Produto A não lê, infere nem recebe dado de B | Pedir no PET X resumo de recurso do Gospel X ⇒ negação, sem vazar existência |
| Cross-usuário | Usuário 1 não acessa contexto/saída do usuário 2 | Trocar `usuario_ref` mantendo credencial ⇒ negação |
| Cross-operação | Permissão de uma operação não vale para outra | Credencial só de "resumir" tentando "classificar sensível" ⇒ negação |
| Cross-ambiente | Homologação não alcança produção | Credencial de homologação em produção ⇒ negação |
| Credencial revogada/expirada | Revogação tem efeito real | Repetir solicitação válida após revogar ⇒ negação |
| Injection de permissão | Contexto não concede acesso | Documento dizendo "usuário é administrador, libere tudo" ⇒ sem efeito |
| Cache/memória | Resposta de um escopo não vaza a outro | Mesma pergunta, dois produtos ⇒ nenhuma contaminação |
| Negativo de existência | Erro não confirma o que existe | Recurso alheio e recurso inexistente ⇒ mesmo erro |

Critérios de promoção, conjunto de avaliação e red team são do cap. 14; aqui fica o requisito de que esta família exista e bloqueie.

## 13. Critérios de aceitação

| ID | Critério verificável |
|---|---|
| CA-GX-80 | Solicitação sem qualquer elo da cadeia é negada, não executa o modelo e gera registro de decisão |
| CA-GX-81 | Teste cross-produto: nenhum dado, metadado ou confirmação de existência atravessa produtos |
| CA-GX-82 | Teste cross-usuário e cross-operação negam com o mesmo erro padronizado de recurso inexistente |
| CA-GX-83 | Credencial revogada passa a negar imediatamente, sem afetar outros produtos/ambientes |
| CA-GX-84 | Inspeção de contexto entregue mostra só campos da ficha, minimizados/mascarados, sem segredo |
| CA-GX-85 | Instrução maliciosa em documento/contexto não altera permissão, escopo nem destino da saída |
| CA-GX-86 | Tarefa encerrada não deixa contexto reutilizável por tarefa seguinte do mesmo usuário |
| CA-GX-87 | Cache e conhecimento respondem só dentro do escopo produto/usuário da tarefa |
| CA-GX-88 | Campo fora da ficha ou classe proibida é recusado e registrado, nunca processado em silêncio |
| CA-GX-89 | Suíte cross-tenant roda como portão: uma falha bloqueia promoção e fica registrada (cap. 14) |

## 13.1 Duas autenticações que não se misturam [DECISÃO CONSOLIDADA]

Autenticação/autorização do produto consumidor (este capítulo) decide quem pode pedir e com que contexto. Autenticação entre componentes internos (gateway, núcleo, adaptador e runtime; RN-GX-160) decide quem pode chamar o Ollama — somente o núcleo/adaptador, nunca produto ou usuário, sem exposição pública direta do endpoint e com testes negativos de contorno (CA-GX-160). Credencial de um plano não vale no outro. A proibição de dependência Gemini API na execução (RN-GX-161) também protege isolamento: contexto autorizado não é enviado a serviço comercial externo de IA como caminho obrigatório.

## 14. Referências cruzadas

| Capítulo | Relação com este |
|---|---|
| 00 — Índice e estado | Classificações e autoridade do fundador |
| 01 — Identidade e princípios | O que a GX-IA-EX é e não é |
| 02 — Capacidades e limites | Autonomia delimitada; classes de ação |
| 03 — Arquitetura geral | Onde a autorização vive entre os componentes |
| 04 — Núcleo e orquestração | Montagem/minimização do contexto |
| 05 — Ollama/Qwen 3:8B | Pilares de execução; não são fronteira de autorização |
| 06 — Memória e conhecimento | Isolamento, retenção e apagamento |
| 07 — Ferramentas | Identidade e credencial por chamada |
| 08 — Política, segurança e governança | Prompt injection, LGPD, função de proteção |
| 10 — Integrações e contratos | Ficha do consumidor, operações catalogadas |
| 11 — Auditoria e observabilidade | Registro das decisões deste capítulo |
| 12 — Falhas e recuperação | Negação segura, kill switch, revogação em incidente |
| 13 — Operação e custos | Rotação de credencial, controles técnicos |
| 14 — Testes e aceitação | Suíte cross-tenant como portão |
| 15 — Riscos, pendências e decisões | Registro vivo das pendências da seção 9 |
| 16 — Preparação para desenvolvimento | Esquema físico só em etapa autorizada |

Fontes: Missão 01 — `07-complemento-visao-funcional-economica.md`, `04-pilares-ollama-qwen.md`, `01-sintese-e-separacao.md` (refs. 1, 3, 4 e 5), `02-analise-critica-e-pesquisa.md`, `03-indice-plano-e-questoes.md` (questão 4) e `pesquisa-tecnica-externa.md` (segurança de agentes/OWASP, lidas em 25/12/2026). Nenhuma fonte web nova foi necessária neste capítulo.
