# 15 — Riscos, pendências e decisões

> **Estado em 25/12/2026:** registro vivo da concepção/documentação da
> GX-IA-EX — Inteligência Própria (Grupo X). Nada programado, instalado,
> contratado, publicado ou gasto. Este capítulo não decide pelo fundador:
> ele organiza o que já está decidido, o que é proposta, o que pode dar
> errado e o que aguarda decisão — com alternativas e recomendação.

## 1. Objetivo e como usar este registro

Ser a fonte única de estado do projeto: se outro capítulo contradisser este
registro quanto a classificação, a contradição é defeito a corrigir, não
liberdade de interpretação. Cada item tem classificação obrigatória:
[DECISÃO CONSOLIDADA], [PROPOSTA], [ALTERNATIVA], [RISCO], [PENDÊNCIA] ou
[SUPERADO]. Item muda de classificação só com registro de quem decidiu,
quando e com base em quê.

```text
PROPOSTA ──avaliação/evidência──▶ decisão do fundador ──▶ DECISÃO CONSOLIDADA
   │                                   │
   └── rejeitada ──▶ SUPERADO          └── substituída ──▶ SUPERADO (histórico mantido)
PENDÊNCIA = aguarda decisão/estudo;  RISCO = pode acontecer, exige mitigação
```

## 2. Decisões consolidadas [DECISÃO CONSOLIDADA]

Não reabrir sem decisão expressa do fundador, que é a autoridade final.

| # | Decisão | Onde detalha |
|---|---|---|
| D1 | Nome oficial: **GX-IA-EX — Inteligência Própria**, distinto da “GX IA EX” interna do Gospel X EX | cap. 01 |
| D2 | **Ollama** é o runtime de partida | cap. 05 |
| D3 | **Qwen 3:8B (`qwen3:8b`)** é o modelo inicial/de referência | cap. 05 |
| D4 | Inteligência **central, compartilhada e delimitada**: compartilha capacidade, não dados | caps. 03, 13 |
| D5 | Funcionamento **sob demanda**, por finalidade autorizada; sem agente permanentemente ativo como padrão | cap. 02 |
| D6 | **Contexto restrito** por produto/usuário/operação; **sabe ≠ pode** | caps. 02, 09 |
| D7 | **Sem pesquisa externa autônoma**; pesquisa interna autorizada ≠ navegação externa | cap. 02 |
| D8 | **Autonomia delimitada**: interpretar/analisar/organizar/resumir/classificar/recomendar dentro da finalidade; sem alterar, conceder, enviar ou publicar por iniciativa própria | caps. 02, 07 |
| D9 | **Sem cobrança por interação** e **sem cotas comerciais por usuário** como requisito; controles técnicos de concorrência/capacidade/recursos/antiabuso continuam necessários | cap. 13 |
| D10 | **Segurança sem promessa de risco zero**; isolamento por arquitetura/backend/políticas/permissões/testes e falha segura | caps. 08, 09, 14 |
| D11 | Componentes próprios ao redor dos pilares (orquestração, conhecimento, memória, política, avaliação, auditoria, operação); independência não obriga treinar modelo próprio | caps. 03–05 |
| D12 | Sem informação suficiente, admite limite/incerteza ou encaminha — não inventa | caps. 02, 14 |
| D13 | **Fundador é a autoridade final**, inclusive para substituir pilar, aprovar monitoramento específico e autorizar qualquer execução/gasto | cap. 00 |
| D14 | Dimensionamento/custos são **estudo técnico — pendência documental**; orçamento/gasto é decisão separada | cap. 13 |
| D15 | **Gemini permitido no desenvolvimento, sem dependência Gemini API na execução**: a desenvolvedora pode usar o Gemini dentro do Google AI Studio como ferramenta auxiliar de desenvolvimento, análise, geração de código, depuração e testes (dados sintéticos ou mascarados, sem empacotar recursos de desenvolvimento/testes em produção); proibido `GEMINI_API_KEY`/Gemini API/serviço comercial de IA como dependência obrigatória da GX-IA-EX entregue; integração automática desse tipo é removida/substituída salvo decisão expressa posterior | caps. 01, 03, 05, 10, 14, 16; RN-GX-161 |
| D16 | **Endpoint do Ollama sem exposição pública direta**; acesso só do núcleo/adaptador, autenticação interna separada da do produto, rede privada/firewall/proxy protegido e testes negativos | caps. 03, 05, 08, 09, 16; RN-GX-160 |
| D17 | **Google AI Studio desenvolvedora, não pilar de produção/hospedagem**; topologia aplicação↔central↔runtime definida/protegida, sem presumir acesso de nuvem a Ollama privado; hospedagem definitiva não escolhida | caps. 03, 05, 10, 16; RN-GX-162 |

## 3. Propostas principais [PROPOSTA]

Aguardam consolidação própria; nenhuma vira requisito só por estar escrita.

| # | Proposta | Capítulo |
|---|---|---|
| Pr1 | Princípios reutilizáveis herdados das referências (contexto como contrato, primeiro sem IA, negar saída por padrão, degradação segura, saída rotulada, ficha/contrato versionado) | 01–04, 10 |
| Pr2 | Camada de política/autorização fora do modelo; nome “Guardian” é candidato, sem autoridade/implementação fechadas | 08 |
| Pr3 | Memória/conhecimento com isolamento, proveniência, retenção e apagamento propagado; busca híbrida a avaliar | 06 |
| Pr4 | Ferramentas estreitas, credencial por chamada, aprovação humana para consequência, sandbox sem segredos e rede negada por padrão | 07 |
| Pr5 | Contrato tipado com produtos consumidores, porta única + adaptadores, kill switch como operação normal | 10, 12 |
| Pr6 | Auditoria de decisão separada de observabilidade minimizada; custo por tarefa concluída e aprovada | 11, 13 |
| Pr7 | Avaliação privada em camadas em PT-BR, regressão, red team, limiar por tarefa/risco + revisão humana | 14 |
| Pr8 | Operação com papéis nomeados, SLOs por operação, plantão proporcional, backup com restauração ensaiada | 13 |
| Pr9 | Índice documental 00–16 + anexos e plano de amadurecimento por etapas com auditoria independente | 00, 16 |

## 4. Riscos numerados e mitigação [RISCO]

| # | Risco | Impacto | Mitigação especificada |
|---|---|---|---|
| R-GX-01 | Confusão de nome/escopo com a inteligência interna do Gospel X EX | decisões transportadas indevidamente | declaração de diferença (D1); classificação por item |
| R-GX-02 | Prompt injection direta/indireta via conteúdo/documento | ação indevida, vazamento | menor privilégio, política fora do modelo, ferramentas estreitas, red team (caps. 07, 08, 14) |
| R-GX-03 | Vazamento entre produtos/usuários por contexto, memória, cache, log ou ferramenta | dano a pessoas e confiança | isolamento testado como portão, filtro na recuperação, auditoria minimizada (caps. 06, 09, 14) |
| R-GX-04 | Resposta inventada com aparência de autoridade | decisão errada, dano cultural/religioso/saúde | fundamentação/citação, admissão de limite, revisão humana por risco (cap. 14) |
| R-GX-05 | Central compartilhada vira ponto único de falha/dependência | todos os produtos degradam juntos | degradação por produto, circuit breaker, kill switch, função essencial sem IA (cap. 12) |
| R-GX-06 | Controle técnico virar, na prática, cota comercial disfarçada | contraria D9; barreira ao uso legítimo | dono/motivo medido/revisão de cada limite (cap. 13) |
| R-GX-07 | Custo de capacidade ociosa e operação subestimado | gasto sem retorno, abandono | estudo por cenário com TCO e custo por tarefa aprovada (cap. 13) |
| R-GX-08 | Qualidade do Qwen 3:8B insuficiente numa tarefa/PT-BR | retrabalho, perda de confiança | medição por tarefa, reduzir escopo, revisão humana, não usar IA onde não serve (cap. 14) |
| R-GX-09 | Licença/artefato exato divergente do presumido | impedimento comercial/redistribuição | conferir LICENSE do checkpoint exato + validação jurídica (P-GX-07) |
| R-GX-10 | LGPD: memória/log/embedding virarem cópia esquecida de dado pessoal/sensível | sanção, dano ao titular | mapa finalidade×base×retenção, apagamento propagado, RIPD quando cabível (P-GX-07) |
| R-GX-11 | Auditoria virar maior depósito de dado sensível | vazamento concentrado | auditoria de decisão minimizada, acesso e retenção próprios (cap. 11) |
| R-GX-12 | Aprovação humana virar clique automático por fadiga | ação sensível sem exame real | aprovar só consequência, resumo claro do efeito, amostragem (caps. 07, 14) |
| R-GX-13 | Supply chain: artefato/modelo/ferramenta de origem não confiável | comprometimento da central | origem oficial, digest registrado, lista de destinos, sandbox (caps. 05, 07) |
| R-GX-14 | Deriva silenciosa ao atualizar modelo/instruções/conhecimento | regressão não percebida | versionamento, regressão, promoção gradual, rollback (caps. 13, 14) |
| R-GX-15 | Documentação declarar pronto o que é só concepção | desenvolvedora inventa regra; gasto prematuro | classificações, cap. 16, autoverificação (cap. 14) |
| R-GX-16 | Endpoint do Ollama exposto (API local sem autenticação por padrão, com gestão) | consumo ilimitado, abuso, apagar/baixar modelo, vazamento | D16/RN-GX-160, rede privada/firewall/proxy protegido, CA-GX-160/CT-GX-80 |
| R-GX-17 | Desenvolvedora embute Gemini API como atalho de inferência na aplicação entregue (distinto do uso permitido do Gemini dentro do AI Studio no desenvolvimento/testes) | dependência comercial por interação, dado fora do perímetro, contraria pilares | D15/RN-GX-161, busca CA-GX-161/CT-GX-81 nos artefatos de execução, remoção/substituição |
| R-GX-18 | Presumir que aplicação em nuvem alcança Ollama privado / AI Studio hospeda runtime | arquitetura inviável ou exposição improvisada da porta | D17/RN-GX-162, topologia explícita, CA-GX-162/CT-GX-82 |

## 5. Pendências do fundador [PENDÊNCIA]

Cada pendência: pergunta, alternativas, vantagens/riscos, recomendação
[PROPOSTA] e momento de decidir. Recomendação não é decisão.

### P-GX-01 — Primeiras tarefas reais
Quais tarefas delimitadas estreiam, com que finalidade e revisão humana?
Alternativas: (A) tarefas internas de rascunho/organização; (B) sugestão ao
usuário com rótulo; (C) triagem como insumo de decisão humana.
Vantagens/riscos: A aprende com menor risco; B expõe qualidade cedo; C exige
governança de decisão desde o início.
**Recomendação:** A, depois B na tarefa que medir bem. **Momento:** antes de
montar conjunto de avaliação (cap. 14) e dimensionar (cap. 13).

### P-GX-02 — Ordem dos produtos consumidores
Quais produtos se conectam primeiro e quem é dono de cada contrato?
Alternativas: (A) um produto piloto; (B) dois em paralelo; (C) todos de uma
vez. Risco de C: isolamento e contrato testados sob pressão em tudo ao mesmo
tempo. **Recomendação:** A, com contrato reutilizável para o segundo.
**Momento:** antes do cap. 10 virar contrato concreto.

### P-GX-03 — Dados que nunca saem
Quais classes de dado/contexto jamais vão a serviço externo, mesmo com
autorização? Alternativas: (A) nenhuma saída externa de dado de produto;
(B) saída só de dado público/agregado; (C) saída autorizada por classe com
contrato. Risco: sem nomear classes, exceção vira regra.
**Recomendação:** A como padrão, B/C só por classe nomeada e decisão expressa.
**Momento:** antes de qualquer cenário híbrido (cap. 13) ou integração externa.

### P-GX-04 — Classes detalhadas de ação
Por tarefa/ferramenta: o que roda sozinho, o que exige aprovação caso a caso,
o que é proibido sempre? Alternativas: matriz por classe de risco (cap. 14,
seção 5) × lista tarefa a tarefa. **Recomendação:** matriz de risco + lista
por tarefa aprovada. **Momento:** antes de expor ferramenta com consequência.

### P-GX-05 — Memória entre tarefas
Lembra entre conversas/tarefas? De quem é a memória (fundador/produto/
usuário), quem vê/edita, retenção e apagamento? Alternativas: (A) sem memória
entre tarefas no início; (B) memória do produto, não da pessoa; (C) memória
da pessoa com consentimento e controle. Riscos crescem de A para C (LGPD,
vazamento, erro consolidado). **Recomendação:** A no piloto; B/C só com
política do cap. 06 e validação jurídica. **Momento:** antes de persistir
qualquer memória.

### P-GX-06 — Qualidade mínima aceitável
Ver cap. 14, seção 6 (alternativas A–D). **Recomendação:** limiar por
tarefa/risco + revisão humana por classe. **Momento:** antes do piloto com
usuário real.

### P-GX-07 — Validação jurídica/LGPD
Quem valida bases legais, retenção, direitos do titular, RIPD e licenças do
artefato exato, e em que etapa? Alternativas: (A) validação antes do piloto
com dado real; (B) piloto só com dado sintético até validar; (C) validar em
paralelo assumindo risco. **Recomendação:** B até concluir A; C não
recomendada com dado sensível. **Momento:** antes de dado real de pessoa.

### P-GX-08 — Dimensionamento (estudo técnico)
Onde/como o Ollama roda, quantização, contexto, concorrência, disponibilidade
e custo total por cenário. É **pendência documental de estudo**, não decisão
de gasto. Alternativas: cenários A–D do cap. 13, seção 7.
**Recomendação:** estudo com medição das primeiras tarefas, faixas e
premissas. **Momento:** após P-GX-01/P-GX-02; antes de P-GX-09.

### P-GX-09 — Orçamento e autorização de gasto
Quanto pode gastar, em quê, por quanto tempo? Decisão **separada** de
P-GX-08 [DECISÃO CONSOLIDADA]. Alternativas: (A) aprovar faixa por cenário
com revisão; (B) aprovar só piloto delimitado; (C) adiar sem gastar.
**Recomendação:** B após o estudo, com critério de continuar/parar.
**Momento:** só com estudo de P-GX-08 em mãos.

### P-GX-10 — Substituir pilar
Trocar Ollama ou Qwen 3:8B? Só com justificativa técnica, comparação
objetiva, vantagens/desvantagens/consequências e decisão do fundador
[DECISÃO CONSOLIDADA]. Alternativas: manter e medir limites; propor
substituição com evidência de tarefa real. **Recomendação:** manter e medir;
benchmark público não justifica troca. **Momento:** quando medição mostrar
limite concreto, não por novidade.

### P-GX-11 — Monitoramento específico futuro
Alguma função contínua de monitoramento, fora do sob demanda? Alternativas:
(A) nenhuma; (B) função nomeada, escopo/fonte/prazo aprovados; (C)
monitoramento amplo. **Recomendação:** A como padrão; B caso a caso; C
contraria D5. **Momento:** só com finalidade concreta apresentada.

### P-GX-12 — Nome e autoridade da função de segurança
A função de segurança/autorização/proteção é requisito; nome (“Guardian” é
candidato), autoridade e implementação estão abertos. Alternativas: (A)
função nomeada com autoridade de negar/pausar; (B) responsabilidade distribuída
sem nome próprio. Risco de B: ninguém dono na hora do incidente.
**Recomendação:** A, com autoridade escrita e testável. **Momento:** antes de
ferramenta com consequência ou produção.

### 5.1 Portões: o que pode avançar e o que fica bloqueado [PROPOSTA de registro sobre decisões consolidadas]

Sem resolver as doze pendências: pode ser especificado/desenvolvido, quando houver autorização de desenvolvimento, apenas o que não depende de decisão pendente (ex.: fundação de identidade/política com dado sintético, contrato conceitual, testes negativos de endpoint/Gemini). Permanece **bloqueado até a decisão correspondente**: memória persistente entre tarefas (P-GX-05), ferramentas com consequências (P-GX-04/P-GX-12), dado real de pessoa (P-GX-07 e P-GX-03), integração de produto além do piloto aprovado (P-GX-02), qualidade com usuário real (P-GX-06), gasto/hospedagem (P-GX-08 estudo × P-GX-09 orçamento), monitoramento contínuo (P-GX-11), substituição de pilar (P-GX-10) e produção (aceite E7, capítulo 16). **RN-GX-163** — Portão dependente do fundador não é aberto por proposta, recomendação ou silêncio; proposta não vira decisão consolidada. **CA-GX-163/CT-GX-83** verificam esse bloqueio na entrega.

Nota de contagem da harmonização final: auditoria confirmou 159 RN-GX, 159 CA-GX e 79 registros CT-GX sem lacuna. Esta harmonização acrescentou RN-GX-160–163, CA-GX-160–163 e CT-GX-80–83 (casos de teste), totalizando 163/163/83 IDs únicos; contratos conceituais do capítulo 10 permanecem os mesmos, sem novo contrato.

## 6. Itens superados [SUPERADO] — histórico, não reutilizar

| Item superado | Substituído por |
|---|---|
| Premissa de modelo/runtime ainda a escolher | D2 + D3 (Ollama + Qwen 3:8B) |
| Agente permanentemente ativo / monitoramento contínuo como padrão | D5 (sob demanda); P-GX-11 para exceção |
| Pesquisa externa como capacidade normal/autônoma | D7 |
| Cotas comerciais por usuário como requisito | D9 (controles técnicos, cap. 13) |
| Risco zero por contexto limitado | D10 |
| “Não é produto independente” (motor-ponte do Gospel X EX) | GX-IA-EX é projeto/infraestrutura própria (D1, D4) |
| GX IA — Motor Base e sua V1 (topologia, conector sem retry/troca, log mínimo, hospedagem no produto) | concepção atual; ideias só voltam como [PROPOSTA] nova justificada |
| Servidor/modelo próprio e teto mensal como arquitetura **do PET X** | superado naquele contexto; não contradiz D2/D3 nem vira regra aqui |
| Comparativos de runtime/modelo/API da pesquisa inicial como alternativas vigentes | histórico/contingência; pilares decididos (anexo-fontes) |
| Nome ainda em aberto | D1 |

## 7. Regras de negócio deste registro

- **RN-GX-140** [PROPOSTA] Classificação é obrigatória por item; item sem
  classificação não sustenta decisão nem implementação.
- **RN-GX-141** [DECISÃO CONSOLIDADA] Decisão consolidada só muda por decisão
  expressa do fundador, registrada com data e motivo.
- **RN-GX-142** [PROPOSTA] Superado permanece no histórico marcado; não é
  apagado nem reutilizado silenciosamente.
- **RN-GX-143** [PROPOSTA] Pendência sem alternativas/recomendação/momento
  está incompleta e não vai ao fundador como pergunta solta.
- **RN-GX-144** [PROPOSTA] Risco sem mitigação, dono ou aceitação registrada
  bloqueia a etapa que o expõe.
- **RN-GX-145** [DECISÃO CONSOLIDADA] Recomendação técnica não é autorização
  de execução, gasto, publicação ou troca de pilar.
- **RN-GX-146** [PROPOSTA] Contradição entre capítulos é defeito: corrige-se
  o capítulo divergente ou registra-se decisão nova neste capítulo.
- **RN-GX-147** [PROPOSTA] Referência de outro produto entra como [PROPOSTA]
  justificada, nunca como decisão transportada.

## 8. Critérios de aceitação e testes do registro

- **CA-GX-140** Decisões consolidadas listadas e idênticas às citações nos
  demais capítulos (verificação: busca textual dos termos-chave).
- **CA-GX-141** Cada P-GX tem alternativas, vantagens/riscos, recomendação e
  momento de decidir.
- **CA-GX-142** Cada risco numerado tem mitigação e capítulo responsável.
- **CA-GX-143** Superados marcados e não citados como vigentes em nenhum
  capítulo.
- **CA-GX-144** Nenhuma pendência é apresentada como decidida, nem proposta
  como requisito.
- **CA-GX-145** Dimensionamento (P-GX-08) e orçamento/gasto (P-GX-09)
  permanecem decisões separadas em todo o pacote.
- **CA-GX-146** Registro atualizado a cada decisão nova, com data e autor.

- **CT-GX-72** Conferência cruzada: termos D1–D14 buscados nos capítulos
  00–16; divergência gera correção registrada.
- **CT-GX-73** Conferência de superados: nenhum item da seção 6 aparece como
  vigente fora de contexto histórico/negado.
- **CT-GX-74** Conferência de pendências: P-GX-01–12 completas conforme
  RN-GX-143.

## 9. Exemplo de uso

Surge proposta de “ligar monitoramento contínuo de fontes externas”.
Classificação correta: contraria D5/D7 como padrão; só pode avançar como
P-GX-11, função específica nomeada, com escopo/fonte/prazo e aprovação do
fundador. Sem isso, registrar como rejeitada/superada — não implementar
“provisoriamente”.

## 10. Referências cruzadas

Cap. 00 (estado/como ler), 01–02 (identidade/limites), 03–05 (arquitetura,
núcleo, pilares), 06–07 (memória/ferramentas), 08–09 (segurança/permissões),
10–12 (contratos/auditoria/falhas), 13 (operação/custos), 14 (testes/
aceitação), 16 (preparação para desenvolvimento). Fontes: anexo-fontes.md.


## 5.2 Decisões aprovadas pelo fundador em 25/12/2026 [DECISÃO CONSOLIDADA]

O fundador aprovou as diretrizes e propostas técnicas registradas integralmente em **[18 — Registro de decisões aprovadas pelo fundador](18-registro-decisoes-aprovadas-fundador-2026-12-25.md)**. Esse registro é complementar a este capítulo e prevalece para classificar as deliberações nele descritas; não autoriza implementação nem alteração de produtos.

**Resoluções:** P-GX-03 (saída externa de dados), P-GX-05 (sem memória persistente no início), P-GX-10 (manter Ollama e Qwen 3:8B salvo evidência e nova decisão), P-GX-11 (sem monitoramento contínuo padrão) foram consolidadas. P-GX-12 teve a autoridade funcional de segurança consolidada, permanecendo pendentes o nome e a atribuição organizacional. P-GX-04 teve as três classes gerais de ação consolidadas, mantendo pendente o catálogo por ferramenta/tarefa. P-GX-06 teve o método de qualidade por tarefa/risco consolidado, mantendo pendentes os limiares concretos. P-GX-07 recebeu a diretriz de usar dados sintéticos/mascarados até validação jurídica; a validação efetiva permanece pendente. P-GX-08 recebeu método de estudo por medições e menor TCO; medições permanecem pendentes. P-GX-02 foi delimitada: ARKA EX é referência inicial de estudo e validação controlada, não implantação nem alteração autorizada. P-GX-01 e P-GX-09 permanecem abertas.

**Diretriz econômica transversal:** buscar o menor custo total possível sem comprometer segurança, privacidade, confiabilidade, qualidade ou conformidade. Nenhuma contratação ou despesa está autorizada.



**Integração reutilizável aprovada em 25/12/2026:** a GX-IA-EX terá uma interface central segura e versionada e cada produto consumidor terá seu próprio adaptador, com contexto mínimo autorizado, resposta tipada e degradação sem IA. ARKA EX é referência inicial de estudo/validação controlada, não implantação nem alteração autorizada. O contrato concreto e cada adaptador dependem de desenvolvimento autorizado e aprovação específica do fundador. Ver capítulo 10, seção 13, e registro 18, seção 14.
