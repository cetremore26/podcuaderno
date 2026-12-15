import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TextAreaField } from './TextAreaField';

describe('TextAreaField', () => {
  it('labels the text area and keeps it valid without an error', async () => {
    render(<TextAreaField label="Tus apuntes" />);

    const textArea = screen.getByRole('textbox', { name: 'Tus apuntes' });
    expect(textArea.tagName).toBe('TEXTAREA');
    expect(textArea).not.toHaveAttribute('aria-invalid');
    expect(textArea).not.toHaveAttribute('aria-describedby');
    await userEvent.type(textArea, '# Tema{Enter}Texto');
    expect(textArea).toHaveValue('# Tema\nTexto');
  });

  it('shows the error, marks the text area invalid and describes it with hint and error', () => {
    render(
      <TextAreaField
        label="Tus apuntes"
        hint="1.834 de 200.000 caracteres"
        error="Pega tus apuntes para continuar."
      />,
    );

    const textArea = screen.getByLabelText('Tus apuntes');
    expect(textArea).toHaveAttribute('aria-invalid', 'true');
    expect(textArea).toHaveAccessibleDescription(
      '1.834 de 200.000 caracteres Pega tus apuntes para continuar.',
    );
  });

  it('uses the given id, so the page can move the focus to it', () => {
    render(<TextAreaField id="concept-1-text" label="Texto" />);

    expect(screen.getByLabelText('Texto')).toHaveAttribute('id', 'concept-1-text');
  });
});
