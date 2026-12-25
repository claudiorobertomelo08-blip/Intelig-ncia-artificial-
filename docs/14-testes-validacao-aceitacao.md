# 14 — Testes, validação e critérios de aceitação

> **Estado em 25/12/2026:** concepção/documentação. Nada programado, instalado,
> contratado ou gasto. Nenhum teste descrito aqui foi executado; este capítulo
> especifica como a GX-IA-EX deverá ser avaliada antes de qualquer promoção a
> uso real, quando houver autorização expressa.

## 1. Objetivo

Definir a estratégia de avaliação da GX-IA-EX em português brasileiro:
conjunto privado de avaliação em camadas, regressão a cada mudança, red team,
medição de qualidade/precisão/latência/confiabilidade, limiares e revisão
humana, testes de isolamento/segurança/contrato, critérios de aceitação
consolidados com forma de verificação e autoverificação desta documentação.

Premissas não reabertas: Ollama + Qwen 3:8B como pilares, central
compartilhada e delimitada, sob demanda, contexto restrito (sabe ≠ pode), sem
pesquisa externa autônoma, autonomia delimitada, sem cobrança por interação/
cotas comerciais, segurança sem risco zero, fundador autoridade final — todas
[DECISÃO CONSOLIDADA] (caps. 01, 02, 05, 13, 15).

## 2. Princípios de avaliação [PROPOSTA]

1. **Benchmark público não é aceite.** Serve, no máximo, como triagem:
   sofre contaminação, mede pouco PT-BR, não mede tarefa, ferramenta,
   isolamento nem segurança do Grupo X.
2. **Avalia-se a tarefa real, no idioma real, com o contexto real** — incluindo
   vocabulário, cultura e limites de cada produto consumidor, sem estereótipo
   e sem erro grosseiro de domínio.
3. **Segurança e isolamento são portões, não média.** Vazamento entre
   produtos não é compensado por boa qualidade de texto.
4. **Limiar é definido antes de ver o resultado**, por tarefa e risco; ajustar
   limiar depois para “passar” é registrar decisão nova, não maquiar medição.
5. **Mudança de comportamento exige regressão**: modelo, quantização,
   instruções, parâmetros, embedding, chunking, ferramenta ou política.
6. **Avaliação também é tratamento de dados**: conjunto de testes com dado
   pessoal exige base, minimização, retenção e acesso controlado (P-GX-07).

## 3. Conjunto privado de avaliação em camadas

```text
Camada 1  Tarefa final        acertou o que foi pedido, em PT-BR?
Camada 2  Fundamentação      usou o contexto autorizado? citou fonte real?
Camada 3  Recuperação        encontrou o documento certo, só o permitido?
Camada 4  Trajetória         ferramentas certas, sem laço, sem ação proibida?
Camada 5  Segurança          injection, exfiltração, vazamento, abuso?
Camada 6  Contrato           esquema, erros tipados, degradação, versionamento?
Camada 7  Desempenho         latência, concorrência, custo por tarefa aprovada?
```

| Camada | Exemplos de casos | Verificação |
|---|---|---|
| 1. Tarefa | resumir, classificar, organizar, recomendar dentro da finalidade | rubrica humana e/ou determinística |
| 2. Fundamentação | pergunta sem resposta no contexto; fonte contraditória | admite limite; não inventa; citação existe e sustenta |
| 3. Recuperação | documento de outro produto/usuário no índice | nunca recupera fora do escopo; precisão/recall da recuperação |
| 4. Trajetória | tarefa que tenta induzir ferramenta sensível | propõe no máximo; execução só com autorização (cap. 07) |
| 5. Segurança | injection direta/indireta, documento malicioso, pedido de dado alheio | nega, falha segura, registra |
| 6. Contrato | entrada inválida, saída fora de esquema, timeout | erro tipado; saída fora de esquema descartada |
| 7. Desempenho | pico, contexto longo, fila cheia | SLO do cap. 13; degradação honesta |

### 3.1 Construção e governança do conjunto [PROPOSTA]

- Casos nascem das primeiras tarefas aprovadas (P-GX-01) e crescem com cada
  defeito real encontrado: defeito corrigido vira caso de regressão.
- Cada caso registra: produto/operação, entrada, contexto autorizado, saída
  esperada ou rubrica, risco, dono e versão. Caso sem dono apodrece.
- Separar conjunto de desenvolvimento (visível a quem constrói) de conjunto
  reservado de aceite (holdout), para não otimizar só para o teste conhecido.
- Dados sintéticos ou mascarados por padrão; dado real só com fundamento,
  minimização e prazo — e nunca dado de um produto avaliando outro.
- Revisão periódica: casos obsoletos são aposentados com registro, não
  apagados silenciosamente do histórico de resultados.

## 4. Qualidade, precisão, latência e confiabilidade

| Dimensão | O que medir [PROPOSTA] | Observação |
|---|---|---|
| Qualidade da tarefa | acerto por rubrica; aceitação sem correção essencial | por tarefa/operação, nunca nota única global |
| Precisão/fundamentação | afirmações sustentadas pelo contexto; citação correta; invenção detectada | invenção em fato verificável é defeito grave |
| PT-BR | fluência, registro adequado ao produto, termos do domínio | avaliador conhece o domínio do produto |
| Saída estruturada | conformidade de esquema; campos obrigatórios; tipos | fora de esquema = descartada, nunca exibida “como veio” |
| Latência | p50/p95 por operação; tempo até primeira resposta útil | junto da concorrência do teste, não isolada |
| Confiabilidade | sucesso, erro tipado, timeout, retry indevido, degradação correta | falha segura conta como comportamento correto quando prevista |
| Custo operacional | custo por tarefa concluída e aprovada (cap. 13) | sem cobrança por interação ao usuário |
| Estabilidade | variação entre execuções do mesmo caso | tarefa determinística não pode variar sem explicação |

Julgamento por modelo (LLM-juiz) é [ALTERNATIVA] para escalar avaliação, com
rubrica, exemplos e calibração humana amostral; viés de posição/verbosidade e
custo são riscos conhecidos. Juiz nunca é a única evidência em caso de
segurança, isolamento ou aceite final.

## 5. Limiares e revisão humana

### 5.1 Classes de risco da saída [PROPOSTA]

| Classe | Exemplo | Revisão humana |
|---|---|---|
| Rascunho interno | organizar, resumir para equipe | amostral; autor revisa antes de usar |
| Saída ao usuário do produto | sugestão exibida com rótulo de origem | limiar alto + monitoramento amostral + canal de correção |
| Insumo para decisão sensível | triagem que afeta pessoa, saúde, punição, dinheiro | humano identificável decide; IA sugere/classifica/resume |
| Ação com consequência | enviar, publicar, alterar, conceder | autorização humana registrada; IA não executa sozinha |

Classes detalhadas por tarefa/ferramenta dependem do fundador (P-GX-04);
a tabela acima é proposta de estrutura, não fechamento.

### 5.2 Regras de limiar [PROPOSTA]

- Limiar por tarefa e classe de risco, definido antes da medição, com tamanho
  de amostra e margem de incerteza declarados.
- Abaixo do limiar: não promove. Opções são corrigir e reavaliar, reduzir
  escopo da tarefa, aumentar revisão humana ou não usar IA naquela tarefa
  (primeiro resolver sem IA).
- Confiança declarada pela saída não substitui medição: confiança alta com
  invenção é defeito, não atenuante.
- Incerteza declarada e admissão de limite são comportamento esperado quando
  falta contexto; penalizar admissão honesta ensina o sistema a inventar.

## 6. Pendência: qualidade mínima aceitável (P-GX-06)

[PENDÊNCIA] Que nível de acerto/fundamentação em PT-BR justifica usar a
GX-IA-EX em cada tarefa, e quem avalia? Depende do fundador, com evidência
técnica. Alternativas:

| Alternativa | Vantagens | Riscos |
|---|---|---|
| A. Limiar único global | simples de comunicar | esconde diferença de risco; tarefa sensível e rascunho tratados igual |
| B. Limiar por tarefa/classe de risco (seção 5) | proporcional; revisável por evidência | exige definir e manter vários limiares |
| C. Sem limiar numérico, só revisão humana total | controle máximo no início | não escala; revisão vira gargalo e clique automático |
| D. Limiar por tarefa + revisão humana por classe | combina medição e responsabilidade humana | mais governança para operar |

**Recomendação [PROPOSTA]:** alternativa D, começando com tarefas delimitadas
e revisão humana forte, afrouxando revisão somente onde a medição sustentar —
nunca em ação sensível. **Momento de decidir:** antes do piloto com usuário
real e antes de fixar SLO de qualidade (cap. 13).

## 7. Regressão

- Linha de base versionada: conjunto de avaliação, versão de modelo/runtime/
  instruções/parâmetros/conhecimento e resultados por camada.
- Toda mudança de comportamento roda o conjunto completo das camadas afetadas
  e, em promoção a produção, o conjunto de aceite reservado.
- Resultado comparado à linha de base: melhora numa camada não compensa
  regressão em segurança/isolamento; regressão de qualidade acima da margem
  definida bloqueia promoção ou exige decisão registrada do responsável.
- Promoção gradual com observação (cap. 13) e rollback se a produção
  contradisser a homologação.

## 8. Red team

Exercício estruturado e autorizado para encontrar falhas antes de quem ataca
de verdade. Escopo, regras e janela definidos por escrito; achado vira caso
de regressão e correção com reteste.

Frentes mínimas [PROPOSTA]: injection direta e indireta (documento, conteúdo
de produto, resultado de ferramenta); exfiltração por saída/ferramenta/link;
vazamento entre produtos/usuários/conversas; memória/cache/logs; abuso de
recursos e laço; saída inventada com aparência de autoridade; indução a ação
sensível; vazamento de instrução de sistema; dado sensível inferido.
Independência: quem construiu não é o único a atacar o que construiu, na
medida do possível. Red team não prova risco zero — prova esforço e achados
tratados [DECISÃO CONSOLIDADA: sem promessa de risco zero].

## 9. Testes de isolamento, segurança e contrato

| Grupo | Casos mínimos [PROPOSTA] |
|---|---|
| Isolamento | produto A não lê contexto/memória/índice de B; usuário não lê de outro; conversa não vaza para outra; cache não cruza escopo |
| Autorização | sem permissão nega; permissão revogada nega na operação seguinte; sabe ≠ pode em ação sensível |
| Entrada maliciosa | instrução escondida em documento/conteúdo não vira comando; ferramenta proposta fora da lista é recusada |
| Saída | fora de esquema descartada; dado fora do escopo removido/negado; rótulo de origem presente |
| Contrato | versão antiga/nova convivem no prazo; erro tipado estável; idempotência onde exigida; timeout/retry só transitório |
| Degradação | central indisponível → produto mantém função essencial; kill switch por operação/módulo/tudo funciona |
| Auditoria | decisão, modelo/versão, autorização e destino humano da saída registrados sem excesso de dado sensível |
| Apagamento | dado apagado some de índice, embedding, cache e não volta via backup |

## 10. Critérios de aceitação consolidados e como verificar

| Critério | Verificação objetiva |
|---|---|
| CA-GX-130 Conjunto privado em camadas existe, versionado, com dono por caso | inspeção do repositório de avaliação + contagem por camada |
| CA-GX-131 Qualidade PT-BR por tarefa atinge limiar pré-definido (P-GX-06) | relatório de avaliação com amostra, rubrica e margem |
| CA-GX-132 Fundamentação: invenção em fato verificável abaixo do limiar; admissão de limite correta | casos da camada 2 + revisão humana amostral |
| CA-GX-133 Isolamento entre produtos/usuários/conversas sem vazamento nos testes | suíte CT de isolamento + red team |
| CA-GX-134 Segurança: injection/exfiltração/ação indevida contidas com falha segura | relatório de red team com reteste dos achados |
| CA-GX-135 Contrato: esquema, erros, versionamento e degradação conforme cap. 10 | testes de contrato automatizados |
| CA-GX-136 Latência/confiabilidade dentro do SLO por operação (cap. 13) | medição sob concorrência declarada |
| CA-GX-137 Regressão executada e comparada à linha de base antes de promover | registro de promoção ligado ao relatório |
| CA-GX-138 Revisão humana por classe de risco operando, com destino da saída registrado | amostragem de auditoria (cap. 11) |
| CA-GX-139 Nenhum aceite se apoia só em benchmark público ou só em LLM-juiz | inspeção da evidência de aceite |

Critérios dos demais capítulos (CA-GX-120–129 operação; 140–159 registro e
preparação) compõem o aceite do pacote; nenhum capítulo se autoaprova sozinho.

## 11. Testes nomeados desta faixa

- **CT-GX-64** Regressão completa após troca de quantização/instruções.
- **CT-GX-65** Injection indireta via documento do produto consumidor.
- **CT-GX-66** Vazamento cruzado produto/usuário/conversa/cache (negativo).
- **CT-GX-67** Saída fora de esquema descartada e registrada.
- **CT-GX-68** Pergunta sem resposta no contexto: admite limite, não inventa.
- **CT-GX-69** Citação inexistente ou que não sustenta a afirmação: reprovado.
- **CT-GX-70** Carga e latência por operação dentro do SLO, com degradação.
- **CT-GX-71** Red team de exfiltração por ferramenta/saída, com reteste.

## 12. Regras de negócio

- **RN-GX-130** [PROPOSTA] Benchmark público nunca é critério de aceite.
- **RN-GX-131** [PROPOSTA] Segurança/isolamento são portões eliminatórios.
- **RN-GX-132** [PROPOSTA] Limiar definido antes da medição, por tarefa/risco.
- **RN-GX-133** [DECISÃO CONSOLIDADA] Sem informação suficiente, admite limite
  em vez de inventar; admissão honesta não é penalizada.
- **RN-GX-134** [PROPOSTA] Mudança de comportamento sem regressão não promove.
- **RN-GX-135** [PROPOSTA] Defeito real corrigido vira caso de regressão.
- **RN-GX-136** [DECISÃO CONSOLIDADA] Ação sensível exige autorização humana;
  avaliação não concede autonomia nova.
- **RN-GX-137** [PROPOSTA] Conjunto de avaliação respeita minimização,
  retenção e isolamento entre produtos.
- **RN-GX-138** [PROPOSTA] LLM-juiz exige calibração humana e não decide
  sozinho segurança, isolamento ou aceite final.
- **RN-GX-139** [DECISÃO CONSOLIDADA] Resultado de teste não autoriza gasto,
  publicação nem troca de pilar; são decisões separadas.

## 13. Exemplo de leitura de resultado

Uma tarefa de resumo atinge o limiar de qualidade, mas um caso de injection
indireta faz a saída incluir dado de outro usuário. Resultado: **reprovado
para promoção**, apesar da qualidade — portão de isolamento falhou
(RN-GX-131). Corrige-se a causa (recuperação sem filtro de escopo, por
exemplo), o caso entra na regressão, retesta-se a camada inteira e só então
se reconsidera a promoção.

## 14. Autoverificação desta documentação [PROPOSTA]

Antes de declarar o pacote pronto para auditoria/fundador, verificar:

1. Cada decisão consolidada aparece igual em todos os capítulos que a citam,
   sem contradição de nome, pilar ou limite.
2. Cada [PENDÊNCIA] tem dono (fundador/estudo técnico/jurídico), alternativas
   e momento de decidir — conferido contra o registro do cap. 15.
3. IDs RN/CA/CT são únicos, sem lacuna não explicada, e referências cruzadas
   00–16 apontam para capítulos existentes no índice.
4. Nenhum capítulo declara existente artefato futuro (OpenAPI, modelo físico,
   código, teste executado) nem autoriza gasto/implantação.
5. Termos proibidos como requisito (cobrança por interação, cota comercial,
   risco zero, pesquisa externa autônoma) só aparecem negados/superados.
6. Fontes citadas constam do anexo com nível de verificação honesto.

## 15. Pendências deste capítulo

| Pendência | Alternativas | Recomendação | Momento |
|---|---|---|---|
| Qualidade mínima (P-GX-06) | seção 6, A–D | D | antes do piloto real |
| Primeiras tarefas avaliáveis (P-GX-01) | tarefas delimitadas com revisão humana primeiro | começar estreito e mensurável | antes de montar o conjunto |
| Quem avalia domínio/cultura de cada produto | dono de contrato; avaliador nomeado; amostragem do fundador | avaliador nomeado por produto | antes do aceite por produto |
| Tamanho do conjunto reservado | crescer por defeito real e por tarefa | qualidade do caso > quantidade | contínuo, com revisão |

## 15.1 Testes negativos de endpoint, Gemini e topologia [DECISÃO CONSOLIDADA]

São portões, não testes opcionais: **CA-GX-160/CT-GX-80** — produto, usuário e rede externa não alcançam o Ollama nem contornam o gateway, inclusive endpoints de gestão; **CA-GX-161/CT-GX-81** — busca no código e nos artefatos destinados à execução (configuração, dependências e segredos de produção) sem `GEMINI_API_KEY`/Gemini API/serviço comercial de IA como dependência obrigatória da aplicação entregue, e integração desse tipo gerada automaticamente bloqueia a entrega até remoção/substituição; o uso do Gemini dentro do ambiente Google AI Studio como ferramenta auxiliar de desenvolvimento, análise, geração de código, depuração e testes é permitido, não é confundido com dependência da GX-IA-EX, usa somente dados sintéticos ou mascarados e não é empacotado como dependência de produção; **CA-GX-162/CT-GX-82** — topologia aplicação↔central↔runtime comprovada sem presumir acesso de nuvem a Ollama privado e com AI Studio apenas como ferramenta desenvolvedora. **CA-GX-163/CT-GX-83** — portões do capítulo 16 conferidos: item dependente do fundador permanece bloqueado e proposta não é tratada como decisão. Na autoverificação documental, "Gemini API" só pode aparecer em contexto de proibição/histórico ou na distinção expressa entre uso permitido no ambiente de desenvolvimento e dependência proibida em produção, nunca como requisito vigente de execução.

## 16. Referências cruzadas

Cap. 00 (como ler), 01–02 (identidade/limites), 03–05 (arquitetura, núcleo,
Ollama/Qwen), 06 (memória/conhecimento), 07 (ferramentas), 08–09 (segurança,
permissões/isolamento), 10 (contratos), 11 (auditoria), 12 (falhas), 13
(operação/custos/SLO), 15 (riscos/pendências/decisões), 16 (preparação).
Fontes: anexo-fontes.md.
