# Spike de audio (HU-14 y HU-15)

Prueba técnica temporal de Podcuaderno. Mide en el navegador del dispositivo:

- **HU-14:** cuánto tarda una voz gratuita en leer 20 000 caracteres y cómo suena;
- **HU-15:** si se puede armar un M4B con capítulos sin subir el audio a ningún servidor, y cuánta duración aguanta un iPhone.

No forma parte de la aplicación: vive fuera de `frontend/`, del CI, de SonarCloud y de Dependabot (enmienda de ADR-0006). Lo que sirva se promueve a `frontend/src/core/audio` con pruebas en HU-16 y HU-19. Los resultados se registran en ADR-0018 y ADR-0019.

## Qué pasó a la aplicación (Sprint 4)

HU-16 promovió a `frontend/src/core/audio`, con pruebas:

- el motor de Supertonic (`adapters/supertonic`), con la descarga verificada de los modelos (`adapters/models`);
- la normalización del español (`text/`), con las correcciones de la escucha («Git», «deadline», «Lucía», «1969», «4,2 %»);
- el diezmador y el WAV (`pcm/`);
- la voz sintética del E2E (`adapters/synthetic`).

Siguen aquí, como referencia para HU-17 (elegir voz y velocidad) y HU-19 (exportar el audiolibro): la voz davefx con espeak-ng, las demás voces de Piper, el armado del M4B y del MP3 con mediabunny y la página de escucha a ciegas.

## Cómo correrlo

```bash
cd spikes/audio
pnpm install --frozen-lockfile
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm dev        # http://localhost:5173 (contexto seguro, con COOP y COEP)
pnpm preview    # sirve dist/ con las mismas cabeceras que Cloudflare Pages (public/_headers)
```

`scripts/copy-vendor.mjs` copia los archivos WASM de terceros de `node_modules` a `public/vendor/` (ignorado por git). **No se suben binarios al repositorio:** ni modelos, ni `.wasm`, ni audio. Los modelos de voz se descargan de Hugging Face con una revisión fija.

## Despliegue (Cloudflare Pages)

```bash
pnpm build
pnpm dlx wrangler@4.173.1 pages deploy dist --project-name podcuaderno-spikes --branch <rama>
```

- `--branch develop` publica la URL principal (`https://podcuaderno-spikes.pages.dev`); cualquier otra rama, una previsualización (`https://<rama>.podcuaderno-spikes.pages.dev`).
- `public/_headers` da COOP y COEP (para `crossOriginIsolated` y los hilos de WebAssembly), una CSP que solo permite conectarse al propio sitio y a Hugging Face, y `X-Robots-Tag: noindex`.
- No hay integración con Git ni secretos en el repositorio: `wrangler` usa la sesión OAuth del PC que despliega.

## Pantallas

- **Inicio:** nombre del dispositivo, capacidades del navegador y «Ejecutar todo».
- **Voz:** por cada voz, «Descargar» (verifica el SHA-256 y la guarda en Cache Storage), «Escuchar una muestra» (el primer concepto) y «Medir 20 000 caracteres» (todo el corpus, con 1 hilo o con hilos automáticos). Las voces son las de Piper (unos 60 a 75 MB cada una; angelina y victor, latinas, y epachuko, de España, son de la comunidad, y angelina y victor se ofrecen también con `noise_scale` 0,5 y 0,333, que comparten la descarga) y las de Supertonic 2: F1 y M1, y F3 y M3, que sesean (comparten 263 MB de modelos), más F3 y M3 en int8 (unos 96 MB, con el estimador vectorial y el vocoder cuantizados por sherpa-onnx). En el iPhone, primero solo «Descargar» y «Escuchar una muestra», y mejor con las int8.
- **M4B:** prueba de memoria de 15, 30, 60 y 90 min con habla sintética determinista (un capítulo cada 30 s), «Guardar o compartir» (hoja de compartir de iOS o descarga) y «Borrar archivos temporales». El AAC sale de WebCodecs (con el AudioSpecificConfig escrito a mano y 1024 muestras de silencio al inicio, por los errores 302253 y 328491 de WebKit) o, si el navegador no lo tiene, del codificador WebAssembly de FFmpeg; mediabunny lo escribe en OPFS con el `moov` al final. Al terminar, se agregan los capítulos (QuickTime y Nero) al archivo ya escrito.
- **M4B, audiolibro de 10 conceptos:** lee los 10 primeros conceptos (12 capítulos: 2 temas y 10 conceptos) con una voz descargada, con título, autor «Podcuaderno (spike)», género «Audiobook», `stik` de audiolibro y una portada PNG de 600 × 600 px dibujada en `OffscreenCanvas`. Deja tres archivos para comparar en BookPlayer y Apple Books: capítulos QuickTime + Nero (`-qt-nero`), solo QuickTime (`-qt`) y solo Nero (`-nero`).
- **M4B, MP3 por tema (contingencia de R-08):** 60 min de habla sintética en 10 archivos MP3, uno por tema (64 kbps mono, LAME en WebAssembly, ID3 con título, número de pista y álbum), escritos en OPFS.
- **Escucha:** evaluación a ciegas de la calidad (MOS ACR de 1 a 5, «¿Entendiste todo?» y «¿Estudiarías 20 minutos seguidos con esta voz?»). «Preparar muestras» hace que las voces descargadas lean los 5 fragmentos de `corpus/muestras-mos.md` y los guarda en OPFS con códigos al azar; cada sesión tiene su propio orden al azar y la voz de cada código solo se ve en «Resultados». Se puede agregar una grabación propia como ancla (queda solo en el teléfono) y hacer sesiones de práctica, que no cuentan.
- **Resultados:** historial de este dispositivo (`localStorage`) y «Copiar como Markdown».
- **Licencias:** atribuciones de terceros.

## Escucha con una sola persona

El plan pedía tres personas (A, B y C). La evaluación la hace una sola persona, el usuario, así que la pantalla cuenta **sesiones** en lugar de personas: cada sesión vuelve a sortear el orden y los códigos de la última pregunta. Para que la evaluación siga siendo a ciegas, las sesiones se hacen en momentos distintos y sin mirar «Resultados» entre una y otra. Con una persona, el MOS sirve de orientación y no permite generalizar; el ADR-0018 lo dice.

## Estructura

- `corpus/`: el cuaderno de 20 000 caracteres (ver su README).
- `results/`: tablas que se pegan desde la página, una por dispositivo y fecha.
- `src/bench/`: capacidades, registro de ejecuciones, tablas de resultados, métricas y el banco de voz.
- `src/models/`: catálogo de voces con revisión fija y SHA-256, y la caché de modelos.
- `src/assembly/`: AAC, OPFS, armado del MP4 con mediabunny y la prueba de memoria, en un Worker.
- `src/assembly/mp4Boxes.ts` y `m4bChapters.ts`: lectura y escritura de cajas ISO BMFF, y los capítulos que se agregan al archivo terminado. El audio no se mueve: donde estaba el `moov` va un `mdat` pequeño con los títulos y, detrás, el `moov` nuevo con la pista de texto, `tref/chap` y `udta/chpl`. Las cajas siguen el modelo de `ffmpeg -f ipod`.
- `src/engines/supertonic/`: Supertonic 2 (cuatro grafos ONNX en un Worker, adaptado del ejemplo web MIT de Supertone) y una normalización mínima del español (números, porcentajes, unidades, abreviaturas y siglas), porque Supertonic lee caracteres y no fonemas. Solo WebAssembly: el ONNX Runtime con WebGPU pesa más de 25 MiB, el límite de un archivo en Cloudflare Pages.
- `src/engines/piper/`: fonemas → ids (`phonemes.ts`), cliente del fonetizador e inferencia con ONNX Runtime Web en un Worker.
- `public/espeak/phonemizer.worker.js`: el Worker aislado de espeak-ng (GPL-3.0-or-later), que carga `piper_phonemize` sin modificarlo.
- `src/listening/`: fragmentos, sorteo (Fisher–Yates con `crypto.getRandomValues`), sesiones y filas de la escucha a ciegas.
- `src/pages/`, `src/ui/`: pantallas en DOM simple (sin React), textos en español.

## Licencias de terceros (provisional)

El inventario definitivo va a `docs/licencias.md` (sección del spike) en la rama del ADR-0019. Mientras tanto:

| Dependencia                                  | Uso                                                                                         | Licencia                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Supertonic 2 (revisión `7edbcd0`)            | Voces F1, M1, F3 y M3 (263 MB, repositorio archivado)                                       | BigScience OpenRAIL-M, con restricciones de uso; código de inferencia adaptado del ejemplo MIT de Supertone |
| Supertonic 2 int8 de sherpa-onnx (`5dec589`) | Estimador vectorial y vocoder cuantizados de F3 y M3 int8 (unos 96 MB en total)             | BigScience OpenRAIL-M (el mismo modelo, cuantizado)                                                         |
| onnxruntime-web 1.31.1                       | Inferencia de las voces (WebAssembly sin JSEP)                                              | MIT                                                                                                         |
| @diffusionstudio/piper-wasm 1.0.0            | piper-phonemize + espeak-ng en WebAssembly                                                  | MIT (envoltorio) + **GPL-3.0-or-later** (espeak-ng), aislado en su propio Worker                            |
| Voces de Piper (revisión `58a8b94`)          | ald (Unlicense + CC0), davefx (CC0 + CC0), sharvard (CC BY 3.0 + CC BY 4.0, con atribución) | ver la pantalla «Licencias»                                                                                 |
| angelina, victor y epachuko (Dancenteno)     | Voces de la comunidad afinadas desde davefx con LibriVox                                    | CC0; procedencia declarada por una cuenta personal reciente (ver «Licencias»)                               |
| mediabunny 1.66.7                            | Armado del MP4 y metadatos                                                                  | MPL-2.0                                                                                                     |
| @mediabunny/aac-encoder 1.66.7               | AAC en WebAssembly cuando no hay WebCodecs (FFmpeg)                                         | MPL-2.0 (envoltorio) + LGPL-2.1-or-later (FFmpeg)                                                           |
| @mediabunny/mp3-encoder 1.66.7               | MP3 por tema en WebAssembly (LAME 3.100)                                                    | MPL-2.0 (envoltorio) + LGPL 2 (LAME)                                                                        |
| mp4box 2.6.0                                 | Lectura de MP4 en las pruebas (solo desarrollo)                                             | BSD-3-Clause                                                                                                |
| Vite, Vitest, TypeScript, ESLint, Prettier   | Desarrollo                                                                                  | MIT / Apache-2.0                                                                                            |
| wrangler 4.173.1 (sin instalar)              | Despliegue                                                                                  | MIT o Apache-2.0                                                                                            |
