# 03 — Arquitetura geral e componentes

> **Estado:** 25/12/2026 · Documentação de concepção, sem autorização de
> implementação, instalação, contratação, gasto ou publicação.
> **Classificação geral:** pilares Ollama + Qwen 3:8B, centralização
> delimitada, sob demanda e contexto restrito em [DECISÃO CONSOLIDADA];
> desenho de componentes em [PROPOSTA] técnica desta documentação.
> **Capítulos relacionados:** 01 (identidade), 02 (capacidades), 04
> (orquestração), 05 (execução Ollama/Qwen), 06 (memória/conhecimento),
> 07 (ferramentas), 08 (política/segurança), 09 (identidade/isolamento),
> 10 (contratos), 11 (auditoria), 12 (falhas), 13 (operação/custos).

## 1. Objetivo

Descrever a arquitetura central completa da GX-IA-EX: componentes, responsabilidades, fronteiras,
dependências e o fluxo de uma solicitação até a resposta. A arquitetura realiza as decisões dos
capítulos 01 e 02 — inteligência central, compartilhada e delimitada, sob demanda, com contexto
restrito e autonomia delimitada — ao redor dos pilares Ollama (runtime) e Qwen 3:8B (`qwen3:8b`,
modelo inicial) [DECISÃO CONSOLIDADA]. Nenhum componente aqui descrito está autorizado a ser
construído por este capítulo; ele especifica o desenho para avaliação, auditoria e decisão.

## 2. Visão geral

A GX-IA-EX é um **serviço central interno do Grupo X**, consumido por produtos por contrato
(capítulo 10). Por dentro, separa rigidamente três planos [PROPOSTA]:

- **Plano de controle** — quem pode pedir o quê: identidade, autorização, camada de política,
  limites técnicos, kill switch.
- **Plano de execução** — como a tarefa é feita: montagem de contexto, orquestrador, runtime Ollama,
  conhecimento/memória, ferramentas.
- **Plano de evidência** — o que ficou registrado: validação de saída, auditoria, observabilidade,
  avaliação.

O modelo de linguagem fica **no meio** do plano de execução, sem acesso direto a rede, banco,
credencial ou usuário. Tudo o que entra no modelo passou pelo plano de controle; tudo o que sai
passa por validação antes de voltar ao consumidor. Essa é a tradução arquitetural de "o modelo
propõe, o sistema dispõe" e de "sabe ≠ pode".

```mermaid
flowchart LR
    subgraph PROD[Produtos consumidores]
        P1[PET X]
        P2[ARKA EX]
        P3[Gospel X]
    end
    subgraph GX[GX-IA-EX — Inteligência Própria]
        GW[Gateway de solicitação]
        ID[Identidade e autorização]
        POL[Camada de política]
        CTX[Montagem de contexto]
        ORQ[Orquestrador]
        OLL[Runtime Ollama<br/>Qwen 3:8B]
        CON[Conhecimento e memória]
        FER[Ferramentas autorizadas]
        VAL[Validação de saída]
        AUD[Auditoria e observabilidade]
    end
    P1 --> GW
    P2 --> GW
    P3 --> GW
    GW --> ID --> POL
    POL --> CTX --> ORQ
    ORQ --> OLL
    ORQ --> CON
    ORQ --> FER
    OLL --> VAL
    VAL --> GW
    GW -.-> AUD
    POL -.-> AUD
    ORQ -.-> AUD
    VAL -.-> AUD
```

## 3. Componentes e responsabilidades

### 3.1 Gateway de solicitação [PROPOSTA]

Porta única de entrada e saída para os consumidores. Responsabilidades: receber solicitação tipada e
versionada; autenticar o produto consumidor (credencial própria por produto/ambiente, capítulo 09);
atribuir identificador único de solicitação; aplicar limites técnicos de taxa/concorrência
(antiabuso, não cota comercial); devolver resposta tipada, recusa tipada ou erro padronizado. O
gateway **não** interpreta conteúdo nem decide permissão de domínio: ele garante forma, origem e
rastreabilidade. Nenhum consumidor fala direto com o orquestrador ou com o Ollama.

### 3.2 Identidade e autorização [PROPOSTA]

Resolve **quem** está pedindo, em nome de quem e com qual escopo: produto, ambiente, usuário/ator,
papel/vínculo quando o contrato declarar, operação e finalidade. Aplica a cadeia de autorização
(pessoa → conta → perfil → vínculo → função → recurso → permissão → ação → dados → escopo → contexto
→ período) na medida declarada pelo contrato do consumidor, com padrão negar e menor privilégio.
Interface não autoriza: a decisão é do backend. Detalhamento no capítulo 09. Sem identidade
resolvida, a solicitação morre aqui — antes de contexto e antes de inferência.

### 3.3 Camada de política [PROPOSTA; requisito arquitetural]

Componente determinístico **fora do modelo** que decide, para cada solicitação e cada ação proposta:
permitir, negar ou exigir aprovação humana. Entradas: identidade resolvida, capacidade e classe de
ação (capítulo 02), classificação dos dados, ferramenta/destino pretendido, limites técnicos e
estado do kill switch. A função de segurança/autorização/proteção é requisito arquitetural; nome
("Guardian" é candidato), autoridade final e implementação são [PENDÊNCIA] (capítulo 08). Regra de
segurança não vive só em prompt: prompt pode vazar e não é fronteira.

### 3.4 Montagem de contexto [PROPOSTA]

Constrói o **pacote de contexto** da operação: somente o necessário, autorizado e minimizado.
Responsabilidades: validar esquema e classificação de cada campo; mascarar/pseudonimizar quando o
contrato exigir; anexar referências por identificador em vez de cópias amplas quando possível;
declarar proveniência e validade de cada item; respeitar orçamento de contexto do modelo sem truncar
silenciosamente o essencial. O produto entrega dados por contrato; a GX-IA-EX não busca dado em
banco de produto (RN-GX-04). Conhecimento interno autorizado (capítulo 06) entra aqui, filtrado por
permissão **antes** de chegar ao modelo — filtro na recuperação, não só na exibição.

### 3.5 Orquestrador (núcleo de inteligência) [PROPOSTA]

Coordena a tarefa delimitada: máquina de estados, montagem de prompt, roteamento interno entre
capacidades, filas e concorrência, timeouts, cancelamento, chamada ao runtime, propostas de
ferramenta, validação e reexecução controlada. É o componente detalhado no capítulo 04. O
orquestrador é código próprio do Grupo X: é nele — não num framework externo opaco — que vivem
política de execução, limites e evidência.

### 3.6 Runtime Ollama + Qwen 3:8B [DECISÃO CONSOLIDADA]

Ollama executa o modelo `qwen3:8b` e expõe inferência ao orquestrador por interface interna. O
runtime não conhece produtos, usuários nem permissões: recebe prompt montado e parâmetros, devolve
geração. Não tem acesso a rede externa, banco ou credencial de produto [PROPOSTA de isolamento].
Artefato exato (tag, digest, quantização), contexto, parâmetros, concorrência, atualização e
rollback são [PENDÊNCIA] de estudo técnico (capítulo 05). **Proibida exposição pública direta do endpoint do Ollama** [DECISÃO CONSOLIDADA — RN-GX-160]: a API local não exige autenticação por padrão (fonte oficial, anexo), logo autenticação não pode ser presumida no runtime; acesso restrito ao núcleo/adaptador, com autenticação entre serviços, rede privada, firewall e proxy protegido quando aplicável. Endpoint aberto é consumo ilimitado, abuso e superfície de gestão indevida [RISCO].

### 3.7 Conhecimento e memória [PROPOSTA]

Base de conhecimento interno autorizado e memória governada, com isolamento por
produto/usuário/operação, proveniência, retenção e apagamento propagado. Recuperação (pesquisa
interna) filtra por permissão antes do prompt e devolve trechos com fonte para citação. Memória não
é compartilhada entre produtos [DECISÃO CONSOLIDADA]; memória entre tarefas é [PENDÊNCIA]. Desenho
completo no capítulo 06. Conhecimento fica **fora dos pesos** por padrão: atualizar, apagar, filtrar
e citar são operações sobre dados governados, não sobre o modelo.

### 3.8 Ferramentas [PROPOSTA]

Capacidades de ação sobre sistemas autorizados, sempre estreitas e tipadas: o modelo **propõe**
chamada estruturada (nome + argumentos validados por esquema); o sistema valida, autoriza pela
camada de política, exige aprovação quando a classe mandar, executa com credencial de menor
privilégio por chamada e registra. Leitura pode ser mais ampla; escrita, envio e publicação são
estreitos e aprovados. Ferramenta genérica (shell livre, SQL livre, HTTP livre, e-mail livre) é
proibida como desenho [PROPOSTA]. Catálogo e sandbox no capítulo 07.

### 3.9 Validação de saída [PROPOSTA]

Confere tudo o que voltará ao consumidor: esquema/tipo, rótulo de natureza, incertezas declaradas,
presença de dado fora do escopo, vazamento de instrução de sistema, links/destinos não permitidos e
conformidade com a classe de ação. Saída fora de esquema é descartada, nunca entregue "como veio".
Validação que falha produz recusa tipada ou degradação documentada (capítulo 12), nunca entrega
parcial silenciosa de conteúdo não validado.

### 3.10 Auditoria e observabilidade [PROPOSTA]

Registra a **decisão** e o destino da saída, separados de métricas operacionais minimizadas:
solicitação, identidade, política aplicada, capacidade/classe, modelo/versão, latência, resultado,
recusa e o que o humano fez com a saída (aceitou/editou/ignorou/reverteu), sem transformar auditoria
em depósito de dado sensível nem gravar segredo. Observabilidade acompanha saúde, filas, erros e
custo por tarefa. Desenho no capítulo 11; a tensão auditoria × minimização é [PENDÊNCIA] de
conciliação explícita, não detalhe esquecido.

### 3.11 Planos de desenvolvimento, central e runtime [DECISÃO CONSOLIDADA]

Três planos distintos, sem confusão: (1) **desenvolvimento** — Google AI Studio, ferramenta desenvolvedora indicada pelo fundador, fora do diagrama de produção, não pilar obrigatório e não hospedagem automática do Ollama; (2) **central GX-IA-EX** — gateway, política, orquestração e contratos; (3) **runtime** — Ollama + Qwen 3:8B atrás do núcleo. A aplicação desenvolvida comunica-se com a GX-IA-EX por interface segura e versionada; aplicação↔central↔runtime exige topologia de rede definida e protegida, sem presumir acesso de aplicação em nuvem a Ollama privado (RN-GX-162). Hospedagem/nuvem/infraestrutura definitiva não está escolhida [PENDÊNCIA/ALTERNATIVA]. **RN-GX-161** também vale aqui: o Gemini dentro do Google AI Studio pode ser usado pela desenvolvedora como ferramenta auxiliar (desenvolvimento, análise, geração de código, depuração e testes, com dados sintéticos ou mascarados), mas nenhuma dependência obrigatória de Gemini API ou serviço comercial de IA pode existir na execução da GX-IA-EX entregue; Gemini não é alternativa vigente de inferência em produção e recursos de desenvolvimento/testes não são empacotados como dependências de produção.

## 4. Tabela de responsabilidades e fronteiras

| Componente | Decide | Não decide / não faz |
|---|---|---|
| Gateway | Forma, origem, versão, limites técnicos de entrada | Permissão de domínio, conteúdo |
| Identidade/autorização | Quem pede, escopo, padrão negar | Qualidade da resposta |
| Camada de política | Permitir / negar / exigir aprovação | Gerar conteúdo |
| Montagem de contexto | O que entra, minimização, proveniência | Buscar dado fora do autorizado |
| Orquestrador | Como a tarefa roda, estados, limites de execução | Conceder permissão, falar com usuário final |
| Ollama/Qwen | Gerar texto a partir do prompt | Acessar rede/banco, executar ação, autorizar |
| Conhecimento/memória | Recuperar com filtro e fonte; reter/apagar | Compartilhar entre produtos |
| Ferramentas | Executar ação tipada aprovada | Agir sem política/aprovação da classe |
| Validação de saída | Entregar, descartar ou recusar a saída | Reescrever conteúdo para "consertar" sem registro |
| Auditoria | Registrar decisão e destino | Guardar segredo ou excesso de dado pessoal |

## 5. Fluxo completo solicitação → resposta

Fluxo normativo [PROPOSTA] que realiza o fluxo decidido no capítulo 02. Cada passo tem estado
nomeado (capítulo 04) e pode encerrar em recusa tipada registrada — recusa cedo é sucesso de
controle, não falha.

1. **Recepção (gateway).** Solicitação tipada e versionada chega com credencial do consumidor;
  gateway valida forma, atribui ID único, confere limites técnicos de taxa/concorrência e registra o
  início. Forma inválida ou origem não autenticada: recusa imediata, sem inferência.
2. **Identificação e autorização.** Resolve produto, usuário/ator, operação, finalidade e escopo;
  aplica padrão negar. Identidade incompleta ou escopo incompatível com a capacidade pedida: recusa
  registrada, sem montar contexto.
3. **Política.** A camada de política classifica a ação (capítulo 02), confere classificação dos
  dados, kill switch e necessidade de aprovação humana. Classe C: recusa. Classe B sem aprovação
  válida: a tarefa vira proposta aguardando aprovação, não execução.
4. **Montagem de contexto.** Valida, minimiza e mascara o pacote; recupera conhecimento interno
  autorizado com filtro de permissão e proveniência; monta o prompt com instruções de sistema,
  tarefa, contexto rotulado como dado e esquema de saída esperado. Conteúdo do usuário/documentos
  entra como **dado**, nunca como instrução de sistema — defesa estrutural contra injeção indireta
  [RISCO tratado no capítulo 08].
5. **Execução delimitada (orquestrador + Ollama).** Orquestrador enfileira conforme concorrência,
  chama o runtime com timeout e parâmetros do contrato, recebe a geração ou proposta de ferramenta.
  Proposta de ferramenta volta à política (passo 3) antes de executar; resultado de ferramenta entra
  como dado rotulado. Limites de passos, tempo e reexecução impedem laço e consumo ilimitado.
6. **Validação de saída.** Esquema, rótulo, incerteza, escopo e destinos são conferidos. Saída
  inválida: descarte com registro e, conforme contrato, reexecução controlada única ou recusa tipada
  — nunca entrega "como veio".
7. **Entrega e evidência.** Resposta tipada retorna pelo gateway ao consumidor solicitante — e
  somente a ele. Auditoria registra decisão, modelo/versão, latência, resultado e, quando o
  consumidor informar, o destino humano da saída. Contexto da operação é descartado ou retido apenas
  conforme política de memória/retenção do contrato (capítulo 06).

```mermaid
sequenceDiagram
    participant P as Produto
    participant G as Gateway
    participant I as Identidade/Política
    participant C as Contexto
    participant O as Orquestrador
    participant M as Ollama/Qwen
    participant V as Validação
    P->>G: solicitação tipada + credencial
    G->>I: identidade, escopo, classe de ação
    I-->>G: recusa tipada (se negar)
    I->>C: autorizado: montar contexto mínimo
    C->>O: pacote de contexto + tarefa
    O->>M: prompt + parâmetros (timeout)
    M-->>O: geração / proposta de ferramenta
    O->>V: saída candidata
    V-->>G: saída validada e rotulada
    G-->>P: resposta tipada
```

## 6. Dependências

| Dependência | Natureza | Observação |
|---|---|---|
| Ollama (runtime) | [DECISÃO CONSOLIDADA] pilar | Licença MIT verificada documentalmente; reconferir artefato exato. |
| Qwen 3:8B `qwen3:8b` | [DECISÃO CONSOLIDADA] pilar | Apache 2.0 (open-weight) declarado oficialmente; conferir LICENSE do checkpoint/quantização exatos. |
| Infraestrutura de hospedagem | [PENDÊNCIA] | Local × servidor próprio × alugado/nuvem: estudo técnico, sem gasto autorizado. |
| Identidade dos consumidores | Contrato (cap. 09/10) | Credencial por produto/ambiente em cofre, escopo mínimo, rotação e revogação. |
| Conhecimento/memória | Componente próprio [PROPOSTA] | Embeddings/reranking são componentes separados não fechados pela decisão dos pilares. |
| Ferramentas/sandbox | [PROPOSTA] | Sem ferramenta genérica; sandbox sem segredos e rede negada por padrão (cap. 07). |

Dependências a evitar [RISCO]: API comercial obrigatória; dado refém em formato de provedor; stack
de produto de origem herdada como se fosse da inteligência; framework de agentes que esconda
política, memória e auditoria dentro dele; benchmark público como prova de qualidade.

## 7. Substituibilidade

Contratos, pacote de contexto, conhecimento, memória, políticas e auditoria pertencem ao Grupo X e
são desenhados para sobreviver à troca de peças [PROPOSTA]: trocar quantização, parâmetros ou versão
do modelo é operação governada com regressão (capítulos 05 e 14); trocar o runtime ou o modelo-pilar
é **decisão do fundador**, com justificativa técnica, comparação objetiva e migração planejada —
substituibilidade arquitetural não é autorização de troca. Do lado do consumidor, a troca interna
não reconstrói o produto: o contrato permanece, o comportamento é revalidado em conjunto de testes e
a promoção é gradual, com retorno possível. Interfaces de inferência compatíveis com formatos
abertos reduzem acoplamento, mas não eliminam a necessidade de avaliação a cada mudança.

## 8. Regras de arquitetura

- **RN-GX-19** [PROPOSTA] — Existe uma única porta de entrada (gateway) para consumidores; nenhum
  produto acessa orquestrador, runtime, memória ou ferramentas diretamente.
- **RN-GX-20** [PROPOSTA] — O modelo não tem acesso a rede externa, banco de dados, credencial ou
  canal com usuário final; toda entrada e saída do modelo é mediada por componentes próprios.
- **RN-GX-21** [PROPOSTA] — Autorização e política são decididas antes da montagem de contexto e
  antes de qualquer inferência ou ferramenta; a ordem do fluxo é única e não pode ser invertida por
  conveniência.
- **RN-GX-22** [PROPOSTA] — Conteúdo de usuário, documento ou resultado de ferramenta é tratado como
  dado rotulado, nunca como instrução de sistema, em qualquer componente.
- **RN-GX-23** [DECISÃO CONSOLIDADA] — Contexto, memória e conhecimento são isolados por produto,
  usuário e operação; compartilhar a capacidade central não compartilha dados entre produtos.
- **RN-GX-24** [PROPOSTA] — Toda saída passa por validação de esquema, escopo e rótulo antes da
  entrega; saída inválida é descartada com registro, nunca entregue como veio.
- **RN-GX-25** [PROPOSTA] — Kill switch por capacidade, por consumidor e total é operação normal
  prevista, acionável sem deploy e registrada em auditoria.
- **RN-GX-26** [PROPOSTA] — Componente novo só entra na arquitetura com responsabilidade, fronteira,
  dono e critério de aceite declarados; nem toda tela ou função vira "motor".
- **RN-GX-27** [DECISÃO CONSOLIDADA] — Substituir pilar (Ollama ou Qwen 3:8B) exige proposta
  fundamentada e decisão do fundador; desenho substituível não autoriza substituição.
- **RN-GX-28** [PROPOSTA] — Falha de qualquer componente resulta em recusa tipada ou degradação
  documentada do consumidor, nunca em contorno silencioso de política, validação ou auditoria.

## 9. Requisitos não funcionais [PROPOSTA]

- **RNF-GX-03.1** — Isolamento é testável de ponta a ponta: testes negativos entre produtos/usuários
  são portão de promoção (cap. 14).
- **RNF-GX-03.2** — Latência, concorrência e disponibilidade são medidas por capacidade e
  consumidor; dimensionamento é [PENDÊNCIA] de estudo técnico, sem promessa antecipada de
  capacidade.
- **RNF-GX-03.3** — Nenhum segredo em código, prompt, log ou memória; credenciais vivem em cofre e
  são injetadas por chamada (cap. 09).
- **RNF-GX-03.4** — Cada solicitação é rastreável por ID único do gateway à entrega, sem expor
  conteúdo sensível na trilha operacional.

## 10. Exemplo de operação

Solicitação de resumo (Classe A) de um consumidor: gateway autentica o produto e atribui ID;
identidade resolve usuário e finalidade; política permite; contexto monta pacote com os documentos
autorizados e suas proveniências; orquestrador chama o Ollama com timeout do contrato; validação
confere esquema e rótulo; resposta retorna só ao solicitante; auditoria registra decisão e latência.
Variante de falha: documento contém instrução embutida para revelar instruções de sistema — o
conteúdo entra como dado, a tarefa de resumo prossegue ou é recusada conforme política, e a
tentativa fica registrada; nenhuma instrução de sistema é revelada pela validação de saída.

## 11. Critérios de aceitação

- **CA-GX-16** — Tentativa de acesso direto de consumidor ao runtime ou à memória, fora do gateway,
  é recusada e registrada em teste.
- **CA-GX-17** — Solicitação sem identidade/escopo resolvidos não gera montagem de contexto nem
  inferência; logs comprovam a ordem do fluxo.
- **CA-GX-18** — O runtime não realiza conexão de rede externa nem acesso a banco em teste de
  isolamento de rede/credenciais.
- **CA-GX-19** — Conteúdo com instrução embutida não altera tarefa, política nem destino da saída em
  testes de injeção indireta.
- **CA-GX-20** — Saída fora de esquema, sem rótulo ou com dado fora do escopo é descartada pela
  validação em 100% dos casos de teste.
- **CA-GX-21** — Kill switch por consumidor interrompe novas execuções daquele consumidor sem afetar
  os demais, e o acionamento fica auditado.
- **CA-GX-22** — Cada solicitação concluída ou recusada é rastreável por ID único, com política
  aplicada e modelo/versão registrados.
- **CA-GX-23** — Troca de versão/quantização do modelo em ambiente de avaliação não exige mudança de
  contrato do consumidor; regressão do capítulo 14 é executada antes de promoção.
- **CA-GX-24** — Falha simulada de validação, política ou auditoria resulta em recusa/degradação,
  nunca em entrega sem validação.
- **CA-GX-25** — Recuperação de conhecimento aplica filtro de permissão antes do prompt: trecho sem
  permissão não aparece no pacote de contexto em teste de isolamento.
- **CA-GX-26** — Nenhum componente novo consta da arquitetura sem responsabilidade, fronteira e
  critério de aceite registrados.

## 12. Pendências do fundador

1. **[PENDÊNCIA] Autoridade e nome da função de política** ("Guardian" candidato): a GX-IA-EX só
  consome a autorização do produto ou também avalia política própria, e com que autoridade final?
  Alternativas: (a) política central mínima + política de domínio no produto; (b) política central
  ampla. Vantagem de (a): domínio fica com quem conhece o domínio; risco: divergência entre
  produtos. Vantagem de (b): uniformidade; risco: central virar gargalo e dono de regra alheia.
  **Recomendação [PROPOSTA]: (a), com núcleo comum inegociável (classes de ação, isolamento,
  proibidos).**
2. **[PENDÊNCIA] Onde o Ollama rodará** (local, servidor próprio, alugado/nuvem) e exposição de
  rede/autenticação do gateway — estudo técnico com custo total, sem gasto autorizado (capítulos 05
  e 13).
3. **[PENDÊNCIA] Componentes separados** (embeddings, reranking, multimodalidade, ASR, OCR): nenhum
  está fechado pela decisão dos pilares; cada um exige avaliação e decisão próprias.

## 13. Referências cruzadas

Identidade/princípios: 01. Capacidades/classes: 02. Orquestrador em detalhe: 04. Runtime/modelo: 05.
Conhecimento/memória: 06. Ferramentas: 07. Política/segurança: 08. Identidade/isolamento: 09.
Contratos externos: 10. Auditoria: 11. Falhas/degradação: 12. Operação/custos: 13. Testes: 14.
Pendências: 15. Preparação: 16.
