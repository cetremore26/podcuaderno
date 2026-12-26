import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { acquireSpeechLock, type SpeechLock } from '@/core/audio/client/generationLock';
import { GenerationJournal } from '@/core/audio/client/generationJournal';
import { SpeechGenerationClient } from '@/core/audio/client/SpeechGenerationClient';
import { requestPersistence } from '@/core/audio/client/storageInfo';
import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import type { SegmentKey } from '@/core/audio/script/segmentKey';
import type { SpeechScript } from '@/core/audio/script/types';
import type { GenerationEvent, PlannedSegment } from '@/core/audio/services/GenerateNotebookSpeech';
import { ProgressEstimator } from '@/core/audio/services/progressEstimator';
import type { GenerationFailure, WorkerMessage } from '@/core/audio/worker/protocol';
import { VOICE_ENGINE, voiceProfile } from '../api/audioDevice';
import { milestoneReached } from '../model/milestones';

/** The segment being generated: «Concepto 6 de 12: Llaves» or «Tema: Normalización». */
export interface CurrentSegment {
  readonly title: string;
  /** Position among the concepts with text; null for the announcement of a topic. */
  readonly conceptNumber: number | null;
}

export type GenerationPhase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'starting' }
  | { readonly kind: 'busy-elsewhere' }
  | { readonly kind: 'downloading'; readonly loaded: number; readonly total: number }
  | { readonly kind: 'preparing' }
  | {
      readonly kind: 'generating';
      readonly percent: number;
      readonly secondsLeft: number | null;
      readonly current: CurrentSegment | null;
    }
  | { readonly kind: 'paused' }
  | { readonly kind: 'stuck'; readonly title: string | null }
  | { readonly kind: 'failed'; readonly failure: GenerationFailure }
  | {
      readonly kind: 'finished';
      readonly seconds: number;
      readonly generatedConcepts: number;
      /** Seconds of generation per second of audio; null when nothing was generated. */
      readonly realTimeFactor: number | null;
    };

interface Options {
  readonly script: SpeechScript;
  readonly location: AudioLocation;
  readonly plan: readonly PlannedSegment[] | undefined;
  /** Concepts already generated when the page opened, for «Seguimos donde quedó». */
  readonly readyConcepts: number;
  readonly refresh: () => unknown;
}

/** Phases in which the worker is running. */
export function isRunning(phase: GenerationPhase): boolean {
  return ['starting', 'downloading', 'preparing', 'generating'].includes(phase.kind);
}

/**
 * The generation of the audio of a notebook (ADR-0021 §9 to §13): one worker per generation, the
 * Web Lock of one generation per browser, the journal that resumes after the tab closes, the
 * progress with the time left and the announcements of B36. Leaving the page pauses it.
 */
export function useSpeechGeneration({ script, location, plan, readyConcepts, refresh }: Options) {
  const [phase, setPhase] = useState<GenerationPhase>({ kind: 'idle' });
  const [threads, setThreads] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [generated, setGenerated] = useState<ReadonlySet<SegmentKey>>(() => new Set());
  const [resumedWith, setResumedWith] = useState<number | null>(null);
  const client = useRef<SpeechGenerationClient | null>(null);
  const lock = useRef<SpeechLock | null>(null);
  const mounted = useRef(true);
  const recovered = useRef(false);
  const journal = useMemo(
    () => new GenerationJournal(location.subject, location.notebookId),
    [location],
  );

  const release = useCallback(() => {
    lock.current?.release();
    lock.current = null;
  }, []);

  const conceptNumbers = useMemo(() => {
    const numbers = new Map<SegmentKey, number>();
    for (const item of plan ?? []) {
      if (item.segment.kind === 'concept') numbers.set(item.key, numbers.size + 1);
    }
    return numbers;
  }, [plan]);

  const start = useCallback(async () => {
    setPhase({ kind: 'starting' });
    const acquired = await acquireSpeechLock();
    if (!mounted.current) {
      acquired?.release();
      return;
    }
    if (!acquired) {
      setPhase({ kind: 'busy-elsewhere' });
      return;
    }
    lock.current = acquired;
    void requestPersistence();
    const { settings } = voiceProfile();
    journal.started(settings.voice, settings.speed);
    setAnnouncement('Generando el audio');

    let estimator: ProgressEstimator | null = null;
    let doneCharacters = 0;
    let percent = 0;
    let current: CurrentSegment | null = null;
    let generatedConcepts = 0;

    const showProgress = () => {
      const snapshot = estimator!.snapshot();
      const milestone = milestoneReached(percent, snapshot.percent);
      if (milestone !== null) setAnnouncement(`${milestone} %`);
      percent = snapshot.percent;
      setPhase({
        kind: 'generating',
        percent: snapshot.percent,
        secondsLeft: snapshot.secondsLeft,
        current,
      });
    };

    const onEvent = (event: GenerationEvent) => {
      switch (event.type) {
        case 'started':
          estimator = new ProgressEstimator(event);
          doneCharacters = event.doneCharacters;
          percent = estimator.snapshot().percent;
          showProgress();
          break;
        case 'voice':
          setPhase(
            event.progress.stage === 'download'
              ? { kind: 'downloading', loaded: event.progress.loaded, total: event.progress.total }
              : { kind: 'preparing' },
          );
          break;
        case 'segment':
          estimator!.segmentStarted();
          journal.segmentStarted(event.key);
          current = {
            title: event.segment.title,
            conceptNumber: conceptNumbers.get(event.key) ?? null,
          };
          showProgress();
          break;
        case 'progress':
          estimator!.segmentDone(event.doneCharacters - doneCharacters);
          doneCharacters = event.doneCharacters;
          if (current?.conceptNumber) generatedConcepts++;
          setGenerated((previous) => new Set(previous).add(event.key));
          showProgress();
          break;
        case 'finished':
          journal.finished();
          release();
          setAnnouncement('El audio está listo');
          setPhase({
            kind: 'finished',
            seconds: event.seconds,
            generatedConcepts,
            realTimeFactor: event.audioSeconds > 0 ? event.seconds / event.audioSeconds : null,
          });
          void refresh();
          break;
      }
    };

    client.current ??= new SpeechGenerationClient();
    client.current.start({ script, location, engine: VOICE_ENGINE }, (message: WorkerMessage) => {
      if (message.type === 'engine') {
        setThreads(message.threads);
      } else if (message.type === 'error') {
        journal.paused();
        release();
        setPhase({ kind: 'failed', failure: message });
        void refresh();
      } else {
        onEvent(message.event);
      }
    });
  }, [conceptNumbers, journal, location, refresh, release, script]);

  const pause = useCallback(() => {
    client.current?.pause();
    journal.paused();
    release();
    setResumedWith(null);
    setPhase({ kind: 'paused' });
    void refresh();
  }, [journal, refresh, release]);

  const resume = useCallback(() => {
    setResumedWith(null);
    void start();
  }, [start]);

  /** After the audio is deleted: nothing generated in this visit is stored any more. */
  const reset = useCallback(() => {
    setGenerated(new Set());
    setResumedWith(null);
    setPhase({ kind: 'idle' });
  }, []);

  /** What the journal says when the page opens: resume, wait, or stop a loop of closes. */
  const recover = useCallback(
    (loaded: readonly PlannedSegment[]) => {
      const decision = journal.recover();
      if (decision.kind === 'resume') {
        setResumedWith(readyConcepts);
        void start();
      } else if (decision.kind === 'paused') {
        setPhase({ kind: 'paused' });
      } else if (decision.kind === 'stuck') {
        const segment = loaded.find((item) => item.key === decision.segment)?.segment;
        setPhase({ kind: 'stuck', title: segment?.title ?? null });
      }
    },
    [journal, readyConcepts, start],
  );

  // On opening the page, once the segments are known, the journal (in localStorage) decides
  // whether a generation left half way goes on by itself (ADR-0021 §12).
  useEffect(() => {
    if (!plan || recovered.current) return;
    recovered.current = true;
    recover(plan);
  }, [plan, recover]);

  // Leaving the page pauses the generation, without asking: nothing is lost (ADR-0021 §13).
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (client.current?.running) {
        client.current.pause();
        journal.left();
      }
      release();
    };
  }, [journal, release]);

  return { phase, threads, announcement, generated, resumedWith, start, pause, resume, reset };
}
