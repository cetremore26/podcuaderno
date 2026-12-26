import { describe, expect, it } from 'vitest';
import { formatBytes } from './formatBytes';
import { MAX_CHARACTERS, MAX_FILE_BYTES } from './limits';
import { fileProblem, isWordFile, textProblem } from './validation';

function fileOf(size: number, name = 'apuntes.md'): File {
  return new File([new Uint8Array(size)], name);
}

describe('fileProblem', () => {
  it('accepts .txt, .md, .markdown and .docx files up to exactly 5 MB, whatever the case', () => {
    expect(fileProblem(fileOf(MAX_FILE_BYTES))).toBeNull();
    expect(fileProblem(fileOf(10, 'CLASE.TXT'))).toBeNull();
    expect(fileProblem(fileOf(10, 'clase.Markdown'))).toBeNull();
    expect(fileProblem(fileOf(10, 'Clase-3.DOCX'))).toBeNull();
  });

  it('asks to save old Word and LibreOffice files as .docx', () => {
    expect(fileProblem(fileOf(10, 'clase-3.doc'))).toBe(
      '«clase-3.doc» es un Word antiguo. Ábrelo en Word y guárdalo como .docx.',
    );
    expect(fileProblem(fileOf(10, 'Clase.ODT'))).toBe(
      '«Clase.ODT» no es un Word. Guárdalo como .docx desde LibreOffice.',
    );
  });

  it('knows a Word file by its extension', () => {
    expect(isWordFile('apuntes.DocX')).toBe(true);
    expect(isWordFile('apuntes.doc')).toBe(false);
    expect(isWordFile('apuntes.md')).toBe(false);
  });

  it('asks for a file, a supported type and some content', () => {
    expect(fileProblem(undefined)).toBe('Elige un archivo para continuar.');
    expect(fileProblem(fileOf(10, 'clase-3.pdf'))).toBe(
      'Por ahora solo puedes subir archivos .txt, .md o .docx.',
    );
    expect(fileProblem(fileOf(10, 'md'))).toBe(
      'Por ahora solo puedes subir archivos .txt, .md o .docx.',
    );
    expect(fileProblem(fileOf(0))).toBe('El archivo está vacío.');
  });

  it('rejects one byte over 5 MB and tells the size', () => {
    expect(fileProblem(fileOf(MAX_FILE_BYTES + 1))).toBe(
      'El archivo pesa 5,1 MB. El límite es 5 MB.',
    );
    expect(fileProblem(fileOf(Math.round(7.2 * 1024 * 1024)))).toBe(
      'El archivo pesa 7,2 MB. El límite es 5 MB.',
    );
  });
});

describe('textProblem', () => {
  it('accepts up to exactly 200.000 characters', () => {
    expect(textProblem('x'.repeat(MAX_CHARACTERS))).toBeNull();
  });

  it('asks for notes and rejects one character over the limit', () => {
    expect(textProblem('  \n ')).toBe('Pega tus apuntes para continuar.');
    expect(textProblem('x'.repeat(MAX_CHARACTERS + 1))).toBe(
      'Tus apuntes tienen 200.001 caracteres y el límite es 200.000. Divídelos en dos cuadernos.',
    );
    expect(textProblem('x'.repeat(250_000))).toMatch(/^Tus apuntes tienen 250\.000 caracteres/);
  });
});

describe('formatBytes', () => {
  it('shows megabytes with a decimal comma, rounding up', () => {
    expect(formatBytes(MAX_FILE_BYTES)).toBe('5 MB');
    expect(formatBytes(1)).toBe('0,1 MB');
  });
});
