# ADR-0018: Voz gratuita en el navegador

- **Estado:** Aceptado
- **Fecha:** 2026-12-26
- **Decisor:** Sebastián

Cierra el spike HU-14 (`spikes/audio`). Concreta el contenedor «Motor de audio» de 05 §3 y el puerto `VoiceEngine` de 05 §6.3.

## Contexto

OE-2 pide que la voz gratuita se genere en el navegador, sin costo de servidor (RNF-03), y que un cuaderno de 20 000 caracteres tarde menos de 10 minutos en un celular de gama media. RNF-14 exige que cada modelo de voz tenga una licencia compatible con uso comercial. HU-14 pedía:

- probar al menos dos modelos en un computador, un iPhone y un Android de gama media;
- medir los 20 000 caracteres;
- evaluar la calidad con 3 personas;
- verificar la licencia de cada modelo.

El spike es una página aparte (`spikes/audio`, publicada en Cloudflare Pages con COOP y COEP). Cada voz se descarga de Hugging Face en una revisión fija, se verifica su SHA-256 y se guarda en Cache Storage. Mide la descarga, el primer audio y el corpus fijo de 20 000 caracteres (`spikes/audio/corpus`), y tiene una escucha a ciegas (MOS ACR de 1 a 5).

**Motores probados**, los dos sobre ONNX Runtime Web 1.31.1 (WebAssembly) en Web Workers:

- **Piper**, voces de `rhasspy/piper-voices` en la revisión `58a8b94`: ald (México), davefx y sharvard F y M (España). Además, tres voces de la comunidad afinadas desde davefx con grabaciones de LibriVox: angelina, victor y epachuko. Piper convierte el texto en fonemas con espeak-ng compilado a WebAssembly (`@diffusionstudio/piper-wasm` 1.0.0). Los fonemas del navegador coinciden con los de `piper-tts` en 277 de 281 oraciones del corpus, con las voces `es` y `es-419`.
- **Supertonic 2** (Supertone Inc.), revisión `7edbcd0` de `supertone-oss-archive/supertonic-2`: cuatro grafos ONNX con los estilos F1, M1, F3 y M3. Lee caracteres, no fonemas, así que el spike normaliza el texto antes de sintetizar: números, decimales, porcentajes, unidades, abreviaturas, siglas y números romanos. Se probó también la versión int8 de sherpa-onnx (`csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06`, revisión `5dec589`): solo el estimador vectorial y el vocoder están cuantizados, y la descarga baja de 263 MB a unos 96 MB.

**Acento:** se midió con pares mínimos como «sumo/zumo» y «cena/sena».
- Supertonic F3 y M3 sesean siempre, es decir, suenan latinos.
- F1 y M1 a veces pronuncian la «z» y la «c» como en España.

### Resultados

**Rendimiento con los 20 000 caracteres** (meta: menos de 10 min). Todas las pruebas terminaron.

| Voz | Dispositivo | Hilos | RTF | Minutos | Primer audio | Descarga |
|---|---|---|---|---|---|---|
| Supertonic 2 F3 int8 | iPhone 15 Pro (Safari, aislado) | 4 | 0,198 | **6,03** | 6,97 s | 91,8 MB |
| Supertonic 2 M3 int8 | iPhone 15 Pro | 4 | 0,212 | **5,64** | 6,85 s | +0,4 MB (comparte los modelos con F3) |
| Piper davefx | iPhone 15 Pro | 4 | 0,085 | **1,94** | 3,99 s | 60,3 MB |
| Supertonic 2 F3 int8 | PC (Ryzen 5 7535HS, Chrome) | 4 | 0,119 | 3,63 | — | — |
| Supertonic 2 F1 (fp32) | PC | 4 / 1 | 0,144 / 0,473 | 4,21 / 13,86 | — | 263 MB |
| Piper davefx | PC | 4 / 1 | 0,102 / 0,267 | 2,33 / 6,11 | — | — |

**Escucha a ciegas** en el iPhone (1 evaluador, 1 sesión, 7 voces × 5 fragmentos):

| Voz | MOS | ¿Entendiste todo? | ¿Estudiarías 20 min? |
|---|---|---|---|
| Supertonic 2 F3 int8 | 4,6 | 5 «sí» de 5 | Sí |
| Supertonic 2 M3 int8 | 4,6 | 4 «sí» y 1 «casi todo» | Sí |
| Piper davefx | 4,6 | 5 «sí» | Sí |
| Piper victor | 4,2 | 4 «sí» | Sí |
| Piper epachuko | 3,6 | 3 «sí» | No |
| Piper ald | 3,0 | 2 «sí» | No |
| Piper angelina | 2,6 | 3 «sí» y 1 «no» | No |

En el PC, la transcripción automática de la muestra (Whisper large-v3) confirma que davefx, F3 y M3 leen bien «20 de julio de 1810» y «Fernando VII» (este último después de normalizar los números romanos). La mala calidad de ald viene del modelo: los fonemas y la duración coinciden con `piper-tts`.

**Licencias:**
- **Supertonic 2:** BigScience OpenRAIL-M. Permite el uso comercial con las restricciones del anexo A; entre ellas, no publicar el audio sin aclarar que lo generó una máquina. La versión int8 es el mismo modelo cuantizado y tiene las mismas condiciones.
- **davefx:** CC0 (datos y modelo base rdh).
- **espeak-ng,** que solo hace falta para Piper: GPL-3.0-or-later.

## Decisión

1. **Voces por defecto: Supertonic 2 F3 (femenina) y M3 (masculina) en int8.**
   - Archivos: los grafos `duration_predictor` y `text_encoder`, `tts.json`, `unicode_indexer.json` y los estilos F3 y M3 de `supertone-oss-archive/supertonic-2@7edbcd0`, más `vector_estimator.int8.onnx` y `vocoder.int8.onnx` de `csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06@5dec589`.
   - Parámetros: 8 pasos y velocidad 1,05.
   - El texto se normaliza antes de sintetizar, como en el spike. La normalización pasa a `frontend/src/core/audio` con HU-16.
2. **Voz opcional: Piper `es_ES-davefx-medium` (España, CC0), revisión `58a8b94`.**
   - Su fonetizador, espeak-ng (GPL-3.0-or-later), es un archivo aparte que corre en su propio Web Worker y se descarga y carga **solo si el usuario elige esa voz**.
   - El código de la aplicación no lo importa ni lo empaqueta: se comunica con él por mensajes.
3. **Ejecución.**
   - ONNX Runtime Web en WebAssembly, en un Web Worker por motor.
   - Hasta 4 hilos cuando la página está aislada (`crossOriginIsolated`). Por eso el hosting de la v1.0 debe servir COOP y COEP (ADR de hosting, Sprint 7).
   - Sin WebGPU por ahora: el ONNX Runtime con WebGPU pesa más de 25 MiB, el límite de un archivo en Cloudflare Pages.
4. **Modelos.**
   - Se descargan al elegir la voz, en una revisión fija (nunca `main`) y con el SHA-256 verificado antes de guardarlos en Cache Storage.
   - La CSP solo permite conectarse al propio sitio y a Hugging Face.
5. **Una sola voz cargada a la vez.** El motor se libera (`dispose` y `terminate` del Worker) antes de cargar otra. En Safari, preparar las muestras de 7 voces en una misma página terminó en «RangeError: Out of memory».
6. **Aviso de voz sintética** (OpenRAIL-M, anexo A):
   - la interfaz y los metadatos del audiolibro dicen que la voz la generó una computadora;
   - los términos de uso de Podcuaderno incluyen las restricciones de uso del anexo A, como exige la licencia a quien distribuye el modelo.

### Pendientes antes de la v0.2.0

- **Licencia del proyecto:** hoy el repositorio no tiene archivo `LICENSE`. RNF-14 pide definirla en un ADR, considerando el plan de pago; este ADR no la elige.
- **espeak-ng:** al ofrecer davefx se distribuye espeak-ng. Hay que publicar su atribución, su licencia y el código fuente correspondiente de la compilación usada (`piper-wasm` 1.0.0). Se registra como riesgo R-14 en el documento 04.
- **Términos de uso con el anexo A** de OpenRAIL-M (decisión 6).
- **Medir en gama media y en Android** (R-01): el iPhone 15 Pro es gama alta.
- **Normalización del español** (HU-16), con las palabras que sonaron mal en la escucha:
  - «Git» y «deadline» (anglicismos), en casi todas las voces;
  - «Lucía»;
  - «1969» y «4,2 %» (F3);
  - «rojizo» (M3).
  - El diccionario de pronunciación (HU-13) cubre el resto.

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| Solo Supertonic (opción B) | No queda ninguna voz de España para quien la prefiera, y davefx obtuvo el mismo MOS (4,6) y es tres veces más rápida. |
| Supertonic F1 y M1 | Mezclan acentos: a veces pronuncian la «z» y la «c» como en España. |
| Supertonic 2 en fp32 | 263 MB de descarga contra unos 92 MB del int8, sin diferencia audible en la muestra. |
| Supertonic 3 (31 idiomas, también OpenRAIL) | Unos 415 MB en fp32 y 145 MB en int8; su estimador vectorial duplica el de la versión 2. Se reconsidera si la 2 no alcanza. |
| Piper victor | MOS 4,2 y procedencia declarada por una cuenta personal reciente, sin código de entrenamiento. |
| Piper epachuko, ald y angelina | Calidad baja: MOS de 3,6, 3,0 y 2,6, y el evaluador no estudiaría 20 minutos con ellas. |
| Piper sharvard | De España, como davefx, pero con atribución obligatoria (CC BY 3.0 y 4.0) y peor valorada que davefx en la escucha abierta. |
| Kokoro, MeloTTS, MMS, XTTS y F5-TTS | Acento de España, licencias no comerciales o datos de entrenamiento de origen dudoso. |
| ONNX Runtime con WebGPU | Un archivo de más de 25 MiB que Cloudflare Pages no sirve; WebAssembly ya cumple la meta en el iPhone. |
| Voz gratuita en el servidor | Contradice RNF-03 y OE-2. Queda como contingencia de R-01. |

## Consecuencias

**Positivas:**
- Voces latinas con MOS 4,6, que cumplen la meta en el iPhone (6 min para 20 000 caracteres) sin costo de servidor.
- La voz de España no obliga a cargar código GPL a quien no la usa.
- El puerto `VoiceEngine` admite los dos motores sin cambios en `GenerateAudiobook`.

**Negativas (costos aceptados):**
- La primera generación descarga unos 92 MB (o 60 MB con davefx).
- El primer audio tarda unos 7 s en el iPhone con Supertonic.
- La normalización del español es nuestra y crece con cada caso.
- Los modelos viven en repositorios de terceros: el de Supertone está archivado y el int8 lo publica la cuenta personal del autor de sherpa-onnx.
- La evaluación tuvo 1 evaluador en lugar de 3 y no se midió en gama media ni en Android: el resultado orienta, pero no generaliza.

**Cómo se verifica:**
- Las pruebas del spike: catálogo con revisión fija y SHA-256, normalización y fonemas.
- En HU-16, las mismas mediciones de 20 000 caracteres con el código promovido a `frontend/`.
- Antes de la v0.2.0, una medición en un celular de gama media.
