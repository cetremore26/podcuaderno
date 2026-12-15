# Corpus del spike de audio

`cuaderno-20000.md` es el cuaderno fijo con el que se mide la voz (HU-14) y se arma el audiolibro (HU-15).

- **Texto original**, escrito para Podcuaderno. No copia Wikipedia, libros ni apuntes de terceros.
- **Formato que importa la app:** `#` es un tema y `##` un concepto; el texto del concepto va debajo.
- **10 temas × 6 conceptos**, cada concepto de 250 a 450 caracteres.
- **Regla de conteo (igual que la app, ADR-0013):** la suma de `String.length` (unidades UTF-16) de los textos de los conceptos, después de NFC, con saltos LF, sin espacios al borde de las líneas y con a lo sumo una línea en blanco seguida, es **exactamente 20 000**. Los títulos no cuentan, pero se sintetizan y se informan aparte. Lo comprueba `src/corpus/corpus.test.ts`.
- **Casos difíciles a propósito:** siglas (ADN, PIB, SQL, HTTP, ONU, IVA), números y fechas (1810, «20 de julio», 2.500.000, 3,5 %, 0,05), abreviaturas (p. ej., etc., Dr., km/h, °C), fórmulas sencillas (PV = nRT, 2 H2 + O2 → 2 H2O), signos ¿? y ¡!, comillas, paréntesis, una lista, términos en inglés (*software*, *machine learning*), ñ y tildes.
- **Subconjunto de HU-15:** los 10 primeros conceptos (los 6 del primer tema y los 4 primeros del segundo). Con los títulos de los 2 temas, el audiolibro tiene 12 capítulos.

Si se edita el texto, la prueba obliga a volver a cuadrar los 20 000 caracteres.
