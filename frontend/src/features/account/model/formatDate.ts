const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' });

/** "14 de diciembre de 2026", in the time zone of the device. */
export function formatDate(instant: string): string {
  return dateFormat.format(new Date(instant));
}
