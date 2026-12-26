# Bocetos del Sprint 4

**Proyecto:** Podcuaderno
**Historias:** HU-08 y HU-16
**Estado:** aprobados por el responsable del producto el 26 de diciembre de 2026 (Definición de Listo, documento 03 §5)

Formato móvil de 360 px. Las decisiones de la importación de Word están en [ADR-0020](../adr/0020-importacion-de-word.md) y las de la voz del cuaderno en [ADR-0021](../adr/0021-generacion-de-la-voz-del-cuaderno.md).

Cabecera y pie como en el Sprint 3. Todo se maneja con teclado; los avisos usan `Alert` (`role="alert"` o `role="status"`). Los diálogos son el `<dialog>` nativo (ADR-0011). Sin atributos `style`: la barra de progreso es un `<progress>` nativo.

**B32. Importar apuntes, ahora con Word (cambia B11 y B12)**
```
┌────────────────────────────────────┐
│ ← Mis cuadernos                    │
│ Importar apuntes             (h1)  │
│ Pega tu texto o sube un archivo    │
│ .txt, .md o .docx (Word). Si usas  │
│ # y ##, o los estilos Título 1 y   │
│ Título 2 de Word, respetamos esa   │
│ estructura.                        │
│                                    │
│ ¿Cómo quieres traer tus apuntes?   │
│ ( ) Pegar texto  (•) Subir archivo │
│                                    │
│ Archivo (.txt, .md o .docx, hasta  │
│ 5 MB)                              │
│ ┌────────────────────────────────┐ │
│ │ [Elegir archivo] clase-3.docx  │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │        Ver vista previa        │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
 Errores en el cliente (bajo el campo):
  ! Por ahora solo puedes subir archivos .txt, .md o .docx.
  ! «clase-3.doc» es un Word antiguo. Ábrelo en Word y guárdalo
    como .docx.   (.odt: "…guárdalo como .docx desde LibreOffice.")
 Errores del servidor (Alert arriba del formulario), nuevos:
  unreadable-file (si es .docx): No pudimos leer el archivo de
     Word. Ábrelo en Word y guárdalo de nuevo como .docx.
  protected-file: El documento tiene contraseña. Quítala en Word
     (Archivo > Información > Proteger documento) y vuelve a
     subirlo.
  too-many-concepts (si es .docx): "…Usa los estilos Título 1 y
     Título 2 o divídelos en varios cuadernos."
 El resto (413, empty-document, text-too-long, 429, sin red) no
 cambia. El campo acepta .docx también desde «Archivos» del iPhone.
```

**B33. Vista previa de un Word (cambia B13 y B14)**
```
┌────────────────────────────────────┐
│ Revisa tus apuntes           (h1)  │
│ ┌────────────────────────────────┐ │
│ │ ✓ Usamos los estilos de tu     │ │
│ │   Word: Título 1 para los      │ │
│ │   temas y Título 2 para los    │ │
│ │   conceptos.                   │ │
│ └────────────────────────────────┘ │
│ 3 temas · 12 conceptos ·           │
│ 8.214 caracteres                   │
│ No incluimos 2 tablas, 3 imágenes  │
│ y 1 índice porque no se pueden     │
│ escuchar. Si una tabla tiene algo  │
│ importante, escríbelo en el editor.│
│                                    │
│ Nombre del cuaderno                │
│ ┌────────────────────────────────┐ │
│ │ Bases de datos                 │ │ ← estilo «Título» del Word;
│ └────────────────────────────────┘ │   si no hay, el nombre del
│ Modelo relacional           (h2)   │   archivo
│  ▸ Tablas                          │
│  ▸ Llaves                          │
│ [Guardar cuaderno]                 │
│ [Volver a mis apuntes]             │
└────────────────────────────────────┘
 Word sin Título 1 ni Título 2 (B14 con otro texto):
  ℹ Tu documento no usa los estilos Título 1 y Título 2. Creamos
    un tema con un concepto por párrafo, y cada uno lleva sus
    primeras 6 palabras como título.
 Nombres de lo omitido (además de los de B13): tabla, imagen,
   cuadro de texto, fórmula, nota al pie, índice. La frase "Si una
   tabla…" solo aparece si se omitió alguna tabla.
```

**B34. Editor con acceso al audio (cambia B22)**
```
┌────────────────────────────────────┐
│ ← Mis cuadernos         ✓ Guardado │
│ Bases de datos               (h1)  │
│ 3 temas · 5 conceptos ·            │
│ 214 de 200.000 caracteres          │
│ ┌────────────────────────────────┐ │
│ │       Generar el audio →       │ │ ← enlace a B35/B38; si ya
│ └────────────────────────────────┘ │   hay audio: "Audio del
│ Toca un concepto para editarlo.    │   cuaderno →"
│ Mantén presionada ⠿ para moverlo.  │
│ …                                  │
└────────────────────────────────────┘
 Con cambios sin guardar: deshabilitado, con la ayuda "Espera a que
   se guarden tus cambios." (aria-describedby).
 Sin conceptos con texto: deshabilitado, "Escribe el texto de algún
   concepto para generar el audio."
```

**B35. Audio del cuaderno, antes de generar (`/cuadernos/:id/audio`)**
```
┌────────────────────────────────────┐
│ ← Volver al cuaderno               │
│ Audio de «Bases de datos»    (h1)  │
│ 3 temas · 12 conceptos · unos 25   │
│ min de audio                       │
│                                    │
│ Voz femenina, acento               │
│ latinoamericano. Pronto podrás     │
│ elegir otra voz y la velocidad.    │
│ ┌────────────────────────────────┐ │
│ │ ℹ La voz se genera en este     │ │
│ │   dispositivo: tus apuntes no  │ │
│ │   salen de él. La primera vez  │ │
│ │   descargamos la voz (92 MB)   │ │
│ │   de Hugging Face; mejor con   │ │
│ │   wifi. El audio ocupará unos  │ │
│ │   70 MB en este dispositivo.   │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │        Generar el audio        │ │
│ └────────────────────────────────┘ │
│ 2 conceptos sin texto no se        │
│ incluyen.                          │
│ Voz generada por computador        │
│ (Supertonic 2, de Supertone).      │
└────────────────────────────────────┘
 Voz ya descargada: desaparece la frase de los 92 MB.
 Poco espacio libre: "A este dispositivo le quedan 40 MB libres y el
   audio necesita unos 70 MB. Libera espacio o usa un computador."
   (no bloquea: el navegador puede liberar espacio solo).
 Navegador sin WebAssembly, Workers u OPFS: "Este navegador no puede
   generar la voz. Usa Safari, Chrome, Edge o Firefox actualizados."
   (sin botón).
 Cargando: "Cargando tu cuaderno…". 404 y error: como B16.
```

**B36. Generando**
```
┌────────────────────────────────────┐
│ ← Volver al cuaderno               │
│ Audio de «Bases de datos»    (h1)  │
│ Generando el audio…          (h2)  │
│ [████████████░░░░░░░░░░░░░] 45 %   │ ← <progress> con etiqueta
│ Faltan unos 3 minutos.             │
│ Concepto 6 de 12: Llaves           │
│                                    │
│ Mantén esta pantalla abierta. Si   │
│ cambias de app o se bloquea el     │
│ teléfono, la generación se detiene │
│ y sigue cuando vuelvas.            │
│ ┌────────────────────────────────┐ │
│ │            Pausar              │ │
│ └────────────────────────────────┘ │
│ Lo que ya está listo se guarda en  │
│ este dispositivo.                  │
└────────────────────────────────────┘
 Antes, solo la primera vez: "Descargando la voz: 34 de 92 MB" (el
   mismo <progress>) y luego "Preparando la voz…".
 Primeros segundos: "Calculando el tiempo que falta…".
 Lector de pantalla (role="status"): "Generando el audio", 25 %,
   50 %, 75 % y "El audio está listo"; no cada concepto.
 La pantalla no se apaga mientras genera (Wake Lock). Salir de la
   página pausa la generación.
```

**B37. Pausa, reanudación y errores**
```
┌────────────────────────────────────┐
│ Audio de «Bases de datos»    (h1)  │
│ ┌────────────────────────────────┐ │
│ │ ⏸ Pausaste la generación.      │ │
│ │   5 de 12 conceptos listos.    │ │
│ └────────────────────────────────┘ │
│ [███████████░░░░░░░░░░░░░░] 42 %   │
│ ┌────────────────────────────────┐ │
│ │       Seguir generando         │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
 Al volver tras cerrar la pestaña o recargar, sin haber pausado:
   "Seguimos donde quedó: 5 de 12 conceptos ya estaban listos." y
   sigue sola (B36).
 Dos cierres seguidos en el mismo concepto: "La generación se detuvo
   dos veces en «Llaves». Puede que a este dispositivo le falte
   memoria. Inténtalo de nuevo o usa un computador."
   [Seguir generando]
 Otra pestaña generando: "Ya se está generando audio en otra
   pestaña. Espera a que termine o ciérrala." (sin botón)
 Errores (Alert, con [Intentar de nuevo]):
  Sin red al descargar la voz: "No pudimos descargar la voz. Revisa
     tu conexión e inténtalo de nuevo."
  SHA-256 distinto: "La voz descargada llegó dañada. La borramos;
     inténtalo de nuevo."
  Sin espacio: "Este dispositivo se quedó sin espacio. Libera espacio
     y sigue: lo ya generado se conserva."
  Falla del motor en un concepto: "No pudimos generar «Llaves».
     Inténtalo de nuevo; si se repite, revisa su texto o escribe un
     texto para audio."
```

**B38. Audio listo y conceptos que cambiaron**
```
┌────────────────────────────────────┐
│ ← Volver al cuaderno               │
│ Audio de «Bases de datos»    (h1)  │
│ ┌────────────────────────────────┐ │
│ │ ✓ El audio está listo: 12      │ │
│ │   conceptos, 25 min. Lo        │ │
│ │   generamos en 5 min.          │ │
│ └────────────────────────────────┘ │
│ Pronto podrás descargarlo como     │
│ audiolibro.                        │
│ ┌────────────────────────────────┐ │
│ │ Actualizar el audio (1         │ │ ← solo si hay pendientes
│ │ concepto)                      │ │
│ └────────────────────────────────┘ │
│ Modelo relacional           (h2)   │
│  Tablas · listo     [▶ Escuchar]   │
│  Llaves · cambió, por generar      │
│ Normalización               (h2)   │
│  Primera forma normal · listo      │
│                     [▶ Escuchar]   │
│  Ejemplos · sin texto, no se       │
│  incluye                           │
│ Ocupa 68 MB en este dispositivo.   │
│ [Borrar el audio de este cuaderno] │
│ ▸ Detalles técnicos                │ ← <details>: 4 hilos ·
│ Voz generada por computador        │   0,20 s por segundo de audio
│ (Supertonic 2, de Supertone).      │
└────────────────────────────────────┘
 Escuchar: abre un <audio controls> bajo ese concepto (uno a la vez);
   nombre accesible "Escuchar «Tablas»". El estado siempre va en
   texto, no solo con íconos.
 Borrar: "¿Borrar el audio de «Bases de datos» de este dispositivo?
   Tus apuntes no se borran. Para escucharlo otra vez tendrás que
   generarlo." [Cancelar] [Borrar] (foco inicial en Cancelar).
```

**B39. Cambios menores en otras pantallas**
```
 B9 (eliminar cuaderno): "Se borrarán todos sus temas y conceptos, y
   su audio en este dispositivo. No se puede deshacer."
 B30 (eliminar cuenta), viñeta nueva: "• el audio generado en este
   dispositivo."
 Cerrar sesión: sin cambios. El audio generado se conserva en el
   dispositivo (ADR-0021).
```
