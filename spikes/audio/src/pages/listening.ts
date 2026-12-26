import markdown from '../../corpus/muestras-mos.md?raw';
import { encodeWav } from '../audio/wav';
import { automaticThreads, VOICES } from '../engines/registry';
import { parseFragments } from '../listening/fragments';
import {
  ANCHOR_VOICE,
  ListeningStore,
  removeSample,
  sampleUrl,
  writeSample,
} from '../listening/sampleStore';
import {
  isComplete,
  newSession,
  nextSessionLabel,
  preparationPlan,
  randomCodes,
  sessionRows,
  type ListeningSession,
  type SampleRef,
  type Understood,
} from '../listening/session';
import { isCached } from '../models/modelCache';
import { h } from '../ui/dom';
import { today } from '../ui/device';
import { results } from '../ui/state';
import { keepScreenOn } from '../ui/wakeLock';

export const FRAGMENTS = parseFragments(markdown);
const store = new ListeningStore(localStorage);

const QUALITY = [
  [5, 'Excelente'],
  [4, 'Buena'],
  [3, 'Aceptable'],
  [2, 'Pobre'],
  [1, 'Mala'],
] as const;
const UNDERSTOOD: readonly Understood[] = ['sí', 'casi todo', 'no'];

/**
 * Synthesizes the 5 fragments with each selected voice and stores them under random codes (OPFS).
 * Every sample is recorded as soon as it is written, and voices that are already complete are
 * skipped: when Safari runs out of memory, reloading the page and preparing again resumes the work.
 */
export async function prepareSamples(
  voiceIds: readonly string[],
  onProgress: (text: string) => void,
): Promise<SampleRef[]> {
  const plan = preparationPlan(store.load().samples, voiceIds, FRAGMENTS.length, ANCHOR_VOICE);
  await Promise.all(plan.drop.map((sample) => removeSample(sample.code)));
  let samples = plan.keep;
  store.save({ samples, sessions: store.load().sessions });
  const codes = randomCodes(
    plan.pending.length * FRAGMENTS.length,
    undefined,
    new Set(samples.map((sample) => sample.code)),
  );
  const release = await keepScreenOn();
  try {
    for (const [index, voiceId] of plan.pending.entries()) {
      const voice = VOICES.find((candidate) => candidate.id === voiceId)!;
      const engine = voice.create(automaticThreads());
      try {
        await engine.init();
        for (const [position, fragment] of FRAGMENTS.entries()) {
          onProgress(
            `Voz ${index + 1} de ${plan.pending.length} (${voice.label}), muestra ${position + 1} de ${FRAGMENTS.length}…`,
          );
          const clip = await engine.synthesize(fragment.text);
          const code = codes[index * FRAGMENTS.length + position];
          await writeSample(code, encodeWav(clip.samples, clip.sampleRate), 'audio/wav');
          samples = [
            ...samples,
            { code, voice: voice.id, fragment: fragment.number, mime: 'audio/wav' },
          ];
          store.save({ samples, sessions: store.load().sessions });
        }
      } finally {
        engine.dispose();
      }
    }
  } finally {
    release();
  }
  return samples;
}

/** Adds the evaluator's own recording of one fragment as an extra, hidden "voice". */
async function addAnchor(file: File, fragment: number): Promise<void> {
  const state = store.load();
  const taken = new Set(state.samples.map((sample) => sample.code));
  const code = randomCodes(900).find((candidate) => !taken.has(candidate))!;
  const mime = file.type || 'audio/mp4';
  await writeSample(code, file, mime);
  store.save({
    ...state,
    samples: [...state.samples, { code, voice: ANCHOR_VOICE, fragment, mime }],
  });
}

function radioGroup<T extends string | number>(
  name: string,
  options: readonly (readonly [T, string])[],
  selected: T | undefined,
  onChange: (value: T) => void,
): HTMLElement {
  return h(
    'div',
    { class: 'choices', role: 'radiogroup' },
    ...options.map(([value, label]) =>
      h(
        'label',
        { class: 'choice' },
        h('input', {
          type: 'radio',
          name,
          value: String(value),
          checked: value === selected,
          onchange: () => onChange(value),
        }),
        ` ${label}`,
      ),
    ),
  );
}

/** The player of one sample: a fresh `blob:` URL each time, revoked when the screen changes. */
async function player(code: string, mime: string | undefined, urls: string[]) {
  const url = await sampleUrl(code, mime);
  urls.push(url);
  return h('audio', { controls: true, preload: 'auto', src: url });
}

function renderSession(
  container: HTMLElement,
  initial: ListeningSession,
  samples: readonly SampleRef[],
  onFinish: () => void,
): void {
  let session = initial;
  let position = session.order.findIndex((code) => !session.answers[code]);
  if (position < 0) position = session.order.length;
  const urls: string[] = [];
  const save = (next: ListeningSession) => {
    session = next;
    store.saveSession(session);
  };
  const mimeOf = (code: string) => samples.find((sample) => sample.code === code)?.mime;

  const draw = async () => {
    for (const url of urls.splice(0)) URL.revokeObjectURL(url);
    const total = session.order.length;
    if (position < total) {
      const code = session.order[position];
      const answer = session.answers[code];
      let quality = answer?.quality;
      let understood = answer?.understood;
      const comment = h('input', { type: 'text', id: 'comment', value: answer?.comment ?? '' });
      const next = h('button', { type: 'button', class: 'primary' }, 'Siguiente');
      next.disabled = !(quality && understood);
      const refresh = () => (next.disabled = !(quality && understood));
      next.addEventListener('click', () => {
        save({
          ...session,
          answers: {
            ...session.answers,
            [code]: { quality: quality!, understood: understood!, comment: comment.value },
          },
        });
        position += 1;
        void draw();
      });
      container.replaceChildren(
        h('h2', {}, `Sesión ${session.label}: muestra ${position + 1} de ${total}`),
        await player(code, mimeOf(code), urls),
        h('p', { class: 'note' }, 'Puedes repetirla las veces que quieras.'),
        h('label', {}, 'Calidad general'),
        radioGroup(`q-${code}`, QUALITY, quality, (value) => {
          quality = value;
          refresh();
        }),
        h('label', {}, '¿Entendiste todo?'),
        radioGroup(
          `u-${code}`,
          UNDERSTOOD.map((value) => [value, value[0].toUpperCase() + value.slice(1)] as const),
          understood,
          (value) => {
            understood = value;
            refresh();
          },
        ),
        h('label', { for: 'comment' }, '¿Qué palabra sonó mal? (opcional)'),
        comment,
        h(
          'div',
          { class: 'actions' },
          position > 0
            ? h(
                'button',
                {
                  type: 'button',
                  onclick: () => {
                    position -= 1;
                    void draw();
                  },
                },
                'Anterior',
              )
            : null,
          next,
        ),
      );
      return;
    }
    const items = await Promise.all(
      session.longListening.map(async (item, index) => {
        const source = samples.find(
          (sample) => sample.voice === item.voice && sample.fragment === item.fragment,
        )!;
        return h(
          'section',
          { class: 'card' },
          h('h3', {}, `Voz ${index + 1} (código ${item.code})`),
          await player(source.code, source.mime, urls),
          h('label', {}, '¿Estudiarías 20 minutos seguidos con esta voz?'),
          radioGroup(
            `l-${item.code}`,
            [
              ['sí', 'Sí'],
              ['no', 'No'],
            ] as const,
            item.answer,
            (value) => {
              save({
                ...session,
                longListening: session.longListening.map((other) =>
                  other.code === item.code ? { ...other, answer: value } : other,
                ),
              });
              finish.disabled = !isComplete(session);
            },
          ),
        );
      }),
    );
    const finish = h(
      'button',
      {
        type: 'button',
        class: 'primary',
        onclick: () => {
          for (const row of sessionRows(session, samples)) results.add('escucha', row);
          save({ ...session, finished: true });
          for (const url of urls.splice(0)) URL.revokeObjectURL(url);
          onFinish();
        },
      },
      'Terminar y guardar la sesión',
    );
    finish.disabled = !isComplete(session);
    container.replaceChildren(
      h('h2', {}, `Sesión ${session.label}: escucha prolongada`),
      h('p', {}, 'Cada voz con un código nuevo. Responde pensando en una sesión de estudio real.'),
      ...items,
      h('div', { class: 'actions' }, finish),
    );
  };
  void draw();
}

export function renderListening(main: HTMLElement): void {
  const state = store.load();
  const status = h('p', { role: 'status', 'aria-live': 'polite' });
  const body = h('div');
  const selection = store.loadSelection();
  const prepared = () => {
    const plan = preparationPlan(
      store.load().samples,
      VOICES.map((voice) => voice.id),
      FRAGMENTS.length,
      ANCHOR_VOICE,
    );
    return new Set(plan.keep.map((sample) => sample.voice));
  };
  const voiceChecks = VOICES.map((voice) => {
    const input = h('input', { type: 'checkbox', value: voice.id, disabled: true });
    const label = h('label', { class: 'choice' }, input, ` ${voice.label} `);
    const note = h('span', { class: 'note' }, '(comprobando…)');
    label.append(note);
    const refresh = (ready: boolean) => {
      note.textContent = !ready
        ? '(descárgala primero en «Voz»)'
        : prepared().has(voice.id)
          ? '(muestras listas)'
          : '';
    };
    const check = { input, label, refresh: () => refresh(!input.disabled) };
    void Promise.all(voice.files.map((file) => isCached(file))).then((cached) => {
      const ready = cached.every(Boolean);
      input.disabled = !ready;
      input.checked = ready && (selection === null || selection.includes(voice.id));
      refresh(ready);
    });
    return check;
  });

  const anchorFile = h('input', { type: 'file', accept: 'audio/*', id: 'anchor-file' });
  const anchorFragment = h(
    'select',
    { id: 'anchor-fragment' },
    ...FRAGMENTS.map((fragment) =>
      h('option', { value: String(fragment.number) }, `${fragment.number}. ${fragment.title}`),
    ),
  );
  const practice = h('input', { type: 'checkbox', id: 'practice' });

  const showSession = (session: ListeningSession) => {
    renderSession(body, session, store.load().samples, () => {
      status.textContent = `Sesión ${session.label} guardada. Las voces de cada código se ven en «Resultados».`;
      body.replaceChildren();
    });
  };

  const pending = state.sessions.find((session) => !session.finished);
  const summary = () => {
    const { samples, sessions } = store.load();
    const voices = new Set(samples.map((sample) => sample.voice)).size;
    return samples.length
      ? `${samples.length} muestras listas (${voices} voces). Sesiones guardadas: ${sessions.filter((session) => session.finished && /^\d+$/.test(session.label)).length}.`
      : 'Todavía no hay muestras.';
  };
  const ready = h('p', { class: 'note' }, summary());

  main.append(
    h('h1', {}, 'Escucha a ciegas'),
    h(
      'p',
      {},
      'Evaluación de la calidad de las voces (MOS). Usa audífonos. Cada sesión pone las muestras en un orden al azar y las identifica solo con un número; la voz de cada una se ve al final, en «Resultados». Haz las sesiones en momentos distintos (por ejemplo, en días distintos), sin mirar los resultados entre una y otra.',
    ),
    h('h2', {}, '1. Preparar las muestras'),
    h(
      'p',
      { class: 'note' },
      `Las voces marcadas leen ${FRAGMENTS.length} fragmentos fijos (de 15 a 25 s). Tarda de 1 a 3 minutos por voz. Si sale un error de memoria, recarga la página y vuelve a tocar «Preparar muestras»: sigue con las voces que faltan.`,
    ),
    ...voiceChecks.map((check) => h('div', {}, check.label)),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          onclick: async (event) => {
            const button = event.currentTarget as HTMLButtonElement;
            const ids = voiceChecks
              .filter((check) => check.input.checked)
              .map((c) => c.input.value);
            if (ids.length === 0) {
              status.textContent = 'Marca al menos una voz descargada.';
              return;
            }
            store.saveSelection(ids);
            button.disabled = true;
            try {
              await prepareSamples(ids, (text) => (status.textContent = text));
              status.textContent = 'Muestras listas.';
            } catch (error) {
              status.textContent = `Error: ${String(error)}. Las muestras terminadas quedaron guardadas: recarga la página y toca «Preparar muestras» otra vez para seguir donde quedó.`;
            } finally {
              button.disabled = false;
              ready.textContent = summary();
              for (const check of voiceChecks) check.refresh();
            }
          },
        },
        'Preparar muestras',
      ),
    ),
    h('h3', {}, 'Ancla opcional: tu propia voz'),
    h(
      'p',
      { class: 'note' },
      'Graba un fragmento con «Notas de voz» y agrégalo aquí. Se guarda solo en este teléfono y entra en las sesiones como una muestra más.',
    ),
    h('label', { for: 'anchor-fragment' }, 'Fragmento'),
    anchorFragment,
    h('label', { for: 'anchor-file' }, 'Grabación'),
    anchorFile,
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          onclick: async () => {
            const file = anchorFile.files?.[0];
            if (!file) {
              status.textContent = 'Elige primero la grabación.';
              return;
            }
            await addAnchor(file, Number(anchorFragment.value));
            status.textContent = 'Grabación agregada.';
            ready.textContent = summary();
          },
        },
        'Agregar grabación',
      ),
    ),
    ready,
    h('h2', {}, '2. Sesión'),
    h('label', { class: 'choice' }, practice, ' Sesión de práctica (no cuenta en los resultados)'),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'primary',
          onclick: () => {
            const { samples, sessions } = store.load();
            if (samples.length === 0) {
              status.textContent = 'Prepara primero las muestras.';
              return;
            }
            const label = nextSessionLabel(
              sessions.map((session) => session.label),
              practice.checked,
            );
            const session = newSession(samples, label, today());
            store.saveSession(session);
            status.textContent = '';
            showSession(session);
          },
        },
        'Nueva sesión',
      ),
      pending
        ? h(
            'button',
            { type: 'button', onclick: () => showSession(pending) },
            `Continuar la sesión ${pending.label}`,
          )
        : null,
    ),
    status,
    body,
  );
}
