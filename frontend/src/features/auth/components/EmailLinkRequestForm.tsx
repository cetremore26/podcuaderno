import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { TextField } from '@/shared/components/TextField';
import { emailOnlySchema, type EmailOnlyFormValues } from '../model/schemas';

interface EmailLinkRequestFormProps {
  /** Known email: only the button is shown. Without it, the form asks for the email. */
  readonly email?: string;
  readonly submitLabel: string;
  /** The main action of the page uses the primary button; a secondary "send another" does not. */
  readonly primary?: boolean;
  readonly pending: boolean;
  readonly succeeded: boolean;
  readonly successMessage?: string;
  readonly errorMessage?: string;
  readonly onSubmit: (email: string) => void;
}

/** Asks for an email link (verification or password reset); the answer never tells whether the account exists. */
export function EmailLinkRequestForm({
  email,
  submitLabel,
  primary = false,
  pending,
  succeeded,
  successMessage,
  errorMessage,
  onSubmit,
}: EmailLinkRequestFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailOnlyFormValues>({
    resolver: zodResolver(emailOnlySchema),
    defaultValues: { email: email ?? '' },
  });

  return (
    <form className="stack" noValidate onSubmit={handleSubmit((values) => onSubmit(values.email))}>
      {email ? null : (
        <TextField
          label="Correo"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
      )}
      <Button type="submit" variant={primary ? 'primary' : 'secondary'} block disabled={pending}>
        {submitLabel}
      </Button>
      {succeeded && successMessage ? <Alert tone="success">{successMessage}</Alert> : null}
      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
    </form>
  );
}
