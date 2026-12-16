/** Sampling frequency indexes of ISO/IEC 14496-3, table 1.18. */
export const AAC_SAMPLE_RATES = [
  96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000, 12_000, 11_025, 8_000,
  7_350,
] as const;

const AAC_LC = 2;

/**
 * The 2-byte AudioSpecificConfig of AAC-LC: 5 bits of object type, 4 of frequency index, 4 of
 * channel configuration and 3 zero bits. Written by hand because Safari's `AudioEncoder` returns a
 * whole `esds` box as `description`, and a file that uses it plays silent (WebKit bug 302253).
 */
export function audioSpecificConfig(sampleRate: number, channels: number): Uint8Array<ArrayBuffer> {
  const index = AAC_SAMPLE_RATES.indexOf(sampleRate as (typeof AAC_SAMPLE_RATES)[number]);
  if (index < 0) throw new Error(`AAC no admite ${sampleRate} Hz`);
  if (channels < 1 || channels > 7) throw new Error(`Canales no admitidos: ${channels}`);
  const bits = (AAC_LC << 11) | (index << 7) | (channels << 3);
  return new Uint8Array([bits >> 8, bits & 0xff]);
}
