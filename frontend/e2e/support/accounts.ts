import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { deleteEmailsTo, linkFromEmail } from './mailpit';

export interface Student {
  readonly email: string;
  readonly password: string;
}

/** A fresh password for each run, so no credential is written in the specs. */
export function randomPassword(): string {
  return `clave-${crypto.randomUUID()}`;
}

/** Fills and sends the registration form, accepting the data policy, and waits for "Revisa tu correo". */
export async function submitRegistration(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/registro');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByLabel('Confirmar contraseña').fill(password);
  const createAccount = page.getByRole('button', { name: 'Crear cuenta' });
  await expect(createAccount).toBeDisabled();
  await page.getByLabel(/Leí y acepto la política de datos/).check();
  await createAccount.click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
}

/** Registers a new student, with a unique email unless one is given, and activates the account with the emailed link. */
export async function registerVerifiedStudent(
  page: Page,
  request: APIRequestContext,
  email = `e2e-${crypto.randomUUID()}@example.test`,
): Promise<Student> {
  const password = randomPassword();

  await submitRegistration(page, email, password);

  await page.goto(
    await linkFromEmail(request, email, 'Activa tu cuenta', '/verificar-correo#token='),
  );
  await expect(page.getByRole('heading', { name: 'Tu cuenta está activa' })).toBeVisible();
  await expect(page).not.toHaveURL(/token=/);
  return { email, password };
}

/** Logs in from the login page, opening it first when the browser is elsewhere. */
export async function logIn(page: Page, email: string, password: string): Promise<void> {
  if (new URL(page.url()).pathname !== '/iniciar-sesion') {
    await page.goto('/iniciar-sesion');
  }
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

/**
 * Registers again with the email of a deleted account. The emails of the first account are deleted first, so the
 * activation link is taken from the new one.
 */
export async function registerAgain(
  page: Page,
  request: APIRequestContext,
  email: string,
): Promise<Student> {
  await deleteEmailsTo(request, email);
  return registerVerifiedStudent(page, request, email);
}
