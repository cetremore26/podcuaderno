import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import { Button } from '@/shared/components/Button';
import { useConceptAudio } from '../hooks/useConceptAudio';
import type { ConceptAudio, TopicAudio } from '../model/conceptStates';

interface ConceptAudioListProps {
  readonly topics: readonly TopicAudio[];
  readonly location: AudioLocation;
  readonly attribution: string;
  /** The concept whose player is open; one at a time. */
  readonly playing: string | null;
  readonly onPlay: (conceptId: string | null) => void;
}

function stateText(concept: ConceptAudio): string {
  if (concept.state === 'ready') return 'listo';
  if (concept.state === 'pending') return 'cambió, por generar';
  return 'sin texto, no se incluye';
}

function Player({
  location,
  concept,
  attribution,
}: {
  readonly location: AudioLocation;
  readonly concept: ConceptAudio;
  readonly attribution: string;
}) {
  const url = useConceptAudio(location, concept.key);
  return (
    <div className="concept-audio__player">
      {url ? (
        <audio controls autoPlay src={url} aria-label={`Audio de «${concept.title}»`} />
      ) : (
        <p role="status">Cargando el audio…</p>
      )}
      <p className="muted">{attribution}</p>
    </div>
  );
}

/** B38: the state of each concept and «Escuchar» for the ones generated. */
export function ConceptAudioList({
  topics,
  location,
  attribution,
  playing,
  onPlay,
}: ConceptAudioListProps) {
  return (
    <div className="stack">
      {topics.map((topic) => (
        <section key={topic.id} className="concept-audio__topic">
          <h2>{topic.title}</h2>
          <ul className="concept-audio__list">
            {topic.concepts.map((concept) => (
              <li key={concept.id} className="concept-audio">
                <div className="concept-audio__row">
                  <span>
                    {concept.title} · {stateText(concept)}
                  </span>
                  {concept.state === 'ready' ? (
                    <Button
                      variant="secondary"
                      aria-label={`${playing === concept.id ? 'Cerrar' : 'Escuchar'} «${concept.title}»`}
                      aria-expanded={playing === concept.id}
                      onClick={() => onPlay(playing === concept.id ? null : concept.id)}
                    >
                      <span aria-hidden="true">{playing === concept.id ? '■' : '▶'}&nbsp;</span>
                      {playing === concept.id ? 'Cerrar' : 'Escuchar'}
                    </Button>
                  ) : null}
                </div>
                {playing === concept.id ? (
                  <Player location={location} concept={concept} attribution={attribution} />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
