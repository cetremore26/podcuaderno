import { h } from '../ui/dom';

/** A third-party piece the page uses and what its license asks for. */
export interface LicenseEntry {
  readonly name: string;
  readonly use: string;
  readonly license: string;
  readonly link: string;
  readonly note?: string;
}

/** Later branches add the voices, the engines and the encoders. */
export const licenseEntries: LicenseEntry[] = [
  {
    name: 'Corpus «cuaderno-20000»',
    use: 'Texto de prueba de la voz y del audiolibro',
    license: 'Texto original escrito para Podcuaderno',
    link: 'https://github.com/cetremore26/podcuaderno/tree/develop/spikes/audio/corpus',
  },
  {
    name: 'Voces de Piper (rhasspy/piper-voices, revisión 58a8b94)',
    use: 'Modelos de voz es_MX-ald-medium, es_ES-davefx-medium y es_ES-sharvard-medium',
    license:
      'ald: dataset Unlicense y base rdh CC0; davefx: dataset CC0 y base rdh CC0; sharvard: dataset CC BY 3.0 y base hifi_tts_92 CC BY 4.0',
    link: 'https://huggingface.co/rhasspy/piper-voices/tree/58a8b9408e89ae616f72cdef2df05ebce43aa58d/es',
    note: 'Atribución de sharvard: dataset Sharvard (Aubanel, García Lecumberri y Cooke, Universidad de Edimburgo, CC BY 3.0) y modelo base hifi_tts_92 (Hi-Fi TTS, lectora 92, CC BY 4.0). Las versiones anteriores a noviembre de 2026 de estas voces derivaban de lessac (licencia solo de investigación) y no se usan.',
  },
  {
    name: 'Voces de la comunidad: angelina, victor y epachuko (Dancenteno en Hugging Face)',
    use: 'Modelos de voz es_ES-angelina-e1199-medium (revisión 5190d9f), es_ES-victor-mejor_mos-medium (e330c39) y es_ES-epachuko-ultimo-medium (db1c99c)',
    license:
      'CC0 1.0; modelo base es_ES-davefx-medium (CC0); grabaciones de LibriVox en dominio público',
    link: 'https://huggingface.co/Dancenteno',
    note: 'Créditos: Karen Savage / LibriVox (angelina), Victor Villarraza / LibriVox (victor) y Epachuko / LibriVox (epachuko). Las publica una cuenta personal reciente (noviembre de 2026), sin código de entrenamiento y con transcripciones automáticas: la procedencia no se pudo verificar de forma independiente.',
  },
  {
    name: 'Supertonic 2 (supertone-oss-archive/supertonic-2, revisión 7edbcd0)',
    use: 'Modelos de voz Supertonic 2 (cuatro grafos ONNX) y los estilos de voz F1, M1, F3 y M3',
    license: 'BigScience OpenRAIL-M (2022-08-18)',
    link: 'https://huggingface.co/supertone-oss-archive/supertonic-2/blob/7edbcd0bba8cd579100a353a9e0b2b49cad7c875/LICENSE',
    note: 'Modelo de Supertone Inc. El audio es una voz generada por computador. Restricciones de uso del anexo A: entre otras, no se puede usar para infringir la ley, suplantar a personas, difundir información falsa para dañar ni publicar contenido sin aclarar que lo generó una máquina. El repositorio está archivado (solo lectura). El código de inferencia se adaptó del ejemplo web de supertone-inc/supertonic (MIT, Copyright (c) 2025 Supertone Inc.).',
  },
  {
    name: 'Supertonic 2 en int8 (csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06, revisión 5dec589)',
    use: 'El estimador vectorial y el vocoder cuantizados a int8 de las voces «Supertonic 2 F3 int8» y «M3 int8»',
    license: 'BigScience OpenRAIL-M (es el mismo modelo de Supertone, cuantizado por sherpa-onnx)',
    link: 'https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06/tree/5dec5897b86e2b293790eedb5e1f561a3295651f',
    note: 'Lo publica el autor de sherpa-onnx (k2-fsa). Rigen las mismas restricciones de uso del anexo A que en Supertonic 2.',
  },
  {
    name: 'ONNX Runtime Web 1.31.1',
    use: 'Inferencia de los modelos de voz (WebAssembly)',
    license: 'MIT',
    link: 'https://github.com/microsoft/onnxruntime',
  },
  {
    name: 'piper-phonemize en WebAssembly (@diffusionstudio/piper-wasm 1.0.0)',
    use: 'Texto a fonemas, en su propio Worker (/espeak/phonemizer.worker.js), sin modificar',
    license: 'MIT (envoltorio y piper-phonemize)',
    link: 'https://github.com/diffusion-studio/piper-wasm',
  },
  {
    name: 'espeak-ng (incluido en piper_phonemize)',
    use: 'Reglas de pronunciación del español',
    license: 'GPL-3.0-or-later',
    link: 'https://github.com/rhasspy/espeak-ng',
    note: 'Se distribuye sin modificar, como programa separado en su propio Worker. Código fuente: github.com/rhasspy/espeak-ng; pasos de compilación a WebAssembly: github.com/wide-video/piper-wasm.',
  },
  {
    name: 'mediabunny 1.66.7',
    use: 'Escritura del archivo MP4/M4B',
    license: 'MPL-2.0',
    link: 'https://github.com/Vanilagy/mediabunny',
  },
  {
    name: '@mediabunny/aac-encoder 1.66.7 (FFmpeg)',
    use: 'Codificador AAC de respaldo en WebAssembly, en su propio Worker (/vendor/mediabunny/)',
    license: 'MPL-2.0; FFmpeg bajo LGPL-2.1-or-later',
    link: 'https://github.com/Vanilagy/mediabunny/tree/main/packages/aac-encoder',
    note: 'El código fuente de FFmpeg está en ffmpeg.org; el paquete documenta cómo se compiló.',
  },
  {
    name: '@mediabunny/mp3-encoder 1.66.7 (LAME 3.100)',
    use: 'Codificador MP3 en WebAssembly, en su propio Worker (/vendor/mediabunny/)',
    license: 'MPL-2.0; LAME bajo LGPL (Library GPL, versión 2)',
    link: 'https://lame.sourceforge.io/',
    note: 'Este programa usa LAME (lame.sourceforge.io), como pide su licencia.',
  },
  {
    name: 'Vite, TypeScript',
    use: 'Compilación de esta página',
    license: 'MIT / Apache-2.0',
    link: 'https://vite.dev/',
  },
];

export function renderLicenses(main: HTMLElement): void {
  main.append(
    h('h1', {}, 'Licencias y atribuciones'),
    h(
      'p',
      {},
      'Esta página es una prueba técnica de Podcuaderno (spikes HU-14 y HU-15). No forma parte de la aplicación.',
    ),
    h(
      'ul',
      { class: 'licenses' },
      ...licenseEntries.map((entry) =>
        h(
          'li',
          {},
          h('strong', {}, entry.name),
          ` — ${entry.use}. Licencia: ${entry.license}. `,
          h('a', { href: entry.link, rel: 'noopener', target: '_blank' }, 'Fuente'),
          entry.note ? h('p', { class: 'note' }, entry.note) : null,
        ),
      ),
    ),
  );
}
