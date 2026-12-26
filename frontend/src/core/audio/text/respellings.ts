/**
 * Words the voice reads letter by letter as if they were Spanish, written the way a Latin American
 * speaker says them. Supertonic reads characters, not phonemes, so an English word such as
 * «deadline» comes out as «de-ad-li-ne» (ADR-0018, listening of the spike). The pronunciation
 * dictionary of each user (HU-13) covers the words that are not here.
 *
 * Keys are lowercase; a match keeps the capital letter of the original word.
 */
export const RESPELLINGS: Readonly<Record<string, string>> = {
  // Anglicisms common in study notes about software and work.
  git: 'guit',
  github: 'guit jab',
  commit: 'cómit',
  commits: 'cómits',
  'pull request': 'pul ricuést',
  deadline: 'dédlain',
  backlog: 'báclog',
  feedback: 'fídbak',
  sprint: 'esprint',
  software: 'sófgüer',
  hardware: 'járgüer',
  online: 'onláin',
  email: 'imeil',
  'e-mail': 'imeil',
  framework: 'fréimguork',
  backend: 'bákend',
  frontend: 'frónend',
  marketing: 'márquetin',
  startup: 'estártap',
  // Proper names whose stressed hiatus the voice merged into one syllable («Lu-cia»): the glide
  // keeps the «í» and the «a» apart.
  lucía: 'lucíya',
};

const WORD_CHARACTER = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';

const RESPELLING_PATTERN = new RegExp(
  `(?<![${WORD_CHARACTER}])(${Object.keys(RESPELLINGS)
    .sort((first, second) => second.length - first.length)
    .join('|')})(?![${WORD_CHARACTER}])`,
  'giu',
);

function keepCapital(original: string, respelling: string): string {
  const first = original[0];
  return first === first.toLocaleUpperCase('es') && first !== first.toLocaleLowerCase('es')
    ? respelling[0].toLocaleUpperCase('es') + respelling.slice(1)
    : respelling;
}

/** Replaces the known anglicisms and names with their Spanish respelling. */
export function respell(text: string): string {
  return text.replace(RESPELLING_PATTERN, (match: string) =>
    keepCapital(match, RESPELLINGS[match.toLocaleLowerCase('es')]),
  );
}
