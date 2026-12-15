import { z } from 'zod';

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * The confirmation of sketch B30: the typed email must be the account's, ignoring capitals and surrounding spaces,
 * as the server checks it again (HU-04).
 */
export function deletionConfirmationSchema(accountEmail: string) {
  return z.object({
    email: z.string().refine((typed) => normalize(typed) === normalize(accountEmail)),
  });
}

export function isDeletionConfirmed(typed: string, accountEmail: string): boolean {
  return deletionConfirmationSchema(accountEmail).safeParse({ email: typed }).success;
}
