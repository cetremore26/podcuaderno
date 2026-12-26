import path from 'node:path';
import { expect, type Page } from '@playwright/test';

/** From "Mis cuadernos" (where logging in lands), uploads a fixture (Markdown by default) and opens its preview. */
export async function previewFixtureNotes(
  page: Page,
  fixture = 'apuntes-bases-de-datos.md',
): Promise<void> {
  await page.getByRole('link', { name: 'Importar apuntes' }).click();
  await page.getByLabel('Subir archivo').check();
  await page
    .getByLabel(/Archivo/)
    .setInputFiles(path.join(import.meta.dirname, '..', 'fixtures', fixture));
  await page.getByRole('button', { name: 'Ver vista previa' }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tus apuntes' })).toBeVisible();
}

/** Imports a fixture (the Markdown one by default) as a notebook with that title and returns the URL of its editor. */
export async function importFixtureNotebook(
  page: Page,
  title: string,
  fixture = 'apuntes-bases-de-datos.md',
): Promise<string> {
  await previewFixtureNotes(page, fixture);
  await page.getByLabel('Nombre del cuaderno').fill(title);
  await page.getByRole('button', { name: 'Guardar cuaderno' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  return page.url();
}
