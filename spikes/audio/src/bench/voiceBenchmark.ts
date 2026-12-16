import type { Notebook } from '../corpus/notebook';
import type { EngineReport, VoiceEngine } from '../ports/VoiceEngine';
import { MemorySampler } from './memory';
import { estimateRemaining, voiceMetrics, type VoiceMetrics } from './metrics';
import { speakNotebook, type SpeechSegment } from './notebookSpeech';
import type { RunJournal } from './runJournal';

export interface VoiceProgress {
  readonly done: number;
  readonly total: number;
  readonly current: string;
  readonly elapsedSeconds: number;
  readonly remainingSeconds: number | null;
}

export interface VoiceBenchmarkResult {
  readonly engine: EngineReport;
  readonly firstAudioSeconds: number;
  readonly slowestConceptSeconds: number;
  readonly metrics: VoiceMetrics;
  readonly memoryMB: number | null;
  readonly finished: string;
}

export interface VoiceBenchmarkInput {
  readonly engine: VoiceEngine;
  readonly notebook: Notebook;
  readonly signal: AbortSignal;
  readonly journal: RunJournal;
  readonly label: string;
  readonly onProgress: (progress: VoiceProgress) => void;
  /** Receives each chapter's PCM (the audiobook branch encodes it); by default it is dropped. */
  readonly onSegment?: (segment: SpeechSegment) => Promise<void> | void;
}

/**
 * Reads the whole notebook with one engine and measures it (plan §2.4 and §5.2). The clock starts
 * at the click, so the first audio includes the start-up of a cold session.
 */
export async function runVoiceBenchmark(input: VoiceBenchmarkInput): Promise<VoiceBenchmarkResult> {
  const clickedAt = performance.now();
  const memory = new MemorySampler();
  memory.start();
  const total = input.notebook.topics.reduce((sum, topic) => sum + 1 + topic.concepts.length, 0);
  input.journal.start(input.label, total);
  let finished = 'sí';
  let workSeconds = 0;
  let samples = 0;
  let sampleRate = 22_050;
  let characters = 0;
  let firstAudioSeconds = Number.NaN;
  let slowest = 0;
  let done = 0;
  let engine: EngineReport | null = null;
  try {
    engine = await input.engine.init();
    for await (const segment of speakNotebook(input.engine, input.notebook, {
      signal: input.signal,
    })) {
      done += 1;
      workSeconds += segment.workSeconds;
      samples += segment.clip.samples.length;
      sampleRate = segment.clip.sampleRate;
      characters += segment.characters;
      if (segment.kind === 'concept') {
        slowest = Math.max(slowest, segment.workSeconds);
        if (Number.isNaN(firstAudioSeconds))
          firstAudioSeconds = (performance.now() - clickedAt) / 1000;
      }
      await input.onSegment?.(segment);
      input.journal.step(done, segment.chapterTitle);
      const elapsed = (performance.now() - clickedAt) / 1000;
      input.onProgress({
        done,
        total,
        current: segment.chapterTitle,
        elapsedSeconds: elapsed,
        remainingSeconds: estimateRemaining(done, total, elapsed),
      });
    }
  } catch (error) {
    finished = input.signal.aborted ? `cancelado en ${done}/${total}` : `error: ${String(error)}`;
  } finally {
    input.journal.finish();
    input.engine.dispose();
  }
  const peak = memory.stop();
  return {
    engine: engine ?? { initSeconds: Number.NaN, threads: 0, executionProvider: 'wasm' },
    firstAudioSeconds,
    slowestConceptSeconds: slowest,
    metrics: voiceMetrics({ workSeconds, audioSamples: samples, sampleRate, characters }),
    memoryMB: peak.totalMB ?? peak.heapMB,
    finished,
  };
}
