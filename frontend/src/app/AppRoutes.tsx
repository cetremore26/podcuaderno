import { Route, Routes } from 'react-router';
import { AccountPage, DeleteAccountPage } from '@/features/account';
import {
  CheckEmailPage,
  ForgotPasswordPage,
  ForgotPasswordSentPage,
  LoginPage,
  RegisterPage,
  RequireSession,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/features/auth';
import { NotebookEditorPage } from '@/features/editor';
import { NotebookAudioPage } from '@/features/generation';
import { ImportPage } from '@/features/import';
import { NotebooksPage } from '@/features/notebooks';
import { PrivacyPolicyPage } from '@/features/privacy';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { NotFoundPage } from './NotFoundPage';

/** Routes of the interface, in Spanish because they are visible to the user (ADR-0011). */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="registro" element={<RegisterPage />} />
        <Route path="registro/revisa-tu-correo" element={<CheckEmailPage />} />
        <Route path="verificar-correo" element={<VerifyEmailPage />} />
        <Route path="iniciar-sesion" element={<LoginPage />} />
        <Route path="recuperar-contrasena" element={<ForgotPasswordPage />} />
        <Route path="recuperar-contrasena/revisa-tu-correo" element={<ForgotPasswordSentPage />} />
        <Route path="restablecer-contrasena" element={<ResetPasswordPage />} />
        <Route element={<RequireSession />}>
          <Route path="cuadernos" element={<NotebooksPage />} />
          <Route path="cuadernos/importar" element={<ImportPage />} />
          <Route path="cuadernos/:notebookId" element={<NotebookEditorPage />} />
          <Route path="cuadernos/:notebookId/audio" element={<NotebookAudioPage />} />
          <Route path="mi-cuenta" element={<AccountPage />} />
          <Route path="mi-cuenta/eliminar" element={<DeleteAccountPage />} />
        </Route>
        <Route path="politica-de-datos" element={<PrivacyPolicyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
