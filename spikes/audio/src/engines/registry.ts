import { PIPER_VOICES, type ModelFile } from '../models/catalog';
import { SUPERTONIC_FILES, SUPERTONIC_VOICES } from '../models/supertonic';
import type { VoiceEngine } from '../ports/VoiceEngine';
import { PiperEngine } from './piper/piperEngine';
import { SupertonicEngine } from './supertonic/supertonicEngine';

/** A voice the page can download, sample and measure. */
export interface VoiceDefinition {
  readonly id: string;
  readonly label: string;
  readonly accent: string;
  readonly engineName: string;
  readonly revision: string;
  readonly files: readonly ModelFile[];
  readonly license: string;
  readonly attribution?: string;
  readonly create: (threads: number) => VoiceEngine;
}

export const VOICES: VoiceDefinition[] = [
  ...PIPER_VOICES.map((voice) => ({
    id: voice.id,
    label: voice.label,
    accent: voice.accent,
    engineName: 'Piper',
    revision: voice.revision,
    files: [voice.model, voice.config],
    license: voice.license,
    attribution: voice.attribution,
    create: (threads: number) => new PiperEngine(voice, threads),
  })),
  ...SUPERTONIC_VOICES.map((voice) => ({
    id: voice.id,
    label: voice.label,
    accent: voice.accent,
    engineName: 'Supertonic 2',
    revision: voice.revision,
    files: [...Object.values(SUPERTONIC_FILES), voice.style],
    license: voice.license,
    attribution: voice.attribution,
    create: (threads: number) => new SupertonicEngine(voice, threads),
  })),
];

export function voiceById(id: string): VoiceDefinition {
  const voice = VOICES.find((candidate) => candidate.id === id);
  if (!voice) throw new Error(`Voz desconocida: ${id}`);
  return voice;
}

/** Distinct bytes to download (two speakers of one model share the file). */
export function downloadBytes(voice: VoiceDefinition): number {
  return voice.files.reduce((sum, file) => sum + file.bytes, 0);
}

/** "Automático": up to 4 threads when the page is cross-origin isolated, otherwise 1. */
export function automaticThreads(): number {
  return crossOriginIsolated ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 1)) : 1;
}
