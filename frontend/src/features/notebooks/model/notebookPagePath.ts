/** Address of the page of a notebook, where it is edited (sketch B22). */
export function notebookPagePath(notebookId: string): string {
  return `/cuadernos/${encodeURIComponent(notebookId)}`;
}
