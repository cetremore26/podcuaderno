/** Address of the read-only page of a notebook (sketch B16). */
export function notebookPagePath(notebookId: string): string {
  return `/cuadernos/${encodeURIComponent(notebookId)}`;
}
