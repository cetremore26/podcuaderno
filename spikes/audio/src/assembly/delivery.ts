import { outputFile } from './opfsTarget';

/**
 * Hands a finished file to the person: the share sheet when the browser can share files (on iOS it
 * offers BookPlayer and «Guardar en Archivos»), otherwise a download. Needs a tap (user activation).
 */
export async function saveOrShare(
  name: string,
  downloadName: string,
  type = 'audio/mp4',
): Promise<string> {
  const stored = await outputFile(name);
  const file = new File([stored], downloadName, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: downloadName });
      return 'compartir';
    } catch (error) {
      if ((error as DOMException).name === 'AbortError') return 'compartir cancelado';
      // fall back to a download
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = downloadName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'descarga';
}
