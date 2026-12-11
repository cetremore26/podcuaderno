import { useId, type ComponentPropsWithRef } from 'react';
import { describedBy } from './fieldDescription';
import { FieldMessages } from './FieldMessages';

interface TextFieldProps extends Omit<ComponentPropsWithRef<'input'>, 'id'> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

/** Labelled input whose hint and error are announced through aria-describedby. */
export function TextField({ label, hint, error, type = 'text', ...props }: TextFieldProps) {
  const id = useId();

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className="field__input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        {...props}
      />
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}
