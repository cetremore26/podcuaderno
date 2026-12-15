import { expect, test } from '@playwright/test';
import { logIn, registerAgain, registerVerifiedStudent } from './support/accounts';
import { needsStack } from './support/mailpit';
import { importFixtureNotebook } from './support/notebooks';

needsStack();

test('a student deletes the account and can register again with the same email', async ({
  page,
  request,
}) => {
  const { email, password } = await registerVerifiedStudent(page, request);
  await logIn(page, email, password);
  await importFixtureNotebook(page, 'Bases de datos');

  // HU-04: "Mi cuenta" shows the account and leads to deleting it, confirmed with the email
  await page.getByRole('link', { name: 'Mi cuenta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole('link', { name: 'Eliminar mi cuenta' }).click();
  const confirm = page.getByRole('button', { name: 'Eliminar mi cuenta para siempre' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/escribe tu correo/i).fill(email.toUpperCase());
  await confirm.click();

  await expect(
    page.getByText(
      'Eliminamos tu cuenta y todos tus datos. Puedes volver a registrarte cuando quieras.',
    ),
  ).toBeVisible();
  // The refresh cookie no longer opens a session
  await page.reload();
  const header = page.getByRole('navigation', { name: 'Principal' });
  await expect(header.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
  await page.goto('/cuadernos');
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible();

  // The account is gone
  await logIn(page, email, password);
  await expect(page.getByText('El correo o la contraseña no son correctos.')).toBeVisible();

  // The same email can register again and starts without notebooks
  const again = await registerAgain(page, request, email);
  await logIn(page, again.email, again.password);
  await expect(page.getByRole('heading', { level: 1, name: 'Mis cuadernos' })).toBeVisible();
  await expect(page.getByText('Bases de datos')).toHaveCount(0);
});
