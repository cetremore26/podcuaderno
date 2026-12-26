import { useId } from 'react';
import { Button } from '@/shared/components/Button';
import { formatMegabytes, formatTimeLeft } from '../model/format';
import type { GenerationPhase } from '../hooks/useSpeechGeneration';

export const PAUSE_BUTTON_ID = 'generation-pause';

interface GenerationProgressProps {
  readonly phase: GenerationPhase;
  /** Concepts with something to listen to. */
  readonly concepts: number;
  readonly onPause: () => void;
}

function progressOf(phase: GenerationPhase): { value: number; max: number } | null {
  if (phase.kind === 'downloading') return { value: phase.loaded, max: phase.total || 1 };
  if (phase.kind === 'generating') return { value: phase.percent, max: 100 };
  return null;
}

/** B36: generating, with the download of the voice the first time. */
export function GenerationProgress({ phase, concepts, onPause }: GenerationProgressProps) {
  const labelId = useId();
  const progress = progressOf(phase);
  let label = 'Preparando la voz…';
  if (phase.kind === 'downloading') {
    label = `Descargando la voz: ${formatMegabytes(phase.loaded)} de ${formatMegabytes(phase.total)}`;
  } else if (phase.kind === 'generating') {
    label = `${phase.percent} %`;
  } else if (phase.kind === 'starting') {
    label = 'Empezando…';
  }

  return (
    <div className="stack">
      <h2>Generando el audio…</h2>
      <p id={labelId}>{label}</p>
      {progress ? (
        <progress
          className="generation-progress"
          aria-labelledby={labelId}
          value={progress.value}
          max={progress.max}
        />
      ) : null}
      {phase.kind === 'generating' ? (
        <>
          <p>
            {phase.secondsLeft === null
              ? 'Calculando el tiempo que falta…'
              : formatTimeLeft(phase.secondsLeft)}
          </p>
          {phase.current ? (
            <p>
              {phase.current.conceptNumber === null
                ? `Tema: ${phase.current.title}`
                : `Concepto ${phase.current.conceptNumber} de ${concepts}: ${phase.current.title}`}
            </p>
          ) : null}
        </>
      ) : null}
      <p className="muted">
        Mantén esta pantalla abierta. Si cambias de app o se bloquea el teléfono, la generación se
        detiene y sigue cuando vuelvas.
      </p>
      <Button id={PAUSE_BUTTON_ID} variant="secondary" block onClick={onPause}>
        Pausar
      </Button>
      <p className="muted">Lo que ya está listo se guarda en este dispositivo.</p>
    </div>
  );
}
