# Notas de versión

**Proyecto:** Podcuaderno

Cada versión publicada tiene aquí su sección, de la más reciente a la más antigua. Las mismas notas se publican en GitHub Releases. La página «Novedades» dentro de la aplicación queda pendiente (documento 04, §2.3).

---

## v0.1.0 · 15 de diciembre de 2026

Primera versión con la que se puede trabajar de principio a fin con los apuntes: crear la cuenta, importar los apuntes y editarlos. Todavía no genera audio.

### Novedades

- **Cuentas** (HU-01, HU-02, HU-03, HU-04 y HU-05):
  - registro con confirmación de la contraseña, verificación del correo y aceptación de la política de datos. Si el correo ya tenía cuenta, la pantalla muestra lo mismo y al dueño le llega un correo con los enlaces para entrar o recuperar la contraseña;
  - inicio y cierre de sesión;
  - recuperación de la contraseña con un enlace por correo que dura 30 minutos;
  - «Mi cuenta», con los datos de la cuenta y la opción de eliminarla escribiendo el correo. Se borran de inmediato la cuenta, los cuadernos, los consentimientos y los eventos de uso, y el mismo correo se puede volver a registrar.
- **Cuadernos** (HU-06): crear, renombrar y eliminar cuadernos.
- **Importación** (HU-07 y HU-09):
  - texto pegado o archivos `.txt`, `.md` y `.markdown`;
  - vista previa de los temas y conceptos detectados antes de guardar;
  - los apuntes sin títulos se dividen por párrafos.
- **Editor** (HU-11):
  - agregar, renombrar, eliminar y reordenar temas y conceptos;
  - mover conceptos de un tema a otro, arrastrando la manija ⠿ (también en el celular, con una pulsación larga, y con el teclado) o con los botones «Subir», «Bajar» y «Mover a otro tema»;
  - unir un concepto con el siguiente y dividirlo en el cursor;
  - guardado automático. Sin conexión, los cambios esperan en el dispositivo y se envían al volver la conexión. Si se cierra la pestaña antes de enviarlos, se recuperan al abrir el cuaderno de nuevo.
- **Texto para audio** (HU-12): cada concepto puede tener un texto opcional que dice cómo debe sonar, sin cambiar el texto que se ve.

### Límites conocidos

- Archivos de hasta 5 MB.
- Cuadernos de hasta 200 000 caracteres (los que se ven y los que se escuchan) y 5 000 conceptos.
- Importar Word (HU-08) y la voz en el navegador llegan en la v0.2.0.

### Lo que conviene saber

- **Cambios sin guardar.** Si no hay conexión, los cambios quedan guardados solo en ese navegador hasta que se envían. Al cerrar sesión con cambios pendientes, la aplicación avisa de que se perderán.
- **Sin conexión no se puede abrir la aplicación.** Una página ya abierta sigue funcionando sin red, pero si se recarga sin conexión el navegador muestra su página de error. Los cambios pendientes no se pierden.
- **Dispositivos probados.** Se probó en un iPhone (Safari) en la red local. Falta la prueba en Android.
- **Conflictos.** Si el mismo cuaderno cambió en otra pestaña o en otro dispositivo, el editor pide elegir una versión: «Conservar mis cambios» o «Usar la otra versión». No mezcla las dos.

### Cómo probarla

Con Docker y Docker Compose:

```bash
docker compose up --build
```

La aplicación queda en `http://localhost:3000`, y los correos (verificación y recuperación de contraseña) se leen en Mailpit, en `http://localhost:8025`. Los detalles están en el [README](../README.md).

---

## v0.0.1 · 26 de noviembre de 2026

Base del proyecto (HU-25):

- monolito modular con Spring Boot y frontend con React;
- base de datos PostgreSQL con Flyway;
- pruebas de arquitectura;
- integración continua con GitHub Actions y SonarCloud;
- el stack completo con un solo `docker compose up --build`.
