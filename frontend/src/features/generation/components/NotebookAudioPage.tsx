import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { canGenerateSpeech, estimateAudioBytes } from '@/core/audio/client/storageInfo';
import { isProblem, ProblemType } from '@/core/http/problems';
import { useSession } from '@/features/auth';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useDeleteNotebookAudio, useVoiceProfile } from '../hooks/useAudioDevice';
import { useAudioStatus } from '../hooks/useAudioStatus';
import { useSavedNotebook } from '../hooks/useSavedNotebook';
import { isRunning, type GenerationPhase, useSpeechGeneration } from '../hooks/useSpeechGeneration';
import { useWakeLock } from '../hooks/useWakeLock';
import { readyPercent, summarizeAudio, type AudioSummary } from '../model/conceptStates';
import {
  BUSY_ELSEWHERE_MESSAGE,
  failureMessage,
  stuckMessage,
  UNSUPPORTED_MESSAGE,
} from '../model/errorMessages';
import {
  audioSecondsOf,
  conceptCount,
  formatMegabytes,
  formatMinutes,
  formatRealTimeFactor,
  SECONDS_PER_CHARACTER,
  topicCount,
} from '../model/format';
import type { SavedNotebook } from '../model/types';
import { ConceptAudioList } from './ConceptAudioList';
import { DeleteAudioDialog } from './DeleteAudioDialog';
import { GenerationProgress, PAUSE_BUTTON_ID } from './GenerationProgress';

const RESUME_BUTTON_ID = 'generation-resume';

/** Page of the audio of a notebook (HU-16, sketches B35 to B38): `/cuadernos/:id/audio`. */
export function NotebookAudioPage() {
  const { notebookId = '' } = useParams();
  const query = useSavedNotebook(notebookId);
  usePageTitle(query.data ? `Audio de «${query.data.title}»` : 'Audio del cuaderno');

  let content;
  if (query.isPending) {
    content = <p role="status">Cargando tu cuaderno…</p>;
  } else if (query.isError && isProblem(query.error, ProblemType.notFound)) {
    content = (
      <div className="stack">
        <Alert tone="error">Ese cuaderno ya no existe.</Alert>
        <p>
          <Link to="/cuadernos">Volver a mis cuadernos</Link>
        </p>
      </div>
    );
  } else if (query.isError) {
    content = (
      <div className="stack">
        <Alert tone="error">No pudimos cargar tu cuaderno.</Alert>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Intentar de nuevo
        </Button>
      </div>
    );
  } else {
    content = <NotebookAudio key={query.data.id} notebook={query.data} />;
  }
  return <section className="stack audio-page">{content}</section>;
}

function NotebookAudio({ notebook }: { readonly notebook: SavedNotebook }) {
  const subject = useSession()?.subject ?? '';
  const supported = useMemo(() => canGenerateSpeech(), []);
  const { script, location, query } = useAudioStatus(notebook, subject, supported);
  const status = query.data;
  const generation = useSpeechGeneration({
    script,
    location,
    plan: status?.plan,
    readyConcepts: status ? summarizeAudio(notebook, status.plan, status.stored).readyConcepts : 0,
    refresh: query.refetch,
  });
  const { phase } = generation;
  const running = isRunning(phase);
  useWakeLock(running);
  // After «Pausar» the focus goes to «Seguir generando», and back (B37).
  const focusTarget = useRef<string | null>(null);
  useEffect(() => {
    const target = focusTarget.current && document.getElementById(focusTarget.current);
    if (target) {
      target.focus();
      focusTarget.current = null;
    }
  });

  const stored = useMemo(() => {
    const keys = new Set(status?.stored);
    for (const key of generation.generated) keys.add(key);
    return keys;
  }, [status?.stored, generation.generated]);
  const summary = status ? summarizeAudio(notebook, status.plan, stored) : null;

  return (
    <>
      <p>
        <Link to={`/cuadernos/${encodeURIComponent(notebook.id)}`}>
          <span aria-hidden="true">←&nbsp;</span>Volver al cuaderno
        </Link>
      </p>
      <h1 className="notebook-page__title">Audio de «{notebook.title}»</h1>
      <span role="status" className="visually-hidden">
        {generation.announcement}
      </span>
      {!supported ? <Alert tone="error">{UNSUPPORTED_MESSAGE}</Alert> : null}
      {supported && query.isPending ? <p role="status">Revisando el audio…</p> : null}
      {supported && query.isError ? (
        <Alert tone="error">No pudimos revisar el audio guardado en este dispositivo.</Alert>
      ) : null}
      {supported && status && summary ? (
        <AudioBody
          notebook={notebook}
          summary={summary}
          phase={phase}
          threads={generation.threads}
          resumedWith={generation.resumedWith}
          sizeBytes={status.sizeBytes}
          missingVoiceBytes={status.missingVoiceBytes}
          freeBytes={status.freeBytes}
          location={location}
          onStart={() => {
            focusTarget.current = PAUSE_BUTTON_ID;
            void generation.start();
          }}
          onPause={() => {
            focusTarget.current = RESUME_BUTTON_ID;
            generation.pause();
          }}
          onResume={() => {
            focusTarget.current = PAUSE_BUTTON_ID;
            generation.resume();
          }}
          onDeleted={() => {
            generation.reset();
            void query.refetch();
          }}
        />
      ) : null}
    </>
  );
}

interface AudioBodyProps {
  readonly notebook: SavedNotebook;
  readonly summary: AudioSummary;
  readonly phase: GenerationPhase;
  readonly threads: number | null;
  readonly resumedWith: number | null;
  readonly sizeBytes: number;
  readonly missingVoiceBytes: number;
  readonly freeBytes: number | null;
  readonly location: { readonly subject: string; readonly notebookId: string };
  readonly onStart: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onDeleted: () => void;
}

function AudioBody(props: AudioBodyProps) {
  const { summary, phase, notebook } = props;
  const voice = useVoiceProfile();
  const attribution = voice.attribution;
  const resumedNotice =
    props.resumedWith !== null ? (
      <Alert>
        Seguimos donde quedó: {props.resumedWith} de {conceptCount(summary.concepts)} ya estaban
        listos.
      </Alert>
    ) : null;

  if (isRunning(phase)) {
    return (
      <>
        {resumedNotice}
        <GenerationProgress phase={phase} concepts={summary.concepts} onPause={props.onPause} />
        <p className="muted">{attribution}</p>
      </>
    );
  }
  if (phase.kind === 'busy-elsewhere') {
    return <Alert>{BUSY_ELSEWHERE_MESSAGE}</Alert>;
  }
  if (phase.kind === 'paused' || phase.kind === 'stuck' || phase.kind === 'failed') {
    return <Interrupted {...props} attribution={attribution} />;
  }
  if (summary.concepts === 0) {
    return <p>Escribe el texto de algún concepto para generar el audio.</p>;
  }
  if (summary.readyConcepts === 0) {
    return (
      <BeforeGenerating
        {...props}
        attribution={attribution}
        synthetic={voice.settings.voice === 'synthetic'}
        notebookTopics={notebook.topics.length}
      />
    );
  }
  return <AudioReady {...props} attribution={attribution} />;
}

function SkippedNote({ summary }: { readonly summary: AudioSummary }) {
  if (summary.skippedConcepts === 0) return null;
  return (
    <p className="muted">
      {summary.skippedConcepts === 1
        ? '1 concepto sin texto no se incluye.'
        : `${summary.skippedConcepts} conceptos sin texto no se incluyen.`}
    </p>
  );
}

/** B35: before generating. */
function BeforeGenerating({
  summary,
  missingVoiceBytes,
  freeBytes,
  attribution,
  synthetic,
  notebookTopics,
  onStart,
}: AudioBodyProps & {
  readonly attribution: string;
  readonly synthetic: boolean;
  readonly notebookTopics: number;
}) {
  const audioBytes = estimateAudioBytes(summary.characters);
  const lowSpace = freeBytes !== null && freeBytes < audioBytes;
  return (
    <>
      <p className="muted">
        {topicCount(notebookTopics)} · {conceptCount(summary.concepts)} · unos{' '}
        {formatMinutes(summary.characters * SECONDS_PER_CHARACTER)} de audio
      </p>
      <p>
        {synthetic ? 'Voz sintética de prueba.' : 'Voz femenina, acento latinoamericano.'} Pronto
        podrás elegir otra voz y la velocidad.
      </p>
      <Alert>
        La voz se genera en este dispositivo: tus apuntes no salen de él.
        {missingVoiceBytes > 0
          ? ` La primera vez descargamos la voz (${formatMegabytes(missingVoiceBytes)}) de Hugging Face; mejor con wifi.`
          : ''}{' '}
        El audio ocupará unos {formatMegabytes(audioBytes)} en este dispositivo.
      </Alert>
      {lowSpace ? (
        <Alert tone="error">
          A este dispositivo le quedan {formatMegabytes(freeBytes)} libres y el audio necesita unos{' '}
          {formatMegabytes(audioBytes)}. Libera espacio o usa un computador.
        </Alert>
      ) : null}
      <Button block onClick={onStart}>
        Generar el audio
      </Button>
      <SkippedNote summary={summary} />
      <p className="muted">{attribution}</p>
    </>
  );
}

/** B37: paused, stopped twice on the same segment, or an error. */
function Interrupted({
  summary,
  phase,
  attribution,
  onResume,
}: AudioBodyProps & { readonly attribution: string }) {
  let message;
  if (phase.kind === 'stuck') {
    message = <Alert tone="error">{stuckMessage(phase.title)}</Alert>;
  } else if (phase.kind === 'failed') {
    message = <Alert tone="error">{failureMessage(phase.failure)}</Alert>;
  } else {
    message = (
      <Alert>
        <span aria-hidden="true">⏸&nbsp;</span>Pausaste la generación. {summary.readyConcepts} de{' '}
        {conceptCount(summary.concepts)} listos.
      </Alert>
    );
  }
  const percent = readyPercent(summary);
  return (
    <>
      {message}
      <p id="generation-paused-progress">{percent} %</p>
      <progress
        className="generation-progress"
        aria-labelledby="generation-paused-progress"
        value={percent}
        max={100}
      />
      <Button id={RESUME_BUTTON_ID} block onClick={onResume}>
        {phase.kind === 'failed' ? 'Intentar de nuevo' : 'Seguir generando'}
      </Button>
      <p className="muted">{attribution}</p>
    </>
  );
}

/** B38: the audio is ready, maybe with concepts that changed. */
function AudioReady({
  notebook,
  summary,
  phase,
  threads,
  sizeBytes,
  location,
  attribution,
  onStart,
  onDeleted,
}: AudioBodyProps & { readonly attribution: string }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteNotebookAudio = useDeleteNotebookAudio(location);
  const pending = summary.concepts - summary.readyConcepts;
  const audioMinutes = formatMinutes(audioSecondsOf(sizeBytes));
  const finished = phase.kind === 'finished' ? phase : null;

  let generatedText = '';
  if (finished && finished.generatedConcepts > 0) {
    generatedText =
      finished.generatedConcepts === summary.concepts
        ? ` Lo generamos en ${formatMinutes(finished.seconds)}.`
        : ` Generamos ${conceptCount(finished.generatedConcepts)} en ${formatMinutes(finished.seconds)}.`;
  }

  async function deleteAudio() {
    setDeleting(false);
    setPlaying(null);
    await deleteNotebookAudio();
    onDeleted();
  }

  return (
    <>
      {pending === 0 ? (
        <Alert tone="success">
          <span aria-hidden="true">✓&nbsp;</span>El audio está listo:{' '}
          {conceptCount(summary.concepts)}, {audioMinutes}.{generatedText}
        </Alert>
      ) : (
        <Alert>
          {summary.readyConcepts} de {conceptCount(summary.concepts)} con audio.{generatedText}
        </Alert>
      )}
      <p>Pronto podrás descargarlo como audiolibro.</p>
      {pending > 0 ? (
        <Button block onClick={onStart}>
          Actualizar el audio ({conceptCount(pending)})
        </Button>
      ) : null}
      <ConceptAudioList
        topics={summary.topics}
        location={location}
        attribution={attribution}
        playing={playing}
        onPlay={setPlaying}
      />
      <p>Ocupa {formatMegabytes(sizeBytes)} en este dispositivo.</p>
      <Button variant="secondary" onClick={() => setDeleting(true)}>
        Borrar el audio de este cuaderno
      </Button>
      {finished ? (
        <details className="technical-details">
          <summary>Detalles técnicos</summary>
          <p>
            {threads === 1 ? '1 hilo' : `${threads ?? '?'} hilos`}
            {finished.realTimeFactor === null
              ? ''
              : ` · ${formatRealTimeFactor(finished.realTimeFactor)}`}
          </p>
        </details>
      ) : null}
      <p className="muted">{attribution}</p>
      <DeleteAudioDialog
        open={deleting}
        notebookTitle={notebook.title}
        onConfirm={() => void deleteAudio()}
        onClose={() => setDeleting(false)}
      />
    </>
  );
}
