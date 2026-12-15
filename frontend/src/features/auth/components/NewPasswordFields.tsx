import { useState } from 'react';
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';
import { CheckboxField } from '@/shared/components/CheckboxField';
import { TextField } from '@/shared/components/TextField';
import { passwordHint } from '../model/schemas';

interface NewPasswordFieldsProps {
  readonly label: string;
  /** Current value of the password, for the "Te faltan N." hint. */
  readonly password: string;
  readonly errors: { readonly password?: FieldError; readonly passwordConfirmation?: FieldError };
  readonly passwordProps: UseFormRegisterReturn<'password'>;
  readonly confirmationProps: UseFormRegisterReturn<'passwordConfirmation'>;
}

/**
 * The password being chosen (registration or reset), "Confirmar contraseña" and "Mostrar contraseña", which shows
 * both. The confirmation is checked only in the browser (sketches B1 and B20).
 */
export function NewPasswordFields({
  label,
  password,
  errors,
  passwordProps,
  confirmationProps,
}: NewPasswordFieldsProps) {
  const [showPassword, setShowPassword] = useState(false);
  const type = showPassword ? 'text' : 'password';
  const hint = passwordHint(password);
  const passwordError = errors.password?.type === 'too_small' ? hint : errors.password?.message;

  return (
    <>
      <TextField
        label={label}
        type={type}
        autoComplete="new-password"
        hint={passwordError ? undefined : hint}
        error={passwordError}
        {...passwordProps}
      />
      <TextField
        label="Confirmar contraseña"
        type={type}
        autoComplete="new-password"
        error={errors.passwordConfirmation?.message}
        {...confirmationProps}
      />
      <CheckboxField
        label="Mostrar contraseña"
        checked={showPassword}
        onChange={(event) => setShowPassword(event.target.checked)}
      />
    </>
  );
}
