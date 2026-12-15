import { useId, type ComponentPropsWithRef } from 'react';
import { describedBy } from './fieldDescription';
import { FieldMessages } from './FieldMessages';

interface TextAreaFieldProps extends ComponentPropsWithRef<'textarea'> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

/** Labelled multi-line text whose hint and error are announced through aria-describedby. */
export function TextAreaField({ id: givenId, label, hint, error, ...props }: TextAreaFieldProps) {
  const generatedId = useId();
  const id = givenId ?? generatedId;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className="field__input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        {...props}
      />
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}
