# ADR-0016: Arrastrar y soltar accesible

- **Estado:** Aceptado
- **Fecha:** 2026-12-14
- **Decisor:** Sebastián

Complementa ADR-0015 (edición de cuadernos).

## Contexto

RF-10 y HU-11 piden reordenar temas y conceptos **arrastrando, también en el celular**. RNF-07 exige WCAG 2.1 AA (manejo con teclado y lector de pantalla) y RNF-05, que funcione en iOS Safari y Android Chrome. El frontend usa React 19 en StrictMode. No hay ninguna librería de arrastre instalada y RNF-14 exige licencias compatibles con uso comercial.

Opciones consultadas en el registro de npm el 14 de diciembre de 2026:

| Opción | Licencia | Mantenimiento | React 19 | Táctil / teclado / lector |
|---|---|---|---|---|
| **`@dnd-kit/core` 6.3.1 + `@dnd-kit/sortable` 10.0.0 + `@dnd-kit/utilities` 3.2.2** | MIT | Estable; última publicación el 5 de diciembre de 2024; ~47,8 M descargas por semana. El autor trabaja en la versión nueva, así que esta rama está en mantenimiento | `peerDependencies: react >=16.8` | Sí / sí (`KeyboardSensor`) / sí (anuncios configurables) |
| `@dnd-kit/react` 0.5.4 (la reescritura) | MIT; usa `@preact/signals-core` (MIT) | Muy activa (0.5.4 del 12 de diciembre de 2026; ya hay 0.6.0-beta) | `^18 \|\| ^19` | Sí / sí / sí |
| `@hello-pangea/dnd` 18.0.1 | Apache-2.0 | Última publicación en febrero de 2025 | `^18 \|\| ^19` | Sí / sí / excelente |
| `@atlaskit/pragmatic-drag-and-drop` 4.0.1 | Apache-2.0 | Activa | Sin dependencia de React | Usa el arrastre nativo de HTML5: el táctil depende del navegador y no hay arrastre con teclado |
| HTML5 nativo | — | — | — | Sin teclado; en el celular, desigual |

## Decisión

1. **dnd-kit 6.3.1** (`@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0 y `@dnd-kit/utilities` 3.2.2), con versiones exactas. Un `DndContext` con un `SortableContext` para los temas y uno por tema para los conceptos, que se pueden mover entre temas. La decisión de qué operación aplicar al soltar vive en `features/editor/model/dropToMove.ts` (puro y probado); el pegamento con dnd-kit es mínimo (`SortableOutline` y `DragHandle`).
2. **Manija:** un botón ⠿ con nombre accesible («Mover «Tablas»») y `touch-action: none`. Solo la manija inicia el arrastre (`PointerSensor` con `activationConstraint {delay: 200, tolerance: 8}`), así el resto de la tarjeta desplaza la página en el celular.
3. **Teclado y lector de pantalla:** `KeyboardSensor` con `sortableKeyboardCoordinates`. Las instrucciones y los anuncios están en español (`model/announcements.ts`): «Tomaste «Tablas».», ««Tablas» está en la posición 2 de 3 en «Modelo relacional».», «Soltaste «Tablas» en «Normalización», posición 1.» y «Cancelaste el movimiento.».
4. **Alternativa obligatoria a arrastrar:** en las acciones de cada tema y concepto hay botones **Subir**, **Bajar** y **Mover a otro tema** (un `<select>`; el concepto queda al final del tema elegido). Cubren a quien no puede arrastrar (WCAG 2.2 SC 2.5.7, buena práctica aunque el objetivo sea 2.1 AA), son lo que prueban los componentes (jsdom no calcula posiciones) y son la vía estable del E2E.
5. **Respaldo:** si el arrastre **entre temas** resulta inestable con React 19 en StrictMode, se limita a arrastrar dentro de un tema y el cambio de tema queda en «Mover a otro tema». No cambia el comportamiento aceptado y se anota en el PR.
6. Al soltar, el editor guarda al instante (ADR-0015).

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| `@dnd-kit/react` 0.x | Es 0.x: la API cambia entre versiones menores. Se reevalúa cuando llegue a 1.0. |
| `@hello-pangea/dnd` | Arrastra `redux` y `react-redux` (más peso) y es menos flexible. |
| `@atlaskit/pragmatic-drag-and-drop` o HTML5 nativo | No cumplen «también en el celular» de forma fiable y no tienen arrastre con teclado. |
| Solo botones Subir y Bajar | Incumple RF-10 («arrastrando»). |

## Consecuencias

**Positivas:** arrastre con puntero, táctil y teclado, con anuncios en español; una alternativa con botones que siempre funciona; la lógica del movimiento es pura y se prueba sin el navegador.

**Negativas (costos aceptados):**
- dnd-kit 6.x está en mantenimiento; la migración a `@dnd-kit/react` se reevalúa cuando llegue a 1.0.
- El arrastre táctil real solo se prueba a mano en teléfonos antes de cada versión (RNF-05).

**Cómo se verifica:** `dropToMove.test.ts`, `announcements.test.ts`, las pruebas de componentes de Subir, Bajar y Mover a otro tema, el E2E del editor (arrastre con el teclado en escritorio y a 360 px) y la prueba manual en iOS Safari y Android Chrome. La fila de dnd-kit queda en `docs/licencias.md` al instalarla.
