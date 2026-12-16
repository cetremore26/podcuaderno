type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | ((event: Event) => void) | undefined>;

/** Creates an element: `h('button', { onclick: go, class: 'primary' }, 'Medir')`. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (typeof value === 'function') {
      element.addEventListener(name.replace(/^on/, ''), value);
    } else if (name in element && name !== 'list' && name !== 'class') {
      (element as unknown as Record<string, unknown>)[name] = value;
    } else {
      element.setAttribute(name === 'class' ? 'class' : name, value === true ? '' : String(value));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    element.append(child);
  }
  return element;
}

/** A two-column table of label and value. */
export function keyValueTable(rows: readonly { label: string; value: string }[]): HTMLTableElement {
  return h(
    'table',
    {},
    h(
      'tbody',
      {},
      ...rows.map((row) =>
        h('tr', {}, h('th', { scope: 'row' }, row.label), h('td', {}, row.value)),
      ),
    ),
  );
}

/** A table with a header row. */
export function dataTable(columns: readonly string[], rows: readonly (readonly string[])[]) {
  return h(
    'div',
    { class: 'table-scroll' },
    h(
      'table',
      {},
      h('thead', {}, h('tr', {}, ...columns.map((column) => h('th', { scope: 'col' }, column)))),
      h('tbody', {}, ...rows.map((row) => h('tr', {}, ...row.map((cell) => h('td', {}, cell))))),
    ),
  );
}

/** Copies text; when the clipboard is not available, shows it selected in a text area. */
export async function copyText(text: string, fallback: HTMLTextAreaElement): Promise<boolean> {
  fallback.value = text;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    fallback.hidden = false;
    fallback.select();
    return false;
  }
}
