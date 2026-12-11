import { useRequestPasswordReset } from '../hooks/useRequestPasswordReset';
import { resendErrorMessage } from '../model/errorMessages';
import { EmailLinkRequestForm } from './EmailLinkRequestForm';

interface PasswordResetRequestFormProps {
  /** Known email: only the button is shown. Without it, the form asks for the email. */
  readonly email?: string;
}

/** "Enviarme otro enlace" for a password reset: the answer is the same whether or not the account exists. */
export function PasswordResetRequestForm({ email }: PasswordResetRequestFormProps) {
  const request = useRequestPasswordReset();

  return (
    <EmailLinkRequestForm
      email={email}
      submitLabel="Enviarme otro enlace"
      pending={request.isPending}
      succeeded={request.isSuccess}
      successMessage="Listo. Si existe una cuenta con ese correo, te llegará un enlace nuevo en unos minutos. Si lo pediste hace menos de 2 minutos, espera un poco."
      errorMessage={request.isError ? resendErrorMessage(request.error) : undefined}
      onSubmit={(value) => request.mutate(value)}
    />
  );
}
