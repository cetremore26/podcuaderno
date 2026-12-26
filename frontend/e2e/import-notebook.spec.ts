import { expect, test } from '@playwright/test';
import { logIn, registerVerifiedStudent } from './support/accounts';
import { needsStack } from './support/mailpit';
import { previewFixtureNotes } from './support/notebooks';

needsStack();

test('a student imports Markdown notes, reviews the preview, saves and opens the notebook in the editor', async ({
  page,
  request,
}) => {
  const { email, password } = await registerVerifiedStudent(page, request);
  await logIn(page, email, password);

  await previewFixtureNotes(page);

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

test('a student imports a Word document with its heading styles and saves it with the Word title', async ({
  page,
  request,
}) => {
  const { email, password } = await registerVerifiedStudent(page, request);
  await logIn(page, email, password);

  await previewFixtureNotes(page, 'apuntes-bases-de-datos.docx');

  await expect(
    page.getByText(
      'Usamos los estilos de tu Word: Título 1 para los temas y Título 2 para los conceptos.',
    ),
  ).toBeVisible();
  await expect(page.getByText('2 temas · 4 conceptos')).toBeVisible();
  await expect(page.getByText(/1 tabla porque no se puede escuchar/)).toBeVisible();
  await expect(page.getByLabel('Nombre del cuaderno')).toHaveValue('Bases de datos');
  await page.getByRole('button', { name: 'Guardar cuaderno' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Bases de datos' })).toBeVisible();
  await page.getByRole('button', { name: 'Llaves', exact: true }).click();
  await expect(page.getByLabel('Texto', { exact: true })).toHaveValue(
    'Llave primaria\nLlave foránea',
  );
});
