import { describe, expect, it } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { importErrorMessage, saveImportErrorMessage } from './errorMessages';

function businessRule(code: string): ApiError {
  return new ApiError({
    type: '/errors/business-rule',
    title: 'Business rule violated',
    status: 422,
    code,
  });
}

describe('importErrorMessage', () => {
  it.each([
    ['unsupported-file-type', 'Por ahora solo puedes subir archivos .txt, .md o .docx.'],
    [
      'unreadable-file',
      'No pudimos leer el archivo. Guárdalo como texto (UTF-8) y vuelve a intentarlo.',
    ],
    ['empty-document', 'No encontramos texto en tus apuntes.'],
    [
      'text-too-long',
      'Tus apuntes superan el límite de 200.000 caracteres. Divídelos en dos cuadernos.',
    ],
    [
      'too-many-concepts',
      'Tus apuntes se dividen en más de 5.000 conceptos. Agrega títulos con # y ## o divídelos en varios cuadernos.',
    ],
  ])('explains the business rule %s', (code, message) => {
    expect(importErrorMessage(businessRule(code))).toBe(message);
  });

  it('explains a document with a password', () => {
    expect(importErrorMessage(businessRule('protected-file'), true)).toBe(
      'El documento tiene contraseña. Quítala en Word (Archivo > Información > Proteger documento) y vuelve a subirlo.',
    );
  });

  it.each([
    [
      'unreadable-file',
      'No pudimos leer el archivo de Word. Ábrelo en Word y guárdalo de nuevo como .docx.',
    ],
    [
      'too-many-concepts',
      'Tus apuntes se dividen en más de 5.000 conceptos. Usa los estilos Título 1 y Título 2 o divídelos en varios cuadernos.',
    ],
    ['empty-document', 'No encontramos texto en tus apuntes.'],
  ])('gives its own advice for the rule %s of a Word file', (code, message) => {
    expect(importErrorMessage(businessRule(code), true)).toBe(message);
  });

  it('explains oversized files, also when nginx answers without problem details', () => {
    expect(
      importErrorMessage(
        new ApiError({ type: '/errors/payload-too-large', title: 'Too large', status: 413 }),
      ),
    ).toBe('El archivo pesa más de 5 MB.');
    expect(
      importErrorMessage(
        new ApiError({ type: 'about:blank', title: 'Request Entity Too Large', status: 413 }),
      ),
    ).toBe('El archivo pesa más de 5 MB.');
  });

  it('asks to wait after too many imports and explains a lost connection', () => {
    expect(
      importErrorMessage(
        new ApiError({ type: 'about:blank', title: 'Too Many Requests', status: 429 }),
      ),
    ).toBe('Hiciste muchas importaciones seguidas. Espera un minuto y vuelve a intentarlo.');
    expect(importErrorMessage(new TypeError('Failed to fetch'))).toBe(
      'No hay conexión. Revisa tu internet e inténtalo de nuevo.',
    );
  });

  it('falls back to a generic message', () => {
    const generic = 'No pudimos leer tus apuntes. Inténtalo de nuevo en unos minutos.';
    expect(importErrorMessage(businessRule('unknown-rule'))).toBe(generic);
    expect(
      importErrorMessage(new ApiError({ type: '/errors/internal', title: 'x', status: 500 })),
    ).toBe(generic);
  });

  it('explains why the imported notebook could not be saved', () => {
    expect(saveImportErrorMessage(businessRule('notebook-too-long'))).toBe(
      'Tus apuntes superan el límite de 200.000 caracteres. Divídelos en dos cuadernos.',
    );
    expect(saveImportErrorMessage(businessRule('too-many-concepts'))).toMatch(
      /^Tus apuntes se dividen en más de 5\.000 conceptos/,
    );
    expect(saveImportErrorMessage(new TypeError('Failed to fetch'))).toBe(
      'No pudimos guardar el cuaderno. Inténtalo de nuevo en unos minutos.',
    );
  });
});
