import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NotebookOutline } from './NotebookOutline';

describe('NotebookOutline', () => {
  it('shows the original text of a concept, never its text for audio (HU-12)', async () => {
    const llaves = {
      title: 'Llaves',
      text: 'SQL usa llaves.',
      spokenText: 'Ese cu ele usa llaves.',
    };
    render(<NotebookOutline topics={[{ title: 'Modelo relacional', concepts: [llaves] }]} />);

    await userEvent.click(screen.getByText('Llaves'));

    expect(
      screen.getByRole('heading', { level: 2, name: 'Modelo relacional' }),
    ).toBeInTheDocument();
    expect(screen.getByText('SQL usa llaves.')).toBeVisible();
    expect(screen.queryByText('Ese cu ele usa llaves.')).not.toBeInTheDocument();
  });
});
