import { z } from 'zod';

// Same limits as the backend (plan §1.3): RegistrationRequest and the Email and Password value objects.
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
// Tokens of the email links (verification and password reset), as in their backend requests.
export const LINK_TOKEN_MAX_LENGTH = 100;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Escribe tu correo.')
  .max(EMAIL_MAX_LENGTH, 'El correo es demasiado largo.')
  .pipe(z.email('Escribe un correo válido, por ejemplo nombre@correo.com.'));

/** A password chosen by the user, at registration or when resetting it. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'Usa al menos 8 caracteres.')
  .max(PASSWORD_MAX_LENGTH, 'Usa máximo 128 caracteres.');

export const PASSWORDS_DO_NOT_MATCH = 'Las contraseñas no coinciden.';

const passwordPair = z.object({ password: z.string(), passwordConfirmation: z.string() });

/** "Confirmar contraseña" is checked only in the browser; the API never receives it. */
function passwordsMatch(values: z.output<typeof passwordPair>): boolean {
  return values.password === values.passwordConfirmation;
}

/** The message goes under the confirmation, and shows even while other fields still have errors. */
const passwordsMatchParams = {
  message: PASSWORDS_DO_NOT_MATCH,
  path: ['passwordConfirmation'],
  when: (payload: z.core.ParsePayload) => passwordPair.safeParse(payload.value).success,
};

export const registerSchema = z
  .object({
    email: emailSchema,
    password: newPasswordSchema,
    passwordConfirmation: z.string(),
    privacyPolicyAccepted: z
      .boolean()
      .refine((accepted) => accepted, 'Acepta la política de datos para continuar.'),
  })
  .refine(passwordsMatch, passwordsMatchParams);

export type RegisterFormValues = z.output<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Escribe tu contraseña.'),
});

export type LoginFormValues = z.output<typeof loginSchema>;

/** Forms that only ask for the email to send a link to (verification or password reset). */
export const emailOnlySchema = z.object({ email: emailSchema });

export type EmailOnlyFormValues = z.output<typeof emailOnlySchema>;

export const resendSchema = emailOnlySchema;

export type ResendFormValues = EmailOnlyFormValues;

export const resetPasswordSchema = z
  .object({ password: newPasswordSchema, passwordConfirmation: z.string() })
  .refine(passwordsMatch, passwordsMatchParams);

export type ResetPasswordFormValues = z.output<typeof resetPasswordSchema>;

/** "Te faltan N." while the password is shorter than the minimum, so the rule is clear while typing. */
export function passwordHint(password: string): string {
  const missing = PASSWORD_MIN_LENGTH - password.length;
  const rule = 'Usa al menos 8 caracteres.';
  if (password.length === 0 || missing <= 0) {
    return rule;
  }
  return `${rule} Te faltan ${missing}.`;
}

/** Reads the token from the fragment of an email link (#token=...), or null when it is unusable. */
export function tokenFromFragment(hash: string): string | null {
  const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
  const token = new URLSearchParams(fragment).get('token')?.trim();
  return token && token.length <= LINK_TOKEN_MAX_LENGTH ? token : null;
}
