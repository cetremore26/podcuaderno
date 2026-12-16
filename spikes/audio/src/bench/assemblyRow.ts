import type { AssemblyStats } from '../assembly/m4bAssembler';
import type { MemorySampler } from './memory';
import type { Row } from './resultsTable';
import { summarizeUserAgent } from './userAgent';
import { deviceName, today } from '../ui/device';

export function round(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

export function peakMemory(sampler: MemorySampler): number | null {
  const peak = sampler.stop();
  return peak.totalMB ?? peak.heapMB;
}

export interface AssemblyOutcome {
  readonly row: Row;
  readonly name: string;
}

/** Builds the results row of an assembly run (plan §5.3). */
export function assemblyRow(params: {
  test: string;
  name: string;
  stats: AssemblyStats | null;
  bytes: number;
  totalSeconds: number;
  chaptersSeconds?: number;
  chapterCount?: number;
  usageBefore: number | null;
  usageAfter: number | null;
  memoryMB: number | null;
  finished: string;
}): Row {
  const stats = params.stats;
  return {
    id: params.name,
    dispositivo: deviceName() || 'sin nombre',
    navegador: summarizeUserAgent(navigator.userAgent),
    fecha: today(),
    prueba: params.test,
    códec: stats?.codec,
    codificar_s: stats ? round(stats.generateSeconds + stats.encodeSeconds, 1) : null,
    muxear_s: stats ? round(stats.muxSeconds, 2) : null,
    capítulos_s: params.chaptersSeconds !== undefined ? round(params.chaptersSeconds, 2) : null,
    total_s: round(params.totalSeconds, 1),
    audio_min: stats ? round(stats.audioSeconds / 60, 1) : null,
    x_tiempo_real: stats ? round(stats.audioSeconds / params.totalSeconds, 1) : null,
    archivo_MB: params.bytes ? round(params.bytes / 1_048_576, 1) : null,
    capítulos: params.chapterCount ?? 0,
    opfs_uso_MB:
      params.usageBefore !== null && params.usageAfter !== null
        ? `${params.usageBefore} → ${params.usageAfter}`
        : null,
    heap_js_MB: params.memoryMB,
    terminó: params.finished,
    guardado: null,
  };
}
