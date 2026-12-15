import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SplitConceptDialog } from './SplitConceptDialog';

const tablas = { id: 'c-1', title: 'Tablas', text: 'Filas. Columnas.', spokenText: null };

describe('SplitConceptDialog', () => {
  it('cannot split with 5 000 concepts', () => {
    render(
      <SplitConceptDialog
        split={{ concept: tablas, offset: 6 }}
        canAddConcept={false}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Llegaste al máximo de 5.000 conceptos.');
    expect(screen.getByRole('button', { name: 'Dividir' })).toBeDisabled();
  });

  it('proposes "Concepto sin título" and limits the name to 150 characters', async () => {
    const onSubmit = vi.fn();
    render(
      <SplitConceptDialog
        split={{ concept: { ...tablas, text: 'Filas.   ...' }, offset: 6 }}
        canAddConcept
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );
    const name = screen.getByLabelText('Nombre del concepto nuevo');
    expect(name).toHaveValue('Concepto sin título');

    await userEvent.clear(name);
    await userEvent.type(name, 'a'.repeat(151));
    await userEvent.click(screen.getByRole('button', { name: 'Dividir' }));

    expect(screen.getByText('Usa máximo 150 caracteres.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
