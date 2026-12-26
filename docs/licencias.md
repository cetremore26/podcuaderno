# Inventario de licencias

**Proyecto:** Podcuaderno
**Requisito:** RNF-14 (cada librería y cada modelo de voz tiene una licencia compatible con uso comercial)
**Actualizado:** 26 de diciembre de 2026

Solo se listan las dependencias directas. Las versiones exactas están en `backend/gradle/libs.versions.toml`, `backend/gradle.lockfile` y `frontend/pnpm-lock.yaml`. Una dependencia nueva se agrega aquí en el mismo PR que la incorpora.

## Backend

| Dependencia | Uso | Licencia | Uso comercial |
|---|---|---|---|
| Spring Boot (starters web, seguridad, datos, validación, correo, actuator) | Base de la aplicación | Apache-2.0 | Sí |
| Spring Modulith | Módulos y eventos entre módulos | Apache-2.0 | Sí |
| springdoc-openapi | Documentación OpenAPI | Apache-2.0 | Sí |
| Flyway | Migraciones de la base de datos | Apache-2.0 | Sí |
| PostgreSQL JDBC | Controlador de la base de datos | BSD-2-Clause | Sí |
| Bouncy Castle (`bcprov-jdk18on`) | Hash Argon2id de contraseñas | MIT | Sí |
| commonmark-java y `commonmark-ext-gfm-tables` | Lectura de Markdown al importar (ADR-0013) | BSD-2-Clause | Sí |
| Apache POI (`poi-ooxml`) | Lectura de Word al importar (ADR-0020) | Apache-2.0 | Sí |
| Dependencias de Apache POI: XMLBeans, Commons Compress, Commons IO, Commons Collections, Commons Math, Commons Codec, log4j-api y SparseBitSet | Las trae POI | Apache-2.0 | Sí |
| curvesapi (dependencia de Apache POI) | Las trae POI | BSD-3-Clause | Sí |
| ArchUnit | Pruebas de arquitectura (solo pruebas) | Apache-2.0 | Sí |
| Testcontainers | Pruebas de integración (solo pruebas) | MIT | Sí |

## Frontend

| Dependencia | Uso | Licencia | Uso comercial |
|---|---|---|---|
| React y React DOM | Interfaz | MIT | Sí |
| react-router | Rutas | MIT | Sí |
| TanStack Query | Estado del servidor | MIT | Sí |
| React Hook Form y `@hookform/resolvers` | Formularios | MIT | Sí |
| Zod | Validación de esquemas | MIT | Sí |
| dnd-kit (`@dnd-kit/core`, `sortable`, `utilities`) | Reordenar temas y conceptos (ADR-0016) | MIT | Sí |
| Vite y Vitest | Compilación y pruebas (solo desarrollo) | MIT | Sí |
| Playwright | Pruebas de extremo a extremo (solo desarrollo) | Apache-2.0 | Sí |
| onnxruntime-web 1.31.1 | Voz del cuaderno en WebAssembly (HU-16, ADR-0021); sus archivos `.wasm` se copian a `public/vendor/` al compilar | MIT | Sí |
| Dependencias de onnxruntime-web: onnxruntime-common y platform (MIT), flatbuffers y long (Apache-2.0), protobufjs (BSD-3-Clause), guid-typescript (ISC) | Las trae onnxruntime-web | MIT, Apache-2.0, BSD-3-Clause e ISC | Sí |

## Motor de voz y audiolibro (navegador)

Decididos en [ADR-0018](adr/0018-voz-en-el-navegador.md) y [ADR-0019](adr/0019-armado-del-m4b-en-el-navegador.md). onnxruntime-web y el código adaptado de Supertonic ya están **en uso** en `frontend/` (HU-16, ADR-0021); el resto vive en `spikes/audio` y pasa a `frontend/` con HU-17 y HU-19, que fijan sus versiones en `frontend/pnpm-lock.yaml`. `@diffusionstudio/piper-wasm` queda pendiente de HU-17 y del ADR de la licencia: una prueba de arquitectura impide que entre al build antes (R-14).

| Dependencia | Uso | Licencia | Uso comercial | Obligaciones |
|---|---|---|---|---|
| onnxruntime-web 1.31.1 (en uso) | Inferencia de las voces en WebAssembly | MIT | Sí | Aviso de copyright. |
| Código de inferencia de Supertonic (en uso) | Adaptado del ejemplo web de `supertone-inc/supertonic` | MIT | Sí | Aviso de copyright y de permiso de Supertone Inc. en los archivos adaptados (`frontend/src/core/audio/adapters/supertonic/`). |
| `@diffusionstudio/piper-wasm` 1.0.0 | Texto a fonemas de la voz opcional davefx, en su propio Worker | MIT (envoltorio y piper-phonemize) + **GPL-3.0-or-later** (espeak-ng) | Sí, cumpliendo la GPL | Solo se carga con davefx. Publicar la atribución, el texto de la GPL y el código fuente correspondiente de espeak-ng (riesgo R-14). |
| mediabunny 1.66.7 | Armado del MP4/M4B y metadatos | MPL-2.0 | Sí | Publicar el código fuente de los archivos de mediabunny modificados (hoy ninguno). |
| `@mediabunny/aac-encoder` 1.66.7 | AAC en WebAssembly cuando el navegador no tiene WebCodecs | MPL-2.0 (envoltorio) + LGPL-2.1-or-later (FFmpeg) | Sí, cumpliendo la LGPL | Se carga aparte y solo si hace falta. Atribución, texto de la LGPL y enlace al código fuente de FFmpeg (R-14). |
| `@mediabunny/mp3-encoder` 1.66.7 | MP3 por tema (HU-20) con LAME 3.100 en WebAssembly | MPL-2.0 (envoltorio) + LGPL-2.0 (LAME) | Sí, cumpliendo la LGPL | Se carga aparte y solo para MP3. Atribución («usa LAME»), texto de la LGPL y enlace al código fuente (R-14). |

## Modelos de voz

Decididos en [ADR-0018](adr/0018-voz-en-el-navegador.md). El navegador los descarga de Hugging Face en la revisión indicada y verifica su SHA-256. No se guardan en el repositorio. Cada modelo o voz nueva se registra aquí con su licencia antes de incorporarla.

| Voz | Archivos y revisión | Licencia | Uso comercial | Obligaciones |
|---|---|---|---|---|
| Supertonic 2 F3 y M3 int8 (por defecto) | `supertone-oss-archive/supertonic-2` en `7edbcd0bba8cd579100a353a9e0b2b49cad7c875`: `duration_predictor.onnx`, `text_encoder.onnx`, `tts.json`, `unicode_indexer.json` y los estilos `F3.json` y `M3.json`. `csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06` en `5dec5897b86e2b293790eedb5e1f561a3295651f`: `vector_estimator.int8.onnx` y `vocoder.int8.onnx` (el mismo modelo, cuantizado por sherpa-onnx) | BigScience OpenRAIL-M (2022-08-18) | Sí, con las restricciones de uso del anexo A | Avisar que la voz es generada por computador; incluir las restricciones del anexo A en los términos de uso; atribución a Supertone Inc. El código de inferencia se adapta del ejemplo web de Supertone (MIT). |
| Piper `es_ES-davefx-medium` (opcional, España) | `rhasspy/piper-voices` en `58a8b9408e89ae616f72cdef2df05ebce43aa58d`: `.onnx` y `.onnx.json` | CC0 (dataset OHF-Voice/voice-datasets y modelo base rdh) | Sí | Ninguna por la voz. Necesita espeak-ng (GPL-3.0-or-later), que se carga aparte y solo con esta voz; sus obligaciones están en la sección de librerías del motor de voz. |

Las versiones de las voces de Piper anteriores a noviembre de 2026 (etiqueta `v1.0.0` y sus copias) derivan de `lessac`, cuya licencia es solo de investigación: no se usan. Las voces probadas y descartadas (ald, sharvard, angelina, victor, epachuko, Supertonic F1 y M1) están en ADR-0018 y en `spikes/audio`.
