import { describe, expect, it } from 'vitest';
import type { NotebookForSpeech, SpeechSegment } from '@/core/audio/script/types';
import type { PlannedSegment } from '@/core/audio/services/GenerateNotebookSpeech';
import { readyPercent, summarizeAudio } from './conceptStates';
import {
  BUSY_ELSEWHERE_MESSAGE,
  failureMessage,
  stuckMessage,
  UNSUPPORTED_MESSAGE,
} from './errorMessages';
import {
  audioSecondsOf,
  conceptCount,
  formatMegabytes,
  formatMinutes,
  formatRealTimeFactor,
  formatTimeLeft,
  SECONDS_PER_CHARACTER,
  topicCount,
} from './format';
import { milestoneReached } from './milestones';

const MEBIBYTE = 2 ** 20;

describe('format', () => {
  it('rounds megabytes and says when it is less than one', () => {
    expect(formatMegabytes(92 * MEBIBYTE)).toBe('92 MB');
    expect(formatMegabytes(1.4 * MEBIBYTE)).toBe('1 MB');
    expect(formatMegabytes(0.4 * MEBIBYTE)).toBe('menos de 1 MB');
    expect(formatMegabytes(2048 * MEBIBYTE)).toBe('2048 MB');
  });

  it('rounds minutes and says when it is less than one', () => {
    expect(formatMinutes(59)).toBe('menos de un minuto');
    expect(formatMinutes(60)).toBe('1 min');
    expect(formatMinutes(25 * 60 + 20)).toBe('25 min');
  });

  it('says the time left as B36 does', () => {
    expect(formatTimeLeft(10)).toBe('Falta menos de un minuto.');
    expect(formatTimeLeft(80)).toBe('Falta cerca de un minuto.');
    expect(formatTimeLeft(180)).toBe('Faltan unos 3 minutos.');
  });

  it('writes the real-time factor with a decimal comma', () => {
    expect(formatRealTimeFactor(0.2)).toBe('0,20 s por segundo de audio');
    expect(formatRealTimeFactor(1.256)).toBe('1,26 s por segundo de audio');
  });

  it('counts concepts and topics in singular and plural', () => {
    expect(conceptCount(1)).toBe('1 concepto');
    expect(conceptCount(12)).toBe('12 conceptos');
    expect(topicCount(1)).toBe('1 tema');
    expect(topicCount(3)).toBe('3 temas');
  });

  it('estimates 30 minutes for 20 000 characters and the seconds of a WAV', () => {
    expect(20_000 * SECONDS_PER_CHARACTER).toBe(1800);
    expect(audioSecondsOf(22_050 * 2 * 90)).toBe(90);
  });
});

describe('milestoneReached', () => {
  it('announces only 25, 50 and 75 %, the last one passed', () => {
    expect(milestoneReached(0, 10)).toBeNull();
    expect(milestoneReached(20, 25)).toBe(25);
    expect(milestoneReached(25, 40)).toBeNull();
    expect(milestoneReached(10, 80)).toBe(75);
    expect(milestoneReached(75, 100)).toBeNull();
  });
});

describe('error messages', () => {
  it('says what to do for each failure of B37', () => {
    expect(failureMessage({ code: 'download', detail: '' })).toContain('Revisa tu conexión');
    expect(failureMessage({ code: 'damaged', detail: '' })).toContain('llegó dañada');
    expect(failureMessage({ code: 'storage-full', detail: '' })).toContain('sin espacio');
    expect(failureMessage({ code: 'segment', segmentTitle: 'Llaves', detail: '' })).toBe(
      'No pudimos generar «Llaves». Inténtalo de nuevo; si se repite, revisa su texto o escribe un texto para audio.',
    );
    expect(failureMessage({ code: 'segment', detail: '' })).toContain('«»');
    expect(failureMessage({ code: 'unknown', detail: '' })).toBe(
      'No pudimos generar el audio. Inténtalo de nuevo.',
    );
  });

  it('names the segment where the generation stopped twice, when it is known', () => {
    expect(stuckMessage('Llaves')).toContain('se detuvo dos veces en «Llaves».');
    expect(stuckMessage(null)).toContain('se detuvo dos veces. Puede');
    expect(UNSUPPORTED_MESSAGE).toContain('Safari');
    expect(BUSY_ELSEWHERE_MESSAGE).toContain('otra pestaña');
  });
});

function segment(conceptId: string | null, title: string): SpeechSegment {
  const base = { topicId: 't-1', title, parts: [], characters: 0 };
  return conceptId === null ? { ...base, kind: 'topic' } : { ...base, kind: 'concept', conceptId };
}

function planned(item: SpeechSegment, key: string, characters: number): PlannedSegment {
  return { segment: item, key, parts: [], characters };
}

describe('summarizeAudio', () => {
  const notebook: NotebookForSpeech = {
    id: 'n-1',
    title: 'Bases de datos',
    topics: [
      {
        id: 't-1',
        title: 'Modelo relacional',
        concepts: [
          { id: 'c-1', title: 'Tabla', text: 'Filas y columnas.', spokenText: null },
          { id: 'c-2', title: 'Llave', text: 'Identifica una fila.', spokenText: null },
          { id: 'c-3', title: 'Vacío', text: '', spokenText: null },
        ],
      },
    ],
  };
  const plan = [
    planned(segment(null, 'Modelo relacional'), 'k-topic', 20),
    planned(segment('c-1', 'Tabla'), 'k-1', 30),
    planned(segment('c-2', 'Llave'), 'k-2', 50),
  ];

  it('tells which concepts are ready, changed or left out, and how much is generated', () => {
    const summary = summarizeAudio(notebook, plan, new Set(['k-topic', 'k-1']));

    expect(summary.topics[0]?.concepts.map((concept) => concept.state)).toEqual([
      'ready',
      'pending',
      'skipped',
    ]);
    expect(summary.topics[0]?.concepts[2]?.key).toBeNull();
    expect(summary).toMatchObject({
      concepts: 2,
      readyConcepts: 1,
      skippedConcepts: 1,
      characters: 100,
      readyCharacters: 50,
    });
    expect(readyPercent(summary)).toBe(50);
  });

  it('is at 0 % with nothing to generate', () => {
    const summary = summarizeAudio({ ...notebook, topics: [] }, [], new Set());
    expect(readyPercent(summary)).toBe(0);
  });
});
