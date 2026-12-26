import type { Page } from '@playwright/test';
import { expect, test } from './support/csp';
import { logIn, registerVerifiedStudent } from './support/accounts';
import { needsStack } from './support/mailpit';
import { importFixtureNotebook } from './support/notebooks';

needsStack();

// The E2E stack is built with the synthetic voice (VITE_VOICE_ENGINE=synthetic): it downloads
// nothing and takes about 2 seconds per concept, enough to reload the page half way.
const GENERATION_TIMEOUT = 60_000;

/** Waits for the editor to save the last change. */
async function saved(page: Page) {
  const status = page.locator('.save-status');
  await expect(status).toHaveText(/Guardando/);
  await expect(status).toHaveText(/Guardado/);
}

async function openAudio(page: Page, name: 'Generar el audio' | 'Audio del cuaderno') {
  await page.getByRole('link', { name }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Audio de «Bases de datos»' }),
  ).toBeVisible();
}

async function backToNotebook(page: Page) {
  await page.getByRole('link', { name: 'Volver al cuaderno' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bases de datos' })).toBeVisible();
}

test('a student generates the audio of a notebook, resumes it, updates it, plays it and deletes it', async ({
  page,
  request,
}) => {
  test.setTimeout(4 * GENERATION_TIMEOUT);
  const { email, password } = await registerVerifiedStudent(page, request);
  await logIn(page, email, password);
  await importFixtureNotebook(page, 'Bases de datos', 'apuntes-audio.md');

  // B34 and B35: from the editor to the audio page, which says what the audio will take
  await openAudio(page, 'Generar el audio');
  await expect(page.getByText(/2 temas · 6 conceptos · unos/)).toBeVisible();
  await expect(page.getByText(/Voz sintética de prueba\. Pronto podrás/)).toBeVisible();
  await expect(page.getByText(/descargamos la voz/)).toHaveCount(0);

  // B36: generating, then the tab closes half way (a reload) and the generation goes on by itself
  await page.getByRole('button', { name: 'Generar el audio' }).click();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeFocused();
  // B37: pause and go on, with the focus on the button that undoes it
  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText(/Pausaste la generación\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Seguir generando' })).toBeFocused();
  await page.getByRole('button', { name: 'Seguir generando' }).click();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeFocused();
  await expect(page.getByText(/^Concepto 3 de 6: /)).toBeVisible({ timeout: GENERATION_TIMEOUT });
  await page.reload();
  const resumed = page.getByText(/^Seguimos donde quedó: \d de 6 conceptos ya estaban listos\.$/);
  await expect(resumed).toBeVisible();
  const ready = Number((await resumed.textContent())?.match(/(\d) de 6/)?.[1]);
  expect(ready).toBeGreaterThanOrEqual(2);
  expect(ready).toBeLessThan(6);

  // Only what was missing is generated: «Generamos N conceptos», not «Lo generamos»
  const done = page.getByText(/El audio está listo: 6 conceptos/);
  await expect(done).toBeVisible({ timeout: GENERATION_TIMEOUT });
  await expect(done).toContainText(
    6 - ready === 1 ? 'Generamos 1 concepto en' : `Generamos ${6 - ready} conceptos en`,
  );
  await expect(page.getByRole('listitem').filter({ hasText: '· listo' })).toHaveCount(6);

  // A finished notebook stays finished
  await page.reload();
  await expect(done).toBeVisible();
  await expect(page.getByRole('button', { name: /Actualizar el audio/ })).toHaveCount(0);

  // B38: editing a concept marks it as changed, and only it is generated again
  await backToNotebook(page);
  await page.getByRole('button', { name: 'Llaves', exact: true }).click();
  await page
    .getByLabel('Texto', { exact: true })
    .fill('Una llave primaria identifica cada fila. Una llave foránea apunta a otra tabla.');
  await saved(page);
  await openAudio(page, 'Audio del cuaderno');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Llaves · cambió, por generar' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Actualizar el audio (1 concepto)' }).click();
  await expect(page.getByText(/El audio está listo: 6 conceptos/)).toContainText(
    'Generamos 1 concepto en',
    { timeout: GENERATION_TIMEOUT },
  );

  // A text for audio changes what the voice reads, so the concept is generated again too
  await backToNotebook(page);
  await page.getByRole('button', { name: 'Consultas', exact: true }).click();
  await page.getByText('Texto para audio (opcional)').click();
  await page
    .getByLabel('Texto para audio', { exact: true })
    .fill('Una consulta pide las filas que cumplen una condición.');
  await saved(page);
  await openAudio(page, 'Audio del cuaderno');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Consultas · cambió, por generar' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Actualizar el audio (1 concepto)' }).click();
  await expect(page.getByText(/El audio está listo: 6 conceptos/)).toContainText(
    'Generamos 1 concepto en',
    { timeout: GENERATION_TIMEOUT },
  );

  // «Escuchar» plays the WAV stored on this device, one concept at a time
  await page.getByRole('button', { name: 'Escuchar «Tablas»' }).click();
  const player = page.getByLabel('Audio de «Tablas»');
  await expect(player).toHaveAttribute('src', /^blob:/);
  await page.getByRole('button', { name: 'Escuchar «Llaves»' }).click();
  await expect(player).toHaveCount(0);
  await expect(page.getByLabel('Audio de «Llaves»')).toHaveAttribute('src', /^blob:/);

  // Deleting the audio leaves the notes and goes back to B35
  await expect(page.getByText(/^Ocupa .* en este dispositivo\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Borrar el audio de este cuaderno' }).click();
  const dialog = page.getByRole('dialog', {
    name: '¿Borrar el audio de «Bases de datos» de este dispositivo?',
  });
  await dialog.getByRole('button', { name: 'Borrar' }).click();
  await expect(page.getByRole('button', { name: 'Generar el audio' })).toBeVisible();
  await backToNotebook(page);
  await expect(page.getByRole('link', { name: 'Generar el audio' })).toBeVisible();
});
