import { describeInterruption, type RunRecord } from '../bench/runJournal';
import { detectBrowserCapabilities, type CapabilityRow } from '../bench/capabilities';
import { toMarkdownTable } from '../bench/resultsTable';
import { copyText, h, keyValueTable } from '../ui/dom';
import { deviceName, setDeviceName, today } from '../ui/device';
import { results } from '../ui/state';
import { summarizeUserAgent } from '../bench/userAgent';

/** A step of "Ejecutar todo"; later branches add the voice and audiobook steps. */
export interface RunAllStep {
  readonly label: string;
  readonly run: (log: (line: string) => void) => Promise<void>;
}

export const runAllSteps: RunAllStep[] = [
  { label: 'Capacidades del dispositivo', run: async () => void (await measureCapabilities()) },
];

export async function measureCapabilities(): Promise<CapabilityRow[]> {
  const rows = await detectBrowserCapabilities();
  saveCapabilities(rows);
  return rows;
}

function saveCapabilities(rows: readonly CapabilityRow[]): void {
  const device = deviceName() || 'sin nombre';
  const date = today();
  for (const row of rows) {
    results.add('capacidades', {
      dispositivo: device,
      fecha: date,
      capacidad: row.label,
      valor: row.value,
    });
  }
}

export function capabilitiesMarkdown(rows: readonly CapabilityRow[]): string {
  const title = `Capacidades — ${deviceName() || 'sin nombre'} — ${today()} — ${summarizeUserAgent(navigator.userAgent)}`;
  return `${title}\n\n${toMarkdownTable(
    ['capacidad', 'valor'],
    rows.map((row) => ({ capacidad: row.label, valor: row.value })),
  )}`;
}

export function renderHome(main: HTMLElement, interrupted: RunRecord | null): void {
  const name = h('input', {
    id: 'device',
    type: 'text',
    value: deviceName(),
    placeholder: 'Por ejemplo: iPhone 15 Pro, iOS 26.2',
    autocomplete: 'off',
    onchange: (event) => setDeviceName((event.target as HTMLInputElement).value),
  });
  const report = h('div', { class: 'report' }, h('p', {}, 'Detectando capacidades…'));
  const fallback = h('textarea', {
    hidden: true,
    rows: 8,
    readonly: true,
    'aria-label': 'Texto para copiar',
  });
  const status = h('p', { role: 'status' });
  const log = h('ol', { class: 'log' });
  let rows: CapabilityRow[] = [];
  let saved = false;

  const copy = h(
    'button',
    {
      type: 'button',
      onclick: async () => {
        if (!saved) saveCapabilities(rows);
        saved = true;
        const copied = await copyText(capabilitiesMarkdown(rows), fallback);
        status.textContent = copied ? 'Tabla copiada.' : 'Selecciona el texto y cópialo a mano.';
      },
    },
    'Copiar tabla de capacidades',
  );

  const runAll = h(
    'button',
    {
      type: 'button',
      class: 'primary',
      onclick: async () => {
        runAll.disabled = true;
        log.replaceChildren();
        for (const step of runAllSteps) {
          const item = h('li', {}, `${step.label}…`);
          log.append(item);
          try {
            await step.run((line) => (item.textContent = `${step.label}: ${line}`));
            item.textContent = `${step.label}: listo`;
          } catch (error) {
            item.textContent = `${step.label}: error (${String(error)})`;
          }
        }
        status.textContent = 'Terminado. Copia los resultados en «Resultados».';
        runAll.disabled = false;
      },
    },
    'Ejecutar todo',
  );

  main.append(
    h('h1', {}, 'Inicio'),
    interrupted
      ? h('p', { class: 'warning', role: 'alert' }, describeInterruption(interrupted))
      : '',
    h(
      'p',
      {},
      'Esta página mide la voz y el armado del audiolibro en este dispositivo. No envía nada a ningún servidor: solo descarga los modelos de voz de Hugging Face.',
    ),
    h('label', { for: 'device' }, 'Nombre del dispositivo'),
    name,
    h('h2', {}, 'Capacidades'),
    report,
    h('div', { class: 'actions' }, copy),
    fallback,
    status,
    h('h2', {}, 'Todo en una pasada'),
    h(
      'p',
      {},
      'Para medir en un celular prestado: deja la pantalla encendida y el cargador conectado, toca «Ejecutar todo» y al final copia la tabla en «Resultados».',
    ),
    h('div', { class: 'actions' }, runAll),
    log,
  );

  void detectBrowserCapabilities().then((detected) => {
    rows = detected;
    report.replaceChildren(keyValueTable(rows));
  });
}
