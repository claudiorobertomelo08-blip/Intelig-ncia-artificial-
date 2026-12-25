# 01 — Identidade, propósito e princípios

> **Estado:** 25/12/2026 · Documentação de concepção, sem autorização de
> implementação, instalação, contratação, gasto ou publicação.
> **Classificação geral:** núcleo em [DECISÃO CONSOLIDADA]; princípios
> operacionais detalhados em [PROPOSTA] até consolidação própria, salvo
> decisão expressa do fundador registrada neste capítulo.
> **Capítulos relacionados:** 00 (índice e como ler), 02 (capacidades e
> limites), 03 (arquitetura geral), 04 (orquestração), 05 (Ollama/Qwen),
> 08 (política e segurança), 09 (identidade e isolamento), 10 (contratos
> com consumidores), 15 (riscos, pendências e decisões).
> **Autoridade:** o fundador é a autoridade final [DECISÃO CONSOLIDADA].

## 1. Objetivo

Definir o que a **GX-IA-EX — Inteligência Própria** é, para que existe, o que ela
expressamente não é, os princípios que governam qualquer decisão posterior e como ela se
relaciona com os produtos do Grupo X. Este capítulo é a referência de identidade: em
caso de dúvida sobre finalidade, os capítulos técnicos (03–14) devem ser lidos à luz
dele, e não o contrário. Nenhuma descrição técnica posterior pode alargar
silenciosamente a finalidade aqui delimitada.

## 2. O que é [DECISÃO CONSOLIDADA]

A GX-IA-EX é a **infraestrutura central de inteligência do Grupo X**: uma capacidade de
inteligência compartilhada, delimitada e reutilizável pelos produtos do Grupo,
construída ao redor de dois pilares já decididos pelo fundador:

| Pilar | Papel | Classificação |
|---|---|---|
| **Ollama** | Runtime/base de execução que disponibiliza e executa modelos de linguagem. Não é o modelo. | [DECISÃO CONSOLIDADA] |
| **Qwen 3:8B (`qwen3:8b`)** | Modelo de linguagem inicial/referência de inteligência. Não é runtime. | [DECISÃO CONSOLIDADA] |

Ollama + Qwen, sozinhos, **não** constituem a inteligência completa. A GX-IA-EX é o
conjunto formado pelos pilares **mais** os componentes próprios do Grupo X ao redor
deles: orquestração, montagem e minimização de contexto, conhecimento, memória,
ferramentas, identidade e permissões, camada de política, validação de saída, auditoria,
observabilidade, avaliação de qualidade e contratos com os produtos consumidores
(detalhe no capítulo 03).

Três adjetivos definem a identidade e nenhum deles é opcional:

1. **Central** — existe uma capacidade de inteligência do Grupo, e não uma integração
  avulsa por produto nem uma conta de API comercial contratada separadamente por cada
  produto.
2. **Compartilhada** — a mesma capacidade serve a vários produtos por contratos e
  interfaces definidos, com administração e custo de infraestrutura concentrados.
3. **Delimitada** — cada uso acontece dentro de um produto, um usuário (ou ator
  identificado), uma operação e uma finalidade autorizados. Compartilhar a capacidade
  **não** é compartilhar os dados.

```text
                    ┌─────────────────────────────┐
   PET X ──────────►│                             │
   ARKA EX ────────►│  GX-IA-EX                   │
   Gospel X ───────►│  Inteligência Própria       │
   (futuros) ──────►│  Ollama + Qwen 3:8B         │
                    │  + componentes próprios     │
                    └─────────────────────────────┘
   Cada seta é um contrato próprio, com contexto, dados,
   permissões e auditoria próprios. Não há seta entre produtos.
```

## 3. Finalidade

A finalidade da GX-IA-EX é dar aos produtos do Grupo X capacidade de **interpretar,
analisar, organizar, resumir, classificar e recomendar** dentro da finalidade de cada
operação solicitada [DECISÃO CONSOLIDADA], com três efeitos pretendidos:

- **Independência econômica de cobrança por interação:** a arquitetura prioriza
  hospedagem e execução sob controle do Grupo X, sem dependência obrigatória de cobrança
  por token, pergunta ou chamada de API comercial [DECISÃO CONSOLIDADA]. Cotas
  comerciais por usuário não são requisito da arquitetura; controles técnicos contra
  abuso, concorrência excessiva e consumo indevido são outra coisa e continuam
  necessários (capítulos 04 e 13).
- **Controle:** dados, contexto, conhecimento, memória, políticas, avaliação, auditoria
  e operação ficam sob governança do Grupo X, em vez de dispersos em fornecedores.
- **Reuso com isolamento:** uma capacidade bem construída serve a vários produtos sem
  que cada um reinvente integração, segurança e avaliação — e sem que um produto
  enxergue o contexto do outro.

Independência arquitetural **não** é obrigação de desenvolver ou treinar modelo de
linguagem próprio. Aqui, independência significa controle de execução, dados, contexto,
conhecimento, memória, políticas, avaliação, auditoria e operação, executando
inicialmente um modelo aberto de terceiros (`qwen3:8b`) via Ollama. Fine-tuning, LoRA,
destilação ou troca de pesos não decorrem desta decisão e exigiriam decisão própria,
dataset lícito, avaliação e governança de versão [PENDÊNCIA, capítulo 05].

## 4. O que a GX-IA-EX não é

| Não é | Por quê / o que é em vez disso |
|---|---|
| Agente geral permanentemente ativo | Funciona **sob demanda**: só trabalha quando acionada por funcionalidade autorizada [DECISÃO CONSOLIDADA]. Monitoramento contínuo não é padrão; função específica de monitoramento exige aprovação expressa do fundador. |
| Pesquisadora autônoma da internet | Sem pesquisa externa autônoma [DECISÃO CONSOLIDADA]: não navega, não abre sites nem consulta serviços externos por iniciativa própria. Pesquisa externa, se existir, é capacidade específica, solicitada e autorizada para aquela operação, com escopo e fontes definidos (capítulo 02). |
| Autoridade de execução | Raciocinar ≠ executar. Não altera dados ou regras sem permissão, não concede acessos, não envia mensagens nem publica por iniciativa própria [DECISÃO CONSOLIDADA]. |
| Dona dos dados dos produtos | Recebe contexto preparado e autorizado por operação; não tem acesso livre aos bancos de dados dos produtos [DECISÃO CONSOLIDADA]. |
| Memória comum entre produtos | Não mistura contextos nem compartilha memória entre produtos [DECISÃO CONSOLIDADA]. |
| Produto voltado ao usuário final | É infraestrutura consumida por produtos do Grupo X por contrato; quem conversa com o usuário final é o produto, com sua própria interface e regras. |
| A "GX IA EX" interna do Gospel X EX | [RISCO de confusão] Nas referências de origem, "GX IA EX" nomeia a inteligência apresentada dentro daquele produto. A GX-IA-EX deste documento é o projeto independente do Grupo X. O nome oficial é **GX-IA-EX — Inteligência Própria** [DECISÃO CONSOLIDADA]. |
| Garantia de risco zero | Contexto limitado reduz risco, não o elimina. Não se declara risco de vazamento inexistente [DECISÃO CONSOLIDADA]; ver capítulo 08. |
| Cópia do Ollama ou do Qwen | Utiliza/integra a tecnologia respeitando licença e condições de uso; os componentes próprios são construídos ao redor. Licenças verificadas documentalmente (Ollama MIT; Qwen3 open-weight Apache 2.0) exigem reconferência no artefato exato e validação jurídica antes de uso comercial/redistribuição [PENDÊNCIA]. |

Ficam **[SUPERADO]** e não devem ser reaproveitados como premissa: modelo/runtime "ainda
a escolher"; agente permanentemente ativo como padrão; pesquisa externa como capacidade
normal; cotas comerciais por usuário como requisito; risco zero por contexto limitado; e
a antiga arquitetura "GX IA — Motor Base" das referências de origem.

## 5. Princípios numerados

Os princípios PRIN-GX-01 a PRIN-GX-12 (renomeados na harmonização final de 25/12/2026 para não colidir com as pendências P-GX-01–12 do capítulo 15; conteúdo inalterado) traduzem as decisões consolidadas e as lições das
referências em regras de concepção. Onde o princípio apenas repete decisão do fundador,
está marcado [DECISÃO CONSOLIDADA]; onde é formulação técnica desta documentação, é
[PROPOSTA] a consolidar.

- **PRIN-GX-01 — Sob demanda, nunca por iniciativa própria** [DECISÃO CONSOLIDADA]. Toda
  execução nasce de solicitação de uma funcionalidade autorizada, com produto, usuário,
  operação e permissões identificados. Sem solicitação, não há trabalho.
- **PRIN-GX-02 — Um contexto por operação** [DECISÃO CONSOLIDADA]. A inteligência
  compreende somente o contexto autorizado da operação recebida: produto, usuário e
  finalidade delimitam o que entra.
- **PRIN-GX-03 — Sabe ≠ pode** [DECISÃO CONSOLIDADA]. Conhecer uma informação não autoriza
  usá-la em outra operação, para outro usuário ou outro produto. Capacidade de
  raciocínio não é autoridade.
- **PRIN-GX-04 — Contexto é contrato, não acesso livre** [PROPOSTA]. A inteligência recebe
  um pacote declarado, minimizado e autorizado; não descobre dados sozinha nem acessa
  banco de produto. O acesso é mediado pelo sistema autorizado.
- **PRIN-GX-05 — Negar por padrão** [PROPOSTA]. Sem classificação, autorização e finalidade
  declaradas, o dado não entra no contexto e a ação não acontece. Menor privilégio em
  identidade, ferramentas e credenciais (capítulos 07–09).
- **PRIN-GX-06 — Primeiro resolver sem IA** [PROPOSTA]. Se regra determinística, busca
  simples ou fluxo comum resolve, a inteligência não é acionada. Funções essenciais dos
  produtos não ficam reféns da GX-IA-EX: ela é desligável sem interromper o essencial
  (capítulo 12).
- **PRIN-GX-07 — Saída rotulada e incerta quando incerta** [PROPOSTA]. Toda saída declara
  natureza (gerada/sugerida/calculada/observada), proveniência e incertezas. Sem
  informação suficiente, admite a limitação ou pede encaminhamento — nunca fabrica
  resposta [DECISÃO CONSOLIDADA quanto a não inventar].
- **PRIN-GX-08 — Política fora do modelo** [PROPOSTA]. Regras de permissão e segurança
  vivem em componentes determinísticos ao redor do modelo, não apenas em instrução
  (prompt). O modelo propõe; o sistema dispõe. Nome ("Guardian" é candidato), autoridade
  e implementação da função de política são [PENDÊNCIA] (capítulo 08).
- **PRIN-GX-09 — Isolamento provado, não declarado** [PROPOSTA]. Isolamento entre produtos,
  usuários e operações é garantido por arquitetura, backend, políticas, permissões e
  **testes**, incluindo testes negativos de vazamento como portão (capítulo 14).
- **PRIN-GX-10 — Falhar de maneira segura** [DECISÃO CONSOLIDADA quanto ao não-risco-zero].
  Erro, dúvida de autorização ou saída inválida resultam em recusa, degradação ou
  encaminhamento humano — nunca em exposição de dado ou ação não autorizada.
- **PRIN-GX-11 — Substituibilidade sem reescrita** [PROPOSTA]. Contratos, contexto,
  conhecimento e auditoria são do Grupo X e não ficam reféns de formato irreversível.
  Isso **não** autoriza troca operacional de Ollama/Qwen: substituir pilar exige
  justificativa, comparação e decisão do fundador (capítulo 05).
- **PRIN-GX-12 — Fundador é a autoridade final** [DECISÃO CONSOLIDADA]. Recomendação
  técnica, decisão aprovada e permissão para executar são coisas distintas. Nada nesta
  documentação autoriza programar, instalar, contratar, gastar ou publicar.

## 6. Regras de identidade

- **RN-GX-01** [DECISÃO CONSOLIDADA] — Toda execução da GX-IA-EX exige solicitação
  originada de funcionalidade autorizada de um produto consumidor, identificando
  produto, usuário/ator, operação e finalidade. Execução sem solicitação é proibida,
  salvo função específica de monitoramento aprovada expressamente pelo fundador.
- **RN-GX-02** [DECISÃO CONSOLIDADA] — O contexto de uma operação contém somente
  informações autorizadas daquele produto, daquele usuário e daquela finalidade.
  Contexto de outro produto ou usuário não entra, nem como "ajuda" ao raciocínio.
- **RN-GX-03** [DECISÃO CONSOLIDADA] — Informação conhecida em uma operação não pode ser
  reutilizada em outra sem nova autorização (sabe ≠ pode). Memória não é compartilhada
  entre produtos.
- **RN-GX-04** [DECISÃO CONSOLIDADA] — A GX-IA-EX não acessa bancos de dados de produtos
  diretamente; todo dado chega mediado pelo sistema autorizado, em pacote de contexto ou
  por ferramenta autorizada.
- **RN-GX-05** [DECISÃO CONSOLIDADA] — Pesquisa externa não é capacidade padrão nem
  autônoma; só existe como capacidade específica solicitada e autorizada por operação,
  com escopo e fontes definidos.
- **RN-GX-06** [DECISÃO CONSOLIDADA] — A direção econômica é evitar cobrança por
  interação e não impor cotas comerciais por usuário como requisito arquitetural.
  Controles técnicos antiabuso, de concorrência e de consumo de recursos são
  obrigatórios e não se confundem com cota comercial.
- **RN-GX-07** [DECISÃO CONSOLIDADA] — Nenhum documento, interface ou comunicação da
  GX-IA-EX pode prometer risco zero de vazamento, erro ou uso indevido. Riscos são
  nomeados e tratados (capítulos 08 e 15).
- **RN-GX-08** [PROPOSTA] — Decisões particulares de um produto consumidor (entidades,
  regras de domínio, proibições próprias) não viram regra universal da GX-IA-EX sem
  consolidação própria; e regra da GX-IA-EX não altera regra de produto sem contrato
  (capítulo 10).

## 7. Relação com os produtos do Grupo X

PET X, ARKA EX e Gospel X são **consumidores futuros** candidatos da GX-IA-EX. Este
capítulo não decide ordem de conexão, primeiras tarefas nem dono de contrato de cada
lado [PENDÊNCIA do fundador]; registra apenas o desenho da relação, válido para qualquer
consumidor:

| Aspecto | Desenho da relação |
|---|---|
| Quem chama | Funcionalidade do produto, pelo contrato do capítulo 10; nunca o usuário final diretamente na GX-IA-EX. |
| O que o produto entrega | Solicitação tipada + contexto minimizado e autorizado daquela operação, com finalidade e escopo declarados. |
| O que a GX-IA-EX devolve | Resultado tipado, rotulado, com confiança/incertezas e identificação de modelo/versão [PROPOSTA]. |
| O que nunca atravessa | Dados, memória ou contexto de outro produto; credenciais amplas; acesso direto a banco. |
| Quem decide sobre a saída | O produto e, quando a classe de ação exigir, uma pessoa identificável (capítulo 02). A saída é insumo auditável, nunca prova nem decisão por si. |
| Se a GX-IA-EX cair | O produto degrada com graça: função essencial continua sem IA (capítulo 12). |

Notas por consumidor, sem decidir ordem:

- **PET X** — a documentação vigente do PET X já trata a IA como serviço externo por
  contrato, com porta única versionada, minimização de contexto, validação de saída,
  kill switch e degradação graciosa. É a referência mais exigente do lado consumidor; o
  contrato concreto de integração continua [PENDÊNCIA] de apresentação e aprovação.
  Decisões internas do PET X (módulos, proibições de domínio animal) não viram obrigação
  universal da GX-IA-EX (RN-GX-08).
- **ARKA EX** — consumidor futuro; contexto e regras próprios a especificar no seu
  contrato. Nenhuma premissa de domínio é herdada automaticamente.
- **Gospel X** — consumidor futuro; atenção redobrada ao risco de confusão de nome com a
  "GX IA EX" interna daquele produto. Referências históricas do Gospel X ensinam
  princípios (contexto como contrato, sabe ≠ pode, degradação segura), mas sua
  arquitetura específica (motor-ponte para "inteligência da web", stack e canais)
  **não** é herdada como arquitetura da GX-IA-EX.

## 8. Exemplo de operação (identidade em ação)

Um produto solicita: "resumir as notas autorizadas deste usuário sobre o tema X". A
GX-IA-EX identifica produto, usuário, operação e permissões; recebe somente as notas
autorizadas; resume; valida a saída; devolve o resumo rotulado como gerado, com
incertezas se houver. Ela não consulta notas de outro usuário "para comparar", não
pesquisa a internet "para enriquecer", não guarda o resumo na memória de outro produto e
não envia o resumo a ninguém: quem decide o destino é o produto solicitante. Se as notas
não contêm o tema, responde que não há informação suficiente no contexto autorizado.

### 8.1 Ferramenta desenvolvedora não é a inteligência em execução [DECISÃO CONSOLIDADA]

Google AI Studio é a ferramenta desenvolvedora indicada pelo fundador. Não é pilar obrigatório da arquitetura de produção, não é automaticamente o ambiente de hospedagem do Ollama e não é a GX-IA-EX. **RN-GX-161** — A desenvolvedora está autorizada a usar o Gemini disponibilizado dentro do Google AI Studio como ferramenta auxiliar de desenvolvimento, análise, geração de código, depuração e execução de testes; esse uso faz parte do ambiente de trabalho da desenvolvedora e não altera os pilares. Não autoriza nem implica, porém, dependência da Gemini API na inteligência em execução: é proibido introduzir `GEMINI_API_KEY`, Gemini API ou outro serviço comercial de IA como dependência obrigatória da aplicação entregue para atender solicitações dos produtos. Recursos de desenvolvimento/testes não são empacotados como dependências de produção, e testes com ferramentas externas usam somente dados sintéticos ou mascarados, sem exposição indevida de dados reais. A GX-IA-EX utiliza núcleo próprio, Ollama e Qwen 3:8B como pilares de referência. Integração desse tipo gerada automaticamente pela desenvolvedora deve ser removida ou substituída pelo contrato da GX-IA-EX, salvo decisão expressa posterior do fundador. **RN-GX-162** — Aplicação, central e runtime exigem topologia de rede definida e protegida e interface segura e versionada; não se presume acesso automático de aplicação em nuvem a Ollama em ambiente privado.

## 9. Critérios de aceitação

- **CA-GX-01** — Diante de solicitação sem produto, usuário, operação ou finalidade
  identificados, a GX-IA-EX recusa sem executar inferência e registra a recusa
  (verificável em teste de contrato, capítulo 14).
- **CA-GX-02** — Em teste de isolamento, contexto preparado para o produto A não
  aparece, nem por inferência direta, em resposta a solicitação do produto B ou de outro
  usuário do mesmo produto.
- **CA-GX-03** — Nenhuma capacidade padrão da GX-IA-EX realiza acesso a rede externa;
  acesso externo só ocorre em operação cuja autorização específica esteja registrada.
- **CA-GX-04** — Toda saída entregue ao consumidor carrega rótulo de natureza e, quando
  aplicável, incertezas declaradas; saída fora do esquema contratado é descartada, nunca
  entregue "como veio".
- **CA-GX-05** — Com a GX-IA-EX desligada (kill switch), as funções essenciais
  declaradas de cada produto consumidor continuam operando em modo degradado
  documentado.
- **CA-GX-06** — Documentos e interfaces não contêm promessa de risco zero nem cota
  comercial por usuário apresentada como requisito da arquitetura; revisão documental
  registra a conferência.

## 10. Pendências do fundador

1. **[PENDÊNCIA] Primeiras tarefas e ordem dos produtos consumidores.** Alternativas:
  (a) começar por um produto com tarefas delimitadas e aprovação humana; (b) conectar
  vários produtos em tarefas simples ao mesmo tempo. Vantagem de (a): validar isolamento
  e qualidade com superfície pequena. Risco de (b): multiplicar contratos antes de
  provar o núcleo. **Recomendação [PROPOSTA]: (a).** Registrado como pendência; nenhuma
  ordem está decidida.
2. **[PENDÊNCIA] Classes de dado que nunca saem do perímetro.** Impacta capítulos 06, 08
  e 09. Recomendação [PROPOSTA]: nomear as classes antes de qualquer capacidade externa
  ser desenhada.
3. **[PENDÊNCIA] Qualidade mínima aceitável por tarefa em PT-BR** e quem avalia
  (capítulo 14). Sem isso, "funciona" não é verificável.

## 11. Glossário essencial

| Termo | Significado nesta documentação |
|---|---|
| **Runtime** | Software que executa o modelo (Ollama). Não é o modelo. |
| **Modelo** | Rede de pesos que gera texto (Qwen 3:8B, `qwen3:8b`). Não é runtime nem sistema completo. |
| **Contexto** | Pacote de informações autorizado e minimizado entregue para uma operação. Não é acesso a banco. |
| **Operação** | Unidade delimitada de trabalho: produto + usuário/ator + finalidade + permissões + solicitação. |
| **Consumidor** | Produto do Grupo X que solicita a GX-IA-EX por contrato (capítulo 10). |
| **Pesquisa interna autorizada** | Consultar base/conhecimento/contexto que o sistema entregou ou autorizou para a operação. |
| **Pesquisa/navegação externa** | Acessar internet, sites ou serviços de terceiros. Só como capacidade específica autorizada. |
| **Classe de ação** | Agrupamento do que a inteligência pode fazer sozinha, com aprovação ou nunca (capítulo 02). |
| **Camada de política** | Componente determinístico fora do modelo que permite, nega ou exige aprovação (capítulo 08). "Guardian" é nome candidato [PROPOSTA]. |
| **Degradação graciosa** | Continuar o essencial sem IA, com alternativa determinística ou recusa honesta (capítulo 12). |
| **Kill switch** | Desligamento rápido por operação, módulo/produto ou total, como operação normal prevista. |
| **Sabe ≠ pode** | Conhecer não autoriza usar; raciocinar não autoriza executar. |

## 12. Referências cruzadas

Capacidades e classes de ação: capítulo 02. Componentes e fluxo: capítulo 03.
Orquestração: capítulo 04. Pilares, artefato e operação: capítulo 05. Memória e
conhecimento: capítulo 06. Ferramentas: capítulo 07. Política e segurança: capítulo 08.
Identidade e isolamento: capítulo 09. Contratos: capítulo 10. Auditoria: capítulo
11. Falhas: capítulo 12. Operação e custos: capítulo 13. Testes: capítulo 14. Riscos e
  decisões: capítulo 15. Preparação para desenvolvimento: capítulo 16.
