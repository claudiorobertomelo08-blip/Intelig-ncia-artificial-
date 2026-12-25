# 11 — Auditoria, rastreabilidade e observabilidade

> **Estado:** concepção/documentação em 25/12/2026. Nada programado, instalado, contratado, publicado ou gasto. Nenhum log real existe; prazos e valores aqui são proposta ou pendência, não operação vigente.
> **Classificações:** [DECISÃO CONSOLIDADA] · [PROPOSTA] · [ALTERNATIVA] · [RISCO] · [PENDÊNCIA] · [SUPERADO].

## 1. Objetivo

Responder, a qualquer momento e sem expor dado alheio: **o que a GX-IA-EX decidiu, para quem, com qual contexto autorizado, usando qual modelo/versão, o que entregou, o que o humano fez com a saída, quanto recurso consumiu e onde falhou.**

[DECISÃO CONSOLIDADA] A inteligência é central, compartilhada e delimitada, sob demanda, com contexto restrito e autonomia delimitada; segurança não promete risco zero; não há cobrança por interação nem cota comercial por usuário. Auditoria e observabilidade existem para governar essa central — não para vigiar usuário, não para faturar e não para virar depósito de dado sensível.

Tensão central deste capítulo [PENDÊNCIA herdada da Missão 01]: auditar decisão exige registro; minimizar exige não reter excesso. A conciliação proposta é **registrar a decisão e os metadados, não o conteúdo** — conteúdo só sob política expressa, mascarado e com retenção curta.

## 2. Três coisas diferentes

| Camada | Pergunta que responde | Conteúdo típico | Quem vê |
|---|---|---|---|
| Auditoria de decisão | Quem autorizou, o que foi decidido e com que fundamento? | Decisão permitir/negar, operação, classes de dado, modelo/versão, destino humano da saída | Fundador, dono do contrato do produto (só o seu escopo) |
| Rastreio por tarefa | Por onde esta tarefa passou e onde parou? | Etapas, tempos, erros, correlation id | Operação/suporte, escopo da tarefa |
| Métricas minimizadas | O sistema está saudável e quanto custa operar? | Agregados de latência, erro, recurso, qualidade | Fundador e operação; produto vê o seu agregado |

Misturar as três num "logão" é [RISCO]: quem precisa de métrica passa a ver conteúdo; quem audita não acha a decisão. Separação herdada das refs. 1, 3, 4 e 5 como [PROPOSTA] forte.

```mermaid
flowchart TD
    T[Tarefa — cap. 09] --> D[Decisão de autorização]
    T --> E[Execução: orquestração, modelo, ferramenta]
    T --> S[Saída validada ou descartada]
    S --> H[Destino humano: aceitou, editou, ignorou, reverteu]
    D --> A[(Auditoria append-only sanitizada)]
    E --> R[(Rastreio por correlation id)]
    H --> A
    R --> M[(Métricas minimizadas e agregadas)]
    A --> F[Prestação de contas ao fundador e ao produto]
    M --> F
```

## 3. Auditoria de decisão append-only sanitizada

[PROPOSTA] Registro **append-only**: só acrescenta; não edita nem apaga registro passado. Correção é novo registro que referencia o anterior. Sanitizada: sem segredo, sem conteúdo desnecessário, sem dado pessoal além do indispensável à atribuição.

### 3.1 O que registrar

| Evento | Campos conceituais |
|---|---|
| Solicitação recebida | `correlation_id`, `tarefa_id`, produto, ambiente, operação, finalidade, modo, versão de contrato |
| Decisão de autorização | Permitir/negar, elo que negou (cap. 09), classes de dado presentes, campos autorizados (nomes, não valores) |
| Execução | Modelo/versão (`qwen3:8b` e versão registrada), versão de instruções, ferramentas chamadas (nome e escopo), tempos |
| Saída | Estado tipado, rótulo de origem, incertezas declaradas, validação aprovada/descartada e motivo |
| Destino humano | Aceitou, editou, ignorou, reverteu — informado pelo produto quando aplicável (ref. 5) |
| Recurso | Latência, tokens de entrada/saída ou equivalente, recurso de infraestrutura atribuído |
| Administração | Emissão/rotação/revogação de credencial, kill switch, mudança de ficha/política/versão |
| Acesso à própria auditoria | Quem consultou, qual escopo, quando — auditoria também se audita |

### 3.2 O que nunca registrar

| Nunca | Por quê |
|---|---|
| Segredo, credencial, chave, token, senha (classe C4, cap. 09) | Log vira cofre vazado |
| Contexto integral e prompt completo por padrão | Auditoria viraria o maior depósito de dado sensível do sistema [RISCO] |
| Saída integral por padrão | Idem; registra-se estado, rótulo e referência segura quando necessário |
| Dado de outro produto/usuário no registro de um escopo | Quebra isolamento (cap. 09) |
| Dado pessoal sem finalidade de auditoria | Minimização e LGPD (cap. 08) |
| Instrução maliciosa reproduzida sem marcação | Registro de injection é evidência marcada, não instrução executável |

Exceção de conteúdo [PROPOSTA]: investigação de incidente ou avaliação de qualidade pode exigir amostra de conteúdo — sempre com autorização registrada, mascaramento, escopo mínimo, prazo curto de retenção e acesso auditado. Exceção sem essas cinco condições não acontece.

### 3.3 Integridade

- Append-only com encadeamento verificável (cada registro referencia o anterior) [PROPOSTA], para adulteração ser detectável.
- Relógio confiável e fuso explícito nos carimbos de tempo [PROPOSTA].
- Auditoria fora do alcance de escrita do modelo e das ferramentas: quem executa não edita a própria prova.
- Falha ao auditar decisão sensível = falhar seguro: não executar o que não pode ser prestado em contas. [PROPOSTA; detalhe de degradação no cap. 12]

## 4. Rastreio por tarefa (correlation id)

[PROPOSTA] Cada solicitação carrega um `correlation_id` único, gerado ou validado na porta (cap. 10), que atravessa produto → autorização → orquestração → modelo → ferramenta → validação → retorno → destino humano.

```text
correlation_id: corr_exemplo
├─ produto: <produto> · operação: <operação> · modo: interativo
├─ autorização: permitida (classes C1)            +0 ms
├─ contexto montado: 3 campos minimizados         +12 ms
├─ inferência: qwen3:8b (versão registrada)       +1.840 ms
├─ validação de saída: aprovada, rótulo "gerada"  +15 ms
└─ retorno ao produto · destino humano: editou    (informado depois)
```

- Valores acima são ilustrativos, não medição real.
- O rastreio guarda **metadado e referência segura**, não conteúdo, por padrão — lição da pesquisa externa da Missão 01 sobre privacidade em traces.
- Convenções de observabilidade de IA (ex.: OpenTelemetry GenAI) estavam em evolução nas fontes lidas em 25/12/2026: se adotadas, fixar versão e mapear atributos próprios, esperando renomeação [PROPOSTA/ALTERNATIVA, cap. 13].
- Suporte a um produto usa `correlation_id`/`tarefa_id`; nunca pede ao usuário que envie contexto ou segredo para "ajudar a depurar".

## 5. Métricas minimizadas

[PROPOSTA] Métrica boa responde pergunta de operação sem identificar pessoa. Agregado por produto, operação e período; recorte por usuário só quando indispensável, justificado e com acesso restrito — nunca como placar de vigilância.

| Família | Métricas conceituais | Decisão que alimenta |
|---|---|---|
| Demanda | Solicitações por produto/operação/modo; pico de concorrência | Dimensionamento (cap. 13) |
| Latência | Percentis por operação e modo; tempo de fila × inferência | Prazo, capacidade, degradação |
| Confiabilidade | Taxa de erro por código (cap. 10), indisponibilidade, circuit breaker | Operação e incidente (caps. 12 e 13) |
| Qualidade | Saída descartada, sem fundamento, destino humano (aceitou/editou/ignorou/reverteu) | Avaliação e promoção (cap. 14) |
| Segurança | Negações por elo, injection detectada, credencial revogada | Política (cap. 08) |
| Recurso | Tokens, tempo de GPU/CPU, memória, por produto/operação | Custo por tarefa (seção 6) |

[RISCO] Métrica de utilização enganosa (processador ocupado ≠ trabalho útil) e custo invisível de retries/loops. Por isso recurso é atribuído **por tarefa**, incluindo repetições, e lido junto com qualidade e destino humano.

## 6. Custo por tarefa concluída/aprovada — medição, não cobrança

[DECISÃO CONSOLIDADA] Direção econômica: evitar cobrança por interação; cotas comerciais por usuário não são requisito. Medir custo continua necessário para dimensionar a infraestrutura compartilhada e prestar contas — **medição interna não é fatura**.

```text
custo da tarefa   = recurso de inferência + orquestração + ferramentas
                  + armazenamento/rede atribuíveis + fração de operação
custo por tarefa concluída = custo total do período ÷ tarefas concluídas
custo por tarefa aprovada  = custo total do período ÷ tarefas cujo destino
                             humano foi aceitar (com ou sem edição leve)
```

- A métrica honesta é custo por tarefa **concluída e aprovada** dentro do nível de serviço, não custo por token: tarefa barata que erra e exige retrabalho é cara (pesquisa externa da Missão 01).
- Infraestrutura própria cobra por tempo, ociosa ou não; utilização baixa encarece a tarefa efetiva. Incluir energia, rede, disco, backup, monitoramento e horas de operação no custo total (cap. 13).
- Atribuição por produto/operação serve para dimensionar e priorizar, não para cobrar do produto nem limitar usuário comercialmente. Limite que existir é técnico (cap. 10).
- Valores, moeda de rateio interno e periodicidade são [PENDÊNCIA] de estudo técnico/operação; nenhum custo real é afirmado neste capítulo.

Exemplo conceitual: se num mês a operação custou X e 800 tarefas foram aprovadas pelo humano, o custo por tarefa aprovada é X ÷ 800 — número para decidir capacidade e qualidade, não preço para ninguém.

## 7. Alertas

[PROPOSTA] Alerta é pedido de ação com dono, não ruído. Cada alerta nasce com: condição, severidade, dono, conduta esperada e onde registrar o desfecho.

| Alerta conceitual | Severidade proposta | Conduta |
|---|---|---|
| Negação de autorização em massa ou padrão novo | Alta | Investigar abuso/erro de integração; considerar revogar credencial |
| Injection detectada com ferramenta envolvida | Alta | Pausar operação/ferramenta; incidente (caps. 08 e 12) |
| Circuit breaker aberto / indisponibilidade | Alta | Comunicar produtos; degradação (cap. 12) |
| Taxa de saída descartada ou sem fundamento subindo | Média | Qualidade: contexto, instrução ou modelo (cap. 14) |
| Latência/fila fora do esperado | Média | Capacidade e concorrência (cap. 13) |
| Recurso por tarefa fora da faixa | Média | Loop, contexto grande demais, retry invisível |
| Falha ao gravar auditoria | Alta | Falhar seguro; não operar sem prestação de contas |
| Credencial perto de expirar / rotação vencida | Baixa | Rotacionar (caps. 09 e 13) |

Limiares numéricos são [PENDÊNCIA] de operação após medição real; inventar limiar agora seria falsa precisão. Alerta sem dono nomeado não entra em produção.

## 8. Retenção de logs e registros

[PROPOSTA de estrutura; prazos são PENDÊNCIA com validação jurídica/LGPD]

| Registro | Retenção proposta | Destino ao fim |
|---|---|---|
| Auditoria de decisão | Mais longa: é prova de governança | Arquivo íntegro ou eliminação registrada, conforme base legal |
| Rastreio por tarefa (metadado) | Média: suporte e diagnóstico | Agregar e eliminar detalhe |
| Amostra de conteúdo (exceção) | Curta, com prazo na autorização | Eliminar e registrar eliminação |
| Métricas agregadas | Longa, sem dado pessoal | Manter agregado |
| Registro de acesso à auditoria | Acompanha a auditoria | Idem |

Regras: retenção tem finalidade, prazo e responsável por tipo de registro (lição da ref. 3); apagamento pedido pelo titular alcança memória, rastreio e amostra conforme caps. 06 e 08, sem apagar prova que a lei manda guardar — conflito resolvido com validação jurídica, não no improviso. Backup de auditoria segue a mesma classificação e o mesmo isolamento por produto.

[RISCO] Reter "para sempre, por precaução": cada dia a mais é superfície de vazamento. Reter de menos também é risco: sem prova, não há prestação de contas. O equilíbrio é decisão registrada, não padrão de ferramenta.

## 9. Prestação de contas

| Para quem | O que recebe | O que nunca recebe |
|---|---|---|
| Fundador | Visão do todo: decisões, negações, qualidade, custo por tarefa aprovada, incidentes, pendências | — (autoridade final, com acesso auditado) |
| Produto consumidor | Seu escopo: suas tarefas, erros, qualidade, destino humano, recurso atribuído | Dado, metadado identificável ou auditoria de outro produto |
| Usuário final (via produto) | Explicação compreensível da saída, rótulo de origem e canal de contestação no produto | Interno de modelo, prompt de sistema, dado de terceiros |
| Auditoria externa/jurídico, se um dia aprovada | Recorte autorizado, com registro do acesso | Acesso livre e permanente |

[PROPOSTA] Relatório periódico ao fundador (cadência [PENDÊNCIA]): volume por produto/operação, taxa de aprovação humana, principais negações e falhas, custo por tarefa aprovada, alertas e incidentes, mudanças de versão/política e pendências vencendo. Relatório é leitura de governança, não despejo de log.

Contestação: saída que afeta pessoa precisa de caminho humano de revisão no produto; a auditoria guarda a referência para reconstruir a decisão sem expor conteúdo alheio. Revisão de decisão automatizada e direitos do titular seguem validação LGPD [PENDÊNCIA] (cap. 08).

## 10. Estruturas conceituais

Conceituais, não esquema físico (cap. 16):

```text
RegistroAuditoria {
  registro_id, anterior_ref, correlation_id, tarefa_id,
  produto_id, ambiente, operacao_id, evento, decisao?, motivo_codigo?,
  classes_de_dado: [...], modelo_versao?, instrucoes_versao?,
  destino_humano?, recurso_atribuido?, carimbo_tempo
  // sem segredo, sem contexto integral, sem saída integral
}

RastreioTarefa {
  correlation_id, etapas: [{ nome, inicio, duracao, estado, erro_codigo? }]
}
```

## 11. Regras de negócio

| ID | Regra | Classe |
|---|---|---|
| RN-GX-100 | Toda decisão permitir/negar é auditada, inclusive acesso negado | [PROPOSTA] forte |
| RN-GX-101 | Auditoria é append-only e sanitizada; correção é novo registro referenciado | [PROPOSTA] |
| RN-GX-102 | Registra-se decisão e metadado, não conteúdo; conteúdo só por exceção autorizada e curta | [PROPOSTA] |
| RN-GX-103 | Segredo nunca entra em auditoria, rastreio, métrica ou alerta | [PROPOSTA] |
| RN-GX-104 | Cada tarefa tem correlation id ponta a ponta, incluindo destino humano da saída | [PROPOSTA] |
| RN-GX-105 | Métrica é minimizada e agregada; não é vigilância de usuário | [PROPOSTA] |
| RN-GX-106 | Custo por tarefa concluída/aprovada é medição de gestão, nunca cobrança por interação | [DECISÃO CONSOLIDADA] + [PROPOSTA] |
| RN-GX-107 | Produto só presta e recebe contas do próprio escopo; isolamento vale na auditoria | [DECISÃO CONSOLIDADA] + [PROPOSTA] |
| RN-GX-108 | Acesso à auditoria é, ele mesmo, auditado | [PROPOSTA] |
| RN-GX-109 | Sem conseguir auditar decisão sensível, falha-se seguro em vez de executar sem prova | [PROPOSTA] |

## 12. Requisitos e critérios de aceitação

Requisitos [PROPOSTA]: relógio/fuso explícitos; integridade verificável da cadeia de registros; consulta por escopo com negação fora dele; exportação do próprio escopo para o produto; eliminação registrada ao fim da retenção.

| ID | Critério verificável |
|---|---|
| CA-GX-100 | Solicitação negada gera registro com elo e motivo, sem executar modelo |
| CA-GX-101 | Tentativa de editar/apagar registro passado é impossível ou detectável pela cadeia |
| CA-GX-102 | Inspeção de auditoria/rastreio não encontra segredo nem contexto/saída integral |
| CA-GX-103 | Amostra de conteúdo só existe com autorização, mascaramento, prazo e acesso auditado |
| CA-GX-104 | Correlation id reconstrói a tarefa ponta a ponta, incluindo destino humano |
| CA-GX-105 | Métricas agregadas não permitem identificar usuário nem produto alheio |
| CA-GX-106 | Custo por tarefa aprovada é calculável por produto/operação sem gerar cobrança |
| CA-GX-107 | Alerta disparado tem dono, severidade, conduta e desfecho registrado |
| CA-GX-108 | Retenção vencida elimina/arquiva conforme regra, com registro da eliminação |
| CA-GX-109 | Produto consultando escopo alheio recebe negação idêntica à de inexistente |

## 13. Pendências do fundador

### 13.1 [PENDÊNCIA] Quanto conteúdo guardar para auditar qualidade

| Alternativa | Vantagens | Riscos |
|---|---|---|
| A. Nunca guardar conteúdo; só metadado e destino humano | Mínima superfície de vazamento; LGPD mais simples | Depurar erro de qualidade fica difícil; avaliação depende de conjunto próprio (cap. 14) |
| B. Amostra pequena, mascarada, prazo curto, acesso auditado | Qualidade auditável com risco contido | Processo e disciplina permanentes; amostra pode conter sensível não detectado |
| C. Guardar tudo por período definido | Máxima reconstrução | Auditoria vira maior depósito sensível; custo e risco altos |

**Recomendação [PROPOSTA]:** B, com A como padrão e C descartada. Decisão do fundador com validação jurídica.

### 13.2 Outras pendências

- [PENDÊNCIA] Prazos de retenção por registro e bases legais (caps. 08 e 13).
- [PENDÊNCIA] Limiares de alerta e donos/plantão (cap. 13).
- [PENDÊNCIA] Cadência e formato do relatório ao fundador.
- [PENDÊNCIA] Ferramental de observabilidade: próprio × padrão aberto × plataforma — dado não sai sem decisão (cap. 13).
- [PENDÊNCIA] Como o produto informa destino humano sem criar vigilância do usuário.

## 14. Referências cruzadas

| Capítulo | Relação |
|---|---|
| 00–02 | Estado, princípios e limites que a auditoria comprova |
| 03–05 | Componentes rastreados; modelo/versão registrados |
| 06–07 | Memória/ferramentas auditadas sem vazar conteúdo |
| 08–09 | LGPD, classes de dado, decisões de autorização registradas |
| 10 | Erros, medição de uso e correlation id no contrato |
| 12 | Falhas, alertas e comunicação de indisponibilidade |
| 13 | Operação, plantão, custo total e dimensionamento |
| 14 | Qualidade medida a partir de destino humano e amostras governadas |
| 15 | Registro de decisões e pendências deste capítulo |
| 16 | Esquema físico de registros em etapa autorizada |

Fontes: Missão 01 — `07-complemento-visao-funcional-economica.md`, `01-sintese-e-separacao.md` (refs. 1, 3, 4 e 5), `02-analise-critica-e-pesquisa.md` (auditoria × minimização) e `pesquisa-tecnica-externa.md` (observabilidade e custos; fontes lidas em 25/12/2026). Nenhuma fonte web nova foi necessária.
