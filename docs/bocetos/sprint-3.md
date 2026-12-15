# Bocetos del Sprint 3

**Proyecto:** Podcuaderno
**Historias:** HU-11, HU-12 y HU-04
**Estado:** aprobados por el responsable del producto el 14 de diciembre de 2026 (Definición de Listo, documento 03 §5)

Formato móvil de 360 px. Las decisiones del editor están en [ADR-0015](../adr/0015-edicion-de-cuadernos-y-guardado-automatico.md), las de arrastrar y soltar en [ADR-0016](../adr/0016-arrastrar-y-soltar-accesible.md) y las de eliminación de la cuenta en [ADR-0017](../adr/0017-eliminacion-de-cuenta.md).

Cabecera y pie como en el Sprint 1, con el cambio de B29. Todo se maneja con teclado; los avisos usan `Alert` (`role="alert"` o `role="status"`). Los diálogos son el `<dialog>` nativo (ADR-0011). La manija ⠿ es un botón con nombre accesible («Mover «Tablas»»).

**B22. Editor del cuaderno (`/cuadernos/:id`; reemplaza B16)**
```
┌────────────────────────────────────┐
│ Podcuaderno  Mi cuenta [Cerrar ses]│
├────────────────────────────────────┤
│ ← Mis cuadernos         ✓ Guardado │ ← estado del guardado (B27)
│ Bases de datos               (h1)  │
│ 3 temas · 5 conceptos ·            │
│ 214 de 200.000 caracteres          │
│ Toca un concepto para editarlo.    │
│ Mantén presionada ⠿ para moverlo.  │
│ ┌────────────────────────────────┐ │
│ │ ⠿ Modelo relacional (h2)  [⋯]  │ │ ← [⋯] acciones del tema (B28)
│ │ ┌────────────────────────────┐ │ │
│ │ │ ⠿ ▸ Tablas            [⋯]  │ │ │ ← ▸ abre el concepto (B23);
│ │ └────────────────────────────┘ │ │   [⋯] acciones (B24)
│ │ ┌────────────────────────────┐ │ │
│ │ │ ⠿ ▸ Llaves            [⋯]  │ │ │
│ │ │   con texto para audio     │ │ │ ← etiqueta de HU-12
│ │ └────────────────────────────┘ │ │
│ │ [+ Agregar concepto]           │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ ⠿ Normalización (h2)      [⋯]  │ │
│ │ ┌────────────────────────────┐ │ │
│ │ │ ⠿ ▸ Primera forma normal [⋯]│ │ │
│ │ └────────────────────────────┘ │ │
│ │ [+ Agregar concepto]           │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │         + Agregar tema         │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
 Vacío (cuaderno creado con «+ Nuevo cuaderno»):
   "Este cuaderno todavía no tiene temas." [+ Agregar tema]
 Cargando: "Cargando tu cuaderno…"   404: como en B16 (sprint-2.md).
 Tope: con 500 temas o 5.000 conceptos, el botón Agregar se
   deshabilita con la ayuda "Llegaste al máximo de 500 temas"
   o "…de 5.000 conceptos".
```

**B23. Concepto abierto: título, texto, dividir y texto para audio (HU-11 y HU-12)**
```
┌────────────────────────────────────┐
│ │ ⠿ ▾ Tablas               [⋯]   │ │ ← botón con aria-expanded
│ │   Título                       │ │
│ │   ┌──────────────────────────┐ │ │
│ │   │ Tablas                   │ │ │
│ │   └──────────────────────────┘ │ │
│ │   Texto                        │ │
│ │   ┌──────────────────────────┐ │ │
│ │   │ Una tabla tiene filas y  │ │ │
│ │   │ columnas.| Las tablas se │ │ │ ← | = cursor
│ │   │ relacionan por llaves.   │ │ │
│ │   └──────────────────────────┘ │ │
│ │   [Dividir aquí]               │ │ ← corta en el cursor (B26)
│ │   Pon el cursor donde quieres  │ │   ayuda; deshabilitado si el
│ │   dividir el concepto.         │ │   cursor está al inicio o al
│ │                                │ │   final
│ │   ▾ Texto para audio (opcional)│ │ ← plegable; abierto si existe
│ │   Escribe cómo debe sonar este │ │
│ │   concepto, por ejemplo «ese cu│ │
│ │   ele» en vez de «SQL». Si lo  │ │
│ │   dejas vacío, se escucha el   │ │
│ │   texto de arriba.             │ │
│ │   ┌──────────────────────────┐ │ │
│ │   │ Una tabla tiene filas y  │ │ │
│ │   │ columnas…                │ │ │
│ │   └──────────────────────────┘ │ │
│ │   [Quitar texto para audio]    │ │
└────────────────────────────────────┘
 Errores bajo el campo: "Escribe un título." / "Usa máximo 150
   caracteres." (mientras haya error no se guarda; ver B27)
 El texto original nunca se reemplaza: la vista de lectura y la
   vista previa siguen mostrando "Texto".
```

**B24. Acciones de un concepto (diálogo)**
```
┌────────────────────────────────────┐
│ Acciones de «Tablas»               │
│ ┌────────────────────────────────┐ │
│ │            Subir               │ │ ← deshabilitado si es el
│ └────────────────────────────────┘ │   primero del tema
│ ┌────────────────────────────────┐ │
│ │            Bajar               │ │
│ └────────────────────────────────┘ │
│ Mover a otro tema                  │
│ ┌────────────────────────────────┐ │
│ │ Normalización              ▾   │ │ ← <select>; queda al final
│ └────────────────────────────────┘ │   del tema elegido
│ [Mover]                            │
│ ┌────────────────────────────────┐ │
│ │ Unir con el siguiente (Llaves) │ │ ← oculto si es el último
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │       Eliminar concepto        │ │ ← estilo peligro
│ └────────────────────────────────┘ │
│ [Cerrar]                           │
└────────────────────────────────────┘
 Unir: "«Llaves» se agregará al final de «Tablas»." [Cancelar] [Unir]
 Eliminar (si tiene texto): "¿Eliminar «Tablas»? Se borra su texto.
   No se puede deshacer." [Cancelar] [Eliminar]  ("Cancelar" tiene
   el foco inicial, como en B9)
 Tras cada acción, el diálogo se cierra y el foco vuelve a la manija
   del concepto (o al siguiente, si se eliminó).
```

**B25. Arrastrar en el celular y con el teclado**
```
┌────────────────────────────────────┐
│ ┌────────────────────────────────┐ │
│ │ ⠿ Modelo relacional       [⋯]  │ │
│ │ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │ │ ← hueco donde caerá
│ │ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘ │ │
│ │ ┌────────────────────────────┐ │ │
│ │ │ ⠿ ▸ Llaves            [⋯]  │ │ │
│ │ └────────────────────────────┘ │ │
│ └────────────────────────────────┘ │
│   ╔════════════════════════════╗   │ ← copia flotante bajo el dedo
│   ║ ⠿ ▸ Tablas                 ║   │   (DragOverlay); la página se
│   ╚════════════════════════════╝   │   desplaza sola en los bordes
└────────────────────────────────────┘
 Táctil: mantener presionada la manija ⠿ unos 0,2 s y arrastrar. El
   resto de la tarjeta desplaza la página normalmente.
 Teclado (instrucciones para el lector de pantalla, en español):
   "Para mover, pulsa Espacio, usa las flechas y pulsa Espacio para
   soltar. Esc cancela."
 Anuncios: "Tomaste «Tablas»." / "«Tablas» está en la posición 2 de
   3 en «Modelo relacional»." / "Soltaste «Tablas» en «Normalización»,
   posición 1." / "Cancelaste el movimiento."
 Los temas se mueven igual con su manija. Al soltar se guarda al
   instante.
```

**B26. Dividir un concepto (diálogo)**
```
┌────────────────────────────────────┐
│ Dividir «Tablas»                   │
│ El texto que está después del      │
│ cursor pasa a un concepto nuevo,   │
│ justo debajo.                      │
│ Nombre del concepto nuevo          │
│ ┌────────────────────────────────┐ │
│ │ Las tablas se relacionan por   │ │ ← primeras 6 palabras
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ ℹ El texto para audio se queda │ │ ← solo si había texto para
│ │   en «Tablas». Revísalo.       │ │   audio
│ └────────────────────────────────┘ │
│ [Cancelar]           [Dividir]     │
└────────────────────────────────────┘
 Errores: "Escribe un nombre." / "Usa máximo 150 caracteres."
 Con 5.000 conceptos: "Llegaste al máximo de 5.000 conceptos."
 Al dividir, el concepto nuevo queda abierto con el foco en su texto.
```

**B27. Estados del guardado y conflicto**
```
 Barra (a la derecha de "← Mis cuadernos", siempre visible):
  Guardando…                       (mientras hay cambios sin enviar
                                    o un envío en curso)
  ✓ Guardado
  ⚠ Sin conexión: tus cambios se guardarán al volver
                                   (se guardan también en este
                                    dispositivo, aunque recargues)
  ⚠ No pudimos guardar. Reintentando…   (5xx, 429)
  ⚠ Corrige el error marcado para guardar   (título vacío, etc.)
  ⚠ Este cuaderno superó el límite de 200.000 caracteres. Borra
    texto para poder guardar.      (también: …de 5.000 conceptos)
┌────────────────────────────────────┐
│ Este cuaderno cambió en otro lugar │ ← ConflictDialog
│ Lo editaste en otra pestaña o en   │
│ otro dispositivo. ¿Qué versión     │
│ quieres conservar?                 │
│ ┌────────────────────────────────┐ │
│ │   Conservar mis cambios        │ │ ← reemplaza la otra versión
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │   Usar la otra versión         │ │ ← descarta los cambios de
│ └────────────────────────────────┘ │   esta pestaña
└────────────────────────────────────┘
 Al recargar con cambios pendientes: "Recuperamos cambios que no se
   habían guardado. Los estamos guardando." (role="status")
 Cuaderno eliminado en otro lugar: "Ese cuaderno ya no existe."
   [Volver a mis cuadernos] (se descartan los pendientes)
 Sesión vencida: lleva a iniciar sesión; al volver, los cambios
   pendientes se recuperan.
```

**B28. Acciones de un tema y eliminar un tema**
```
┌────────────────────────────────────┐   ┌────────────────────────────────────┐
│ Acciones de «Modelo relacional»    │   │ ¿Eliminar «Modelo relacional»?     │
│ [Cambiar nombre]                   │   │ Se borran sus 3 conceptos con su   │
│ [Subir]                            │   │ texto. No se puede deshacer.       │
│ [Bajar]                            │   │ [Cancelar]          [Eliminar]     │
│ [Eliminar tema]  (peligro)         │   └────────────────────────────────────┘
│ [Cerrar]                           │
└────────────────────────────────────┘
 Cambiar nombre: diálogo "Nombre del tema" [Cancelar] [Guardar], con
   la validación de B8 ("Escribe un nombre." / "Usa máximo 150
   caracteres.").
```

**B29. Cabecera con sesión y Mi cuenta (`/mi-cuenta`)**
```
┌────────────────────────────────────┐
│ Podcuaderno  Mi cuenta [Cerrar ses]│ ← "Mi cuenta" es un enlace;
├────────────────────────────────────┤   si no cabe, la barra pasa a
│ Mi cuenta                    (h1)  │   dos líneas
│ Correo                             │
│ ana@correo.com                     │
│ Cuenta creada el 14 de diciembre   │
│ de 2026.                           │
│ Aceptaste la política de datos     │
│ (versión 1.0) el 14 de diciembre   │
│ de 2026.                           │
│                                    │
│ Eliminar cuenta              (h2)  │
│ Borra tu cuenta, tus cuadernos y   │
│ todos tus datos. No se puede       │
│ deshacer.                          │
│ ┌────────────────────────────────┐ │
│ │      Eliminar mi cuenta        │ │ ← enlace con estilo peligro
│ └────────────────────────────────┘ │   a B30
└────────────────────────────────────┘
 Cargando: "Cargando tu cuenta…"  Error: "No pudimos cargar tu
   cuenta." [Intentar de nuevo]
 Cerrar sesión con cambios sin guardar del editor: diálogo
   "Tienes cambios sin guardar. Si cierras sesión ahora, se
   perderán." [Cancelar] [Cerrar sesión]
```

**B30. Eliminar la cuenta (`/mi-cuenta/eliminar`)**
```
┌────────────────────────────────────┐
│ ← Mi cuenta                        │
│ Eliminar tu cuenta           (h1)  │
│ Al eliminarla borramos de          │
│ inmediato:                         │
│  • tu correo y tu contraseña,      │
│  • tus cuadernos, con sus temas y  │
│    conceptos,                      │
│  • tus consentimientos y tus       │
│    eventos de uso.                 │
│ Se cierra tu sesión en todos tus   │
│ dispositivos. No se puede deshacer.│
│ Podrás volver a registrarte con el │
│ mismo correo cuando quieras.       │
│                                    │
│ Para confirmar, escribe tu correo: │
│ ana@correo.com                     │
│ ┌────────────────────────────────┐ │
│ │                                │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │   Eliminar mi cuenta para      │ │ ← peligro; deshabilitado hasta
│ │   siempre                      │ │   que el correo coincida
│ └────────────────────────────────┘ │
│ Para eliminarla, escribe tu correo │ ← ayuda visible (aria-describedby)
│ exactamente como aparece arriba.   │
│ [Cancelar]                         │ ← vuelve a Mi cuenta
└────────────────────────────────────┘
 Mientras borra: [Eliminando tu cuenta…] (deshabilitado)
 422 email-confirmation-mismatch: "El correo no coincide con el de
   tu cuenta."
 Sin red / 500: "No pudimos eliminar tu cuenta. Inténtalo de nuevo
   en unos minutos."
 Éxito: navega a B31.
```

**B31. Cuenta eliminada (inicio `/`, sin sesión)**
```
┌────────────────────────────────────┐
│ Podcuaderno         Iniciar sesión │
├────────────────────────────────────┤
│ ┌────────────────────────────────┐ │
│ │ ✓ Eliminamos tu cuenta y todos │ │ ← Alert de éxito
│ │   tus datos. Puedes volver a   │ │   (role="status")
│ │   registrarte cuando quieras.  │ │
│ └────────────────────────────────┘ │
│ Podcuaderno                  (h1)  │
│ Convierte tus apuntes en un        │
│ audiolibro organizado por temas.   │
│ [Crear cuenta]                     │
│ [Iniciar sesión]                   │
└────────────────────────────────────┘
```
