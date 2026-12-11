import { expect, test } from '@playwright/test';
import { logIn, registerVerifiedStudent } from './support/accounts';
import { needsStack } from './support/mailpit';

needsStack();

test('a new student registers, verifies the email, logs in and creates a notebook', async ({
  page,
  request,
}) => {
  const { email, password } = await registerVerifiedStudent(page, request);
  await page.getByRole('main').getByRole('link', { name: 'Iniciar sesión' }).click();

  await logIn(page, email, password);
  await expect(page.getByRole('heading', { name: 'Mis cuadernos' })).toBeVisible();
  await expect(page.getByText('Todavía no tienes cuadernos.')).toBeVisible();

  await page.getByRole('button', { name: 'Nuevo cuaderno' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo cuaderno' });
  await dialog.getByLabel('Nombre del cuaderno').fill('Bases de datos');
  await dialog.getByRole('button', { name: 'Crear' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Bases de datos' })).toBeVisible();

  await page.reload(); // the session survives a reload thanks to the refresh cookie
  await expect(page.getByRole('listitem').filter({ hasText: 'Bases de datos' })).toBeVisible();
});
