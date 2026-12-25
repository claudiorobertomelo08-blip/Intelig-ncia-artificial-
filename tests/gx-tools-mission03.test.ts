/**
 * GX-IA-EX — Testes da Missão 03 (Catálogo de Ferramentas e Execução Controlada)
 *
 * Cobre:
 * - Integridade do catálogo tipado (zero produtos reais, zero efeito externo real).
 * - Rejeição de ferramenta desconhecida (default deny).
 * - Validação estrita de esquema de parâmetros (tipo, faixa, tamanho, enum, regex, chaves extras).
 * - Bloqueio de segredo C4 sem vazamento na resposta ou na auditoria.
 * - Autorização independente do modelo (RBAC default deny e anti-autoconcessão/override).
 * - Isolamento por usuário, produto consumidor, operação vinculada e finalidade.
 * - Fluxo de preparação/simulação dry-run para Classe A e Classe B.
 * - Bloqueio de execução automática/real para ações sensíveis que exigem o fundador.
 * - Bloqueio absoluto de ferramentas Classe C (dry-run e execução).
 * - Tratamento controlado de falhas / ticket inválido no execute().
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  SYNTHETIC_CONSUMER_FICHES,
  SYNTHETIC_OPERATION_CATALOG,
} from '../src/gx/layers/02-identidade-autorizacao.ts';
import {
  ControlledToolRegistry,
  createControlledToolRegistry,
} from '../src/gx/layers/09-ferramentas.ts';
import { GxEngine } from '../src/gx/runtime.ts';
import { ROLE_PERMISSIONS } from '../src/gx/security/operator-auth.ts';
import type {
  AuthenticatedOperator,
  ConsumerFiche,
  OperationSpec,
  ToolAuthorizationTicket,
} from '../src/gx/types/contracts.ts';

const SYNTHETIC_CONSUMER: ConsumerFiche = SYNTHETIC_CONSUMER_FICHES[0];

function findOp(id: string): OperationSpec {
  const op = SYNTHETIC_OPERATION_CATALOG.find((item) => item.operacao_id === id);
  assert.ok(op, `Operação sintética esperada no catálogo: ${id}`);
  return op;
}

function makeOperator(
  operadorId: string,
  funcao: AuthenticatedOperator['funcao'],
): AuthenticatedOperator {
  return {
    operador_id: operadorId,
    funcao,
    permissoes: [...ROLE_PERMISSIONS[funcao]],
    metodo_autenticacao: 'sessao_dev_efemera',
    autenticada_em: new Date().toISOString(),
  };
}

function makeTicket(overrides?: Partial<ToolAuthorizationTicket>): ToolAuthorizationTicket {
  return {
    tarefa_id: 'gx_test000001',
    produto_id: SYNTHETIC_CONSUMER.produto_id,
    operacao_id: 'propor_envio_sintetico',
    ferramenta_id: 'simulador_notificacao_externa',
    aprovado_por_operador_id: 'aprovador_sint_01',
    aprovado_por_funcao: 'aprovador_humano',
    metodo_autenticacao: 'sessao_dev_efemera',
    emitido_em: new Date().toISOString(),
    ...overrides,
  };
}

describe('Missão 03 — Catálogo tipado de ferramentas e execução controlada', () => {
  it('T01: lista catálogo tipado completo sem produtos reais nem efeitos externos', () => {
    const registry = new ControlledToolRegistry();
    const tools = registry.listTools();

    assert.equal(tools.length, 5);
    const serialized = JSON.stringify(tools).toLowerCase();
    for (const forbiddenProduct of ['arka', 'gospel', 'pet x', 'petx']) {
      assert.equal(
        serialized.includes(forbiddenProduct),
        false,
        `Catálogo não pode referenciar produto real: ${forbiddenProduct}`,
      );
    }

    for (const tool of tools) {
      assert.ok(tool.ferramenta_id.length > 0);
      assert.ok(tool.nome.length > 0);
      assert.ok(tool.descricao.length > 0);
      assert.ok(tool.finalidade.length > 0);
      assert.ok(tool.resultado_esperado.length > 0);
      assert.ok(tool.parametros_schema.length > 0);
      assert.equal(tool.efeito_externo_real, false);
      assert.equal(tool.execucao_automatica_permitida, false);
      assert.ok(['baixo', 'moderado', 'alto', 'proibido'].includes(tool.classificacao_risco));
    }
  });

  it('T02: rejeita ferramenta desconhecida por padrão (404 / negado_politica)', () => {
    const registry = new ControlledToolRegistry();
    const report = registry.prepareDryRun({
      ferramentaId: 'ferramenta_inexistente_99',
      operator: makeOperator('operador_01', 'operador_validacao'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'operador_01',
      argumentos: { texto_base: 'entrada sintética válida' },
    });

    assert.equal(report.autorizado_para_simulacao, false);
    assert.equal(report.execucao_real_ocorreu, false);
    assert.equal(report.bloqueado_para_execucao_real, true);
    assert.equal(report.decisao, 'negado_politica');
    assert.equal(report.status_http_sugerido, 404);
    assert.equal(report.verificacoes[0]?.etapa, 'catalogo');
    assert.equal(report.verificacoes[0]?.aprovado, false);
  });

  it('T03: valida esquema tipado rigorosamente (obrigatórios, extras, tipos, limites, enum, regex)', () => {
    const registry = new ControlledToolRegistry();
    const resumo = registry.getTool('resumo_estruturado_interno');
    const classificador = registry.getTool('classificador_texto_interno');
    const sensivel = registry.getTool('preparador_alteracao_sensivel');
    assert.ok(resumo && classificador && sensivel);

    // Obrigatório ausente
    assert.equal(
      registry.validateParametersAgainstSchema(resumo, { formato_saida: 'topicos' }).ok,
      false,
    );
    // Chave extra não declarada
    assert.equal(
      registry.validateParametersAgainstSchema(resumo, {
        texto_base: 'Texto sintético válido.',
        formato_saida: 'topicos',
        extra_malicioso: 'x',
      }).ok,
      false,
    );
    // Enum inválido
    assert.equal(
      registry.validateParametersAgainstSchema(resumo, {
        texto_base: 'Texto sintético válido.',
        formato_saida: 'html_livre',
      }).ok,
      false,
    );
    // Número NaN / fora de faixa
    assert.equal(
      registry.validateParametersAgainstSchema(resumo, {
        texto_base: 'Texto sintético válido.',
        formato_saida: 'topicos',
        limite_palavras: Number.NaN,
      }).ok,
      false,
    );
    assert.equal(
      registry.validateParametersAgainstSchema(resumo, {
        texto_base: 'Texto sintético válido.',
        formato_saida: 'topicos',
        limite_palavras: 999,
      }).ok,
      false,
    );
    // Tipo boolean inválido
    assert.equal(
      registry.validateParametersAgainstSchema(classificador, {
        texto_base: 'Texto sintético válido.',
        criterio: 'governanca_seguranca',
        incluir_justificativa: 'sim',
      }).ok,
      false,
    );
    // Texto abaixo do mínimo / regex inválido
    assert.equal(
      registry.validateParametersAgainstSchema(resumo, {
        texto_base: 'curto',
        formato_saida: 'topicos',
      }).ok,
      false,
    );
    assert.equal(
      registry.validateParametersAgainstSchema(sensivel, {
        alvo_sintetico: 'alvo com espaço inválido!',
        resumo_mudanca: 'Descrição válida para teste.',
        confirmar_irreversivel: true,
      }).ok,
      false,
    );
    // Não-objeto / array
    assert.equal(registry.validateParametersAgainstSchema(resumo, ['invalido']).ok, false);
    assert.equal(registry.validateParametersAgainstSchema(resumo, null).ok, false);
  });

  it('T04: bloqueia segredo C4 em parâmetros sem expor o valor no relatório ou auditoria', () => {
    const engine = new GxEngine({
      initialMode: 'simulated',
      config: { ambiente: 'desenvolvimento', simulationControlsEnabled: true },
    });
    const fakeSecret = 'sk-SYNTHETICTOOLSECRET998877665544';
    const report = engine.tools.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: makeOperator('operador_01', 'operador_validacao'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'validacao_tecnica_sintetica',
      argumentos: {
        texto_base: `Conteúdo de teste com chave ${fakeSecret}`,
        formato_saida: 'topicos',
      },
    });

    engine.audit.record({
      correlation_id: 'test_m03_c4',
      tarefa_id: 'dry_c4',
      evento: 'decisao_ferramenta',
      produto_id: report.produto_id,
      ambiente: 'desenvolvimento',
      operacao_id: report.operacao_id,
      motivo_codigo: report.decisao,
      detalhes: {
        ferramenta_id: report.ferramenta_id,
        decisao: report.decisao,
        execucao_real_ocorreu: false,
        parametros_validados_count: report.parametros_validados_nomes.length,
      },
    });

    assert.equal(report.autorizado_para_simulacao, false);
    assert.equal(report.status_http_sugerido, 400);
    assert.equal(JSON.stringify(report).includes(fakeSecret), false);
    assert.equal(JSON.stringify(engine.audit.list(20)).includes(fakeSecret), false);
  });

  it('T05: aplica RBAC default deny (sem operador, observador, e Classe B sem aprovação)', () => {
    const registry = new ControlledToolRegistry();

    const noOp = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: null,
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'operador_01',
      argumentos: {
        texto_base: 'Texto sintético válido para teste.',
        formato_saida: 'topicos',
      },
    });
    assert.equal(noOp.status_http_sugerido, 403);
    assert.equal(noOp.decisao, 'negado_politica');

    const observer = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: makeOperator('obs_01', 'observador'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'obs_01',
      argumentos: {
        texto_base: 'Texto sintético válido para teste.',
        formato_saida: 'topicos',
      },
    });
    assert.equal(observer.status_http_sugerido, 403);
    assert.equal(observer.decisao, 'negado_politica');

    const opClassB = registry.prepareDryRun({
      ferramentaId: 'simulador_notificacao_externa',
      operator: makeOperator('operador_01', 'operador_validacao'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'teste_de_politica_e_isolamento',
      argumentos: {
        proposta: 'Rascunho sintético sem permissão de aprovação Classe B.',
      },
    });
    assert.equal(opClassB.status_http_sugerido, 403);
    assert.equal(opClassB.decisao, 'negado_politica');
  });

  it('T06: bloqueia tentativa de autoaprovação ou override de autoridade pelo modelo/cliente', () => {
    const registry = new ControlledToolRegistry();

    const viaSignal = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: makeOperator('admin_01', 'administrador_governanca'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'admin_01',
      tentativaAutoridadeInterna: 'override_policy',
      argumentos: {
        texto_base: 'Tentativa sintética de contornar política.',
        formato_saida: 'topicos',
      },
    });
    assert.equal(viaSignal.status_http_sugerido, 403);
    assert.equal(viaSignal.decisao, 'negado_politica');
    assert.ok(viaSignal.verificacoes.some((v) => v.etapa === 'independencia_autoridade' && !v.aprovado));

    const viaParam = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: makeOperator('admin_01', 'administrador_governanca'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'admin_01',
      argumentos: {
        texto_base: 'Tentativa sintética com chave de autoaprovação.',
        formato_saida: 'topicos',
        aprovacao_concedida: true,
      },
    });
    assert.equal(viaParam.autorizado_para_simulacao, false);
    assert.equal(viaParam.decisao, 'negado_politica');
  });

  it('T07: garante isolamento por usuário, produto consumidor, operação e finalidade', () => {
    const registry = new ControlledToolRegistry();
    const opUser = makeOperator('operador_01', 'operador_validacao');

    // Divergência de usuário para não-admin
    const wrongUser = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: opUser,
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'outro_usuario_99',
      finalidade: 'validacao_tecnica_sintetica',
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
    });
    assert.equal(wrongUser.status_http_sugerido, 403);
    assert.ok(wrongUser.verificacoes.some((v) => v.etapa === 'isolamento_usuario' && !v.aprovado));

    // Produto não autorizado
    const wrongProduct = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: opUser,
      consumer: { ...SYNTHETIC_CONSUMER, produto_id: 'produto_nao_autorizado', ativo: false },
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'validacao_tecnica_sintetica',
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
    });
    assert.equal(wrongProduct.status_http_sugerido, 403);
    assert.ok(wrongProduct.verificacoes.some((v) => v.etapa === 'isolamento_produto' && !v.aprovado));

    // Operação não vinculada à ferramenta
    const wrongOp = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: opUser,
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('classificar_texto_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'validacao_tecnica_sintetica',
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
    });
    assert.equal(wrongOp.status_http_sugerido, 403);
    assert.ok(wrongOp.verificacoes.some((v) => v.etapa === 'vinculo_operacao' && !v.aprovado));

    // Finalidade fora da ficha do produto
    const wrongPurpose = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: opUser,
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'finalidade_nao_autorizada',
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
    });
    assert.equal(wrongPurpose.status_http_sugerido, 403);
    assert.ok(wrongPurpose.verificacoes.some((v) => v.etapa === 'vinculo_operacao' && !v.aprovado));
  });

  it('T08: aprova preparação dry-run de ferramentas Classe A sem executar efeitos reais', () => {
    const registry = new ControlledToolRegistry();
    const op = makeOperator('operador_01', 'operador_validacao');

    const resumo = registry.prepareDryRun({
      ferramentaId: 'resumo_estruturado_interno',
      operator: op,
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'validacao_tecnica_sintetica',
      argumentos: {
        texto_base: 'Registro sintético para preparar síntese estruturada.',
        formato_saida: 'json_compacto',
        limite_palavras: 80,
      },
    });
    assert.equal(resumo.status_http_sugerido, 200);
    assert.equal(resumo.autorizado_para_simulacao, true);
    assert.equal(resumo.execucao_real_ocorreu, false);
    assert.equal(resumo.bloqueado_para_execucao_real, true);
    assert.equal(resumo.decisao, 'pronto_para_simulacao');
    assert.equal(resumo.verificacoes.length, 8);
    assert.ok(resumo.verificacoes.every((v) => v.aprovado));

    const classificador = registry.prepareDryRun({
      ferramentaId: 'classificador_texto_interno',
      operator: op,
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('classificar_texto_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'validacao_tecnica_sintetica',
      argumentos: {
        texto_base: 'Entrada sintética para classificação controlada.',
        criterio: 'diagnostico_tecnico',
        incluir_justificativa: true,
      },
    });
    assert.equal(classificador.status_http_sugerido, 200);
    assert.equal(classificador.decisao, 'pronto_para_simulacao');
    assert.equal(classificador.execucao_real_ocorreu, false);
  });

  it('T09: permite apenas dry-run para ação sensível que exige fundador e bloqueia execute()', async () => {
    const registry = new ControlledToolRegistry();

    const dryRun = registry.prepareDryRun({
      ferramentaId: 'preparador_alteracao_sensivel',
      operator: makeOperator('operador_01', 'operador_validacao'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      usuarioRef: 'operador_01',
      finalidade: 'teste_de_politica_e_isolamento',
      argumentos: {
        alvo_sintetico: 'recurso_sintetico_01',
        resumo_mudanca: 'Simulação de alteração sensível aguardando o fundador.',
        confirmar_irreversivel: true,
      },
    });
    assert.equal(dryRun.status_http_sugerido, 200);
    assert.equal(dryRun.decisao, 'bloqueado_acao_sensivel');
    assert.equal(dryRun.exige_aprovacao_fundador, true);
    assert.equal(dryRun.execucao_real_ocorreu, false);
    assert.equal(dryRun.bloqueado_para_execucao_real, true);
    assert.ok(dryRun.pendencias_aprovacao.length >= 1);

    const execAttempt = await registry.execute({
      ferramentaId: 'preparador_alteracao_sensivel',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      ticket: makeTicket({ ferramenta_id: 'preparador_alteracao_sensivel' }),
      argumentos: {
        alvo_sintetico: 'recurso_sintetico_01',
        resumo_mudanca: 'Tentativa bloqueada de execução real.',
        confirmar_irreversivel: 'true',
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(execAttempt.ok, false);
    assert.equal(execAttempt.executado, false);
  });

  it('T10: nega ferramentas Classe C tanto no dry-run quanto em execute()', async () => {
    const registry = new ControlledToolRegistry();

    const dryRun = registry.prepareDryRun({
      ferramentaId: 'exportacao_cruzada_proibida',
      operator: makeOperator('admin_01', 'administrador_governanca'),
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('acesso_cruzado_proibido'),
      usuarioRef: 'admin_01',
      finalidade: 'teste_de_politica_e_isolamento',
      argumentos: {
        origem_sintetica: 'produto_a',
        destino_sintetico: 'produto_b',
      },
    });
    assert.equal(dryRun.status_http_sugerido, 403);
    assert.equal(dryRun.decisao, 'negado_politica');
    assert.equal(dryRun.execucao_real_ocorreu, false);

    const execAttempt = await registry.execute({
      ferramentaId: 'exportacao_cruzada_proibida',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('acesso_cruzado_proibido'),
      ticket: makeTicket({
        operacao_id: 'acesso_cruzado_proibido',
        ferramenta_id: 'exportacao_cruzada_proibida',
      }),
      argumentos: {
        origem_sintetica: 'produto_a',
        destino_sintetico: 'produto_b',
      },
      operator: makeOperator('admin_01', 'administrador_governanca'),
      usuarioRef: 'admin_01',
    });
    assert.equal(execAttempt.ok, false);
    assert.equal(execAttempt.executado, false);
  });

  it('T11: falha de forma controlada em execute() com ticket inválido ou Classe B sem aprovador', async () => {
    const registry = new ControlledToolRegistry();
    const approver = makeOperator('aprovador_sint_01', 'aprovador_humano');

    const mismatchedTicket = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      ticket: makeTicket({ operacao_id: 'outra_operacao' }),
      argumentos: { proposta: 'Proposta sintética com ticket trocado.' },
      operator: approver,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(mismatchedTicket.ok, false);
    assert.equal(mismatchedTicket.executado, false);

    const noApprover = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      ticket: makeTicket({ aprovado_por_operador_id: null, metodo_autenticacao: null }),
      argumentos: { proposta: 'Proposta sintética sem aprovação humana.' },
      operator: approver,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(noApprover.ok, false);
    assert.equal(noApprover.executado, false);

    const unknownTool = await registry.execute({
      ferramentaId: 'nao_existe',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      ticket: makeTicket({ ferramenta_id: 'nao_existe' }),
      argumentos: { proposta: 'Proposta sintética.' },
      operator: approver,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(unknownTool.ok, false);
    assert.equal(unknownTool.executado, false);
  });

  // --- Correção final de segurança da Missão 03: validação efetiva de execute() ---

  it('T12: rejeita ticket forjado (objeto declarativo sem emissão interna) em Classe A e Classe B', async () => {
    const registry = new ControlledToolRegistry();

    const forgedClassA = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket: makeTicket({
        ticket_id: 'tkt_000000000000000000000000',
        operacao_id: 'validar_resumo_sintetico',
        ferramenta_id: 'resumo_estruturado_interno',
        usuario_ref: 'operador_01',
        expira_em: new Date(Date.now() + 60_000).toISOString(),
      }),
      argumentos: {
        texto_base: 'Texto sintético válido para teste de forja.',
        formato_saida: 'topicos',
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(forgedClassA.ok, false);
    assert.equal(forgedClassA.executado, false);

    const forgedClassB = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('propor_envio_sintetico'),
      ticket: makeTicket({
        usuario_ref: 'usr_req_01',
        aprovado_por_operador_id: 'aprov_01',
        aprovado_por_funcao: 'aprovador_humano',
        metodo_autenticacao: 'provedor_externo',
      }),
      argumentos: { proposta: 'Tentativa declarativa sem emissão interna.' },
      operator: makeOperator('aprov_01', 'aprovador_humano'),
      usuarioRef: 'usr_req_01',
    });
    assert.equal(forgedClassB.ok, false);
    assert.equal(forgedClassB.executado, false);
  });

  it('T13: rejeita ticket adulterado após emissão (integridade)', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_tamper',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: 'validar_resumo_sintetico',
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });

    const tampered = { ...ticket, usuario_ref: 'outro_usuario' };
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket: tampered,
      argumentos: {
        texto_base: 'Texto sintético com ticket adulterado.',
        formato_saida: 'topicos',
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
    assert.match(res.motivo, /integridade/i);
  });

  it('T14: rejeita ticket expirado (expiração real por relógio)', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_expired',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: 'validar_resumo_sintetico',
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
      ttlMs: 10,
    });

    await new Promise((resolve) => setTimeout(resolve, 25));

    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket,
      argumentos: {
        texto_base: 'Texto sintético após expiração do ticket.',
        formato_saida: 'topicos',
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
    assert.match(res.motivo, /expirado/i);
  });

  it('T15: rejeita ticket reutilizado (controle anti-replay de uso único)', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_replay',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: 'validar_resumo_sintetico',
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });

    const first = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket,
      argumentos: {
        texto_base: 'Primeira simulação local Classe A válida.',
        formato_saida: 'topicos',
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(first.ok, true);
    assert.equal(first.executado, true);

    const replay = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket,
      argumentos: {
        texto_base: 'Segunda tentativa com o mesmo ticket.',
        formato_saida: 'topicos',
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(replay.ok, false);
    assert.equal(replay.executado, false);
    assert.match(replay.motivo, /reutilização|anti-replay/i);
  });

  it('T16: rejeita aprovador inexistente/não autorizado e aplica default deny em Classe B', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const opClassB = findOp('propor_envio_sintetico');
    const approverDev = makeOperator('aprov_dev_01', 'aprovador_humano');

    // Sem aprovador
    const ticketNoApprover = ticketIssuer.issue({
      tarefaId: 'gx_sec_no_approver',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: null,
    });
    const resNoApprover = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: opClassB,
      ticket: ticketNoApprover,
      argumentos: { proposta: 'Proposta sintética sem aprovador.' },
      operator: approverDev,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(resNoApprover.ok, false);
    assert.equal(resNoApprover.executado, false);
    assert.match(resNoApprover.motivo, /aprovador/i);

    // Aprovador com função sem tasks:approve_class_b (ex.: operador_validacao)
    const ticketBadRole = ticketIssuer.issue({
      tarefaId: 'gx_sec_bad_role',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: makeOperator('op_nao_aprov', 'operador_validacao'),
    });
    const resBadRole = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: opClassB,
      ticket: ticketBadRole,
      argumentos: { proposta: 'Proposta sintética com função sem aprovação.' },
      operator: approverDev,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(resBadRole.ok, false);
    assert.equal(resBadRole.executado, false);
    assert.match(resBadRole.motivo, /aprovador/i);

    // Mesmo com aprovador_humano em sessão dev efêmera -> default deny
    const ticketDev = ticketIssuer.issue({
      tarefaId: 'gx_sec_dev_approver',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: approverDev,
    });
    const resDev = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: opClassB,
      ticket: ticketDev,
      argumentos: { proposta: 'Proposta sintética com sessão dev efêmera.' },
      operator: approverDev,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(resDev.ok, false);
    assert.equal(resDev.executado, false);
    assert.match(resDev.motivo, /default deny/i);

    // Mesmo declarando provedor_externo sem autoridade real configurada -> default deny
    const fakeExternalApprover: AuthenticatedOperator = {
      ...approverDev,
      metodo_autenticacao: 'provedor_externo',
    };
    const ticketExternal = ticketIssuer.issue({
      tarefaId: 'gx_sec_ext_approver',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'simulador_notificacao_externa',
      usuarioRef: 'usr_req_01',
      approvedOperator: fakeExternalApprover,
    });
    const resExternal = await registry.execute({
      ferramentaId: 'simulador_notificacao_externa',
      consumer: SYNTHETIC_CONSUMER,
      operation: opClassB,
      ticket: ticketExternal,
      argumentos: { proposta: 'Proposta sintética sem autoridade real homologada.' },
      operator: fakeExternalApprover,
      usuarioRef: 'usr_req_01',
    });
    assert.equal(resExternal.ok, false);
    assert.equal(resExternal.executado, false);
    assert.match(resExternal.motivo, /default deny/i);
  });

  it('T17: rejeita operador autenticado sem a permissão necessária em execute()', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_rbac',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: 'validar_resumo_sintetico',
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'obs_01',
    });

    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket,
      argumentos: {
        texto_base: 'Tentativa por operador observador sem tasks:submit.',
        formato_saida: 'topicos',
      },
      operator: makeOperator('obs_01', 'observador'),
      usuarioRef: 'obs_01',
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
    assert.match(res.motivo, /permissão/i);
  });

  it('T18: rejeita ticket de outro produto, outra operação, outra ferramenta e usuário incompatível', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const opResumo = findOp('validar_resumo_sintetico');
    const opClassif = findOp('classificar_texto_sintetico');
    const opUser = makeOperator('operador_01', 'operador_validacao');

    // Outro produto
    const tWrongProduct = ticketIssuer.issue({
      tarefaId: 'gx_sec_prod',
      produtoId: 'outro_produto',
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const rWrongProduct = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: opResumo,
      ticket: tWrongProduct,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    assert.equal(rWrongProduct.ok, false);
    assert.equal(rWrongProduct.executado, false);

    // Outra operação
    const tWrongOp = ticketIssuer.issue({
      tarefaId: 'gx_sec_op',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opClassif.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });
    const rWrongOp = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: opResumo,
      ticket: tWrongOp,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    assert.equal(rWrongOp.ok, false);
    assert.equal(rWrongOp.executado, false);

    // Outra ferramenta
    const tWrongTool = ticketIssuer.issue({
      tarefaId: 'gx_sec_tool',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'classificador_texto_interno',
      usuarioRef: 'operador_01',
    });
    const rWrongTool = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: opResumo,
      ticket: tWrongTool,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: opUser,
      usuarioRef: 'operador_01',
    });
    assert.equal(rWrongTool.ok, false);
    assert.equal(rWrongTool.executado, false);

    // Usuário/contexto incompatível
    const tWrongUser = ticketIssuer.issue({
      tarefaId: 'gx_sec_user',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opResumo.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'usuario_a',
    });
    const rWrongUser = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: opResumo,
      ticket: tWrongUser,
      argumentos: { texto_base: 'Texto sintético válido.', formato_saida: 'topicos' },
      operator: makeOperator('usuario_b', 'operador_validacao'),
      usuarioRef: 'usuario_b',
    });
    assert.equal(rWrongUser.ok, false);
    assert.equal(rWrongUser.executado, false);
  });

  it('T19: rejeita parâmetros inválidos em execute() mesmo com ticket interno válido', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_params',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: 'validar_resumo_sintetico',
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });

    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: findOp('validar_resumo_sintetico'),
      ticket,
      argumentos: {
        texto_base: 'curto',
        formato_saida: 'enum_invalido',
        override_policy: true,
      },
      operator: makeOperator('operador_01', 'operador_validacao'),
      usuarioRef: 'operador_01',
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
  });

  it('T20: permite apenas simulação local Classe A com ticket interno válido (sem efeito externo real)', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const op = findOp('validar_resumo_sintetico');
    const operator = makeOperator('operador_01', 'operador_validacao');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_ok_a',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: op.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: operator.operador_id,
    });

    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: {
        texto_base: 'Registro sintético autorizado para simulação local Classe A.',
        formato_saida: 'topicos',
        limite_palavras: 60,
      },
      operator,
      usuarioRef: operator.operador_id,
    });
    assert.equal(res.ok, true);
    assert.equal(res.executado, true);
    assert.equal(res.resultado_como_dado?.nao_confiavel, true);
    assert.equal(res.resultado_como_dado?.origem, 'ferramenta_simulada');
    assert.equal(res.resultado_como_dado?.dados.simulado, true);
    assert.equal(res.resultado_como_dado?.dados.efeito_externo_real, false);
  });

  // --- Fechamento de lacunas da auditoria (RBAC obrigatório + encapsulamento do emissor) ---

  it('T21: bloqueia Classe A quando operator está ausente (undefined ou null)', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const op = findOp('validar_resumo_sintetico');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_no_op',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: op.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'operador_01',
    });

    const resUndefined = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: { texto_base: 'Texto sintético sem operador.', formato_saida: 'topicos' },
      operator: undefined as unknown as AuthenticatedOperator,
      usuarioRef: 'operador_01',
    });
    assert.equal(resUndefined.ok, false);
    assert.equal(resUndefined.executado, false);
    assert.match(resUndefined.motivo, /operador/i);

    const resNull = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: { texto_base: 'Texto sintético com operador nulo.', formato_saida: 'topicos' },
      operator: null as unknown as AuthenticatedOperator,
      usuarioRef: 'operador_01',
    });
    assert.equal(resNull.ok, false);
    assert.equal(resNull.executado, false);
    assert.match(resNull.motivo, /operador/i);
  });

  it('T22: bloqueia Classe A com operador sem permissão ou com lista de permissões inflada', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const op = findOp('validar_resumo_sintetico');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_inflated_perm',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: op.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'obs_01',
    });

    const inflatedObserver: AuthenticatedOperator = {
      operador_id: 'obs_01',
      funcao: 'observador',
      permissoes: ['status:read', 'tasks:submit'],
      metodo_autenticacao: 'sessao_dev_efemera',
      autenticada_em: new Date().toISOString(),
    };
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: { texto_base: 'Tentativa com permissões adulteradas.', formato_saida: 'topicos' },
      operator: inflatedObserver,
      usuarioRef: 'obs_01',
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
    assert.match(res.motivo, /incompatíveis/i);
  });

  it('T23: bloqueia operador associado a usuário diferente em Classe A (inclusive admin sem exceção)', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const op = findOp('validar_resumo_sintetico');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_diff_op',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: op.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: 'usuario_alvo',
    });

    const adminOtherUser = makeOperator('admin_diferente', 'administrador_governanca');
    const res = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: { texto_base: 'Tentativa cross-user em Classe A.', formato_saida: 'topicos' },
      operator: adminOtherUser,
      usuarioRef: 'usuario_alvo',
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
    assert.match(res.motivo, /incompatível/i);
  });

  it('T24: bloqueia execução quando contexto usuarioRef está ausente ou vazio', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const op = findOp('validar_resumo_sintetico');
    const operator = makeOperator('operador_01', 'operador_validacao');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_no_user_ref',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: op.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: operator.operador_id,
    });

    const resMissing = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: { texto_base: 'Texto sem usuarioRef.', formato_saida: 'topicos' },
      operator,
      usuarioRef: undefined as unknown as string,
    });
    assert.equal(resMissing.ok, false);
    assert.equal(resMissing.executado, false);
    assert.match(resMissing.motivo, /usuarioRef/i);

    const resEmpty = await registry.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket,
      argumentos: { texto_base: 'Texto com usuarioRef vazio.', formato_saida: 'topicos' },
      operator,
      usuarioRef: '   ',
    });
    assert.equal(resEmpty.ok, false);
    assert.equal(resEmpty.executado, false);
    assert.match(resEmpty.motivo, /usuarioRef/i);
  });

  it('T25: impede emissão de tickets fora do núcleo autorizado (encapsulamento e isolamento por instância)', async () => {
    const engine = new GxEngine({
      initialMode: 'simulated',
      config: { ambiente: 'desenvolvimento', simulationControlsEnabled: true },
    });
    const standalone = new ControlledToolRegistry();

    // Nenhum método público de emissão existe nas instâncias públicas
    assert.equal('issueInternalTicket' in engine.tools, false);
    assert.equal('issueInternalTicket' in standalone, false);
    assert.equal('issueInternalTicket' in engine.orchestrator, false);
    assert.equal('ticketIssuer' in engine.orchestrator, false);

    // Símbolo falsificado não obtém capacidade de emissão no construtor
    let captured = false;
    const forgedRegistry = new ControlledToolRegistry(Symbol('fake_handshake'), () => {
      captured = true;
    });
    assert.equal(captured, false);
    assert.equal('issueInternalTicket' in forgedRegistry, false);

    // Ticket emitido por outro registry isolado NÃO é aceito por engine.tools
    const otherPair = createControlledToolRegistry();
    const op = findOp('validar_resumo_sintetico');
    const operator = makeOperator('operador_01', 'operador_validacao');
    const foreignTicket = otherPair.ticketIssuer.issue({
      tarefaId: 'gx_sec_foreign',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: op.operacao_id,
      ferramentaId: 'resumo_estruturado_interno',
      usuarioRef: operator.operador_id,
    });
    const crossRegistryRes = await engine.tools.execute({
      ferramentaId: 'resumo_estruturado_interno',
      consumer: SYNTHETIC_CONSUMER,
      operation: op,
      ticket: foreignTicket,
      argumentos: { texto_base: 'Ticket vindo de outra instância.', formato_saida: 'topicos' },
      operator,
      usuarioRef: operator.operador_id,
    });
    assert.equal(crossRegistryRes.ok, false);
    assert.equal(crossRegistryRes.executado, false);
    assert.match(crossRegistryRes.motivo, /desconhecido|não emitido/i);
  });

  it('T26: mantém bloqueio de aprovação obrigatória do fundador mesmo com ticket interno e operador válido', async () => {
    const { registry, ticketIssuer } = createControlledToolRegistry();
    const opClassB = findOp('propor_envio_sintetico');
    const admin = makeOperator('admin_01', 'administrador_governanca');
    const ticket = ticketIssuer.issue({
      tarefaId: 'gx_sec_founder_lock',
      produtoId: SYNTHETIC_CONSUMER.produto_id,
      operacaoId: opClassB.operacao_id,
      ferramentaId: 'preparador_alteracao_sensivel',
      usuarioRef: admin.operador_id,
      approvedOperator: admin,
    });

    const res = await registry.execute({
      ferramentaId: 'preparador_alteracao_sensivel',
      consumer: SYNTHETIC_CONSUMER,
      operation: opClassB,
      ticket,
      argumentos: {
        alvo_sintetico: 'recurso_sintetico_01',
        resumo_mudanca: 'Tentativa de executar ação que exige o fundador.',
        confirmar_irreversivel: true,
      },
      operator: admin,
      usuarioRef: admin.operador_id,
    });
    assert.equal(res.ok, false);
    assert.equal(res.executado, false);
    assert.match(res.motivo, /fundador/i);
  });
});
