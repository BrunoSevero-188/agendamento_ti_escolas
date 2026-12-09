import { describe, expect, it } from 'vitest';
import {
  criar_esquema_agendamento,
  filtrar_agendamentos,
  traduzir_erro_agendamento,
  verificar_sobreposicao_horarios,
  type IntervaloAgendamentoExistente,
} from '../../src/lib/validacoes_agendamentos';
import type { AgendamentoDetalhado } from '../../src/types/dominio';

describe('Validações de Agendamento (Schema Zod)', () => {
  const agora_ref = new Date('2026-12-10T10:00:00.000Z');
  const esquema = criar_esquema_agendamento(agora_ref);

  it('aceita agendamento válido no futuro', () => {
    const resultado = esquema.safeParse({
      ativo_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      data_inicio: '2026-12-10T11:00:00.000Z',
      data_fim: '2026-12-10T12:00:00.000Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    });

    expect(resultado.success).toBe(true);
  });

  it('rejeita data de início no passado', () => {
    const resultado = esquema.safeParse({
      ativo_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      data_inicio: '2026-12-10T09:00:00.000Z',
      data_fim: '2026-12-10T11:00:00.000Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues.some((i) => i.path.includes('data_inicio'))).toBe(true);
    }
  });
});

describe('Função pura verificar_sobreposicao_horarios', () => {
  const existentes: IntervaloAgendamentoExistente[] = [
    {
      id: 'ag-1',
      ativo_id: 'ativo-1',
      data_inicio: '2026-12-10T08:00:00.000Z',
      data_fim: '2026-12-10T09:00:00.000Z',
      status: 'ativo',
      excluido_em: null,
    },
    {
      id: 'ag-cancelado',
      ativo_id: 'ativo-1',
      data_inicio: '2026-12-10T10:00:00.000Z',
      data_fim: '2026-12-10T11:00:00.000Z',
      status: 'cancelado',
      excluido_em: null,
    },
  ];

  it('detecta sobreposição parcial e total para o mesmo ativo', () => {
    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T08:30:00.000Z',
        '2026-12-10T09:30:00.000Z',
        existentes,
      ),
    ).toBe(true);

    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T07:30:00.000Z',
        '2026-12-10T09:30:00.000Z',
        existentes,
      ),
    ).toBe(true);
  });
});

describe('Função pura traduzir_erro_agendamento', () => {
  it('traduz erros de conflito de horário', () => {
    expect(traduzir_erro_agendamento('Conflito de horário detectado')).toBe(
      'Conflito de horário: este equipamento já está reservado no intervalo selecionado.',
    );
    expect(traduzir_erro_agendamento('Equipamento JÁ ESTÁ AGENDADO neste período')).toBe(
      'Conflito de horário: este equipamento já está reservado no intervalo selecionado.',
    );
  });
});

describe('Função pura filtrar_agendamentos', () => {
  const base_agendamentos: AgendamentoDetalhado[] = [
    {
      id: 'ag-1',
      ativo_id: 'at-1',
      usuario_id: 'user-1',
      data_inicio: '2026-12-10T12:00:00',
      data_fim: '2026-12-10T14:00:00',
      local_uso: 'Laboratório 01',
      finalidade: 'Aula de Redes',
      status: 'ativo',
      cancelado_em: null,
      excluido_em: null,
      criado_em: '2026-12-01T10:00:00Z',
      atualizado_em: '2026-12-01T10:00:00Z',
      ativo: {
        id: 'at-1',
        nome: 'Projetor Epson',
        codigo_patrimonio: 'PAT-001',
        categoria: 'Audiovisual',
        status: 'disponivel',
      },
      usuario: {
        id: 'user-1',
        nome: 'Professor João',
        email: 'joao@escola.local',
      },
    },
    {
      id: 'ag-2',
      ativo_id: 'at-2',
      usuario_id: 'user-2',
      data_inicio: '2026-12-11T15:00:00',
      data_fim: '2026-12-11T16:00:00',
      local_uso: 'Auditório',
      finalidade: 'Palestra de Segurança',
      status: 'cancelado',
      cancelado_em: '2026-12-02T10:00:00Z',
      excluido_em: null,
      criado_em: '2026-12-01T11:00:00Z',
      atualizado_em: '2026-12-02T10:00:00Z',
      ativo: null,
      usuario: null,
    },
    {
      id: 'ag-excluido',
      ativo_id: 'at-1',
      usuario_id: 'user-1',
      data_inicio: '2026-12-10T12:00:00',
      data_fim: '2026-12-10T13:00:00',
      local_uso: 'Sala 10',
      finalidade: 'Removido',
      status: 'ativo',
      cancelado_em: null,
      excluido_em: '2026-12-03T10:00:00Z',
      criado_em: '2026-12-01T12:00:00Z',
      atualizado_em: '2026-12-03T10:00:00Z',
      ativo: null,
      usuario: null,
    },
  ];

  it('oculta registros com exclusão lógica e filtra por escopo e status', () => {
    const todos = filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', '', '');
    expect(todos.map((item) => item.id)).toEqual(['ag-1', 'ag-2']);

    const meus_ativos = filtrar_agendamentos(base_agendamentos, 'meus', 'user-1', 'ativo', '', '');
    expect(meus_ativos.map((item) => item.id)).toEqual(['ag-1']);
  });
});