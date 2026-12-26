# ADR-0020: Importación de Word (DOCX)

- **Estado:** Aceptado
- **Fecha:** 2026-12-26
- **Decisor:** Sebastián

Enmienda la regla 2 de detección de [ADR-0013](0013-importacion-de-apuntes.md) (título sugerido), solo para Word, y agrega tipos de elementos omitidos.

## Contexto

HU-08 (RF-07) pide subir un Word y aprovechar sus títulos, con tres criterios:

1. Título 1 crea temas y Título 2 crea conceptos.
2. Las tablas y las imágenes se omiten y se informan.
3. Un `.docx` que no es un Word válido se rechaza sin errores del servidor.

Las fuerzas son:

- **02 §6** ya eligió Apache POI para leer DOCX, y **ADR-0013** dejó listo el lector por formato (`DocumentReader` y `DocumentReaderFactory`), los límites y `StructureDetector`. Agregar Word no debe tocar el servicio.
- **Los estilos de título dependen del idioma y del programa.** Word en español guarda el estilo «Título 1» con el id `Ttulo1` y el nombre integrado `heading 1`; Google Docs y LibreOffice usan sus propios ids; y un estilo propio puede heredar de Título 1.
- **Un Word trae cosas que no se escuchan:** tablas, imágenes, cuadros de texto, ecuaciones, notas al pie y la tabla de contenido automática, que repite todos los títulos.
- **R-09 (abuso):** un DOCX es un ZIP con XML. Los dos ataques típicos son la bomba ZIP y XXE (entidades externas).
- `GlobalExceptionHandler` convierte cualquier excepción no prevista en un 500, así que ninguna excepción de la librería puede salir del adaptador.

## Decisión

### Lectura

1. **Apache POI `poi-ooxml` 5.x** (Apache-2.0), con la API XWPF y, donde no alcanza, un recorrido del XML del párrafo con `XmlCursor`. La versión se fija en `libs.versions.toml` y en `gradle.lockfile`. Los registros de POI (log4j-api) llegan a Logback por el puente `log4j-to-slf4j` de Spring Boot.
2. **Solo `.docx`,** reconocido por la extensión (regla de ADR-0013). `.doc`, `.docm`, `.dotx`, `.odt` y `.rtf` responden 422 `unsupported-file-type`; el frontend da un mensaje propio para `.doc` y `.odt` («guárdalo como .docx»).
3. **Qué es un título.** Se usa el **nivel de esquema efectivo** del párrafo: `w:outlineLvl` directo o heredado por la cadena `basedOn` del estilo. Si no hay, cuenta el estilo integrado `heading N` (Word guarda ese nombre en inglés aunque la interfaz diga «Título 1»); también se acepta el nombre «Título N».
   - Nivel 1 → `HeadingBlock(1)`, un tema.
   - Nivel 2 → `HeadingBlock(2)`, un concepto.
   - Nivel 3 o más → `HeadingBlock(min(n, 6))`, que ADR-0013 ya trata como texto del concepto.
   - El resto de las reglas de ADR-0013 no cambia: texto antes del primer título → «Introducción», sin títulos → HU-09, títulos de más de 150 caracteres.
4. **Estilo «Título» (`Title`).** Su texto es el **título sugerido** del cuaderno y no se repite como párrafo. Con varios párrafos «Título», vale el primero. El estilo «Subtítulo» es un párrafo normal. `RawDocument` gana un `title` opcional que `SourceName` usa antes que el nombre del archivo. Es la enmienda a la regla 2 de ADR-0013, solo para Word.
5. **Texto.**
   - Se leen las corridas de texto, los hipervínculos (solo el texto), los campos (el resultado visible, no el código), las etiquetas inteligentes, los controles de contenido y los **cambios controlados insertados**.
   - Se descartan los borrados, el texto oculto (`w:vanish`), los comentarios, los encabezados y los pies de página. No se informan como omitidos: no son apuntes.
   - Tabulación → espacio; salto de línea (`w:br`, `w:cr`) → `\n`; los saltos de página y de sección se ignoran.
   - Luego se aplica `CleanText`, como en ADR-0013.
6. **Listas.** Los párrafos numerados o con viñeta seguidos forman **un bloque**, una línea por elemento, sin viñeta. Los numerados conservan «N.» cuando el formato del nivel es decimal, con contadores por `numId` y nivel y el inicio sobrescrito. Es la misma regla de Markdown (ADR-0013, regla 4).
7. **Omitidos y contados:**
   - tablas (`TABLE`);
   - imágenes, gráficos, SmartArt y formas (`IMAGE`);
   - cuadros de texto (`TEXT_BOX`, nuevo);
   - ecuaciones (`EQUATION`, nuevo);
   - notas al pie y al final (`FOOTNOTE`, nuevo; se cuentan sus referencias en el cuerpo);
   - la tabla de contenido automática (`TABLE_OF_CONTENTS`, nuevo): el bloque `w:sdt` de índice y los párrafos con estilo `TOC N`. Sin filtrarla, sus líneas repetirían todos los títulos dentro de «Introducción».

   **Las tablas se omiten**, como en Markdown: leída en voz alta, una tabla pierde el sentido de filas y columnas. La vista previa sugiere copiar al editor lo importante.

### Archivos inválidos y abuso

8. **Archivos inválidos (criterio 3).** No es ZIP, ZIP sin `word/document.xml`, ZIP truncado, XML mal formado o `.doc` renombrado → 422 `unreadable-file`. **Con contraseña** (OLE2 con `EncryptionInfo`) → 422 **`protected-file`**, un código nuevo, porque es un caso frecuente con un arreglo claro para el usuario. Ninguna excepción de POI sale del adaptador: «sin errores del servidor» quiere decir nunca 500.
9. **Abuso (R-09 y R-17).**
   - Límites de POI fijados al arrancar el adaptador (`ZipSecureFile`): proporción mínima de compresión del 1 %, entrada máxima de 50 MiB, a lo sumo 1 000 entradas y 1 000 000 de caracteres de texto.
   - El lector corta con `text-too-long` en cuanto el texto extraído pasa de 400 000 caracteres (`ImportLimits.requireReadableLength`).
   - POI usa analizadores XML sin entidades externas; una prueba lo demuestra con un `document.xml` con `DOCTYPE`.
   - Se mantienen el límite de 5 MiB, `client_max_body_size 6m` y `limit_req` de nginx.

### API

10. **Sin cambios de forma.** `POST /api/v1/imports` acepta `.docx` y `ImportPreviewResponse` no cambia: los tipos nuevos de omitidos son cadenas. Cambia la descripción de OpenAPI y se documenta `protected-file`. El frontend sabe que es un Word por la extensión del archivo elegido, así que no hace falta un campo `format`.

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| Lector propio con StAX | Menos dependencias y lectura en flujo, pero habría que resolver a mano la herencia de estilos, la numeración, el contenido alterno, el cifrado y el OOXML estricto: cientos de líneas con casos raros. |
| docx4j | Basado en JAXB y más pesado que POI para leer texto. |
| Leer el Word en el navegador con mammoth.js | Duplicaría la detección en TypeScript; ADR-0013 lo dejó como opción para HU-21. |
| Convertir con pandoc | Un proceso externo dentro del contenedor del backend. |
| Leer las tablas fila por fila («Columna: valor») | Se entiende poco en voz alta; se puede agregar después sin romper nada. |
| Usar el nombre del archivo aunque exista el estilo «Título» | El nombre del archivo suele ser «apuntes_final_v2», y el título quedaría como un concepto «Introducción» de una línea. |

## Consecuencias

**Positivas:**
- Word en español, Google Docs y LibreOffice dan los mismos temas y conceptos.
- La tabla de contenido no ensucia el cuaderno y el usuario sabe qué se omitió.
- Un Word inválido o con contraseña nunca da un 500.

**Negativas (costos aceptados):**
- Unos 20 MB más de dependencias en la imagen del backend.
- POI arma el documento en memoria; lo acotan los 5 MiB y los límites de `ZipSecureFile`.
- `.doc` no se admite.
- Las tablas no llegan al audio.

**Cómo se verifica:**
- `DocxDocumentReaderTests`: una prueba por regla, con documentos armados con POI.
- Tres documentos reales (Word, Google Docs y LibreOffice) en `ImportCorpusTests`.
- `ImportIntegrationTests`: 200 con un `.docx`, 422 con su `code` por cada archivo inválido y nunca 500.
- El E2E de la importación con un `.docx`.

**Resultado (cierre del Sprint 4, 26 de diciembre de 2026):** el responsable del producto importó sus documentos Word desde un iPhone, por el túnel de Cloudflare. Los temas, los conceptos y los elementos omitidos salieron como se esperaba.
