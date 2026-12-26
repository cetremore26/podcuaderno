import type { Page } from '@playwright/test';
import { expect, test } from './support/csp';
import { logIn, registerVerifiedStudent } from './support/accounts';
import { needsStack } from './support/mailpit';
import { importFixtureNotebook } from './support/notebooks';

needsStack();

/** The part of a textarea used to put the cursor (the E2E code has no DOM types). */
interface TextSelection {
  setSelectionRange(start: number, end: number): void;
}

const TABLAS = 'Una tabla tiene filas y columnas. Las tablas se relacionan por llaves.';

/** Titles of the concepts of a topic, in order. */
function conceptsOf(page: Page, topic: string) {
  return page.getByRole('region', { name: topic }).locator('.editor-concept__toggle');
}

test('a student edits a notebook: text, spoken text, reorder, merge, split, offline and back', async ({
  page,
  request,
  context,
}) => {
  const { email, password } = await registerVerifiedStudent(page, request);
  await logIn(page, email, password);
  await importFixtureNotebook(page, 'Bases de datos');
  // The visible save status; its live region and the one of dnd-kit are hidden.
  const status = page.locator('.save-status');
  await expect(status).toHaveText(/Guardado/);

  // HU-11: edit the text; it is saved one second after typing stops
  await page.getByRole('button', { name: 'Tablas', exact: true }).click();
  await page.getByLabel('Texto', { exact: true }).fill(TABLAS);
  await expect(status).toHaveText(/Guardando/);
  await expect(status).toHaveText(/Guardado/);

  // HU-12: a text for audio, without touching the text
  await page.getByText('Texto para audio (opcional)').click();
  await page
    .getByLabel('Texto para audio', { exact: true })
    .fill('Una tabla tiene filas y columnas.');
  await expect(status).toHaveText(/Guardando/);
  await expect(status).toHaveText(/Guardado/);
  await expect(page.getByText(/Para escuchar:/)).toBeVisible();

  // Reorder by dragging with the keyboard (Space, arrow, Space) and with the buttons
  // What screen readers hear comes from the live region of dnd-kit.
  const announcement = page.locator('[id^="DndLiveRegion"]');
  await page.getByRole('button', { name: 'Mover «Llaves»' }).focus();
  await page.keyboard.press('Space');
  await expect(announcement).toHaveText(
    '«Llaves» está en la posición 3 de 3 en «Modelo relacional».',
  );
  // dnd-kit listens to the arrows from the next task after picking up, so the first press may come too soon.
  await expect(async () => {
    await page.keyboard.press('ArrowUp');
    await expect(announcement).toHaveText(
      '«Llaves» está en la posición 2 de 3 en «Modelo relacional».',
      { timeout: 1_000 },
    );
  }).toPass();
  await page.keyboard.press('Space');
  await expect(announcement).toHaveText('Soltaste «Llaves» en «Modelo relacional», posición 2.');
  await expect(conceptsOf(page, 'Modelo relacional')).toHaveText([
    /Modelo relacional/,
    /Llaves/,
    /Tablas/,
  ]);
  await page.getByRole('button', { name: 'Acciones de «Primera forma normal»' }).click();
  await page.getByLabel('Mover a otro tema').selectOption({ label: 'Modelo relacional' });
  await page.getByRole('button', { name: 'Mover', exact: true }).click();
  await expect(conceptsOf(page, 'Modelo relacional')).toHaveText([
    /Modelo relacional/,
    /Llaves/,
    /Tablas/,
    /Primera forma normal/,
  ]);
  await expect(page.getByRole('region', { name: 'Normalización' })).toContainText(
    '(sin conceptos)',
  );
  await expect(status).toHaveText(/Guardado/);

  // Split at the cursor, after the first sentence, and merge back
  const text = page.getByLabel('Texto', { exact: true });
  await text.focus();
  await text.evaluate((field) => (field as TextSelection).setSelectionRange(34, 34));
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('button', { name: 'Dividir aquí' }).click();
  const split = page.getByRole('dialog', { name: 'Dividir «Tablas»' });
  await expect(split.getByLabel('Nombre del concepto nuevo')).toHaveValue(
    'Las tablas se relacionan por llaves',
  );
  await expect(split).toContainText('El texto para audio se queda en «Tablas». Revísalo.');
  await split.getByRole('button', { name: 'Dividir' }).click();
  await expect(conceptsOf(page, 'Modelo relacional')).toHaveText([
    /Modelo relacional/,
    /Llaves/,
    /Tablas/,
    /Las tablas se relacionan por llaves/,
    /Primera forma normal/,
  ]);
  await expect(page.locator(':focus')).toHaveValue('Las tablas se relacionan por llaves.');

  await page.getByRole('button', { name: 'Acciones de «Tablas»' }).click();
  await page
    .getByRole('button', { name: 'Unir con el siguiente (Las tablas se relacionan por llaves)' })
    .click();
  const merge = page.getByRole('dialog', { name: '¿Unir con el siguiente?' });
  await expect(merge).toContainText(
    '«Las tablas se relacionan por llaves» se agregará al final de «Tablas».',
  );
  await merge.getByRole('button', { name: 'Unir' }).click();
  await expect(conceptsOf(page, 'Modelo relacional')).toHaveCount(4);
  await expect(page.getByLabel('Texto', { exact: true }).first()).toHaveValue(
    'Una tabla tiene filas y columnas.\n\nLas tablas se relacionan por llaves.',
  );
  await expect(status).toHaveText(/Guardado/);

  // Without connection the change waits on this device and is sent when it is back
  await context.setOffline(true);
  await page.getByLabel('Título', { exact: true }).first().fill('Tablas relacionales');
  await expect(status).toHaveText(/Sin conexión/);
  await context.setOffline(false);
  await expect(status).toHaveText(/Guardado/);

  // Everything is kept after a reload
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Bases de datos' })).toBeVisible();
  await expect(conceptsOf(page, 'Modelo relacional')).toHaveText([
    /Modelo relacional/,
    /Llaves/,
    /Tablas relacionales/,
    /Primera forma normal/,
  ]);
  await expect(page.getByRole('listitem').filter({ hasText: 'Tablas relacionales' })).toContainText(
    'con texto para audio',
  );
  await page.getByRole('button', { name: 'Tablas relacionales', exact: true }).click();
  await expect(page.getByLabel('Texto', { exact: true })).toHaveValue(
    'Una tabla tiene filas y columnas.\n\nLas tablas se relacionan por llaves.',
  );
});
