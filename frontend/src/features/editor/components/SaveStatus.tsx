import type { SaveStatus as Status } from '../hooks/useAutosave';
import { invalidOutlineMessage, rejectedOutlineMessage } from '../model/errorMessages';

function describe({ state, detail }: Status): { readonly text: string; readonly warning: boolean } {
  switch (state) {
    case 'saved':
      return { text: 'Guardado', warning: false };
    case 'offline':
      return {
        text:
          detail.draftStored === false
            ? 'Sin conexión: no cierres esta pestaña, tus cambios se guardarán al volver'
            : 'Sin conexión: tus cambios se guardarán al volver',
        warning: true,
      };
    case 'retrying':
      return { text: 'No pudimos guardar. Reintentando…', warning: true };
    case 'invalid':
      return { text: invalidOutlineMessage(detail.problem), warning: true };
    case 'rejected':
      return { text: rejectedOutlineMessage(detail.code), warning: true };
    case 'conflict':
      return { text: 'Este cuaderno cambió en otro lugar', warning: true };
    case 'gone':
      return { text: 'Este cuaderno ya no existe', warning: true };
    default:
      return { text: 'Guardando…', warning: false };
  }
}

/**
 * Save status of sketch B27, always visible next to "Mis cuadernos". Screen readers hear only what the autosave
 * marks to announce (connection changes, errors and "Guardado" after reconnecting), not every save (RNF-07).
 */
export function SaveStatus({ status }: { readonly status: Status }) {
  const { text, warning } = describe(status);
  let icon: string | null = null;
  if (warning) {
    icon = '⚠';
  } else if (status.state === 'saved') {
    icon = '✓';
  }

  return (
    <>
      <p className={warning ? 'save-status save-status--warning' : 'save-status'}>
        {icon ? <span aria-hidden="true">{icon}&nbsp;</span> : null}
        {text}
      </p>
      <span role="status" className="visually-hidden">
        {status.detail.announce ? text : ''}
      </span>
    </>
  );
}
