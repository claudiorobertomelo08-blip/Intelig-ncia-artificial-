# 18 — Registro de decisões aprovadas pelo fundador — 25/12/2026

> **Classificação:** decisões consolidadas e diretrizes aprovadas pelo fundador. Este registro complementa o capítulo 15 e deve ser harmonizado com os capítulos temáticos antes da implementação. Não autoriza, por si só, desenvolvimento, gasto, alteração de produto, integração ou publicação em produção.

## 1. Diretriz econômica transversal [DECISÃO CONSOLIDADA]

A GX-IA-EX deverá buscar, em cada etapa, a solução tecnicamente adequada de **menor custo total possível**, aproveitando recursos e componentes já disponíveis e evitando contratação, infraestrutura ociosa, dependências comerciais por interação e complexidade desnecessária. A redução de custo nunca poderá comprometer segurança, privacidade, confiabilidade, qualidade ou requisitos legais.

Toda comparação econômica deverá considerar custo total de propriedade (TCO), incluindo implantação, operação, manutenção, armazenamento, energia/compute, suporte, atualização, recuperação e custo por tarefa concluída e aceita. Não contratar nem assumir despesa sem estudo e autorização expressa do fundador.

## 2. Dados e saída para serviços externos — P-GX-03 [DECISÃO CONSOLIDADA]

- A regra padrão é **não enviar dados privados, pessoais, sensíveis, credenciais, memórias ou contextos internos de produtos a serviços externos**.
- Dados públicos ou efetivamente agregados/minimizados somente poderão sair quando houver finalidade definida, necessidade demonstrada, classificação, controles e autorização expressa aplicável.
- Em caso de dúvida sobre classificação, finalidade ou autorização, a saída é negada.
- A autorização para uso de ferramenta de desenvolvimento não constitui autorização para transferir dados reais de produto.

## 3. Memória entre tarefas — P-GX-05 [DECISÃO CONSOLIDADA]

- No início, a GX-IA-EX **não manterá memória persistente entre tarefas/conversas**.
- Cada solicitação recebe apenas o contexto mínimo autorizado para aquela operação.
- Memória persistente futura será um módulo separado e permanecerá desativada até existir política aprovada de titularidade, finalidade, consentimento quando aplicável, acesso, correção, retenção, exclusão e propagação do apagamento, além da validação jurídica pertinente.
- Memória de um produto, usuário ou organização não poderá ser reutilizada livremente por outro.

## 4. Substituição de Ollama ou Qwen — P-GX-10 [DECISÃO CONSOLIDADA]

Manter Ollama como runtime de partida e Qwen 3:8B (`qwen3:8b`) como modelo de referência. Não substituir por novidade, publicidade ou benchmark isolado. Uma proposta de substituição só poderá ser apresentada se medições representativas demonstrarem limitação relevante e comparação objetiva comprovar benefício, considerando qualidade por tarefa, português, latência, recursos, segurança, licença, compatibilidade e TCO. Qualquer substituição depende de nova decisão expressa do fundador.

## 5. Monitoramento contínuo — P-GX-11 [DECISÃO CONSOLIDADA]

Não haverá monitoramento autônomo contínuo como comportamento padrão. A GX-IA-EX funciona sob demanda. Qualquer exceção futura deverá ser uma função específica, com finalidade, fontes, escopo, frequência, duração, dados acessados, limites, custo, responsável e autorização expressa do fundador. Monitoramento amplo e indefinido não está autorizado.

## 6. Função de segurança — P-GX-12 [DECISÃO CONSOLIDADA — autoridade funcional; nome pendente]

A arquitetura deverá possuir controle de segurança e autorização independente do modelo, fora do controle decisório do próprio modelo, com capacidade técnica de negar, bloquear ou pausar operações e acionar falha segura. O modelo não pode conceder a si próprio permissões, alterar políticas ou remover bloqueios. A autoridade técnica deverá ser explícita, auditável e testável. O nome “Guardian” permanece apenas como candidato; o nome final e a atribuição organizacional de responsabilidade ainda exigem definição do fundador antes de operações com consequências ou produção.

## 7. Permissões e classes de ação — P-GX-04 [DECISÃO CONSOLIDADA — princípio; catálogo detalhado pendente]

Adotar três classes gerais:
1. **Automático, sem efeito externo:** interpretar, resumir, classificar, analisar e elaborar rascunhos dentro do contexto autorizado.
2. **Aprovação humana antes da consequência:** enviar, publicar, alterar dados, acionar integrações ou executar qualquer operação com efeito externo ou impacto sobre pessoas/produtos.
3. **Sempre proibido:** ultrapassar permissões, cruzar dados entre usuários/produtos sem autorização, revelar segredos, contornar controles ou executar finalidade não autorizada.

O catálogo concreto de ferramentas, exceções e níveis de risco deverá ser especificado e aprovado antes de cada integração. A classificação geral não libera nenhuma ferramenta por si só.

## 8. Qualidade mínima — P-GX-06 [DECISÃO CONSOLIDADA — método; limiares por tarefa pendentes]

Não adotar um percentual universal de acerto. Cada tarefa terá conjunto de avaliação próprio, critérios observáveis, limiar proporcional ao risco, testes de regressão e tratamento de incerteza. Tarefas de maior impacto exigem revisão humana. Uma tarefa que não atingir seus critérios não será liberada para uso real; deverá ter escopo reduzido, controles reforçados ou permanecer sem IA. Os limiares concretos serão definidos após selecionar as primeiras tarefas e construir evidências.

## 9. Validação jurídica e dados de teste — P-GX-07 [DIRETRIZ CONSOLIDADA; validação pendente]

Até a validação jurídica/LGPD e a conferência das licenças dos artefatos exatos, desenvolvimento e avaliação deverão usar dados sintéticos ou adequadamente mascarados. Não usar dados reais de pessoas em piloto ou produção antes de validar finalidade, base legal, transparência, retenção, direitos dos titulares, segurança e necessidade de RIPD quando aplicável, além das licenças e obrigações de distribuição/uso comercial.

## 10. Dimensionamento e custos — P-GX-08 [MÉTODO CONSOLIDADO; medições pendentes]

O estudo técnico deverá começar pelas tarefas e critérios de qualidade aprovados, medir Ollama + Qwen 3:8B em condições representativas e comparar cenários de menor custo total que atendam aos requisitos. Registrar hardware, quantização, contexto, concorrência, latência, disponibilidade, consumo, armazenamento, manutenção, segurança e custo por tarefa aceita. Não escolher infraestrutura nem contratar serviço apenas por estimativa genérica.

P-GX-09 permanece separada: estudo de custo não é autorização de gasto. Qualquer orçamento, contratação, compra ou compromisso financeiro exige proposta específica e aprovação expressa do fundador.

## 11. ARKA EX como referência de validação — P-GX-02 [DECISÃO CONSOLIDADA — escopo delimitado]

- A GX-IA-EX permanece um produto/infraestrutura independente, com repositório, arquitetura, runtime, modelo, governança e ciclo de desenvolvimento próprios.
- O ARKA EX será o **primeiro produto de referência para estudo de caso, desenho de cenários e validação controlada** da futura capacidade de integração, sem ser incorporado à GX-IA-EX nem se tornar automaticamente dependente dela.
- A equipe desenvolvedora poderá estudar o ARKA EX e preparar testes externos, não invasivos e somente de leitura, sem alterar código, banco de dados, infraestrutura, configurações, usuários ou fluxos do ARKA EX.
- Não está autorizada por este registro qualquer integração, alteração ou implantação da GX-IA-EX no ARKA EX, nem execução de testes que afetem usuários, dados ou disponibilidade.
- Teste conectado à produção, ainda que somente de leitura, depende de plano técnico delimitado, autorização específica, dados e credenciais apropriados, controles de privacidade, janela/limites e possibilidade de interrupção. Testes que escrevam dados ou alterem comportamento exigem autorização separada e plano de reversão.
- O uso do ARKA EX como referência não significa que ele será necessariamente o primeiro consumidor em produção. Essa decisão será tomada após avaliação dos resultados e aprovação do fundador.

## 12. Pendências que permanecem abertas

- **P-GX-01:** primeiras tarefas reais e escopo inicial da GX-IA-EX.
- **P-GX-02 (parcial):** ordem efetiva dos produtos consumidores e eventual integração/produção; ARKA EX é referência inicial, não implantação autorizada.
- **P-GX-04 (parcial):** catálogo detalhado de ferramentas, exceções e matriz por tarefa/risco.
- **P-GX-06 (parcial):** limiares e conjunto de avaliação específicos por tarefa.
- **P-GX-07:** validação jurídica efetiva, responsável e momento de conclusão.
- **P-GX-08:** medições e dimensionamento real.
- **P-GX-09:** orçamento e autorização de qualquer gasto.
- **P-GX-12 (parcial):** nome final e atribuição organizacional formal da responsabilidade de segurança.

## 13. Portão de autorização

Este registro consolida decisões documentais. **Não autoriza início de programação, contratação, instalação, acesso a dados reais, integração com ARKA EX, mudança de código/infraestrutura de qualquer produto ou entrada em produção.** Cada uma dessas etapas exige autorização específica do fundador, respeitando os portões e critérios do capítulo 16.



## 14. Integração dos produtos consumidores — princípio arquitetural [DECISÃO CONSOLIDADA]

A GX-IA-EX será uma inteligência central independente. Cada produto que vier a utilizá-la receberá um adaptador próprio, construído sobre uma interface central segura e versionada. O adaptador transmitirá somente o contexto mínimo autorizado e receberá respostas tipadas; o produto consumidor manterá sua lógica, seus dados e sua autoridade de negócio. A integração deverá ser reutilizável, modular e orientada ao menor custo total possível, sem comprometer segurança, privacidade, qualidade ou confiabilidade.

O ARKA EX é a primeira referência para estudo e validação controlada, não uma autorização de integração ou alteração. Nenhum produto está autorizado por esta decisão a receber mudanças de código, banco, infraestrutura, credenciais ou fluxos. Cada adaptação, teste conectado e entrada em produção exigirá plano específico e autorização expressa do fundador. O contrato concreto e os adaptadores serão implementados somente na etapa de desenvolvimento autorizada.
