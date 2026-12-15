import { describe, expect, it } from 'vitest';
import {
  emailSchema,
  passwordHint,
  PASSWORDS_DO_NOT_MATCH,
  registerSchema,
  resetPasswordSchema,
  tokenFromFragment,
} from './schemas';

describe('auth schemas', () => {
  it('trims and lowercases the email', () => {
    expect(emailSchema.parse('  Ana@Correo.COM ')).toBe('ana@correo.com');
  });

  it.each([
    ['', 'Escribe tu correo.'],
    ['ana', 'Escribe un correo válido, por ejemplo nombre@correo.com.'],
    [`${'a'.repeat(250)}@correo.com`, 'El correo es demasiado largo.'],
  ])('rejects the email %j with a plain message', (email, message) => {
    expect(emailSchema.safeParse(email).error?.issues[0].message).toBe(message);
  });

  it('requires the consent and a password of 8 to 128 characters', () => {
    const result = registerSchema.safeParse({
      email: 'ana@correo.com',
      password: 'x'.repeat(129),
      passwordConfirmation: 'x'.repeat(129),
      privacyPolicyAccepted: false,
    });

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Usa máximo 128 caracteres.',
      'Acepta la política de datos para continuar.',
    ]);
  });

  it('asks to repeat the password, under the confirmation, even with other errors', () => {
    const result = registerSchema.safeParse({
      email: 'ana',
      password: 'clave-segura',
      passwordConfirmation: 'clave-segur',
      privacyPolicyAccepted: true,
    });

    expect(result.error?.issues.map((issue) => [issue.path, issue.message])).toEqual([
      [['email'], 'Escribe un correo válido, por ejemplo nombre@correo.com.'],
      [['passwordConfirmation'], PASSWORDS_DO_NOT_MATCH],
    ]);
    expect(PASSWORDS_DO_NOT_MATCH).toBe('Las contraseñas no coinciden.');
  });

  it('tells how many characters are missing while the password is short', () => {
    expect(passwordHint('')).toBe('Usa al menos 8 caracteres.');
    expect(passwordHint('123456')).toBe('Usa al menos 8 caracteres. Te faltan 2.');
    expect(passwordHint('12345678')).toBe('Usa al menos 8 caracteres.');
  });

  it('reads the token of an email link from its fragment', () => {
    expect(tokenFromFragment('#token=abc-123')).toBe('abc-123');
    expect(tokenFromFragment('token=abc')).toBe('abc');
    expect(tokenFromFragment('')).toBeNull();
    expect(tokenFromFragment('#token=')).toBeNull();
    expect(tokenFromFragment(`#token=${'a'.repeat(101)}`)).toBeNull();
  });

  it('asks for a new password of 8 to 128 characters, typed twice', () => {
    expect(
      resetPasswordSchema.safeParse({ password: '1234567', passwordConfirmation: '1234567' }).error
        ?.issues[0].message,
    ).toBe('Usa al menos 8 caracteres.');
    const long = 'x'.repeat(128);
    expect(
      resetPasswordSchema.safeParse({ password: long, passwordConfirmation: long }).success,
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ password: long, passwordConfirmation: '' }).error?.issues,
    ).toEqual([
      expect.objectContaining({ path: ['passwordConfirmation'], message: PASSWORDS_DO_NOT_MATCH }),
    ]);
  });
});
