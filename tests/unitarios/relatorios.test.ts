import { describe, expect, it } from 'vitest';
import {
  agregar_metricas_relatorio,
  calcular_janela_periodo,
  sanitizar_celula_csv,
} from '../../src/lib/relatorios';
import type { AgendamentoDetalhado } from '../../src/types/dominio';

function criar_agendamento_mock(parcial: Partial<AgendamentoDetalhado> = {}): AgendamentoDetalhado {
  return {
    id: 'ag-1',
    ativo_id: 'ativo-1',
    usuario_id: 'user-1',
    data_inicio: '2026-12-09T10:00:00',
    data_fim: '2026-12-09T11:00:00',
    local_uso: 'Sala 101',
    finalidade: 'Aula de programação',
    status: 'ativo',
    cancelado_em: null,
    excluido_em: null,
    criado_em: '2026-12-01T08:00:00',
    ativo: {
      id: 'ativo-1',
      nome: 'Notebook Dell Latitude',
      codigo_patrimonio: 'PAT-001',
      categoria: 'Notebook',
      status: 'disponivel',
    },
    usuario: {
      id: 'user-1',
      nome: 'Professor João',
      email: 'professor@escola.local',
    },
    ...parcial,
  };
}

describe('Relatórios — Agregação e Segurança CSV', () => {
  it('agrega ranking de ativos, contagem por usuário, taxa de cancelamento e neutraliza CSV Injection', () => {
    const lista: AgendamentoDetalhado[] = [
      criar_agendamento_mock({
        id: '1',
        ativo_id: 'a1',
        usuario_id: 'u1',
        status: 'ativo',
        data_inicio: '2026-12-09T08:00:00',
        data_fim: '2026-12-09T09:00:00',
        ativo: {
          id: 'a1',
          nome: 'Notebook Dell',
          codigo_patrimonio: 'PAT-001',
          categoria: 'Notebook',
          status: 'disponivel',
        },
        usuario: { id: 'u1', nome: 'Professor João', email: 'joao@escola.local' },
      }),
      criar_agendamento_mock({
        id: '2',
        ativo_id: 'a1',
        usuario_id: 'u2',
        status: 'cancelado',
        data_inicio: '2026-12-09T10:00:00',
        data_fim: '2026-12-09T11:00:00',
        ativo: {
          id: 'a1',
          nome: 'Notebook Dell',
          codigo_patrimonio: 'PAT-001',
          categoria: 'Notebook',
          status: 'disponivel',
        },
        usuario: { id: 'u2', nome: 'Administrador TI', email: 'admin@escola.local' },
      }),
      criar_agendamento_mock({
        id: '3',
        ativo_id: 'a2',
        usuario_id: 'u1',
        status: 'ativo',
        data_inicio: '2026-12-10T14:00:00',
        data_fim: '2026-12-10T15:00:00',
        ativo: {
          id: 'a2',
          nome: 'Projetor Epson',
          codigo_patrimonio: 'PAT-002',
          categoria: 'Projetor',
          status: 'disponivel',
        },
        usuario: { id: 'u1', nome: 'Professor João', email: 'joao@escola.local' },
      }),
    ];

    const resumo = agregar_metricas_relatorio(lista, 'semanal', '2026-12-09');
    expect(resumo.total_agendamentos).toBe(3);
    expect(resumo.total_ativos).toBe(2);
    expect(resumo.total_cancelados).toBe(1);
    expect(resumo.taxa_cancelamento_percentual).toBe(33.3);

    expect(resumo.ranking_ativos[0].ativo_id).toBe('a1');
    expect(resumo.ranking_ativos[0].total_agendamentos).toBe(2);
    expect(resumo.ranking_ativos[0].ativos).toBe(1);
    expect(resumo.ranking_ativos[0].cancelados).toBe(1);

    expect(resumo.agendamentos_por_usuario[0].usuario_id).toBe('u1');
    expect(resumo.agendamentos_por_usuario[0].total_agendamentos).toBe(2);

    // CSV Injection (OWASP) - neutraliza fórmulas
    expect(sanitizar_celula_csv('=CMD|" /C calc"!A0')).toBe('"\'=CMD|"" /C calc""!A0"');
    expect(sanitizar_celula_csv('+1+1')).toBe('"\'+1+1"');
    expect(sanitizar_celula_csv('-2+3')).toBe('"\'-2+3"');
    expect(sanitizar_celula_csv('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
  });
});