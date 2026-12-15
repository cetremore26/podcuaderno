import { expect, test } from '@playwright/test';
import { logIn, randomPassword, registerVerifiedStudent } from './support/accounts';
import { linkFromEmail, needsStack } from './support/mailpit';

needsStack();

test('a student resets a forgotten password with the emailed link and logs in with the new one', async ({
  page,
  request,
}) => {
  const { email } = await registerVerifiedStudent(page, request);

  await page.goto('/iniciar-sesion');
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
  await expect(page.getByRole('heading', { name: '¿Olvidaste tu contraseña?' })).toBeVisible();
  await page.getByLabel('Correo').fill(email);
  await page.getByRole('button', { name: 'Enviarme el enlace' }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();

  const link = await linkFromEmail(request, email, 'Restablece', '/restablecer-contrasena#token=');
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Crea una nueva contraseña' })).toBeVisible();
  await expect(page).not.toHaveURL(/token=/);
  const newPassword = randomPassword();
  await page.getByLabel('Nueva contraseña').fill(newPassword);
  await page.getByLabel('Confirmar contraseña').fill(`${newPassword}-otra`);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByText('Las contraseñas no coinciden.')).toBeVisible();
  await page.getByLabel('Confirmar contraseña').fill(newPassword);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByText('Tu contraseña cambió.')).toBeVisible();

  await logIn(page, email, newPassword);
  await expect(page.getByRole('heading', { name: 'Mis cuadernos' })).toBeVisible();

  await page.goto(link); // single use
  await expect(page.getByRole('heading', { name: 'Este enlace ya no sirve' })).toBeVisible();
});
