import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useLogout, useSession } from '@/features/auth';
import { hasEditorDrafts } from '@/features/editor';
import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';

/** Common header, main landmark and footer with the link to the privacy policy. */
export function AppLayout() {
  return (
    <div className="layout">
      <header className="layout__header">
        <nav className="layout__bar" aria-label="Principal">
          <Link to="/" className="layout__brand">
            Podcuaderno
          </Link>
          <SessionAction />
        </nav>
      </header>
      <main className="layout__main">
        <Outlet />
      </main>
      <footer className="layout__footer">
        <Link to="/politica-de-datos">Política de datos</Link>
      </footer>
    </div>
  );
}

function SessionAction() {
  const session = useSession();
  const logout = useLogout();
  const { pathname } = useLocation();
  const [warning, setWarning] = useState(false);

  if (session) {
    return (
      <div className="layout__session">
        <Link to="/mi-cuenta">Mi cuenta</Link>
        <Button
          variant="secondary"
          disabled={logout.isPending}
          onClick={() => {
            if (hasEditorDrafts(session.subject ?? '')) {
              setWarning(true);
            } else {
              logout.mutate();
            }
          }}
        >
          Cerrar sesión
        </Button>
        <Dialog open={warning} title="Tienes cambios sin guardar" onClose={() => setWarning(false)}>
          <p>Si cierras sesión ahora, se perderán.</p>
          <div className="dialog__actions">
            <Button variant="secondary" onClick={() => setWarning(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setWarning(false);
                logout.mutate();
              }}
            >
              Cerrar sesión
            </Button>
          </div>
        </Dialog>
      </div>
    );
  }
  return pathname === '/iniciar-sesion' ? (
    <Link to="/registro">Crear cuenta</Link>
  ) : (
    <Link to="/iniciar-sesion">Iniciar sesión</Link>
  );
}
