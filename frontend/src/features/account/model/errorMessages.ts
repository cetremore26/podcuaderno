import { isProblem, ProblemType } from '@/core/http/problems';

/** Why the account could not be deleted (sketch B30). */
export function deleteAccountErrorMessage(error: unknown): string {
  if (isProblem(error, ProblemType.businessRule, 'email-confirmation-mismatch')) {
    return 'El correo no coincide con el de tu cuenta.';
  }
  return 'No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.';
}
