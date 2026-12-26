# ADR-0021: Generación de la voz del cuaderno

- **Estado:** Aceptado
- **Fecha:** 2026-12-26
- **Decisor:** Sebastián

Enmienda tres partes del documento 05:

- **§3:** el audio generado va en OPFS, no en IndexedDB.
- **§6.3:** el puerto `VoiceEngine` tiene `prepare`, `init`, `synthesize` y `dispose`, y el caso de uso es `GenerateNotebookSpeech`, que HU-19 compone con el `AudiobookAssembler`.
- **Regla 8 del frontend:** se precisa qué estilos en línea se admiten (decisión T4).

## Contexto

HU-16 (RF-13) pide generar el audio del cuaderno con cuatro criterios:

1. Al iniciar se ven el porcentaje y el tiempo restante.
2. Si se cierra la pestaña a la mitad, al volver la generación continúa desde el último concepto terminado.
3. Si se edita un concepto, al volver a generar solo se regenera ese.
4. Si un concepto tiene texto para audio (HU-12), se usa ese texto.

Las fuerzas son:

- **[ADR-0018](0018-voz-en-el-navegador.md):** Supertonic 2 F3 y M3 int8 sobre ONNX Runtime Web, hasta 4 hilos con `crossOriginIsolated`, una sola voz cargada a la vez y una normalización del español que queda pendiente («Git», «deadline», «Lucía», «1969», «4,2 %»).
- **[ADR-0019](0019-armado-del-m4b-en-el-navegador.md):** el M4B se arma a 22 050 Hz por partes en OPFS y los temporales se borran.
- **[ADR-0015](0015-edicion-de-cuadernos-y-guardado-automatico.md):** los temas y conceptos tienen ids estables y el texto para audio es opcional.
- **Riesgos:** R-01 (lentitud en gama media), R-14 (licencias), R-15 (memoria y espacio) y R-16 (modelos de terceros).
- **Safari 18** no tiene `FileSystemFileHandle.createWritable` (llegó en Safari 26); `createSyncAccessHandle` existe desde Safari 16.4, solo dentro de un Worker.
- **Hoy nginx no envía COOP, COEP ni CSP.** Sin aislamiento, ONNX Runtime corre con 1 hilo (13,9 min en lugar de 4,2 min en el PC del spike).
- **El iPhone exige HTTPS** para OPFS, `crypto.subtle`, Cache Storage, `SharedArrayBuffer` y la cookie `Secure` de la sesión.

## Decisión

### Qué se genera

1. **Una sola voz en este sprint:** Supertonic 2 F3 int8, a la velocidad 1,0 del usuario (la interna de Supertonic es 1,05, ADR-0018) y 8 pasos. No hay selector; la pantalla dice «Pronto podrás elegir otra voz y la velocidad» (HU-17). La voz y la velocidad **sí** entran en la clave de cada segmento y en el diario, así HU-17 agrega M3, davefx y la velocidad sin migrar nada.
2. **Piper, davefx y espeak-ng no entran al build en el Sprint 4.** Una prueba de arquitectura falla si `@diffusionstudio/piper-wasm` aparece en `package.json` o `piper_phonemize*` en `dist/`, hasta que exista el ADR de la licencia del proyecto (R-14).
3. **Guion del audio** (`buildSpeechScript`, función pura):
   - por cada tema con al menos un concepto con texto, un segmento de anuncio **«Tema: {título}.»**, sin número, para que reordenar temas no regenere nada;
   - por cada concepto con texto, un segmento **«{título}.» + 0,6 s de silencio + el texto para escuchar** (`spokenText ?? text`, HU-12); el título al inicio es lo que HU-19 necesita para que el marcador empiece en él (±0,5 s);
   - los conceptos sin texto se saltan y la pantalla lo dice;
   - las pausas *entre* segmentos las pone el armado del M4B (HU-19) y no se guardan.
4. **La regla del texto para escuchar pasa a `core/audio`** (`textToListen`) y el editor la importa de ahí: una sola regla para el editor, la cuenta de caracteres y la voz.
5. **Texto que recibe el modelo:** `textToListen` → `normalizeSpanish` → preparación de Supertonic (`preprocessText`, etiquetas `<es>`) → fragmentos de hasta 300 caracteres.
   - La normalización se porta del spike con las correcciones pendientes de ADR-0018 («Git», «deadline», «Lucía», «1969», «4,2 %»).
   - Se agregan casos comunes en apuntes: fechas `dd/mm/aaaa`, ordinales `1.º` y `2.ª`, horas, `$` como pesos, `a. C.` y `d. C.`, `vs.`, `N.º`, los símbolos `≥ ≤ ≠ ± × → °` y las URL («enlace»).
   - «rojizo» es un problema de M3 y queda para HU-17.
   - El puerto `VoiceEngine` expone `prepare(text)`, pura, además de `synthesize(prepared)`: así la clave se calcula sin cargar el modelo.
6. **Clave de segmento:** SHA-256 de `{formato: 1, voz, revisión del modelo, velocidad, textos ya preparados}`. **Regenerar solo lo cambiado sale de aquí:** si el texto preparado de un concepto no cambia, su archivo ya existe y no se vuelve a sintetizar. Mover conceptos o temas no cambia claves, y mejorar la normalización solo regenera los segmentos cuyo texto preparado cambió. Los ids estables de ADR-0015 solo se usan para mostrar el estado de cada concepto.

### Dónde y cómo se guarda

7. **Audio en OPFS:** `podcuaderno/audio/{sub}/{notebookId}/{clave}.wav`.
   - Cada segmento es un **WAV PCM de 16 bits, mono, a 22 050 Hz**, la frecuencia del M4B de ADR-0019. Supertonic produce 44 100 Hz y un diezmador FIR de media banda lo baja a 22 050 Hz.
   - **Confirmación sin renombrar:** se escriben las muestras, `flush()`, la cabecera al final y `flush()`. Un archivo cuya cabecera no cuadra con su tamaño está incompleto y se borra.
   - No hay manifiesto: el nombre del archivo es la clave.
   - El WAV se reproduce directo en un `<audio>` y HU-19 lo lee sin decodificar.
8. **Espacio:** unos **4 KB por carácter** (unos 80 MB por 20 000 caracteres, que son unos 30 min de audio). Antes de generar se muestran la estimación y el espacio libre (`navigator.storage.estimate()`) y se pide almacenamiento persistente (`navigator.storage.persist()`). La pantalla muestra lo que ocupa el audio y permite borrarlo. Si el espacio resulta un problema, HU-19 evalúa AAC por segmento.

### Ejecución

9. **Un Worker de generación** (`speech.worker.ts`) contiene el caso de uso `GenerateNotebookSpeech`, el motor (ONNX Runtime Web en WebAssembly, hasta 4 hilos si `crossOriginIsolated`), el almacén de modelos y la escritura en OPFS con `createSyncAccessHandle`. El hilo principal solo envía «empezar» y recibe el progreso: el PCM nunca pasa por él. **Pausar es `worker.terminate()`**: libera la memoria del modelo de inmediato (ADR-0018 §5), y lo escrito ya quedó confirmado. ONNX Runtime no cancela una inferencia a la mitad.
10. **Una generación a la vez por navegador,** con Web Locks (`podcuaderno:speech`, `ifAvailable`). Otra pestaña ve «Ya se está generando audio en otra pestaña».
11. **Progreso:** porcentaje por **caracteres preparados**, contando lo ya generado.
    - **Tiempo restante:** media móvil de segundos por carácter medida en esta ejecución. Se muestra después de 2 segmentos o 20 s («Calculando…» antes), redondeado («unos 3 minutos», «menos de un minuto»).
    - El lector de pantalla solo oye el inicio, el 25, el 50 y el 75 % y el final.
    - Al terminar: «Lo generamos en 5 min», y en «Detalles técnicos» los hilos y el factor de tiempo real, que sirven para la medición de 20 000 caracteres.
12. **Reanudar (criterio 2):** un diario en `localStorage` (`podcuaderno:speech:{sub}:{notebookId}` = `{estado, voz, velocidad, segmentoActual, interrupciones}`).
    - Si al volver a la pantalla del audio el diario dice «en curso» (la pestaña se cerró, se recargó o iOS la mató), **sigue sola** desde el primer segmento que falta.
    - Si dice «en pausa», espera a «Seguir generando».
    - Si se interrumpió **dos veces seguidas en el mismo segmento**, no sigue sola y sugiere un computador: es probable que falte memoria, y así se evita un bucle de cierres en iOS (R-15).
13. **La generación vive en su página** (`/cuadernos/:id/audio`). Salir de la página la pausa, sin diálogo, porque no se pierde nada. La pantalla se mantiene encendida con Wake Lock mientras genera. Se usa la última versión **guardada** del cuaderno (`GET`): el enlace del editor se deshabilita mientras hay cambios sin guardar.
14. **Lo mínimo que se adelanta del Sprint 5:** un **«▶ Escuchar» de un concepto ya generado** (un `<audio>` con el WAV de OPFS por `blob:`), porque es la única forma de comprobar en el iPhone que HU-16 funciona antes de HU-19. No es HU-18: no sintetiza a pedido. No entran el M4B, el MP3, mediabunny, el selector de voz ni la vista previa.
15. **Limpieza.** Al terminar una generación completa se borran los archivos del cuaderno que ya no están en el guion. Eliminar un cuaderno o la cuenta borra su carpeta de audio, y la pantalla tiene «Borrar el audio de este cuaderno». **Al cerrar sesión el audio se conserva:** regenerar cuesta minutos y datos, y el audio está en el dispositivo del propio usuario, como los borradores (ADR-0015).

### Modelos, avisos y pruebas

16. **Modelos:** Cache Storage `podcuaderno-models-v1`, revisión fija (nunca `main`), SHA-256 verificado antes de guardar y descarga con progreso (lógica del `modelCache.ts` del spike, con pruebas). El `.wasm` de ONNX Runtime (14,8 MB, unos 4 MB con gzip) lo sirve el propio sitio en `/vendor/onnxruntime-web-1.31.1/`, copiado en el build y con caché inmutable; la ruta con la versión evita servir un `.wasm` viejo con un JS nuevo. `onnxruntime-web` va con versión exacta. Una excepción de ESLint deja usar `fetch` solo a `core/audio/adapters/models`.
17. **Aviso de voz sintética** (OpenRAIL-M, ADR-0018 §6) en la pantalla del audio y junto a cada reproductor: «Voz generada por computador (Supertonic 2, de Supertone)». Antes de descargar la voz se avisa que viene de Hugging Face. La política de datos no cambia en este sprint: ya dice que la voz se genera en el navegador. Su ajuste y los términos de uso con el anexo A van con R-14 en el Sprint 5.
18. **Pruebas sin Hugging Face en el CI.** Un `SyntheticVoiceEngine` (la habla sintética determinista del spike) se elige solo con `VITE_VOICE_ENGINE=synthetic`, que pone `docker-compose.ci.yml`. El motor real se prueba con un E2E etiquetado `@voz-real` que se corre a mano (descarga el modelo y sintetiza «Hola.») y con la prueba en el iPhone. El código de ONNX Runtime y la entrada del Worker quedan fuera de la cobertura de Sonar, con un comentario que lo justifica.

### Transversales

- **T1. Aislamiento y CSP en nginx desde este sprint.** Un `include` (`security-headers.conf`) dentro de cada `location` de la SPA (`/`, `/assets/` y `/vendor/`), porque un `add_header` dentro de un `location` anula los del nivel `server`:
  - `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp` y `Cross-Origin-Resource-Policy: same-origin`;
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y `Permissions-Policy: camera=(), microphone=(), geolocation=()`;
  - `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' https://huggingface.co https://*.hf.co; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`.

  HSTS y OWASP ZAP siguen en HU-26 (Sprint 7). El backend no necesita estas cabeceras: sus respuestas JSON llegan por `fetch` del mismo origen.
- **T2. Vite:** `server.headers` con COOP, COEP y CORP (sin CSP, porque el modo de desarrollo usa scripts en línea) y `preview.headers` con todas, como el spike. Una prueba de arquitectura compara las cabeceras de `preview` con las del `include` de nginx para que no se separen. `worker.format: 'es'`.
- **T3. Probar en el iPhone por HTTPS** con un túnel rápido de Cloudflare (`cloudflared tunnel --url http://localhost:3000`) al stack de Docker Compose, con `ALLOWED_ORIGINS` y `FRONTEND_URL` apuntando a la URL del túnel. Se documenta en el README.
- **T4. Regla 8 del 05, precisada.** Se prohíben los atributos `style` en el HTML y `setAttribute('style', …)`. Se admite la prop `style` de React solo para valores calculados (las transformaciones de dnd-kit): React la aplica por CSSOM (`element.style`), que la CSP no bloquea. El E2E del editor comprueba que no hay violaciones de la CSP al arrastrar.

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| IndexedDB para el audio (05 §3) | No escribe por partes desde el Worker, HU-19 arma el M4B en OPFS y las pruebas necesitarían `fake-indexeddb`, que ADR-0015 evitó. |
| AAC por segmento | Ocuparía 10 veces menos, pero adelanta el codificador de HU-19 (WebCodecs, el arreglo de Safari y FFmpeg LGPL) y deja el retardo del codificador en cada unión. Se reconsidera en HU-19. |
| Float32 o 44 100 Hz | De 2 a 4 veces más espacio, sin diferencia en un M4B de 22 050 Hz. |
| Caso de uso en el hilo principal y solo el motor en un Worker | El PCM cruzaría hilos y competiría con la interfaz. |
| Anuncio «Tema 1.» con número | Reordenar los temas regeneraría sus anuncios. |
| Manifiesto por cuaderno | Redundante con las claves y con su propio riesgo de quedar a medias. |
| Reanudar al abrir la app | Descarga y uso de CPU por sorpresa. |
| Cancelar entre fragmentos con `AbortSignal` | Esperaría a que termine la inferencia en curso y no libera la memoria del modelo. |
| Generación global que sigue al salir de la página | Más estado global y un proveedor en toda la app para algo que iOS detiene igual en segundo plano. |
| Borrar el audio al cerrar sesión | Regenerar cuesta minutos y hasta 92 MB de descarga; el audio está en el dispositivo del propio usuario. |

## Consecuencias

**Positivas:**
- Se cumplen los cuatro criterios de HU-16 sin ayuda del servidor ni bitácora de cambios.
- HU-17 y HU-19 encuentran listos la voz y la velocidad en la clave, los segmentos WAV de 22 050 Hz con el título al inicio y el puerto `VoiceEngine` con `prepare`.
- La CSP real y el aislamiento se prueban desde ahora, no al publicar.

**Negativas (costos aceptados):**
- Unos 4 KB por carácter en el dispositivo.
- La normalización es nuestra y crece con cada caso.
- COEP `require-corp` impide incrustar `iframe` o recursos de terceros sin CORP; afecta, por ejemplo, un checkout de pagos embebido en la v2 (R-18).
- El E2E del CI no ejecuta el modelo real.

**Cómo se verifica:**
- Pruebas unitarias de `core/audio`: guion, claves, normalización, diezmador, WAV, almacén de modelos, almacén de audio, caso de uso, progreso y diario.
- Pruebas de componentes de B35 a B38.
- E2E con la voz sintética: generar, recargar a la mitad, editar un concepto y borrar, sin violaciones de la CSP.
- La medición de los 20 000 caracteres en el iPhone 15 Pro, que se anota aquí al cierre del sprint.

**Resultado (cierre del Sprint 4, 26 de diciembre de 2026):**
- **Tiempo.** En un iPhone 15 Pro con Safari, por el túnel de Cloudflare, un cuaderno de 19 995 caracteres (10 temas y 60 conceptos) se generó en unos 6 min con Supertonic 2 F3 int8 y 4 hilos. No cuenta la primera descarga del modelo (92 MB). Es lo mismo que midió el spike (6,03 min, ADR-0018) y queda dentro de la meta de 10 min (R-01).
- **Reanudación.** Al cerrar Safari a la mitad y volver, la pantalla dijo «Seguimos donde quedó…» y siguió sola. «Pausar» y «Seguir generando» funcionaron.
- **Regeneración.** Al editar un concepto, la pantalla ofreció «Actualizar el audio (1 concepto)» y solo ese se regeneró.
- **Escucha.** «▶ Escuchar» reprodujo los conceptos generados.
- **Pendiente:** la medición en un celular de gama media y en Android (R-01), y ajustar las pronunciaciones con más casos (`respellings.ts` y HU-13).
