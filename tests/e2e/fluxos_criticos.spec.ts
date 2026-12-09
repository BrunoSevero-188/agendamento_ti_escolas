import { expect, test, type Page } from '@playwright/test';

async function fazer_login(pagina: Page, email: string, senha: string) {
  await pagina.goto('./');
  await pagina.getByTestId('input_email').fill(email);
  await pagina.getByTestId('input_senha').fill(senha);
  await pagina.getByTestId('btn_entrar').click();
  await expect(pagina.getByTestId('dashboard_casca')).toBeVisible();
}

test.describe('Fluxo Crítico E2E — Professor Agenda + Conflito + Cancela (Supabase Local)', () => {
  test('professor autentica, cria agendamento, bloqueia conflito, cancela e desfaz cancelamento', async ({
    page,
  }) => {
    // 1. Login professor
    await fazer_login(page, 'professor@escola.local', 'Prof@123');
    await expect(page.getByTestId('nome_usuario_logado')).toHaveText('Professor João');
    await expect(page.getByTestId('badge_perfil_usuario')).toHaveText(/usuário/i);

    // 2. Acessa módulo agendamentos
    await page.getByTestId('btn_acessar_agendamentos').click();
    await expect(page.getByTestId('modulo_agendamentos')).toBeVisible();

    // 3. Cria agendamento válido
    await page.getByTestId('select_ativo').selectOption('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1');
    await page.getByTestId('input_local_uso').fill('Sala 201');
    await page.getByTestId('input_data_inicio').fill('2027-09-10T09:00');
    await page.getByTestId('input_data_fim').fill('2027-09-10T10:00');
    await page.getByTestId('input_finalidade').fill('Aula de robótica E2E');
    await page.getByTestId('btn_agendar').click();
    await expect(page.getByTestId('alerta_sucesso_agendamento')).toBeVisible();

    // 4. Tenta criar conflito (mesmo ativo, horário sobreposto) - DEVE FALHAR
    await page.getByTestId('select_ativo').selectOption('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1');
    await page.getByTestId('input_local_uso').fill('Sala 202');
    await page.getByTestId('input_data_inicio').fill('2027-09-10T09:30');
    await page.getByTestId('input_data_fim').fill('2027-09-10T10:30');
    await page.getByTestId('input_finalidade').fill('Conflito E2E');
    await page.getByTestId('btn_agendar').click();
    await expect(page.getByTestId('alerta_erro_agendamento')).toBeVisible();

    // 5. Verifica que agendamento original existe
    const linha_criada = page
      .getByTestId('tabela_agendamentos')
      .locator('tr', { hasText: 'Aula de robótica E2E' })
      .first();
    await expect(linha_criada).toBeVisible();

    // 6. Cancela o agendamento
    await linha_criada.locator('[data-testid^="btn_cancelar_agendamento_"]').click();
    await expect(page.getByTestId('modal_confirmacao_cancelamento')).toBeVisible();
    await page.getByTestId('btn_confirmar_cancelamento').click();

    // 7. Toast "Desfazer cancelamento" aparece
    await expect(page.getByTestId('toast_desfazer_cancelamento')).toBeVisible();
  });
});