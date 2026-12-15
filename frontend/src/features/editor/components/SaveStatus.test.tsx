import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SaveDetail, SaveState } from '../model/autosave';
import { SaveStatus } from './SaveStatus';

const NO_BREAK_SPACE = String.fromCodePoint(0xa0);

function renderStatus(state: SaveState, detail: SaveDetail = {}) {
  return render(<SaveStatus status={{ state, detail }} />);
}

describe('SaveStatus', () => {
  it.each([
    ['saved', {}, '✓ Guardado'],
    ['pending', {}, 'Guardando…'],
    ['saving', {}, 'Guardando…'],
    ['offline', { draftStored: true }, '⚠ Sin conexión: tus cambios se guardarán al volver'],
    [
      'offline',
      { draftStored: false },
      '⚠ Sin conexión: no cierres esta pestaña, tus cambios se guardarán al volver',
    ],
    ['retrying', {}, '⚠ No pudimos guardar. Reintentando…'],
    ['invalid', { problem: 'too-long' }, '⚠ Este cuaderno superó el límite de 200.000 caracteres'],
    [
      'rejected',
      { code: 'too-many-concepts' },
      '⚠ Este cuaderno superó el límite de 5.000 conceptos',
    ],
    ['conflict', {}, '⚠ Este cuaderno cambió en otro lugar'],
    ['gone', {}, '⚠ Este cuaderno ya no existe'],
  ] as const)('shows %s', (state, detail, text) => {
    const { container } = renderStatus(state, detail);

    expect(
      container.querySelector('.save-status')?.textContent?.replaceAll(NO_BREAK_SPACE, ' '),
    ).toMatch(text);
  });

  it('announces only what the autosave marks to announce', () => {
    const { rerender } = renderStatus('saving', {});
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    rerender(<SaveStatus status={{ state: 'offline', detail: { announce: true } }} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Sin conexión: tus cambios se guardarán al volver',
    );

    rerender(<SaveStatus status={{ state: 'saved', detail: {} }} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
