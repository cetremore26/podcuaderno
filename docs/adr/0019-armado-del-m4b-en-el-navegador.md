# ADR-0019: Armado del M4B en el navegador

- **Estado:** Aceptado
- **Fecha:** 2026-12-26
- **Decisor:** Sebastián

Cierra el spike HU-15 (`spikes/audio`) y, con ADR-0018, la Fase 5 de los spikes. Concreta el puerto `AudiobookAssembler` de 05 §6.3.

## Contexto

OE-3 y RF-16 piden un audiolibro M4B con un marcador por tema y por concepto que abra en BookPlayer y Apple Books, armado en el navegador sin subir el audio al servidor (RNF-03). R-08 temía que Safari en el iPhone no aguantara la memoria o las descargas. Su contingencia era ofrecer MP3 por tema.

HU-15 pedía:
- un M4B de 10 conceptos con marcadores que abriera en BookPlayer y Apple Books;
- medir la memoria con 60 minutos de audio en un iPhone.

**Qué se armó en el spike** (todo en un Web Worker):
- **Audio:** AAC mono de 22 050 Hz y 64 kbps.
  - Sale de WebCodecs (`AudioEncoder`) cuando el navegador lo tiene, como Safari y Chrome.
  - Si no lo tiene, sale del codificador AAC de FFmpeg en WebAssembly (`@mediabunny/aac-encoder`).
  - En Safari hubo que escribir a mano el AudioSpecificConfig y anteponer 1024 muestras de silencio, por los errores 302253 y 328491 de WebKit.
- **Contenedor:** mediabunny 1.66.7 escribe el MP4 por partes en OPFS (Origin Private File System), con el `moov` al final, sin tener el archivo entero en memoria.
- **Capítulos:** se agregan al archivo terminado, en los dos formatos que leen los reproductores: pista de texto QuickTime (`tref/chap`) y lista Nero (`udta/chpl`). Las cajas siguen el modelo de `ffmpeg -f ipod`, y el audio no se reescribe.
- **Metadatos:** título, autor, álbum, género «Audiobook», `stik` de audiolibro y una portada PNG de 600 × 600 px dibujada en `OffscreenCanvas`.
- **Entrega:** «Guardar o compartir» usa la hoja de compartir del sistema (Web Share API con archivos) o una descarga.
- **Contingencia de R-08:** MP3 por tema, uno por tema, a 64 kbps mono, con LAME en WebAssembly (`@mediabunny/mp3-encoder`) y etiquetas ID3 (título, pista y álbum).

### Resultados (iPhone 15 Pro, Safari, página aislada)

| Prueba | Resultado |
|---|---|
| M4B de 10 conceptos (12 capítulos) con capítulos QuickTime y Nero | En **BookPlayer** se ven los capítulos, las tildes y la portada. La hoja de compartir **no ofrece «Libros»** (Apple Books). |
| Memoria: 60 min de habla sintética (120 capítulos) | Terminó: 16,2 MB en 7,9 s (webcodecs-aac, 22 050 Hz y 64 kbps). |
| Memoria: 90 min | Terminó: 24,3 MB en 11,5 s. |
| MP3 por tema, 60 min | 10 archivos, 27,5 MB en 10,9 s, con LAME en WebAssembly (después del arreglo de #108). |

**Hallazgos:**

- **Dos copias de mediabunny.** El fragmento de LAME que se carga bajo demanda importaba mediabunny desde el archivo de entrada del Worker. En Safari eso dejó dos copias de la librería: LAME se registraba en una y la otra no tenía codificador MP3 («This specific encoder configuration … is not supported»). Se corrigió dejando mediabunny en un fragmento propio del build (#108). El botón «Diagnóstico MP3» muestra cada paso.
- **Violaciones de la CSP `style-src-attr`.** El diagnóstico mostró atributos `style` en línea que la CSP bloquea, así que esos estilos no se aplican.
- **OPFS acumulado.** Tras todas las pruebas, la página ocupaba unos 580 MB en OPFS: los temporales no se borran solos.

## Decisión

1. **El audiolibro se arma en el navegador**, en un Web Worker, con mediabunny:
   - AAC mono de 22 050 Hz y 64 kbps (unos 16 MB por hora): WebCodecs primero, y el codificador WebAssembly solo si el navegador no tiene `AudioEncoder`;
   - escritura por partes en OPFS con el `moov` al final;
   - capítulos QuickTime y Nero agregados al final, con el código de cajas del spike, que pasa a `frontend/src/core/audio` con pruebas en HU-19.
2. **mediabunny va en un solo fragmento del build.** Los codificadores que se cargan bajo demanda (AAC y LAME) importan ese fragmento, nunca la entrada del Worker. Una prueba del build lo comprueba al promover el código.
3. **En el iPhone se recomienda BookPlayer.** La pantalla de descarga lo dice y explica cómo abrir el archivo desde «Archivos». Apple Books queda como reproductor a confirmar (pendiente abajo).
4. **El MP3 por tema queda como alternativa** para quien no tenga un reproductor de M4B (RF-17, HU-20), con LAME en WebAssembly. No hace falta como contingencia de memoria: el M4B de 90 minutos terminó con 24 MB.
5. **Los temporales se borran:** el archivo de OPFS se elimina después de guardarlo o compartirlo, y la página muestra cuánto espacio ocupa.

### Pendientes del producto

- **Apple Books:** confirmar si el M4B abre con sus marcadores (por ejemplo, desde «Archivos» o en un Mac) antes de la v0.2.0. Si no abre, OE-3 y RNF-05 se ajustan a «BookPlayer y Apple Books en Mac» con un cambio registrado (04 §6).
- **CSP sin estilos en línea:** el frontend no debe usar atributos `style`. Una CSP con `style-src 'self'`, como la del spike, los bloquea; las páginas del spike que los usan se ven sin esos estilos.
- **Medición de memoria en gama media y en Android** (R-08 y R-15).

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| Armar en el servidor (FFmpeg) | Hay que subir el audio: contradice RNF-03 y el límite de 10 USD al mes. |
| FFmpeg completo en WebAssembly (`ffmpeg.wasm`) | Unos 30 MB de descarga y todo el archivo en memoria; mediabunny escribe por partes y pesa unos 200 kB. |
| Solo capítulos Nero o solo QuickTime | Cada reproductor lee uno distinto; los dos juntos cuestan unos pocos kB. |
| MP3 por tema como formato principal en el iPhone | No hizo falta: el M4B de 90 minutos terminó, y el MP3 no tiene marcadores por concepto. |
| Escribir el archivo en memoria y descargarlo al final | Con 60 o más minutos aumenta el riesgo de memoria en Safari; OPFS lo evita. |

## Consecuencias

**Positivas:**
- Un audiolibro de 60 minutos se arma en unos 8 s en el iPhone, sin servidor y sin error de memoria.
- BookPlayer muestra los capítulos, las tildes y la portada.
- R-08 baja de exposición.

**Negativas (costos aceptados):**
- El código de cajas ISO BMFF es nuestro y hay que mantenerlo.
- Los codificadores WebAssembly incluyen FFmpeg y LAME (LGPL), con obligaciones de atribución y de código fuente (R-14).
- Apple Books en el iPhone no está confirmado.
- OPFS crece si la aplicación no limpia.

**Cómo se verifica:**
- Las pruebas del spike: AAC, cajas MP4, capítulos, MP3 y diagnóstico.
- En HU-19, las mismas pruebas con el código promovido.
- Antes de la v0.2.0, una prueba manual en BookPlayer (y en Apple Books si se confirma) con un cuaderno real de 60 minutos.
