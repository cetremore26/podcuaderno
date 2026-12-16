/** One fixed fragment of the blind listening test (plan §5.4). */
export interface Fragment {
  readonly number: number;
  readonly title: string;
  readonly text: string;
}

/** Reads `corpus/muestras-mos.md`: each `## N. Title` heading followed by one paragraph. */
export function parseFragments(markdown: string): Fragment[] {
  const fragments: Fragment[] = [];
  const sections = markdown.normalize('NFC').split(/^## /m).slice(1);
  for (const section of sections) {
    const [heading, ...body] = section.split('\n');
    const match = /^(\d+)\.\s+(.+)$/.exec(heading.trim());
    if (!match) throw new Error(`Encabezado inválido: ${heading}`);
    const text = body.join(' ').replace(/\s+/g, ' ').trim();
    if (!text) throw new Error(`Fragmento vacío: ${heading}`);
    fragments.push({ number: Number(match[1]), title: match[2], text });
  }
  return fragments;
}
