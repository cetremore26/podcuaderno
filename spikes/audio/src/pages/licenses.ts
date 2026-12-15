import { h } from '../ui/dom';

/** A third-party piece the page uses and what its license asks for. */
export interface LicenseEntry {
  readonly name: string;
  readonly use: string;
  readonly license: string;
  readonly link: string;
  readonly note?: string;
}

/** Later branches add the voices, the engines and the encoders. */
export const licenseEntries: LicenseEntry[] = [
  {
    name: 'Corpus «cuaderno-20000»',
    use: 'Texto de prueba de la voz y del audiolibro',
    license: 'Texto original escrito para Podcuaderno',
    link: 'https://github.com/cetremore26/podcuaderno/tree/develop/spikes/audio/corpus',
  },
  {
    name: 'Vite, TypeScript',
    use: 'Compilación de esta página',
    license: 'MIT / Apache-2.0',
    link: 'https://vite.dev/',
  },
];

export function renderLicenses(main: HTMLElement): void {
  main.append(
    h('h1', {}, 'Licencias y atribuciones'),
    h(
      'p',
      {},
      'Esta página es una prueba técnica de Podcuaderno (spikes HU-14 y HU-15). No forma parte de la aplicación.',
    ),
    h(
      'ul',
      { class: 'licenses' },
      ...licenseEntries.map((entry) =>
        h(
          'li',
          {},
          h('strong', {}, entry.name),
          ` — ${entry.use}. Licencia: ${entry.license}. `,
          h('a', { href: entry.link, rel: 'noopener', target: '_blank' }, 'Fuente'),
          entry.note ? h('p', { class: 'note' }, entry.note) : null,
        ),
      ),
    ),
  );
}
