# Spike de audio (HU-14 y HU-15)

Prueba técnica temporal de Podcuaderno. Mide en el navegador del dispositivo:

- **HU-14:** cuánto tarda una voz gratuita en leer 20 000 caracteres y cómo suena;
- **HU-15:** si se puede armar un M4B con capítulos sin subir el audio a ningún servidor, y cuánta duración aguanta un iPhone.

No forma parte de la aplicación: vive fuera de `frontend/`, del CI, de SonarCloud y de Dependabot (enmienda de ADR-0006). Lo que sirva se promueve a `frontend/src/core/audio` con pruebas en HU-16 y HU-19. Los resultados se registran en ADR-0018 y ADR-0019.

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
- **Resultados:** historial de este dispositivo (`localStorage`) y «Copiar como Markdown».
- **Licencias:** atribuciones de terceros.

## Estructura

- `corpus/`: el cuaderno de 20 000 caracteres (ver su README).
- `results/`: tablas que se pegan desde la página, una por dispositivo y fecha.
- `src/bench/`: capacidades, registro de ejecuciones, tablas de resultados.
- `src/pages/`, `src/ui/`: pantallas en DOM simple (sin React), textos en español.

## Licencias de terceros (provisional)

El inventario definitivo va a `docs/licencias.md` (sección del spike) en la rama del ADR-0019. Por ahora solo hay dependencias de desarrollo (Vite, Vitest, TypeScript, ESLint y Prettier: MIT o Apache-2.0). `wrangler` 4.173.1 (MIT o Apache-2.0) solo se usa para desplegar, sin instalarlo.
