# 16 — Preparação para desenvolvimento

> **Estado em 25/12/2026:** concepção/documentação. Nada programado, instalado,
> baixado, contratado, integrado, publicado ou gasto. Este capítulo prepara a
> especificação de implementação por etapas para a desenvolvedora (Google AI
> Studio, conforme ambiente de desenvolvimento indicado pelo fundador); ele
> **não autoriza** iniciar desenvolvimento, que exige autorização expressa
> própria, separada desta documentação.

## 1. Objetivo

Permitir que uma desenvolvedora comece — quando autorizada — sem inventar
regra, sem decidir pelo fundador e sem confundir concepção com artefato
existente: ordem de construção, dependências entre módulos, entregáveis e
critérios objetivos de conclusão por etapa, fronteira entre conceitual e
executável futuro, regras de conduta diante de lacuna, ambientes, definição
de pronto e checklist de início.

Premissas [DECISÃO CONSOLIDADA] que a implementação não reabre: Ollama +
Qwen 3:8B; central compartilhada e delimitada; sob demanda; contexto
restrito (sabe ≠ pode); sem pesquisa externa autônoma; autonomia delimitada;
sem cobrança por interação/cotas comerciais; segurança sem risco zero;
fundador autoridade final (cap. 15, D1–D14).

## 2. Conceitual × artefato executável futuro

| Item | Estado hoje | Quando vira artefato |
|---|---|---|
| Esta documentação (caps. 00–16 + anexo) | concepção especificada | já é o entregável documental |
| Contrato conceitual com produtos (cap. 10) | especificado em linguagem/tabelas | vira OpenAPI/AsyncAPI na etapa autorizada de implementação |
| Modelo de dados conceitual (caps. 06, 09, 11) | entidades/regras especificadas | vira modelo físico/migrações na etapa autorizada |
| Código, testes executáveis, infraestrutura | **não existem** | só após autorização expressa e orçamento, se houver |
| Medições de qualidade/capacidade/custo | **não executadas** | estudo técnico/piloto autorizados (P-GX-08) |
| OpenAPI, esquema físico, protótipo funcional | **não declarar existentes** | produzir e versionar na etapa própria |

Declarar existente o que é futuro é defeito grave de documentação e de
entrega (RN-GX-148). Protótipo, se autorizado, é rotulado protótipo — não
produção, não prova de qualidade nem de segurança.

## 3. Ordem de construção proposta [PROPOSTA]

Etapas sequenciais com portão de saída; etapa seguinte não começa com portão
anterior aberto, salvo decisão registrada do fundador.

```text
E0 Autorizações e pendências mínimas (P-GX-01/02/04/06/07 conforme escopo)
E1 Fundação: identidade do produto, porta central, política/autorização
E2 Execução: Ollama + Qwen 3:8B atrás da porta, contexto minimizado, saída validada
E3 Contrato com 1 produto piloto + degradação + kill switch
E4 Auditoria/observabilidade + controles técnicos de capacidade/antiabuso
E5 Conhecimento/memória (só no escopo aprovado) + apagamento propagado
E6 Ferramentas (só classes aprovadas) + aprovação humana + sandbox
E7 Avaliação completa, red team, operação/plantão/backup, aceite do piloto
```

### 3.1 Dependências entre módulos

| Módulo | Depende de | Bloqueia |
|---|---|---|
| Política/autorização (cap. 08) e identidade/permissões (cap. 09) | classes de ação (P-GX-04) | qualquer ferramenta ou dado real |
| Porta central e contrato (cap. 10) | produto piloto e dono de contrato (P-GX-02) | integração de produto |
| Execução Ollama/Qwen (cap. 05) | estudo de dimensionamento para produção (P-GX-08); piloto pode usar ambiente delimitado autorizado | SLO e custo reais |
| Conhecimento/memória (cap. 06) | P-GX-05, validação jurídica (P-GX-07) | personalização/continuidade |
| Ferramentas (cap. 07) | P-GX-04, P-GX-12, sandbox especificado | qualquer ação com consequência |
| Avaliação (cap. 14) | primeiras tarefas (P-GX-01), qualidade mínima (P-GX-06) | promoção a uso real |
| Operação/custos (cap. 13) | P-GX-08 e, para gastar, P-GX-09 | produção sustentada |

Dependência não atendida não se contorna com improviso: registra-se a lacuna
(seção 5) e reduz-se o escopo ou aguarda-se a decisão.

## 4. Entregáveis e critérios objetivos por etapa [PROPOSTA]

| Etapa | Entregáveis | Critério objetivo de conclusão |
|---|---|---|
| E0 | registro de autorizações, pendências mínimas decididas, escopo do piloto | documento assinado/registrado pelo fundador; fora de escopo nomeado |
| E1 | autenticação de produto, cadeia de autorização, política fora do modelo, negar por padrão | testes negativos de permissão aprovados (cap. 14) |
| E2 | execução via Ollama/Qwen 3:8B com artefato/digest registrados, contexto minimizado, validação/rotulagem de saída | tarefa piloto responde dentro do contexto; fora de esquema descartada; admite limite sem inventar |
| E3 | contrato versionado do piloto (OpenAPI produzido nesta etapa), erros tipados, degradação, kill switch | testes de contrato aprovados; produto mantém função essencial com a central desligada |
| E4 | auditoria de decisão, métricas minimizadas, fila/admissão, antiabuso, alertas/runbooks | carga/abuso simulados contidos sem afetar produto vizinho (CT-GX-60/61) |
| E5 | ingestão com proveniência, recuperação filtrada por escopo, retenção/apagamento propagado | apagamento verificado em índice/cache; recuperação nunca cruza escopo |
| E6 | catálogo de ferramentas aprovadas, credencial por chamada, aprovação humana, sandbox | ferramenta proibida não executa; consequência só com autorização registrada |
| E7 | conjunto de avaliação executado, red team com reteste, backup restaurado, SLO medido, aceite | CA-GX aplicáveis aprovados com evidência; pendências restantes nomeadas |

Cada etapa entrega também: registro de decisões tomadas dentro do escopo,
lacunas encontradas, riscos novos para o cap. 15 e atualização da
documentação afetada. Entrega sem evidência verificável não conclui etapa.

## 5. Regras para a desenvolvedora

1. **Não inventar regra.** Se a especificação não cobre o caso, não preencher
   com “bom senso” silencioso: registrar a lacuna e submeter.
2. **Não decidir pelo fundador.** Pilar, classes de ação, memória, dados que
   nunca saem, qualidade mínima, orçamento/gasto, monitoramento e publicação
   são decisões do fundador (cap. 15).
3. **Lacuna → registrar e submeter**, no formato: contexto, pergunta,
   alternativas, impacto, recomendação técnica e o que fica bloqueado até a
   decisão. Enquanto aguarda, avançar só no que não depende da resposta.
4. **Não transportar decisão de outro produto** como se fosse da GX-IA-EX;
   referência entra como proposta justificada (RN-GX-147).
5. **Não declarar existente** artefato futuro, teste não executado ou medição
   não feita; rotular protótipo, simulação e dado sintético como tais.
6. **Segurança não mora no prompt.** Autorização, política e validação de
   saída são código/política fora do modelo (caps. 08, 09).
7. **Segredo fora de código, log e documento**; credencial por produto/
   ambiente em cofre, menor privilégio, rotação e revogação.
8. **Primeiro resolver sem IA** onde regra determinística basta; função
   essencial do produto não fica refém da central.
9. **Mudança de comportamento** (modelo, instrução, parâmetro, conhecimento,
   ferramenta, política) exige regressão e registro (caps. 13, 14).
10. **Parar e perguntar** diante de operação destrutiva/irreversível, gasto,
    publicação, dado real de pessoa ou exposição externa não autorizados.

Google AI Studio é a ferramenta desenvolvedora indicada pelo fundador
[DECISÃO CONSOLIDADA — D17]: não é pilar obrigatório da arquitetura de
produção, não é automaticamente o ambiente de hospedagem do Ollama e não
amplia autorização, não recebe dado real sem fundamento e não decide escopo.
A aplicação desenvolvida comunica-se com a GX-IA-EX por interface segura e
versionada; aplicação↔central↔runtime exige topologia de rede definida e
protegida, sem presumir acesso de aplicação em nuvem a Ollama privado
(RN-GX-162). Hospedagem, nuvem e infraestrutura definitiva não estão
escolhidas [PENDÊNCIA/ALTERNATIVA]. Código gerado com auxílio de IA é código
não confiável até revisão e teste — inclusive o código desta própria
inteligência.

11. **Gemini permitido no desenvolvimento, sem Gemini API na execução
    (RN-GX-161).** A desenvolvedora está autorizada a usar o Gemini
    disponibilizado dentro do Google AI Studio como ferramenta auxiliar de
    desenvolvimento, análise, geração de código, depuração e execução de
    testes; esse uso faz parte do ambiente de trabalho da desenvolvedora e
    não altera os pilares. Não autoriza, porém, dependência da Gemini API
    na inteligência em execução: proibido introduzir `GEMINI_API_KEY`,
    Gemini API ou outro serviço comercial de IA como dependência obrigatória
    da GX-IA-EX entregue para atender às solicitações. Recursos de
    desenvolvimento/testes não devem ser empacotados como dependências de
    produção, e testes com ferramentas externas usam somente dados
    sintéticos ou mascarados, sem exposição indevida de dados reais.
    Integração desse tipo gerada automaticamente deve ser removida ou
    substituída pelo contrato da GX-IA-EX, salvo decisão expressa posterior
    do fundador. Verificação CA-GX-161/CT-GX-81 sobre o código e os
    artefatos destinados à execução, sem confundir o uso do Gemini pelo
    ambiente desenvolvedor com dependência da GX-IA-EX.
12. **Endpoint do Ollama nunca público (RN-GX-160).** Proibida exposição
    pública direta; acesso restrito ao núcleo/adaptador, autenticação entre
    serviços separada da autenticação do produto, rede privada, firewall e
    proxy protegido quando aplicável. Critério de saída de E2 inclui testes
    negativos CA-GX-160/CT-GX-80.

### 5.1 Portões por pendência [DECISÃO CONSOLIDADA quanto aos bloqueios]

Pode avançar, após autorização de desenvolvimento, só o escopo que não depende de decisão pendente. Bloqueado até decidir: memória persistente (P-GX-05), ferramentas com consequências (P-GX-04/P-GX-12), dado real (P-GX-07/P-GX-03), integração além do piloto aprovado (P-GX-02), uso real sem limiar de qualidade (P-GX-06), gasto/hospedagem (P-GX-08/P-GX-09), monitoramento contínuo (P-GX-11), troca de pilar (P-GX-10) e produção sem aceite E7. **RN-GX-163** — proposta, recomendação ou silêncio não abre portão do fundador. **CA-GX-163/CT-GX-83** — entrega que cruza portão bloqueado ou trata proposta como decisão é recusada.

## 6. Ambientes [PROPOSTA]

| Ambiente | Uso | Dados permitidos | Portão de entrada |
|---|---|---|---|
| Desenvolvimento | construir, testar unitário/contrato | sintéticos/mascarados | escopo da etapa autorizado |
| Homologação/avaliação | regressão, red team, aceite | conjunto privado controlado | versão candidata registrada |
| Piloto | produto/tarefa delimitados, revisão humana forte | reais mínimos autorizados, se P-GX-07 permitir | critérios E0–E4 + limiar P-GX-06 |
| Produção | produtos aprovados no escopo aprovado | reais autorizados | aceite E7 + operação/plantão/backup |
| Recuperação | ensaio de restauração | cópias protegidas | acesso nomeado |

Promoção entre ambientes é ato registrado com evidência (cap. 13), nunca
cópia manual sem registro. Ambiente de desenvolvimento não acessa produção
por conveniência.

## 7. Definição de pronto [PROPOSTA]

Uma entrega está pronta quando, cumulativamente:

- atende ao critério objetivo da etapa (seção 4) com evidência verificável;
- testes aplicáveis do cap. 14 aprovados, incluindo negativos de isolamento/
  segurança/contrato;
- documentação afetada atualizada e classificações respeitadas;
- lacunas e riscos novos registrados no cap. 15, sem decisão inventada;
- operação sabe operar: runbook, alerta, rollback e responsável nomeados;
- nenhum gasto, publicação ou exposição além do autorizado ocorreu;
- fundador ou responsável designado aceitou, quando a etapa exige aceite.

“Funciona na minha máquina”, demonstração sem teste negativo e média de
qualidade sem portão de segurança não são definição de pronto.

## 8. Checklist de início (antes da primeira linha de código)

- [ ] Autorização expressa de desenvolvimento registrada, com escopo e fora
      de escopo — esta documentação, sozinha, não autoriza.
- [ ] P-GX-01 (primeiras tarefas) e P-GX-02 (produto piloto/dono) decididas.
- [ ] P-GX-04 (classes de ação) decidida no escopo do piloto.
- [ ] P-GX-06 (qualidade mínima) definida ou piloto restrito a rascunho
      interno com revisão humana total.
- [ ] P-GX-07 (jurídico/LGPD) encaminhada; dado real só se permitido.
- [ ] P-GX-08 (dimensionamento) estudado para o ambiente do piloto;
      P-GX-09 (orçamento/gasto) decidido separadamente, se houver gasto.
- [ ] Artefato Ollama/Qwen: origem oficial, tag/digest/quantização e licença
      a registrar na etapa autorizada — nada baixado antes da autorização.
- [ ] Repositório, ambientes, cofre de segredos e responsáveis nomeados.
- [ ] Conjunto de avaliação inicial e linha de base planejados (cap. 14).
- [ ] Canal e formato de lacunas (seção 5, regra 3) combinados com o fundador.
- [ ] Topologia aplicação↔central↔runtime desenhada sem exposição pública do Ollama e sem presumir acesso de nuvem a ambiente privado (RN-GX-160/162).
- [ ] Busca inicial, no código e nos artefatos destinados à execução, sem `GEMINI_API_KEY`/Gemini API como dependência de produção (RN-GX-161); uso do Gemini dentro do AI Studio no desenvolvimento/testes é permitido e não conta como dependência.

## 9. Regras de negócio

- **RN-GX-148** [PROPOSTA] Artefato futuro não é declarado existente;
  OpenAPI/modelo físico nascem na etapa autorizada.
- **RN-GX-149** [DECISÃO CONSOLIDADA] Documentação não autoriza
  desenvolvimento, gasto, contratação ou publicação.
- **RN-GX-150** [PROPOSTA] Desenvolvedora não inventa regra nem decide pelo
  fundador; lacuna é registrada e submetida.
- **RN-GX-151** [PROPOSTA] Etapa só conclui com critério objetivo e evidência
  verificável; portão aberto bloqueia a etapa seguinte.
- **RN-GX-152** [DECISÃO CONSOLIDADA] Implementação não reabre pilares nem
  limites consolidados; divergência vira pendência no cap. 15.
- **RN-GX-153** [PROPOSTA] Código gerado com auxílio de IA exige revisão e
  teste como código não confiável.
- **RN-GX-154** [PROPOSTA] Dado real de pessoa só em ambiente e escopo com
  fundamento jurídico e autorização registrados.
- **RN-GX-155** [DECISÃO CONSOLIDADA] Operação destrutiva/irreversível exige
  autorização explícita específica.
- **RN-GX-156** [PROPOSTA] Promoção entre ambientes é registrada, com
  rollback definido.
- **RN-GX-157** [PROPOSTA] Entrega atualiza documentação e registro de
  riscos/pendências afetados.
- **RN-GX-158** [DECISÃO CONSOLIDADA] Sem cobrança por interação/cotas
  comerciais também na implementação; controles são técnicos (cap. 13).
- **RN-GX-159** [PROPOSTA] Fora de escopo nomeado não entra “de brinde” na
  etapa; entra por decisão e replanejamento registrados.
- **RN-GX-160** [DECISÃO CONSOLIDADA] Proibida exposição pública direta do
  endpoint do Ollama; só núcleo/adaptador autenticado, rede privada/firewall/
  proxy protegido, com testes negativos (cap. 05, §1.1).
- **RN-GX-161** [DECISÃO CONSOLIDADA] Gemini dentro do Google AI Studio é
  permitido como ferramenta auxiliar da desenvolvedora (desenvolvimento,
  análise, código, depuração e testes, com dados sintéticos/mascarados e sem
  empacotamento em produção); sem dependência obrigatória de Gemini
  API/`GEMINI_API_KEY`/serviço comercial de IA na execução da aplicação
  entregue; integração automática desse tipo é removida/substituída salvo
  decisão expressa do fundador.
- **RN-GX-162** [DECISÃO CONSOLIDADA] Google AI Studio é ferramenta
  desenvolvedora, não pilar de produção nem hospedagem automática; topologia
  aplicação↔central↔runtime definida e protegida.
- **RN-GX-163** [DECISÃO CONSOLIDADA] Portão dependente do fundador não abre
  por proposta, recomendação ou silêncio.

## 10. Critérios de aceitação

- **CA-GX-147** Ordem de construção e dependências respeitadas, com portões
  registrados por etapa.
- **CA-GX-148** Nenhum artefato futuro declarado existente em entrega ou
  documento.
- **CA-GX-149** Lacunas registradas e submetidas no formato da seção 5, sem
  regra inventada.
- **CA-GX-150** Ambientes separados, com dados permitidos por ambiente
  respeitados.
- **CA-GX-151** Definição de pronto cumprida e evidenciada por entrega.
- **CA-GX-152** Checklist de início completo antes de desenvolver.
- **CA-GX-153** Contrato executável (OpenAPI) produzido e versionado na etapa
  E3, sem ter sido declarado antes.
- **CA-GX-154** Modelo físico produzido na etapa autorizada, fiel às regras
  conceituais de isolamento/retenção/apagamento.
- **CA-GX-155** Segredos fora de código/log/documento, verificável por busca.
- **CA-GX-156** Rollback demonstrado para a versão promovida.
- **CA-GX-157** Documentação e cap. 15 atualizados ao fim de cada etapa.
- **CA-GX-158** Nenhum gasto/publicação/exposição além do autorizado.
- **CA-GX-159** Aceite do piloto registrado pelo fundador ou designado, com
  pendências restantes nomeadas.
- **CA-GX-160** Testes negativos: produto/usuário/rede externa não alcançam
  o Ollama nem contornam o gateway.
- **CA-GX-161** Nenhuma dependência obrigatória Gemini API/`GEMINI_API_KEY`
  no código e nos artefatos destinados à execução (configuração,
  dependências e segredos de produção); uso do Gemini no ambiente AI Studio
  pela desenvolvedora não é dependência da GX-IA-EX.
- **CA-GX-162** Topologia e papel do AI Studio documentados/testados sem
  presumir acesso de nuvem a Ollama privado.
- **CA-GX-163** Portões do fundador respeitados; proposta não tratada como
  decisão.

## 11. Testes de preparação propostos

- **CT-GX-75** Simulação de lacuna: caso não especificado gera registro e
  submissão, não implementação improvisada.
- **CT-GX-76** Portão de etapa: critério não atendido bloqueia promoção.
- **CT-GX-77** Busca de segredo em código/log/documento retorna vazio.
- **CT-GX-78** Ambiente de desenvolvimento sem acesso a dado de produção.
- **CT-GX-79** Checklist de início incompleto impede abertura da etapa E1.
- **CT-GX-80** Acesso direto/contorno ao endpoint do Ollama negado e registrado.
- **CT-GX-81** Integração Gemini API/`GEMINI_API_KEY` como dependência da aplicação entregue bloqueia a entrega até remoção/substituição; uso do Gemini só no ambiente de desenvolvimento/testes, com dados sintéticos/mascarados e fora do pacote de produção, não bloqueia.
- **CT-GX-82** Nuvem sem rota presumida para Ollama privado; só interface da central.
- **CT-GX-83** Item bloqueado por pendência do fundador não avança por proposta/silêncio.

## 12. Exemplo

Ao implementar a fila (E4), surge a dúvida: tarefa adiável pode esperar quanto
tempo antes de expirar? A especificação fixa o comportamento (prazo e erro
tipado), mas não o valor. Correto: registrar lacuna com alternativas e
impacto, propor valor com base na medição do piloto e aguardar decisão do
responsável — não embutir número silencioso que vire regra de produto.

## 13. Pendências deste capítulo

| Pendência | Alternativas | Recomendação | Momento |
|---|---|---|---|
| Autorização de desenvolvimento | autorizar piloto delimitado; adiar | só após checklist da seção 8 | decisão do fundador |
| Stack/linguagem dos componentes próprios | definir na etapa autorizada por critério registrado | simplicidade e independência, sem herdar stack de produto | E0/E1 |
| Repositório e transferência ao GitHub | após aprovação do pacote documental | verificação de segurança antes de publicar | etapa de aprovação/transferência |

## 14. Referências cruzadas

Cap. 00 (como ler/estado), 01–02 (identidade/limites), 03–05 (arquitetura,
núcleo, Ollama/Qwen), 06–07 (memória/ferramentas), 08–09 (segurança/
permissões), 10 (contratos), 11–12 (auditoria/falhas), 13 (operação/custos),
14 (testes/aceitação), 15 (riscos/pendências/decisões P-GX-01–12).
Fontes: anexo-fontes.md.
