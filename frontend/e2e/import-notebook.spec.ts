import path from 'node:path';
import { expect, test } from '@playwright/test';
import { logIn, registerVerifiedStudent } from './support/accounts';
import { needsStack } from './support/mailpit';

needsStack();

test('a student imports Markdown notes, reviews the preview, saves and opens the notebook in the editor', async ({
  page,
  request,
}) => {
  const { email, password } = await registerVerifiedStudent(page, request);
  await logIn(page, email, password);

  await page.getByRole('link', { name: 'Importar apuntes' }).click();
  await page.getByLabel('Subir archivo').check();
  await page
    .getByLabel(/Archivo/)
    .setInputFiles(path.join(import.meta.dirname, 'fixtures', 'apuntes-bases-de-datos.md'));
  await page.getByRole('button', { name: 'Ver vista previa' }).click();

  await expect(page.getByRole('heading', { name: 'Revisa tus apuntes' })).toBeVisible();
  await expect(page.getByText('3 temas · 5 conceptos')).toBeVisible();
  await expect(page.getByText(/1 bloque de código/)).toBeVisible();
  const title = page.getByLabel('Nombre del cuaderno');
  await expect(title).toHaveValue('Apuntes bases de datos');
  await title.fill('Bases de datos');
  await page.getByRole('button', { name: 'Guardar cuaderno' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Bases de datos' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Normalización' })).toBeVisible();
  await page.getByRole('button', { name: 'Tablas', exact: true }).click();
  await expect(page.getByLabel('Texto', { exact: true })).toHaveValue(
    /Una tabla tiene filas y columnas\./,
  );
  await page.getByRole('link', { name: 'Mis cuadernos' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Bases de datos' })).toBeVisible();
});
