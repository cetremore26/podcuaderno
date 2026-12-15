import { fieldMessageIds } from './fieldDescription';

interface FieldMessagesProps {
  /** Id of the field the messages describe. */
  readonly id: string;
  readonly hint?: string;
  readonly error?: string;
}

/** Hint and error under a field; their ids match the field's aria-describedby. */
export function FieldMessages({ id, hint, error }: FieldMessagesProps) {
  const { hintId, errorId } = fieldMessageIds(id);
  return (
    <>
      {hint ? (
        <span id={hintId} className="field__hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className="field__error">
          {error}
        </span>
      ) : null}
    </>
  );
}
