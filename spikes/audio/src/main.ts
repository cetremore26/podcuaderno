import './style.css';
import { renderHome } from './pages/home';
import { renderLicenses } from './pages/licenses';
import { renderListening } from './pages/listening';
import { renderM4b } from './pages/m4b';
import { renderResults } from './pages/results';
import { renderVoice } from './pages/voice';
import { startRouter, type Route } from './router';
import { journal } from './ui/state';

const interrupted = journal.takeInterrupted();

/** The screens of the spike, in the order of the measurement protocol (plan §5). */
export const routes: Route[] = [
  { hash: 'inicio', label: 'Inicio', render: (main) => renderHome(main, interrupted) },
  { hash: 'voz', label: 'Voz', render: renderVoice },
  { hash: 'm4b', label: 'M4B', render: renderM4b },
  { hash: 'escucha', label: 'Escucha', render: renderListening },
  { hash: 'resultados', label: 'Resultados', render: renderResults },
  { hash: 'licencias', label: 'Licencias', render: renderLicenses },
];

startRouter(routes, document.querySelector('nav')!, document.querySelector('main')!);
