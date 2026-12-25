# 13 — Operação, manutenção e custos

> **Estado em 25/12/2026:** concepção/documentação. Nada programado, instalado, > baixado, contratado,
integrado, publicado ou gasto. Este capítulo especifica > como a GX-IA-EX deverá ser operada quando houver
autorização expressa de > desenvolvimento/implantação; ele não autoriza nenhuma dessas ações.

## 1. Objetivo

Definir a operação da **infraestrutura central, compartilhada e delimitada** [DECISÃO CONSOLIDADA] da GX-IA-EX
— Inteligência Própria (Grupo X): quem opera, como modelo/instruções/conhecimento são atualizados, quais
controles técnicos protegem concorrência/capacidade/recursos contra abuso e consumo indevido, como o custo
total é estudado por cenário, quais níveis de serviço são propostos, como incidentes são tratados de forma
proporcional e como backup/recuperação operacional funcionam.

Fora do objetivo: escolher hospedagem, dimensionar hardware, fechar preço, aprovar orçamento ou autorizar
gasto. Dimensionamento e estimativa de custo são **estudo técnico — pendência documental** [PENDÊNCIA];
orçamento e gasto são decisão separada do fundador (cap. 15, P-GX-08 e P-GX-09).

## 2. Premissas que este capítulo não reabre

| Premissa | Classificação |
|---|---|
| Ollama é o runtime de partida; Qwen 3:8B (`qwen3:8b`) é o modelo inicial | [DECISÃO CONSOLIDADA] |
| Capacidade central compartilhada; dados/contextos não compartilhados | [DECISÃO CONSOLIDADA] |
| Funcionamento sob demanda, por finalidade autorizada | [DECISÃO CONSOLIDADA] |
| Contexto restrito por produto/usuário/operação; sabe ≠ pode | [DECISÃO CONSOLIDADA] |
| Sem pesquisa externa autônoma | [DECISÃO CONSOLIDADA] |
| Autonomia delimitada; capacidade de raciocínio ≠ autoridade de execução | [DECISÃO CONSOLIDADA] |
| Sem cobrança por interação e sem cotas comerciais por usuário como requisito | [DECISÃO CONSOLIDADA] |
| Segurança sem promessa de risco zero; falha segura | [DECISÃO CONSOLIDADA] |
| Fundador é a autoridade final, inclusive para substituir pilar | [DECISÃO CONSOLIDADA] |

## 3. Modelo operacional da central compartilhada

```text
Produto consumidor (PET X, ARKA EX, Gospel X, outros aprovados)
        │  solicitação tipada + finalidade + identidade + permissões
        ▼
Porta central GX-IA-EX ── autenticação do produto ── política/autorização
        │                                                  │ negar / aprovar
        ▼                                                  ▼
Fila e admissão técnica ── contexto minimizado ── orquestração
        │                                                  │
        ▼                                                  ▼
Ollama + Qwen 3:8B (execução) ── validação/rotulagem da saída ── retorno
        │
        └── auditoria, métricas minimizadas, custo operacional atribuído
```

Compartilhar a central significa compartilhar **capacidade de processamento, operação e governança**, nunca
acesso livre a dados de outro produto. Cada solicitação carrega produto, usuário (quando aplicável), operação,
finalidade, escopo e período; a operação enxerga somente o contexto autorizado dela (cap. 09). Um produto
indisponível, abusivo ou com defeito não pode derrubar nem contaminar os demais: isolamento operacional é
requisito, não otimização.

### 3.1 Ambientes operacionais [PROPOSTA]

| Ambiente | Finalidade | Dados | Quem acessa |
|---|---|---|---|
| Desenvolvimento | construir e testar componentes | sintéticos/mascarados | desenvolvedora |
| Homologação/avaliação | regressão, red team, aceite (cap. 14) | conjunto privado controlado | operação + avaliadores |
| Produção | atender produtos aprovados | dados reais autorizados | operação nomeada |
| Recuperação | restaurar e ensaiar restauração | cópias protegidas | operação nomeada |

Ambiente de avaliação não é atalho para produção, e produção não é bancada de teste. Promoção entre ambientes
segue o processo da seção 5.

## 4. Papéis e responsabilidades [PROPOSTA]

Papéis são funções, não pessoas presumidas. Uma pessoa pode acumular papéis no início, exceto onde a separação
for exigida por risco (aprovar a própria mudança sensível, por exemplo).

| Papel | Responsabilidades | Não pode |
|---|---|---|
| Fundador | autoridade final; aprova pilar, orçamento, monitoramento específico, classes sensíveis | — (autoridade final) |
| Responsável de operação | disponibilidade, fila, capacidade, incidentes, backup, plantão | alterar regra de negócio ou permissão por conta própria |
| Responsável de modelo/instruções | versões de modelo, instruções, parâmetros; regressão | promover sem avaliação (cap. 14) |
| Responsável de conhecimento | ingestão, validade, remoção e proveniência das bases | indexar fonte sem dono/permissão/validade |
| Responsável de segurança/política | política fora do modelo, kill switch, revisão de abuso | prometer risco zero; esconder incidente |
| Dono de contrato por produto | finalidade, campos, degradação e aceite do consumidor | exigir acesso amplo ou ação autônoma |
| Desenvolvedora | implementar o especificado; registrar lacunas (cap. 16) | inventar regra ou decidir pelo fundador |
| Encarregado/validação jurídica | bases legais, retenção, direitos do titular (P-GX-07) | ser substituído por decisão técnica |

Toda ação operacional relevante tem responsável nomeado, registro e reversão prevista. Credencial operacional
é pessoal, de menor privilégio, com rotação e revogação; credencial compartilhada ampla é proibida [PROPOSTA].

## 5. Atualização de modelo, instruções e conhecimento

Nenhuma atualização entra em produção por “ser mais nova”. O ciclo é o mesmo para os três tipos de mudança,
com evidência proporcional ao risco:

```text
proposta registrada → avaliação em homologação (cap. 14) → aprovação
   → promoção gradual → observação → consolidação ou rollback
```

### 5.1 Modelo e runtime

- Registrar artefato exato: origem oficial, tag, digest/versão, quantização, licença conferida e data — tag
  pode mudar de alvo [PROPOSTA].
- Atualizar Ollama e Qwen separadamente quando possível, para isolar a causa de uma regressão; nunca trocar os
  dois e as instruções ao mesmo tempo sem justificativa registrada.
- Rodar regressão completa (qualidade PT-BR, saída estruturada, isolamento, segurança) antes da promoção;
  resultado comparado à linha de base vigente.
- Manter versão anterior recuperável e procedimento de rollback ensaiado.
- Substituir pilar (runtime ou modelo) não é manutenção: exige justificativa, comparação objetiva e decisão do
  fundador (P-GX-10) [DECISÃO CONSOLIDADA].

### 5.2 Instruções e parâmetros

- Instruções, modelos de prompt e parâmetros de inferência são artefatos versionados, com autor, motivo,
  avaliação e aprovação — não texto solto em painel sem histórico.
- Instrução não é fronteira de segurança: política e autorização vivem fora do modelo (cap. 08). Ajustar
  instrução não substitui corrigir permissão.
- Mudança de instrução que altera comportamento observável exige regressão e comunicação aos donos de contrato
  afetados.

### 5.3 Conhecimento e memória

- Toda fonte indexada tem dono, permissão, validade e proveniência (cap. 06); fonte vencida ou revogada sai do
  índice e do cache, não só da interface.
- Reindexação, troca de embedding ou de chunking é mudança de comportamento: avaliar recuperação antes/depois
  (cap. 14).
- Apagamento de dado propaga para índice, embeddings, cache e, no ciclo definido, backups — com registro da
  propagação (caps. 06 e 09).

### 5.4 Janelas e comunicação [PROPOSTA]

Manutenção planejada tem janela, aviso aos produtos consumidores, critério de abortar e rollback. Correção
urgente de segurança pode encurtar a janela, mas não dispensa registro posterior nem avaliação de regressão
proporcional.

## 6. Controles técnicos: concorrência, capacidade, recursos e antiabuso

Estes controles são de **engenharia**: existem para a infraestrutura compartilhada continuar segura,
disponível e justa entre produtos. Eles **não** são cotas comerciais por usuário, não cobram por interação e
não criam limite comercial artificial de utilização [DECISÃO CONSOLIDADA]. Se um controle passar a funcionar,
na prática, como barreira comercial ao uso legítimo, isso é desvio a corrigir e registrar — não decisão
silenciosa.

| Controle técnico [PROPOSTA] | O que protege | Comportamento ao atingir o limite |
|---|---|---|
| Concorrência máxima global e por produto/operação | fila e latência dos demais | enfileirar com prazo ou recusar com erro tipado e degradação do produto |
| Fila com prioridade por criticidade declarada | tarefa essencial × tarefa adiável | tarefa adiável espera; nenhuma fome permanente (justiça entre produtos) |
| Timeout, cancelamento e prazo total por solicitação | recurso preso, custo invisível | encerrar, registrar, devolver estado conhecido |
| Limite de tamanho de contexto e de saída por operação | memória/cache e tempo de inferência | truncar só com regra declarada ou recusar pedindo redução |
| Limite de passos/ferramentas por tarefa | laço de agente, consumo ilimitado | parar com falha segura e registro |
| Detecção de abuso (rajada, repetição, automação indevida) | disponibilidade e segurança | reduzir admissão da origem, alertar, nunca punir usuário sem revisão |
| Circuit breaker por dependência/produto | falha em cascata | abrir circuito, degradar, retomar com sondagem |
| Kill switch por operação/módulo/tudo | incidente e contenção | desligar é operação normal, testada (cap. 12) |
| Reserva de capacidade para operação crítica | pico de um produto não derruba outro | admitir por classe de criticidade aprovada |

Regras de desenho dos controles:

1. Limites derivam de medição de capacidade (estudo técnico), não de chute nem de meta comercial; cada limite
  tem dono, motivo e revisão periódica.
2. Atingir limite técnico gera resposta honesta e tipada (esperar, tentar depois, usar alternativa
  determinística), nunca resposta inventada.
3. Métricas de admissão/recusa são observadas por produto/operação para distinguir pico legítimo, defeito de
  integração e abuso.
4. Antiabuso mira comportamento técnico (rajada, laço, exfiltração tentada), não perfil comercial do usuário;
  sanção a pessoa é decisão humana do produto, nunca da inteligência (sabe ≠ pode).

## 7. Custo total por cenário: método e variáveis (estudo técnico)

[PENDÊNCIA] Dimensionamento e estimativa são estudo técnico documental (P-GX-08). Este capítulo fixa o
**método** para que o estudo seja comparável; não inventa preço fechado, não escolhe cenário e não autoriza
gasto.

### 7.1 Cenários a estudar [ALTERNATIVA]

| Cenário | Descrição | Vantagens | Riscos/custos ocultos |
|---|---|---|---|
| A. Servidor próprio do Grupo X | hardware sob controle direto | controle de dados e custo previsível após aquisição | energia, refrigeração, manutenção, reposição, plantão, capacidade ociosa |
| B. Servidor alugado/nuvem com GPU ou CPU | capacidade contratada por tempo | começar sem comprar hardware; escalar trocando plano | custo contínuo mesmo ocioso; dado fora do perímetro físico; dependência de fornecedor |
| C. Execução local restrita (piloto interno) | máquina existente, uso interno delimitado | aprender com tarefas reais antes de escalar | não sustenta produção multi-produto; risco de virar produção informal |
| D. Híbrido contingencial | central própria + rota externa excepcional autorizada | contingência para pico/falha | reabre cobrança por interação e saída de dado; só com decisão expressa |

O cenário D não é padrão nem decorre da direção econômica consolidada; só entra se o fundador decidir, com
classes de dado e autorização próprias (P-GX-03). API comercial como dependência obrigatória é [SUPERADO] como
premissa da GX-IA-EX.

### 7.2 Variáveis do custo total (TCO)

O estudo deve somar, por cenário e por mês de referência:

```text
Custo total = computação (aquisição amortizada OU aluguel por tempo)
            + armazenamento e backup + rede e transferência
            + energia e refrigeração (cenário próprio)
            + software/licenças aplicáveis + observabilidade
            + horas humanas (operação, plantão, manutenção, avaliação)
            + reposição/reserva para falha + impostos/taxas quando aplicáveis
```

Variáveis de demanda que alimentam o cálculo, a medir — não presumir: solicitações por produto/operação/dia,
pico de concorrência, tamanho típico e máximo de contexto, tamanho de saída, latência aceitável por operação,
proporção interativo × assíncrono, crescimento esperado e janela de uso.

### 7.3 Métricas honestas de custo [PROPOSTA]

- **Custo por tarefa concluída e aprovada** dentro do nível de serviço — não só custo por token: tarefa barata
  que erra e exige retrabalho é cara.
- Custo de capacidade ociosa explicitado (infraestrutura própria/alugada cobra por tempo, use ou não),
  separado do custo variável.
- Atribuição operacional por produto/operação para planejamento interno — atribuição contábil não é cobrança
  por interação ao usuário [DECISÃO CONSOLIDADA].
- Sensibilidade: apresentar faixa (baixo/esperado/alto) com premissas, nunca número único sem premissa, data e
  fonte de preço consultada no estudo.

### 7.4 O que o estudo deve entregar

Para cada cenário: premissas, capacidade estimada com evidência de medição, custo total mensal em faixa, custo
por tarefa aprovada, limites (o que não atende), riscos, esforço operacional humano e critério objetivo de
troca de cenário. Preços consultados levam fonte e data; preço sem data não sustenta decisão. A decisão de
orçamento/gasto é posterior e separada (P-GX-09).

## 8. Níveis de serviço propostos (SLO) [PROPOSTA]

Valores finais dependem de medição e das primeiras tarefas (P-GX-01); abaixo, a estrutura e faixas iniciais a
validar, não promessa comercial.

| Indicador | Definição | Proposta inicial a validar |
|---|---|---|
| Disponibilidade da porta central | solicitações admitidas respondidas (sucesso ou erro tipado) / total | meta mensal definida após piloto; erro tipado não conta como sucesso de tarefa |
| Latência interativa | tempo até primeira resposta útil, por operação | percentis (p50/p95) por operação, não média única |
| Latência assíncrona | tempo até conclusão da tarefa enfileirada | prazo por classe de tarefa, com estado consultável |
| Taxa de tarefa aprovada | saídas aceitas sem correção essencial / avaliadas | limiar por tarefa (cap. 14, P-GX-06) |
| Erro de isolamento/segurança | vazamento entre produtos/usuários confirmado | zero tolerado como meta; ocorrência é incidente grave |
| Recuperação (RTO/RPO) | tempo para restaurar; perda máxima de dados operacionais | definidos por criticidade após ensaio de restauração |

SLO descumprido gera registro, causa e plano — não ajuste silencioso da meta. Produto consumidor mantém
degradação própria: função essencial do produto não fica refém da inteligência (cap. 12).

## 9. Incidentes e plantão proporcional [PROPOSTA]

Proporcionalidade: nem plantão 24×7 presumido sem necessidade demonstrada, nem “ninguém responsável” quando há
produção atendendo usuário.

| Severidade | Exemplo | Resposta proposta |
|---|---|---|
| Crítica | vazamento entre produtos, ação sensível indevida, central fora afetando função essencial | conter (kill switch/revogar), preservar evidência, avisar fundador e donos afetados, post-mortem |
| Alta | degradação ampla, fila travada, abuso em curso | reduzir admissão, degradar operações adiáveis, comunicar produtos |
| Média | operação específica falhando, regressão de qualidade detectada | rollback ou desligar operação, corrigir e reavaliar |
| Baixa | erro isolado, métrica fora do padrão sem impacto | registrar, tratar em horário de operação |

- Plantão: escala nomeada com canal de acionamento e substituto enquanto houver produção; cobertura horária é
  decisão registrada conforme criticidade e custo humano, revisada quando o uso crescer.
- Incidente com dado pessoal segue o plano jurídico/LGPD aplicável (P-GX-07); operação não decide sozinha
  sobre comunicação a titulares.
- Todo incidente crítico/alto gera post-mortem sem culpa individual: linha do tempo, causa, impacto, o que
  falhou na detecção e ações com dono/prazo.
- Runbooks mínimos: central indisponível, fila saturada, abuso/rajada, suspeita de vazamento, modelo
  degradado, rollback, restauração de backup.

## 10. Backup e recuperação operacional [PROPOSTA]

| Item | Regra proposta |
|---|---|
| O que copiar | configuração versionada, instruções/políticas, índices e bases de conhecimento, registros de auditoria, estado operacional necessário |
| O que não copiar sem necessidade | dado pessoal em excesso; segredo em cópia comum (cofre próprio) |
| Frequência/retenção | por criticidade e retenção aprovada; retenção de backup não anula apagamento devido |
| Proteção | criptografia, acesso mínimo, cópia fora do mesmo ponto de falha |
| Teste | restauração ensaiada periodicamente em ambiente de recuperação; backup não testado é hipótese |
| Modelo/runtime | artefato exato recuperável por origem oficial + registro de digest; não depender de tag mutável |
| Recuperação de incidente | restaurar não reintroduz dado apagado nem credencial revogada; verificar antes de reabrir |

## 11. Regras de negócio

- **RN-GX-120** [DECISÃO CONSOLIDADA] Compartilhar capacidade central não compartilha dados, contexto nem
  memória entre produtos.
- **RN-GX-121** [DECISÃO CONSOLIDADA] Nenhum controle operacional pode virar cobrança por interação ou cota
  comercial por usuário.
- **RN-GX-122** [PROPOSTA] Mudança de modelo, runtime, instrução, parâmetro, conhecimento ou embedding só
  promove com avaliação e rollback definidos.
- **RN-GX-123** [PROPOSTA] Limite técnico atingido gera erro tipado e degradação honesta, nunca resposta
  inventada nem silêncio.
- **RN-GX-124** [PROPOSTA] Todo limite técnico tem dono, motivo medido e revisão; limite sem revisão vigente é
  removido ou rejustificado.
- **RN-GX-125** [PROPOSTA] Custo é estudado por cenário, em faixa com premissas, fonte e data; preço fechado
  sem estudo não é afirmado.
- **RN-GX-126** [DECISÃO CONSOLIDADA] Estudo de dimensionamento/custo não autoriza orçamento nem gasto; são
  decisões separadas do fundador.
- **RN-GX-127** [PROPOSTA] Incidente crítico/alto exige contenção, evidência preservada, comunicação aos
  afetados e post-mortem com ações e donos.
- **RN-GX-128** [PROPOSTA] Backup só conta como existente após restauração ensaiada com sucesso no ambiente de
  recuperação.
- **RN-GX-129** [DECISÃO CONSOLIDADA] Substituir Ollama ou Qwen 3:8B não é manutenção; exige decisão expressa
  do fundador (P-GX-10).

## 12. Requisitos operacionais [PROPOSTA]

1. Painel/relatório de operação: fila, admissões/recusas, latência por operação, erros tipados, versão de
  modelo/instruções vigente, custo atribuído — sem exibir conteúdo sensível por padrão (cap. 11).
2. Alertas acionáveis (saturação, abuso, erro de isolamento, backup falho), cada um ligado a runbook; alerta
  sem ação prevista é ruído a remover.
3. Registro de mudanças operacionais ligando versão, avaliação, aprovação, janela e resultado (consolidado ou
  rollback).
4. Revisão periódica de limites, SLOs, acessos operacionais e retenções.

## 13. Exemplo

Pico legítimo de um produto enche a fila. A admissão protege a operação crítica de outro produto, enfileira
tarefas adiáveis com prazo, recusa o excesso com erro tipado e o produto exibe sua degradação prevista. Nenhum
usuário é cobrado por interação, nenhum limite comercial é criado, e a operação registra o pico como evidência
para o estudo de dimensionamento — não como justificativa automática de gasto.

## 14. Critérios de aceitação

- **CA-GX-120** Papéis operacionais nomeados, com separação onde o risco exige e credenciais pessoais de menor
  privilégio.
- **CA-GX-121** Promoção de modelo/instrução/conhecimento demonstrada com avaliação prévia, aprovação
  registrada e rollback ensaiado.
- **CA-GX-122** Controles de concorrência/capacidade/recursos/antiabuso testados sob carga e abuso simulados,
  sem afetar produto vizinho.
- **CA-GX-123** Nenhum controle funciona como cobrança por interação ou cota comercial; desvio detectado é
  corrigido e registrado.
- **CA-GX-124** Estudo de custo por cenário entregue com método da seção 7, faixas, premissas, fontes e datas
  — sem preço fechado inventado.
- **CA-GX-125** SLOs medidos e reportados por operação, com plano quando descumpridos.
- **CA-GX-126** Runbooks de incidente exercitados, incluindo kill switch e suspeita de vazamento.
- **CA-GX-127** Restauração de backup ensaiada com sucesso e tempo medido.
- **CA-GX-128** Plantão proporcional definido com escala, canal e substituto enquanto houver produção.
- **CA-GX-129** Registro de mudanças completo e auditável para o período.

## 15. Testes operacionais propostos

- **CT-GX-60** Carga: pico de um produto não degrada operação crítica de outro além do SLO definido.
- **CT-GX-61** Abuso: rajada/laço é contido, alertado e registrado sem punir usuário legítimo automaticamente.
- **CT-GX-62** Rollback: versão anterior de modelo/instruções restaurada e regressão rápida aprovada.
- **CT-GX-63** Recuperação: restauração completa em ambiente de recuperação, sem reintroduzir dado apagado nem
  credencial revogada.

## 16. Pendências deste capítulo

| Pendência | Alternativas | Vantagens/riscos | Recomendação |
|---|---|---|---|
| Dimensionamento e cenário de hospedagem (P-GX-08) | cenários A–D da seção 7 | ver tabela 7.1 | estudo técnico com medição antes de qualquer escolha |
| Orçamento e autorização de gasto (P-GX-09) | aprovar por cenário/faixa; adiar | gasto sem estudo vira compromisso cego | decidir só após o estudo, em ato separado |
| Cobertura de plantão | horário comercial; estendido; 24×7 | custo humano × tempo de resposta | proporcional à criticidade real do piloto |
| Valores finais de SLO/limites | faixas da seção 8 ajustadas por medição | meta sem medição é promessa vazia | fixar após piloto com primeiras tarefas |

## 17. Referências cruzadas

Cap. 00 (como ler), 01 (identidade), 02 (capacidades/limites), 03–04 (arquitetura/orquestração), 05
(Ollama/Qwen e execução), 06 (memória/ conhecimento), 07 (ferramentas), 08 (política/segurança), 09
(permissões/ isolamento), 10 (contratos), 11 (auditoria/observabilidade), 12 (falhas/ recuperação), 14
(testes/aceitação), 15 (riscos/pendências/decisões), 16 (preparação para desenvolvimento). Fontes: anexo-
fontes.md.
