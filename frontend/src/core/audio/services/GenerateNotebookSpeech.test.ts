// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { OpfsAudioStore } from '@/core/audio/adapters/opfs/opfsAudioStore';
import { SyntheticVoiceEngine } from '@/core/audio/adapters/synthetic/syntheticVoiceEngine';
import { decodeWav } from '@/core/audio/pcm/wav';
import type { AudioStore } from '@/core/audio/ports/AudioStore';
import type { PreparedText } from '@/core/audio/script/types';
import { sha256Hex } from '@/core/audio/script/segmentKey';
import { buildSpeechScript } from '@/core/audio/script/speechScript';
import type { ConceptForSpeech, NotebookForSpeech } from '@/core/audio/script/types';
import { MemoryDirectory, MemoryFile } from '@/test/memoryOpfs';
import {
  type GenerationEvent,
  GenerateNotebookSpeech,
  planSpeech,
  SegmentGenerationError,
} from './GenerateNotebookSpeech';

const location = { subject: 'u1', notebookId: 'n1' };

function concept(id: string, text: string, spokenText: string | null = null): ConceptForSpeech {
  return { id, title: `Concepto ${id}`, text, spokenText };
}

function notebook(concepts: ConceptForSpeech[]): NotebookForSpeech {
  return { id: 'n1', title: 'Cuaderno', topics: [{ id: 't1', title: 'Tema uno', concepts }] };
}

/** A synthetic voice that records what it reads. */
class RecordingVoice extends SyntheticVoiceEngine {
  readonly read: PreparedText[] = [];
  failOn: string | null = null;

  override async synthesize(prepared: PreparedText) {
    if (this.failOn && prepared.join(' ').includes(this.failOn)) throw new Error('motor');
    this.read.push(prepared);
    return super.synthesize(prepared);
  }
}

function setup() {
  const root = new MemoryDirectory();
  const store = new OpfsAudioStore(() => Promise.resolve(root));
  const voice = new RecordingVoice();
  let clock = 0;
  const service = new GenerateNotebookSpeech(voice, store, sha256Hex, () => (clock += 500));
  const events: GenerationEvent[] = [];
  const run = (concepts: ConceptForSpeech[]) =>
    service.execute(buildSpeechScript(notebook(concepts)), location, (event) => events.push(event));
  return { root, store, voice, events, run };
}

const three = [concept('a', 'Uno.'), concept('b', 'Dos.'), concept('c', 'Tres.')];

describe('planSpeech', () => {
  it('prepares each text once and counts the prepared characters', async () => {
    const voice = new SyntheticVoiceEngine();
    const prepare = vi.spyOn(voice, 'prepare');
    const plan = await planSpeech(
      buildSpeechScript(notebook([concept('a', 'Hola')])),
      voice,
      sha256Hex,
    );
    expect(plan.map((item) => item.characters)).toEqual([
      '<es>Tema: Tema uno.</es>'.length,
      '<es>Concepto a.</es>'.length + '<es>Hola.</es>'.length,
    ]);
    expect(plan[1].parts[1]).toEqual({ kind: 'silence', seconds: 0.6 });
    expect(prepare).toHaveBeenCalledTimes(3);
    expect(new Set(plan.map((item) => item.key)).size).toBe(2);
  });
});

describe('GenerateNotebookSpeech', () => {
  it('generates every segment in order and reports the progress', async () => {
    const { store, voice, events, run } = setup();
    await run(three);

    expect(voice.read.map((prepared) => prepared.join(''))).toEqual([
      '<es>Tema: Tema uno.</es>',
      '<es>Concepto a.</es>',
      '<es>Uno.</es>',
      '<es>Concepto b.</es>',
      '<es>Dos.</es>',
      '<es>Concepto c.</es>',
      '<es>Tres.</es>',
    ]);
    expect((await store.keys(location)).size).toBe(4);
    expect(events[0]).toMatchObject({
      type: 'started',
      doneSegments: 0,
      totalSegments: 4,
      doneCharacters: 0,
    });
    expect(events[1]).toEqual({ type: 'voice', progress: { stage: 'prepare' } });
    const progress = events.filter((event) => event.type === 'progress');
    expect(progress.map((event) => event.doneSegments)).toEqual([1, 2, 3, 4]);
    expect(progress.at(-1)?.doneCharacters).toBe(progress.at(-1)?.totalCharacters);
    const segments = events.filter((event) => event.type === 'segment');
    expect(segments.map((event) => event.segment.title)).toEqual([
      'Tema uno',
      'Concepto a',
      'Concepto b',
      'Concepto c',
    ]);
    const finished = events.at(-1);
    expect(finished).toMatchObject({ type: 'finished', generatedSegments: 4, seconds: 0.5 });
    expect(finished?.type === 'finished' && finished.audioSeconds).toBeGreaterThan(1.8);
  });

  it('writes the title, a 0.6 s silence and the text into one WAV at 22 050 Hz', async () => {
    const { root, store, run } = setup();
    await run([concept('a', 'Uno.')]);
    const keys = [...(await store.keys(location))];
    const folder = root.at('podcuaderno/audio/u1/n1') as MemoryDirectory;
    const lengths = keys.map((key) => {
      const decoded = decodeWav((folder.children.get(`${key}.wav`) as MemoryFile).bytes);
      expect(decoded?.sampleRate).toBe(22_050);
      return decoded!.samples.length;
    });
    // «<es>Concepto a.</es>» and «<es>Uno.</es>» at 0.01 s per character, plus 0.6 s of silence.
    expect(lengths).toContain(
      Math.round(0.2 * 22_050) + Math.round(0.6 * 22_050) + Math.round(0.13 * 22_050),
    );
  });

  it('skips the segments already stored and does not load the voice when nothing is missing', async () => {
    const { voice, events, run } = setup();
    await run(three);
    voice.read.length = 0;
    events.length = 0;
    const init = vi.spyOn(voice, 'init');

    await run(three);
    expect(voice.read).toEqual([]);
    expect(init).not.toHaveBeenCalled();
    expect(events[0]).toMatchObject({ type: 'started', doneSegments: 4, totalSegments: 4 });
    expect(events.at(-1)).toMatchObject({
      type: 'finished',
      generatedSegments: 0,
      audioSeconds: 0,
    });
  });

  it('generates only the concept that changed, reads its text to listen to and deletes the old file', async () => {
    const { store, voice, run } = setup();
    await run(three);
    const before = await store.keys(location);
    voice.read.length = 0;

    await run([
      concept('a', 'Uno.'),
      concept('b', 'Dos.', 'Dos, otra vez.'),
      concept('c', 'Tres.'),
    ]);
    expect(voice.read.map((prepared) => prepared.join(''))).toEqual([
      '<es>Concepto b.</es>',
      '<es>Dos, otra vez.</es>',
    ]);
    const after = await store.keys(location);
    expect(after.size).toBe(4);
    expect([...after].filter((key) => !before.has(key))).toHaveLength(1);
  });

  it('keeps what was generated when the engine fails on a segment, and deletes the broken one', async () => {
    const { root, store, voice, run } = setup();
    voice.failOn = 'Dos';
    const failure = run(three);
    await expect(failure).rejects.toBeInstanceOf(SegmentGenerationError);
    await expect(failure).rejects.toMatchObject({ segment: { title: 'Concepto b' } });
    expect((await store.keys(location)).size).toBe(2);
    const folder = root.at('podcuaderno/audio/u1/n1') as MemoryDirectory;
    expect(folder.children.size).toBe(2);
  });

  it('lets a full disk through as it is, so the page can say so', async () => {
    const full = new DOMException('full', 'QuotaExceededError');
    const writer = {
      write: () => {
        throw full;
      },
      commit: vi.fn(),
      abort: vi.fn(() => Promise.resolve()),
    };
    const store: AudioStore = {
      keys: () => Promise.resolve(new Set()),
      create: () => Promise.resolve(writer),
      read: () => Promise.resolve(null),
      retain: () => Promise.resolve(),
      size: () => Promise.resolve(0),
      deleteNotebook: () => Promise.resolve(),
      deleteUser: () => Promise.resolve(),
    };
    const service = new GenerateNotebookSpeech(new SyntheticVoiceEngine(), store, sha256Hex);
    await expect(
      service.execute(buildSpeechScript(notebook(three)), location, () => {}),
    ).rejects.toBe(full);
    expect(writer.abort).toHaveBeenCalled();
  });
});
