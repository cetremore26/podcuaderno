import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

/**
 * Runs the mutation once per page view, as soon as its input exists (for example the token of an email link).
 * The ref stops StrictMode's second effect from sending it twice. The returned mutation can run it again.
 */
export function useMutationOnce<TInput>(
  mutationFn: (input: TInput) => Promise<void>,
  input: TInput | null,
) {
  const mutation = useMutation({ mutationFn });
  const { mutate } = mutation;
  const sent = useRef(false);

  useEffect(() => {
    if (input !== null && !sent.current) {
      sent.current = true;
      mutate(input);
    }
  }, [input, mutate]);

  return mutation;
}
