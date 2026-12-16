import { RESULT_COLUMNS, RESULT_TITLES } from '../bench/resultsColumns';
import { formatCell, toMarkdownTable } from '../bench/resultsTable';
import type { ResultKind } from '../bench/resultsStore';
import { summarizeUserAgent } from '../bench/userAgent';
import { copyText, dataTable, h } from '../ui/dom';
import { deviceName, today } from '../ui/device';
import { results } from '../ui/state';

const KINDS: ResultKind[] = ['capacidades', 'voz', 'm4b', 'escucha'];

/** Every recorded table of this device as one Markdown text, ready to paste in a message. */
export function allResultsMarkdown(): string {
  const parts = [
    `Resultados del spike de audio — ${deviceName() || 'sin nombre'} — ${summarizeUserAgent(navigator.userAgent)} — copiado el ${today()}`,
  ];
  for (const kind of KINDS) {
    const rows = results.list(kind);
    if (rows.length === 0) continue;
    parts.push(`## ${RESULT_TITLES[kind]}\n\n${toMarkdownTable(RESULT_COLUMNS[kind], rows)}`);
  }
  return parts.join('\n\n');
}

export function renderResults(main: HTMLElement): void {
  const fallback = h('textarea', {
    hidden: true,
    rows: 12,
    readonly: true,
    'aria-label': 'Texto para copiar',
  });
  const status = h('p', { role: 'status' });
  const sections = h('div');

  const draw = () => {
    sections.replaceChildren();
    for (const kind of KINDS) {
      const rows = results.list(kind);
      const columns = RESULT_COLUMNS[kind];
      sections.append(
        h('h2', {}, `${RESULT_TITLES[kind]} (${rows.length})`),
        rows.length === 0
          ? h('p', {}, 'Todavía no hay resultados.')
          : dataTable(
              columns,
              rows.map((row) => columns.map((column) => formatCell(row[column]))),
            ),
      );
    }
  };

  main.append(
    h('h1', {}, 'Resultados'),
    h(
      'p',
      {},
      'Los resultados quedan solo en este dispositivo. Cópialos y mándalos por WhatsApp o por correo.',
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'primary',
          onclick: async () => {
            const copied = await copyText(allResultsMarkdown(), fallback);
            status.textContent = copied
              ? 'Resultados copiados.'
              : 'Selecciona el texto y cópialo a mano.';
          },
        },
        'Copiar como Markdown',
      ),
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            if (!confirm('¿Borrar todo el historial de resultados de este dispositivo?')) return;
            results.clear();
            status.textContent = 'Historial borrado.';
            draw();
          },
        },
        'Borrar historial',
      ),
    ),
    status,
    fallback,
    sections,
  );
  draw();
}
