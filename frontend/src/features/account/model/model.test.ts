import { describe, expect, it } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { deleteAccountErrorMessage } from './errorMessages';
import { formatDate } from './formatDate';
import { isDeletionConfirmed } from './schemas';

describe('account model', () => {
  it('confirms the deletion with the email of the account, ignoring capitals and spaces', () => {
    expect(isDeletionConfirmed('ana@correo.com', 'ana@correo.com')).toBe(true);
    expect(isDeletionConfirmed('  Ana@Correo.COM ', 'ana@correo.com')).toBe(true);
    expect(isDeletionConfirmed('ana@correo.co', 'ana@correo.com')).toBe(false);
    expect(isDeletionConfirmed('', 'ana@correo.com')).toBe(false);
  });

  it('says why the account was not deleted', () => {
    const mismatch = new ApiError({
      type: '/errors/business-rule',
      title: 'Business rule violated',
      status: 422,
      code: 'email-confirmation-mismatch',
    });
    expect(deleteAccountErrorMessage(mismatch)).toBe('El correo no coincide con el de tu cuenta.');
    expect(deleteAccountErrorMessage(new TypeError('Failed to fetch'))).toBe(
      'No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.',
    );
  });

  it('writes dates in Spanish of Colombia', () => {
    expect(formatDate('2026-12-14T15:00:00Z')).toBe('14 de diciembre de 2026');
  });
});
