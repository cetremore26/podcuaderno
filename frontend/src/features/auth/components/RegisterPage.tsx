import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { PRIVACY_POLICY_VERSION } from '@/features/privacy';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { CheckboxField } from '@/shared/components/CheckboxField';
import { TextField } from '@/shared/components/TextField';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useRegister } from '../hooks/useRegister';
import { registrationErrorMessage } from '../model/errorMessages';
import { registerSchema, type RegisterFormValues } from '../model/schemas';
import { NewPasswordFields } from './NewPasswordFields';

/** Account creation with explicit consent to the privacy policy (HU-01, HU-05). */
export function RegisterPage() {
  usePageTitle('Crear cuenta');
  const navigate = useNavigate();
  const registration = useRegister();
  const consentHelpId = useId();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      password: '',
      passwordConfirmation: '',
      privacyPolicyAccepted: false,
    },
  });
  const password = useWatch({ control, name: 'password' }) ?? '';
  const accepted = useWatch({ control, name: 'privacyPolicyAccepted' }) === true;

  const onSubmit = handleSubmit((values) =>
    registration.mutate(
      {
        email: values.email,
        password: values.password,
        privacyPolicyAccepted: true,
        privacyPolicyVersion: PRIVACY_POLICY_VERSION,
      },
      {
        onSuccess: () => navigate('/registro/revisa-tu-correo', { state: { email: values.email } }),
      },
    ),
  );

  return (
    <section className="stack">
      <h1>Crea tu cuenta</h1>
      <p>Guarda tus cuadernos y escúchalos desde cualquier dispositivo.</p>
      {registration.isError ? (
        <Alert tone="error">{registrationErrorMessage(registration.error)}</Alert>
      ) : null}
      <form className="stack" noValidate onSubmit={onSubmit}>
        <TextField
          label="Correo"
          type="email"
          autoComplete="email"
          placeholder="nombre@correo.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <NewPasswordFields
          label="Contraseña"
          password={password}
          errors={errors}
          passwordProps={register('password')}
          confirmationProps={register('passwordConfirmation')}
        />
        <CheckboxField
          label={`Leí y acepto la política de datos (versión ${PRIVACY_POLICY_VERSION}).`}
          description={
            <Link to="/politica-de-datos" target="_blank" rel="noopener noreferrer">
              Leer la política (se abre en otra pestaña)
            </Link>
          }
          error={errors.privacyPolicyAccepted?.message}
          {...register('privacyPolicyAccepted')}
        />
        <Button
          type="submit"
          block
          disabled={!accepted || registration.isPending}
          aria-describedby={accepted ? undefined : consentHelpId}
        >
          Crear cuenta
        </Button>
        {accepted ? null : (
          <p id={consentHelpId} className="field__hint">
            Para crear tu cuenta, acepta la política de datos.
          </p>
        )}
      </form>
      <p>
        ¿Ya tienes cuenta? <Link to="/iniciar-sesion">Inicia sesión</Link>
      </p>
    </section>
  );
}
