import { MAX_TITLE_LENGTH } from './limits';

const ELLIPSIS = '…';
const TRAILING_PUNCTUATION = '.,;:…';

/** The text on one line, or the fallback when blank; a longer one is cut at a word and ends with an ellipsis. */
export function fitTitle(text: string, fallback: string): string {
  const title = text.replaceAll('\n', ' ').trim();
  if (title === '') {
    return fallback;
  }
  if (title.length <= MAX_TITLE_LENGTH) {
    return title;
  }
  const limit = MAX_TITLE_LENGTH - ELLIPSIS.length;
  let cut = title.lastIndexOf(' ', limit);
  if (cut <= 0) {
    cut = isHighSurrogate(title.charCodeAt(limit - 1)) ? limit - 1 : limit;
  }
  return title.slice(0, cut).trim() + ELLIPSIS;
}

/**
 * The first words of a text without the punctuation that closes them, the rule HU-09 uses for imported
 * paragraphs (backend Titles.firstWords). Proposes the title of a concept split from another one.
 */
export function firstWords(text: string, count: number, fallback: string): string {
  const words = text
    .split(/\s+/u)
    .filter((word) => word !== '')
    .slice(0, count);
  const title = words.join(' ');
  let end = title.length;
  while (end > 0 && TRAILING_PUNCTUATION.includes(title.charAt(end - 1))) {
    end--;
  }
  return fitTitle(title.slice(0, end), fallback);
}

export function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

export function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}
