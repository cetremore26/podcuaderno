# Corpus del spike de audio

`cuaderno-20000.md` es el cuaderno fijo con el que se mide la voz (HU-14) y se arma el audiolibro (HU-15).

- **Texto original**, escrito para Podcuaderno. No copia Wikipedia, libros ni apuntes de terceros.
- **Formato que importa la app:** `#` es un tema y `##` un concepto; el texto del concepto va debajo.
- **10 temas × 6 conceptos**, cada concepto de 250 a 450 caracteres.
- **Regla de conteo (igual que la app, ADR-0013):** la suma de `String.length` (unidades UTF-16) de los textos de los conceptos, después de NFC, con saltos LF, sin espacios al borde de las líneas y con a lo sumo una línea en blanco seguida, es **exactamente 20 000**. Los títulos no cuentan, pero se sintetizan y se informan aparte. Lo comprueba `src/corpus/corpus.test.ts`.
- **Casos difíciles a propósito:** siglas (ADN, PIB, SQL, HTTP, ONU, IVA), números y fechas (1810, «20 de julio», 2.500.000, 3,5 %, 0,05), abreviaturas (p. ej., etc., Dr., km/h, °C), fórmulas sencillas (PV = nRT, 2 H2 + O2 → 2 H2O), signos ¿? y ¡!, comillas, paréntesis, una lista, términos en inglés (*software*, *machine learning*), ñ y tildes.
- **Subconjunto de HU-15:** los 10 primeros conceptos (los 6 del primer tema y los 4 primeros del segundo). Con los títulos de los 2 temas, el audiolibro tiene 12 capítulos.

Si se edita el texto, la prueba obliga a volver a cuadrar los 20 000 caracteres.

`muestras-mos.md` tiene los 5 fragmentos fijos de la escucha a ciegas (plan §5.4), también originales: prosa simple, siglas y números, una pregunta y una exclamación, palabras en inglés y una definición larga. Cada uno dura de 15 a 25 s con las voces de Piper.

## Fonemas de referencia (`phoneme-fixtures.json`)

El fonetizador del navegador (`piper_phonemize` de `@diffusionstudio/piper-wasm` 1.0.0) trae un espeak-ng más viejo que el de `piper-tts`, con el que se entrenaron las voces (Piper 1.5 o superior). Se comparó una vez, el 2026-12-15, contra `piper-tts` 1.9.1 en Docker (`python:3.12-slim`, `EspeakPhonemizer` + `phonemes_to_ids`, con el `phoneme_id_map` y los `vowel_clusters` de las voces en la revisión `58a8b94`):

- **20 frases del corpus** (este archivo, que usa `src/engines/piper/phonemes.test.ts`): los ids coinciden en las 20.
- **El corpus completo** (130 textos: títulos y conceptos, 281 oraciones), con las voces `es` y `es-419`: coinciden 277 oraciones. Las 4 restantes difieren en un solo símbolo: dos veces el acento de «reglas» (secundario en `piper-tts`, primario en el navegador) y dos veces la semivocal `ʲ` de «y» antes de una comilla («y «El Aleph»»).

Las dos diferencias sistemáticas se corrigen en `phonemes.ts`: el navegador devuelve todas las oraciones juntas (se separan en cada `.`, `?` o `!` que no va seguido de espacio) y no escribe la `ʲ` que el espeak-ng nuevo pone después de una `i` seguida de vocal («tenía» → `tenˈiʲa`). Con eso, además, la duración de la muestra de `es_MX-ald-medium` en el navegador (28,4 s) coincide con la de `piper-tts` en Python (28,35 s) para el mismo texto.
