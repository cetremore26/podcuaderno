# ADR-0015: Edición de cuadernos y guardado automático

- **Estado:** Aceptado
- **Fecha:** 2026-12-14
- **Decisor:** Sebastián

Enmienda el ejemplo de 05 §5.4 (mover un concepto con un endpoint propio), que queda como ilustrativo.

## Contexto

El Sprint 3 entrega el editor. Las fuerzas son:

- **RF-10 y HU-11:** renombrar, eliminar, unir, dividir y reordenar temas y conceptos arrastrando, también en el celular; guardar automáticamente 1 segundo después de dejar de escribir y mostrar «Guardado»; si se pierde la conexión, los cambios quedan pendientes y se envían al volver.
- **RF-11 y HU-12:** un texto para audio opcional por concepto; la vista de lectura sigue mostrando el original.
- **RNF-04:** percentil 95 < 300 ms en las operaciones de cuadernos. **RNF-11:** cuaderno ≤ 200 000 caracteres, sin decir qué se cuenta cuando hay texto para audio.
- **CU-04:** el flujo alterno 4a (sin conexión) es parte del caso de uso.
- **05 §5.4** usa como ejemplo `MoveConceptService` y `PATCH …/concepts/{id}/position`, un endpoint por operación.
- **HU-16** regenerará solo los conceptos que cambiaron, así que los ids de los conceptos deben sobrevivir a los guardados. **HU-21** (invitado) editará sin servidor.
- La persistencia actual (`@OneToMany` con `orphanRemoval`) solo renombra el cuaderno; con esas colecciones, mover un concepto de tema lo borra (Hibernate lo trata como huérfano).

## Decisión

### API: instantánea con versión

1. `GET /api/v1/notebooks/{id}` devuelve además `version`. **`PUT /api/v1/notebooks/{id}`** recibe `{version, topics:[{id, title, concepts:[{id, title, text, spokenText}]}]}` y responde 200 `{id, title, updatedAt, version, characterCount}`. El título del cuaderno **no** va en el PUT: se cambia con `PATCH` desde la lista (HU-06), que ahora también incrementa la versión.
2. **Concurrencia optimista:** la columna `notebooks.version BIGINT` (V7). El servicio lee la raíz con `PESSIMISTIC_WRITE` (`findByIdForUpdate`), compara la versión en el dominio y la incrementa solo si el contenido cambió. Si la versión enviada no coincide y el contenido difiere, responde **409** `/errors/conflict` con `code=notebook-changed`.
3. **Idempotencia:** si el contenido enviado es idéntico al guardado (mismos ids, orden, títulos, textos y texto para audio), responde 200 con la versión actual **sin mirar la versión enviada** y sin tocar `updatedAt`. Un reintento exacto tras una respuesta perdida no da conflicto.
4. **Ids del cliente:** los temas y conceptos nuevos llevan un id generado por el navegador (`crypto.randomUUID()`, con respaldo en `crypto.getRandomValues`). El servidor exige ids únicos dentro del cuaderno (y que un mismo UUID no sea a la vez tema y concepto) y comprueba que los ids **nuevos** no existan en otro cuaderno (`containsAnyTopicOrConcept`); si falla, 422 `invalid-structure`. 05 §5.9 pide ids «generados por la aplicación»: el navegador también es la aplicación.

### Reglas del dominio (`Notebook.revise`)

1. Las posiciones son el índice en la lista, tanto en temas como en conceptos.
2. `NotebookLimits` valida ≤ 500 temas y ≤ 5 000 conceptos (`too-many-concepts`), y **Σ `text.length()` ≤ 200 000 y Σ (`spokenText ?? text`).length() ≤ 200 000** (`notebook-too-long`). Así se fija qué cuenta RNF-11: el texto que se ve y el que se escucha.
3. Ids repetidos → `invalid-structure`. Títulos de 1 a 150 caracteres sin espacios sobrantes → si no, `invalid-title`.
4. Contenido idéntico → no hay cambio (paso 3 de la API). Versión distinta con contenido distinto → `NotebookChangedException` (409). Si no, reemplaza los temas, `version++` y `updatedAt = now`.
5. `rename` incrementa la versión cuando el título cambia.

### Persistencia por diferencias

- Las entidades pasan a **claves foráneas explícitas** (`TopicJpaEntity.notebookId`, `ConceptJpaEntity.topicId`), **sin colecciones ni `orphanRemoval`**. La lectura son tres consultas: la raíz, los temas ordenados por posición y los conceptos de esos temas ordenados.
- Para guardar, `NotebookContentsSync` compara por id: `persist` para lo nuevo, *dirty checking* para lo que cambió (título, texto, posición o tema), `flush()` y, al final, borrados masivos de los conceptos y temas que ya no están (el borrado de un tema arrastra por `ON DELETE CASCADE` a sus conceptos restantes). La creación de un cuaderno (HU-06 y HU-07) usa la misma clase.

### Unir, dividir y mover

Son **transformaciones del modelo del frontend** (`features/editor/model/operations.ts`, funciones puras e inmutables con pruebas). El backend no las conoce: valida el resultado.

- **Unir con el siguiente** (mismo tema, adyacente): queda el id y el título del primero; `text = a.text + "\n\n" + b.text` (sin separador si uno está vacío); el texto para audio es nulo si ambos lo son y, si no, `(a.spoken ?? a.text) + "\n\n" + (b.spoken ?? b.text)`. Se elimina el segundo. Para unir conceptos no vecinos, primero se mueven.
- **Dividir aquí**, en el cursor (`0 < k < length`, sin partir un par sustituto): el original se queda con `text[0,k)` sin espacios al final y un concepto nuevo justo debajo recibe `text[k..]` sin espacios al inicio. El título propuesto son las **primeras 6 palabras** (la regla de HU-09) o «Concepto sin título». Si había texto para audio, se queda en el original y el diálogo lo avisa.
- **Agregar** temas y conceptos con los títulos «Tema sin título» y «Concepto sin título» (los de ADR-0013), que HU-11 no menciona pero sin los que un cuaderno vacío (HU-06) no sirve.
- **Eliminar** un tema siempre se confirma; un concepto se confirma si tiene texto o texto para audio.

### Guardado automático (`AutosaveQueue`)

- Espera **1 s** después del último cambio de texto (como máximo **10 s** mientras se escribe) y guarda **al instante** tras un cambio de estructura (mover, unir, dividir, agregar o eliminar).
- **Un solo PUT en vuelo**; los cambios que llegan mientras tanto se fusionan en el siguiente envío.
- Los fallos de red (`TypeError`, `AbortSignal.timeout` de 15 s), los 5xx y el 429 se reintentan a los 2, 5, 10 y 30 s, y también con el evento `online`.
- El **409** provoca un GET: si el servidor ya tiene lo último enviado o lo local, se **rebasa** en silencio (el caso de una respuesta perdida); si no, aparece el **diálogo de conflicto** («Conservar mis cambios» o «Usar la otra versión»).
- El 404 significa que el cuaderno se eliminó; el 401 conserva el borrador (se reanuda al volver a entrar); el 422 se muestra y no se reintenta hasta el siguiente cambio. Una instantánea inválida no se envía.

### Borradores en el dispositivo (`DraftStore`)

- La última instantánea no confirmada se guarda en `localStorage` con la clave `podcuaderno:draft:{sub}:{notebookId}` y el valor `{baseVersion, topics, savedAt}`, detrás de la interfaz `DraftStore` de `core/storage`. `sub` se lee del JWT sin verificarlo: solo separa usuarios en un equipo compartido.
- Se escribe en cada ciclo de guardado y en `pagehide` o `visibilitychange=hidden`, y se borra al confirmarse, al cerrar sesión (con aviso si hay pendientes) y al eliminar la cuenta.
- Al abrir el cuaderno: si hay borrador y `server.version == baseVersion`, se aplica y se envía; si el servidor avanzó y su contenido difiere, diálogo de conflicto; si es igual, se descarta.
- ADR-0011 prohíbe guardar el **token** en `localStorage`, no los borradores. Los borradores quedan en el dispositivo del propio usuario y no llegan al responsable del tratamiento.

### Estados en pantalla

Una barra fija bajo la cabecera muestra «Guardando…», «Guardado», «Sin conexión: tus cambios se guardarán al volver», «No pudimos guardar. Reintentando…», «Corrige el error marcado para guardar» y «Este cuaderno ya no existe». Solo se anuncian por `role="status"` los cambios de conexión, los errores y el «Guardado» después de reconectar, no cada ciclo (RNF-07).

### Límites en tres niveles

1. **Frontend:** `model/validation.ts` y `limits.ts`, con el contador «12.345 de 200.000 caracteres»; deshabilita «Agregar» en el tope y no envía una instantánea inválida.
2. **Formato** (Bean Validation): `@Size` por lista y por campo (`text` y `spokenText` ≤ 200 000).
3. **Dominio:** `NotebookLimits`, con 422 `notebook-too-long`, `too-many-concepts`, `invalid-title` e `invalid-structure`.

Las constantes se repiten a propósito (`NotebookLimits`, `ImportLimits` y los `limits.ts` del frontend) y cada copia lo dice.

### Texto para audio (HU-12)

- Columna `concepts.spoken_text TEXT NULL` (V8). En el dominio, `SpokenText` es un objeto nulo (`SpokenText.NONE`): un texto en blanco se convierte en `NONE`. `Concept.textToListen()` devuelve el texto para audio si existe y, si no, el texto.
- En la API, `spokenText: string | null`. `characterCount` pasa a ser **lo que se escucha**.
- La vista previa de la importación sigue mostrando solo el original. «El audio usa ese texto» se verifica con `textToListen()` y la API; con audio real, en HU-16.

### Errores

`shared.domain.exception.ConflictException` (abstracta, con `code`) se traduce a **409** `/errors/conflict`. `notebooks` la extiende con `NotebookChangedException` (`notebook-changed`). CORS agrega `PUT`.

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| Endpoints granulares (`PATCH` por concepto o tema, `POST …/merge`, `…/split`, `PATCH …/position`, como en 05 §5.4) | La cola sin conexión sería una bitácora de operaciones que referencia entidades creadas sin conexión. Unir y dividir no son idempotentes (repetir «unir» une otro concepto), así que harían falta claves de idempotencia en el servidor. La lógica quedaría escrita dos veces (TypeScript y Java). |
| Lote de operaciones con versión (`POST …/changes`) | Todo lo anterior más un intérprete de operaciones; se parece a *event sourcing*, que 05 §12 descarta. |
| Granular solo para el texto, y la estructura exige conexión | Incumple HU-11, criterio 3: mover, unir o dividir sin conexión quedaría bloqueado. |
| `If-Match` y `ETag` en lugar de `version` en el cuerpo | Obliga a exponer cabeceras en CORS y no viaja en la instantánea que se guarda en el borrador. El 409 con `code` encaja con el resto de Problem Details. |
| Borradores en IndexedDB | Obligaría a una dependencia o a un envoltorio propio y a `fake-indexeddb` en las pruebas. Una instantánea de 200 000 caracteres (~250 000 en JSON) cabe en el cupo de ~5 MB de `localStorage`. |
| Pendientes solo en memoria | Recargar o que el celular cierre la pestaña sin conexión pierde los cambios (incumple el criterio 3). |
| Unir y dividir en el servidor | El servidor no distingue una unión de una edición manual; repetirlas en Java no protege nada y no funcionaría sin conexión. |
| `@Version` de JPA | No se incrementa cuando solo cambian los hijos. |

## Consecuencias

**Positivas:**
- El cliente es simple: lo pendiente es solo «la última instantánea y su versión base».
- Los reintentos exactos son idempotentes y se detectan conflictos entre pestañas y dispositivos.
- Unir, dividir y mover tienen una sola implementación, que sirve también al invitado (HU-21).
- Los ids estables mantienen el foco y los paneles abiertos tras guardar, y HU-16 sabrá qué conceptos cambiaron.

**Negativas (costos aceptados):**
- Cada guardado envía el cuaderno entero: unos 25 KB en un cuaderno típico y hasta ~400 KB en el peor caso. El servidor compara hasta 5 000 conceptos.
- Ante un conflicto no hay fusión automática: el último en guardar gana solo si el usuario lo elige.
- Los cambios sin enviar quedan en `localStorage` de ese navegador hasta confirmarse. En un equipo compartido, si no se cierra sesión, otra persona podría leerlos con las herramientas del navegador.
- Dos pestañas del mismo navegador sobre el mismo cuaderno comparten la clave del borrador; el servidor igual detecta el conflicto.

**Cómo se verifica:** `NotebookRevisionTests`, `NotebookPersistenceIntegrationTests`, `NotebookRevisionIntegrationTests`, `operations.test.ts`, `autosave.test.ts` y el E2E del editor.
