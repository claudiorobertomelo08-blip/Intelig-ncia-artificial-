# Anexo — Fontes classificadas da GX-IA-EX

> **Estado em 25/12/2026:** inventário resumido e referenciado a partir de
> `05-inventario-fontes-e-mapa.md` (Missão 01). Consulta de todas as fontes:
> 25/12/2026. Este anexo não duplica integralmente o inventário original,
> que permanece a referência completa com URLs, notas e afirmações sustentadas.

## 1. Objetivo e regra de uso

Registrar de onde veio cada afirmação técnica da concepção, com nível de
verificação honesto, para que nenhuma decisão se apoie em fonte que não foi
lida. Regras:

- **Fonte secundária ou resumo de busca não sustenta decisão de adoção** sem
  fonte primária correspondente [PROPOSTA].
- Comparativos de runtime/modelo/API são **histórico/contingência**: os
  pilares Ollama + Qwen 3:8B já estão [DECISÃO CONSOLIDADA] (cap. 05, 15).
- Licença, preço, versão e regulação mudam: conferir arquivo/versão exata
  antes de qualquer decisão comercial, jurídica ou de gasto.
- Fonte nova entra neste anexo com tema, confiabilidade e verificação antes
  de sustentar afirmação em capítulo.

## 2. Contagem auditada

| Medida | Valor |
|---|---|
| Entradas no inventário | **41** |
| Fontes únicas (URLs distintas) | **40** — RAGAS duplicada nas entradas 13 e 29 |
| Lidas integralmente | **4** (entradas 1, 14, 20 e 30) |
| Por resumo de busca | **37** |
| Autor individual | não consta em nenhuma entrada do inventário original |
| Data de publicação/atualização | só onde indicada na tabela |

## 3. Níveis de verificação e confiabilidade

| Verificação | Significado | Uso permitido |
|---|---|---|
| Lida integralmente | página aberta e lida por completo no texto retornado | sustenta afirmação dentro do que a página diz |
| Resumo de busca | só o trecho retornado pela busca foi usado | orienta pesquisa; confirmar na fonte primária antes de decidir |

| Confiabilidade | Critério resumido |
|---|---|
| Alta | documentação/especificação oficial ou órgão público, lida integralmente |
| Média-alta/Alta (rebaixada: resumo) | fonte forte, mas só resumo de busca foi lido |
| Média/Baixa-média | fonte não primária ou não aberta integralmente |
| Baixa-média (secundária) | comparativo/blog secundário; útil como mapa, não como prova |

## 4. Mapa afirmação → fontes

| Tema / afirmações | Entradas | Força atual |
|---|---:|---|
| Execução, quantização, licenças, custo de inferência (comparativo histórico) | 1–6 | forte nas lidas integralmente; demais a confirmar |
| RAG, busca híbrida, memória, avaliação de recuperação | 7–13 | predominantemente secundária/resumo |
| Orquestração, MCP, aprovação humana, sandbox | 14–19 | forte nas lidas integralmente; demais a confirmar |
| Prompt injection, OWASP, guardrails/política de segurança | 20–25 | forte nas lidas integralmente; demais a confirmar |
| Avaliação, contaminação, red team, regressão | 26–29 | predominantemente secundária/resumo |
| LGPD/ANPD aplicada a IA | 30–34 | forte nas lidas integralmente; demais a confirmar |
| Observabilidade e custos/FinOps | 35–38 | predominantemente secundária/resumo |
| RAG × LoRA/fine-tuning × instrução | 39–41 | predominantemente secundária/resumo |

## 5. Inventário resumido (41 entradas)

Tema: 1 execução · 2 RAG/memória · 3 orquestração · 4 segurança ·
5 avaliação · 6 LGPD · 7 observabilidade/custos · 8 ajuste fino × RAG.
URL completa, nota original e afirmações sustentadas: inventário da Missão 01.

| # | Tema | Fonte (domínio) | Publicação | Verificação | Confiabilidade |
|---:|---:|---|---|---|---|
| 1 | 1 | Welcome to vLLM (docs.vllm.ai) | não consta | lida integralmente | Alta |
| 2 | 1 | Use modelos de IA localmente · Hugging Face (huggingface.co) | não consta | resumo de busca | Média/Baixa-média |
| 3 | 1 | Otimizar inferência de LLMs com GPUs no GKE (cloud.google.com) | não consta | resumo de busca | Média/Baixa-média |
| 4 | 1 | llama.cpp vs vLLM vs Ollama vs SGLang (infrax.site) | não consta | resumo de busca | Baixa-média |
| 5 | 1 | Open-Weight Licenses Compared (9to5ai.tech) | não consta | resumo de busca | Baixa-média |
| 6 | 1 | Open-weight model licences for commercial use (aparatus.in) | não consta | resumo de busca | Baixa-média |
| 7 | 2 | Tuned lexical search rivals dense retrieval in RAG (scienmag.com) | não consta | resumo de busca | Média/Baixa-média |
| 8 | 2 | Parser, Chunking, and Embedding Interactions in RAG (arxiv.org) | não consta | resumo de busca | Média-alta (rebaixada) |
| 9 | 2 | Memory for Autonomous LLM Agents (arxiv.org) | não consta | resumo de busca | Média-alta (rebaixada) |
| 10 | 2 | GraphRAG (microsoft.com) | não consta | resumo de busca | Média-alta (rebaixada) |
| 11 | 2 | The evolution of GraphRAG (microsoft.com) | não consta | resumo de busca | Média-alta (rebaixada) |
| 12 | 2 | pgvector vs. Qdrant (exabase.io) | não consta | resumo de busca | Baixa-média |
| 13 | 2 | RAG Evaluation with RAGAS (vfuturemedia.com) | não consta | resumo de busca | Média/Baixa-média |
| 14 | 3 | Tools — Model Context Protocol (modelcontextprotocol.io) | revisão 2025-06-18 | lida integralmente | Alta |
| 15 | 3 | Specification — Model Context Protocol (modelcontextprotocol.io) | revisão 2025-03-26 | resumo de busca | Média-alta (rebaixada) |
| 16 | 3 | Human-in-the-loop — LangChain Docs (docs.langchain.com) | não consta | resumo de busca | Média-alta (rebaixada) |
| 17 | 3 | Human-in-the-loop agents with interrupt (langchain.com) | não consta | resumo de busca | Média/Baixa-média |
| 18 | 3 | Firecracker vs gVisor vs containers (dev.to) | não consta | resumo de busca | Baixa-média |
| 19 | 3 | How to Sandbox AI Agent Code (syntrox.io) | não consta | resumo de busca | Baixa-média |
| 20 | 4 | Prompt Injection — OWASP GenAI (genai.owasp.org) | não consta | lida integralmente | Alta |
| 21 | 4 | OWASP 2025 Top 10 Risks for LLMs (genai.owasp.org) | 2024-11-17 (na URL) | resumo de busca | Média-alta (rebaixada) |
| 22 | 4 | ASI08: Cascading Failures (genai.owasp.org) | não consta | resumo de busca | Média-alta (rebaixada) |
| 23 | 4 | AI Security: OWASP LLM Top 10 (samirsahoo.github.io) | não consta | resumo de busca | Baixa-média |
| 24 | 4 | NVIDIA-NeMo/Guardrails (github.com) | não consta | resumo de busca | Média-alta (rebaixada) |
| 25 | 4 | AI Runtime Security FAQ — NeMo Guardrails (docs.nvidia.com) | não consta | resumo de busca | Média-alta (rebaixada) |
| 26 | 5 | Contamination Inflates Scores (arxiv.org) | não consta | resumo de busca | Média-alta (rebaixada) |
| 27 | 5 | NIST AI RMF and red teaming (airedteamingservices.com) | não consta | resumo de busca | Baixa-média |
| 28 | 5 | NIST AI 600-1 Explained (anaconda.com) | não consta | resumo de busca | Baixa-média |
| 29 | 5 | RAG Evaluation with RAGAS (vfuturemedia.com) — **duplicada da 13** | não consta | resumo de busca | Média/Baixa-média |
| 30 | 6 | Agenda Regulatória ANPD 2027–2028 (gov.br/anpd) | 22/12/2026 | lida integralmente | Alta |
| 31 | 6 | Nota Técnica nº 46/2024 — caso Meta (sei.anpd.gov.br) | não consta | resumo de busca | Média-alta (rebaixada) |
| 32 | 6 | LGPD e inteligência artificial (strong.com.br) | não consta | resumo de busca | Baixa-média |
| 33 | 6 | IA e LGPD (itaccept.com.br) | não consta | resumo de busca | Baixa-média |
| 34 | 6 | LGPD e Inteligência Artificial — Atlas da IA (atlasdaia.com) | não consta | resumo de busca | Baixa-média |
| 35 | 7 | OpenTelemetry GenAI semantic conventions (dev.to) | não consta | resumo de busca | Baixa-média |
| 36 | 7 | LLM observability: traces and GenAI conventions (agentsfordevs.com) | não consta | resumo de busca | Baixa-média |
| 37 | 7 | FinOps for AI (expertstack.tech) | não consta | resumo de busca | Baixa-média |
| 38 | 7 | FinOps Best Practices for LLM Applications (vectoringai.com) | não consta | resumo de busca | Baixa-média |
| 39 | 8 | Choosing Between RAG, LoRA and Fine-Tuning (fffclaypool.github.io) | não consta | resumo de busca | Média-alta (rebaixada) |
| 40 | 8 | RAG vs Fine-Tuning (vfuturemedia.com) | não consta | resumo de busca | Baixa-média |
| 41 | 8 | RAG vs Fine-Tuning: When to Use Which (llmsresearch.com) | não consta | resumo de busca | Baixa-média |

## 6. Fontes oficiais dos pilares (fora das 41 entradas)

Verificadas separadamente na revisão da Missão 01 e **reverificadas na
harmonização final em 25/12/2026**; não fazem parte das 41 entradas originais
(contagem das 41 preservada). Fonte resumida não é apresentada como lida
integralmente: nível de verificação declarado por linha.

| Fonte oficial | O que sustenta | Verificação em 25/12/2026 / limite |
|---|---|---|
| https://docs.ollama.com/api/authentication | API local `http://localhost:11434` não exige autenticação; chave/login são da nuvem Ollama | lida integralmente |
| https://docs.ollama.com/api/introduction | URLs base locais `/api`, `/v1`; omitir autorização na inferência local | lida integralmente |
| https://docs.ollama.com/faq e https://docs.ollama.com/context-length (via https://docs.ollama.com/llms-full.txt) | bind padrão 127.0.0.1:11434; `OLLAMA_HOST`; proxy; `OLLAMA_ORIGINS`; contexto por VRAM; endpoints de inferência/gestão | trechos relevantes lidos; arquivo completo não lido linha a linha; divergências internas de contexto registradas no cap. 05/fontes, sem harmonizar no chute |
| https://raw.githubusercontent.com/ollama/ollama/main/LICENSE | licença do **runtime**: MIT | lida integralmente; página HTML do repositório falhou, usado o LICENSE bruto oficial |
| https://github.com/QwenLM/Qwen3 | Qwen3 open-weight Apache 2.0; `ollama serve` + `ollama run qwen3:8b` (só registrado, não executado); Ollama v0.9.0+ recomendado | lida integralmente na extração |
| https://ollama.com/library/qwen3/tags | tags 8b: `qwen3:8b`/`latest`/`8b-q4_K_M` mesmo ID curto `500a1f067a9f`, 5.2GB, contexto exibido 40K; `8b-q8_0` 8.9GB; `8b-fp16` 16GB | lida integralmente; ID curto não é digest completo verificado |
| https://huggingface.co/Qwen/Qwen3-8B-GGUF e .../blob/main/LICENSE | artefato GGUF oficial, quantizações q4_K_M/q5_0/q5_K_M/q6_K/q8_0; licença do **artefato**: Apache 2.0 | lidas integralmente na extração, com cache da ferramenta (11/12 e 17/12/2026), não leitura ao vivo de 25/12 |

Licença do runtime (MIT) é distinta da licença do artefato exato do modelo
(Apache 2.0); nenhuma substitui a outra. Antes de adotar artefato: conferir
e arquivar digest/hash completo quando disponível, tag, quantização, origem
e LICENSE exatos, com validação jurídica (cap. 15, P-GX-07). Não verificado:
digest SHA-256 completo de `qwen3:8b`, equivalência byte a byte Ollama×HF,
RAM/VRAM mínima oficial e recomendação oficial explícita de
autenticação/firewall/VPN — proteções do cap. 05 são decisão da GX-IA-EX.

### Complementação futura de fontes primárias [PENDÊNCIA organizada]

Sem refazer indiscriminadamente as 41 entradas, priorizar fonte primária
lida integralmente onde sustenta decisão de implementação: segurança
(documentação oficial/OWASP/NIST), LGPD (lei/ANPD), RAG/memória
(documentação/paper original), avaliação (metodologia original) e operação
(documentação oficial de observabilidade/runtime). Cada fonte nova entra aqui
antes de sustentar afirmação em capítulo, com data e nível de verificação.

## 7. Referências internas do Grupo X (não são fontes externas)

Documentos de Gospel X EX e PET X citados na síntese da Missão 01 são
**referências de concepção**, classificadas na origem e reclassificadas na
GX-IA-EX: decisão de outro produto não vira decisão aqui (cap. 15,
RN-GX-147). A página GX IA — Motor Base está [SUPERADO] e não sustenta
afirmação vigente. O detalhe de cada referência, sua classificação na origem
e o que foi ou não transportado está na síntese da Missão 01, não neste anexo.

## 8. Correções e limites de verificação [RISCO]

- Contagem corrigida: não são 41 fontes únicas; são 41 entradas e 40 URLs
  únicas. Entradas 13 e 29 são a mesma fonte RAGAS.
- 37 entradas por resumo de busca: afirmações detalhadas atribuídas a elas
  não foram lidas na página completa e devem ser confirmadas antes de decisão.
- Temas 7 e 8 apoiam-se integralmente em fontes secundárias; licenças,
  comparação de runtimes, sandbox, NIST e interpretação de LGPD também
  dependem de secundárias/resumos em parte das entradas.
- Papers arXiv sem autores/data no inventário, URL SEI longa/frágil e URLs
  http devem ser reconferidos/arquivados antes de citação formal.
- Nenhuma afirmação dependente de fonte não verificável foi mantida como
  decisão; fica como [PROPOSTA]/hipótese a validar.
- [PENDÊNCIA] Substituir, nas etapas seguintes, secundárias por fontes
  primárias (documentação oficial, lei, NIST, papers lidos integralmente)
  nos temas que sustentarem decisão.

## 9. Como citar nos capítulos

Citação mínima: tema, entrada(s) deste anexo e nível de verificação quando a
afirmação for sensível. Exemplo: “injection indireta não é eliminável por
instrução ao modelo (anexo, entrada 20, lida integralmente)”. Afirmação sem
fonte neste anexo ou sem registro de decisão é opinião/proposta e deve ser
classificada como tal.

## 10. Síntese do que cada tema sustenta na concepção

Resumo do uso feito das fontes; detalhe e ressalvas na pesquisa externa da
Missão 01. Nada aqui transforma proposta em decisão.

### Tema 1 — Execução e licenças (entradas 1–6)
- Quantização reduz memória, mas pode degradar qualidade de forma desigual
  por tarefa/idioma: medir na avaliação própria (cap. 14).
- Memória de execução = pesos + cache de contexto + overhead; “cabe” sem
  contexto/concorrência definidos não é critério (cap. 05, 13).
- “Pesos abertos” não é sinônimo de código aberto; a licença válida é a do
  checkpoint exato (cap. 05; P-GX-07 no cap. 15).
- Comparativos de runtime são histórico: Ollama já é o pilar decidido.

### Tema 2 — RAG e memória (entradas 7–13)
- Busca híbrida (lexical + vetorial + reordenação) tende a ser mais robusta
  que só vetor; baseline lexical bem ajustado continua competitivo.
- Memória exige política de escrita, consolidação, retenção e apagamento;
  sem política, vira depósito de erro e dado pessoal (cap. 06).
- Filtro de permissão precisa atuar na recuperação, antes do prompt.

### Tema 3 — Orquestração e ferramentas (entradas 14–19)
- O modelo propõe chamada estruturada; quem executa é o sistema, que valida,
  autoriza, limita e registra (cap. 07).
- A especificação MCP lida integralmente recomenda confirmação humana,
  validação, limite de taxa, registro e tratar anotações como não confiáveis.
- Código gerado é não confiável: sandbox sem segredos, rede negada por padrão.

### Tema 4 — Segurança (entradas 20–25)
- Injection indireta é estrutural: instrução e dado chegam no mesmo fluxo;
  nenhuma mitigação elimina o risco (entrada 20, lida integralmente).
- Defesa é arquitetural: menor privilégio, ferramentas estreitas, política
  fora do modelo, aprovação humana para consequência (caps. 08, 09).
- Guardrail probabilístico não substitui política determinística.

### Tema 5 — Avaliação (entradas 26–29)
- Benchmark público sofre contaminação e não mede tarefa, PT-BR nem uso de
  ferramenta: conjunto privado em camadas é necessário (cap. 14).
- Regressão a cada troca de modelo/instrução/ferramenta/política e red team
  estruturado fazem parte do aceite, não são enfeite.

### Tema 6 — LGPD/ANPD (entradas 30–34)
- Prompt, log, embedding e memória com dado pessoal são tratamento sob a
  LGPD; contexto religioso pode ser dado sensível (caps. 06, 08, 09).
- A ANPD incluiu IA generativa na Agenda Regulatória 2027–2028 (entrada 30,
  lida integralmente, publicada em 22/12/2026).
- Interpretação jurídica das fontes secundárias não é parecer: P-GX-07.

### Tema 7 — Observabilidade e custos (entradas 35–38)
- Rastreio por tarefa (modelo, recuperação, ferramenta, aprovação, custo),
  com conteúdo minimizado por padrão (cap. 11).
- Métrica honesta: custo por tarefa concluída e aprovada dentro do nível de
  serviço; capacidade própria cobra por tempo, ociosa ou não (cap. 13).
- Tema apoiado só em fontes secundárias: confirmar antes de adotar padrão.

### Tema 8 — RAG × LoRA/fine-tuning × instrução (entradas 39–41)
- Falha de conhecimento/atualidade/citação aponta para RAG; falha de
  comportamento/formato, para instrução primeiro e só depois ajuste leve.
- Não usar peso do modelo como banco de fatos nem treinar com dado pessoal
  sem base e apagamento viável. Ajuste de pesos não decorre dos pilares.

## 11. Referências cruzadas

Cap. 00 (como ler), 05 (pilares/licenças), 06 (RAG/memória), 07 (ferramentas/
sandbox), 08 (segurança/OWASP), 11 (observabilidade), 13 (custos/FinOps),
14 (avaliação/red team), 15 (riscos/pendências, P-GX-07 jurídico),
16 (preparação). Inventário completo: Missão 01,
`05-inventario-fontes-e-mapa.md` e `pesquisa-tecnica-externa.md`.
