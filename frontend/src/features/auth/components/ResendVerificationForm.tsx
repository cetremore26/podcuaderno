import { useResendVerification } from '../hooks/useResendVerification';
import { resendErrorMessage } from '../model/errorMessages';
import { EmailLinkRequestForm } from './EmailLinkRequestForm';

interface ResendVerificationFormProps {
  /** Known email: only the button is shown. Without it, the form asks for the email. */
  readonly email?: string;
}

/** "Enviarme otro enlace": the answer is the same whether or not the account is pending. */
export function ResendVerificationForm({ email }: ResendVerificationFormProps) {
  const resend = useResendVerification();

  return (
    <EmailLinkRequestForm
      email={email}
      submitLabel="Enviarme otro enlace"
      pending={resend.isPending}
      succeeded={resend.isSuccess}
      successMessage="Listo. Si tu cuenta está pendiente, te llegará un enlace nuevo en unos minutos."
      errorMessage={resend.isError ? resendErrorMessage(resend.error) : undefined}
      onSubmit={(value) => resend.mutate(value)}
    />
  );
}
