const BYTES_PER_MEGABYTE = 1024 * 1024;
const megabytesFormat = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

/**
 * "7,2 MB", "5 MB". Rounds up to one decimal so a file just over the limit never reads as the limit itself.
 * Megabytes are powers of two, as in the backend multipart limit (ADR-0013).
 */
export function formatBytes(bytes: number): string {
  const megabytes = Math.ceil((bytes / BYTES_PER_MEGABYTE) * 10) / 10;
  return `${megabytesFormat.format(megabytes)} MB`;
}
