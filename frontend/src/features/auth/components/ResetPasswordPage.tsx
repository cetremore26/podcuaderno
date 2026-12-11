import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { CheckboxField } from '@/shared/components/CheckboxField';
import { TextField } from '@/shared/components/TextField';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useCheckPasswordResetToken } from '../hooks/useCheckPasswordResetToken';
import { useResetPassword } from '../hooks/useResetPassword';
import {
  isInvalidPasswordResetLink,
  resetPasswordErrorMessage,
  verificationErrorMessage,
} from '../model/errorMessages';
import {
  passwordHint,
  resetPasswordSchema,
  tokenFromFragment,
  type ResetPasswordFormValues,
} from '../model/schemas';
import { PasswordResetRequestForm } from './PasswordResetRequestForm';

/**
 * Opened from the email link (/restablecer-contrasena#token=...), sketches B20 and B21. The token travels in the
 * fragment so it never reaches server logs, and it is removed from the address bar as soon as it is read. The
 * link is checked on opening, so an expired one is reported before the user types a new password.
 */
export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => tokenFromFragment(location.hash));
  const check = useCheckPasswordResetToken(token);
  const reset = useResetPassword();

  useEffect(() => {
    if (location.hash) {
      void navigate(location.pathname, { replace: true });
    }
  }, [location.hash, location.pathname, navigate]);

  const linkUnusable =
    !token ||
    (check.isError && isInvalidPasswordResetLink(check.error)) ||
    (reset.isError && isInvalidPasswordResetLink(reset.error));

  if (linkUnusable) {
    return <LinkExpired />;
  }
  if (check.isError) {
    return (
      <section className="stack">
        <PageTitle title="No pudimos revisar tu enlace" />
        <Alert tone="error">{verificationErrorMessage(check.error)}</Alert>
        <Button block onClick={() => check.mutate(token)}>
          Intentar de nuevo
        </Button>
      </section>
    );
  }
  if (check.isSuccess) {
    return (
      <NewPasswordForm
        pending={reset.isPending}
        errorMessage={reset.isError ? resetPasswordErrorMessage(reset.error) : undefined}
        onSubmit={(password) => reset.mutate({ token, password })}
      />
    );
  }
  return (
    <section role="status">
      <PageTitle title="Revisando tu enlace…" />
    </section>
  );
}

function PageTitle({ title }: { readonly title: string }) {
  usePageTitle(title);
  return <h1>{title}</h1>;
}

interface NewPasswordFormProps {
  readonly pending: boolean;
  readonly errorMessage?: string;
  readonly onSubmit: (password: string) => void;
}

function NewPasswordForm({ pending, errorMessage, onSubmit }: NewPasswordFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '' },
  });
  const password = useWatch({ control, name: 'password' }) ?? '';
  const hint = passwordHint(password);
  const passwordError = errors.password?.type === 'too_small' ? hint : errors.password?.message;

  return (
    <section className="stack">
      <PageTitle title="Crea una nueva contraseña" />
      <p>Al guardarla cerraremos tu sesión en todos tus dispositivos.</p>
      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((values) => onSubmit(values.password))}
      >
        <TextField
          label="Nueva contraseña"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          hint={passwordError ? undefined : hint}
          error={passwordError}
          {...register('password')}
        />
        <CheckboxField
          label="Mostrar contraseña"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
        />
        <Button type="submit" block disabled={pending}>
          Guardar contraseña
        </Button>
      </form>
    </section>
  );
}

function LinkExpired() {
  return (
    <section className="stack">
      <PageTitle title="Este enlace ya no sirve" />
      <p>
        Venció, ya se usó o no es válido. Los enlaces duran 30 minutos y sirven una sola vez.
        Escribe tu correo y te enviamos uno nuevo.
      </p>
      <PasswordResetRequestForm />
      <p>
        <Link to="/iniciar-sesion">Ir a iniciar sesión</Link>
      </p>
    </section>
  );
}
