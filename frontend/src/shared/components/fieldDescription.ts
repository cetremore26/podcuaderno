/** Ids of the hint and error of a field, so both are announced through aria-describedby. */
export function fieldMessageIds(id: string): { readonly hintId: string; readonly errorId: string } {
  return { hintId: `${id}-hint`, errorId: `${id}-error` };
}

/** Value of aria-describedby for a field with an optional hint and error, or undefined with neither. */
export function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const { hintId, errorId } = fieldMessageIds(id);
  return [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
}
