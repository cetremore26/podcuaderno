import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

describe('Dialog', () => {
  it('shows its title and content only while open, and asks to close on Esc', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Dialog open title="Cambiar nombre" onClose={onClose}>
        <p>Contenido</p>
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Cambiar nombre' });
    expect(dialog).toHaveTextContent('Contenido');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <Dialog open={false} title="Cambiar nombre" onClose={onClose}>
        <p>Contenido</p>
      </Dialog>,
    );
    expect(screen.queryByText('Contenido')).toBeNull();
  });
});
