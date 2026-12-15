# ADR-0017: Eliminación de la cuenta

- **Estado:** Aceptado
- **Fecha:** 2026-12-14
- **Decisor:** Sebastián

Enmienda ADR-0008 §3: `notebooks` escucha los eventos de `identity` (`allowedDependencies = {"shared", "identity :: events"}`), como ese punto preveía para HU-04. Complementa ADR-0003 y ADR-0010.

## Contexto

HU-04 (RF-04 y RNF-02) pide eliminar la cuenta confirmando con el correo: se borran el usuario, sus cuadernos y sus consentimientos, se cierra la sesión y el correo puede volver a registrarse. La Ley 1581 de 2012 reconoce el derecho a suprimir los datos y la política publicada (versión 1.0) dice «Guardamos tus datos mientras exista tu cuenta».

Los datos de un usuario están repartidos entre módulos que no se conocen (ADR-0003 y ADR-0010):

- `identity`: `users`, `consents`, `email_verification_tokens`, `refresh_tokens` y `password_reset_tokens`, todas con `ON DELETE CASCADE` desde `users` (V2, V3 y V6). Además, los intentos fallidos de inicio de sesión en memoria.
- `notebooks`: `notebooks`, con `owner_id` sin clave foránea, y en cascada `topics` y `concepts`.
- `metrics`: `usage_events`, con `user_id` sin clave foránea.

05 §5.1 ya dibuja `UserDeleted` hacia `notebooks` y `metrics`. CU-07 empieza en «Mi cuenta», una página que no existe.

## Decisión

### Flujo

1. `POST /api/v1/account/deletions` con `{email}` y Bearer.
2. `DeleteAccountService` (`identity`, una transacción):
   1. carga el usuario; si no existe, responde **204** igual (idempotente: ya se borró);
   2. `user.requireDeletionConfirmedBy(typedEmail)` normaliza lo escrito como `EmailAddress` (sin distinguir mayúsculas ni espacios); si el formato no es válido o no coincide, 422 `email-confirmation-mismatch`;
   3. `users.delete(id)`: **borrado físico**; la base borra en cascada los consentimientos, los enlaces de verificación y de recuperación y los refresh tokens (se cierran **todas** las sesiones);
   4. olvida los intentos fallidos de inicio de sesión de ese correo;
   5. publica **`UserDeleted(userId, occurredAt)`**, sin correo ni otros datos personales.
3. El controlador responde **204** con un `Set-Cookie` que borra `pc_refresh` (`Max-Age=0; Path=/api/v1/auth`). La cookie se puede borrar desde otra ruta porque el atributo `Path` lo fija la respuesta.
4. Después del *commit*, Spring Modulith entrega el evento de forma asíncrona y con registro de publicación (ADR-0008 §5):
   - **`notebooks`** (`AccountDeletionListener`) → `DeleteNotebooksOfOwnerUseCase`: `delete from notebooks where owner_id = ?`; la base borra en cascada los temas y conceptos.
   - **`metrics`** (`UsageEventListener.on(UserDeleted)`) → `EraseUsageOfUserUseCase`: `delete from usage_events where user_id = ?`.
   - Si un listener falla, la publicación queda incompleta y se reintenta al reiniciar (`republish-outstanding-events-on-restart`).
5. El frontend olvida el token, vacía la caché de TanStack Query, borra los borradores del editor (ADR-0015) y lleva a `/` con el aviso «Eliminamos tu cuenta y todos tus datos. Puedes volver a registrarte cuando quieras.».

### Mi cuenta

`GET /api/v1/account` responde `{email, createdAt, privacyPolicyVersion, privacyPolicyAcceptedAt}` (el último consentimiento) para la página «Mi cuenta» (CU-07) y para mostrar qué correo escribir. Si la cuenta ya no existe, 404. Cubre en parte el derecho a conocer los datos.

### Decisiones puntuales

- **Borrado físico**, no *soft delete* ni anonimizar la fila.
- **Los eventos de uso se borran**, como dicen 02 §7, 05 §5.1 y ADR-0003, y como implica la política publicada.
- **Confirmación escribiendo el correo, sin contraseña**, como dice HU-04 (decisión del responsable del producto, 14 de diciembre de 2026). El botón se habilita solo cuando coincide, con un texto de ayuda visible (patrón de ADR-0011 §5), y el servidor lo vuelve a comprobar.
- **Endpoint** `POST /api/v1/account/deletions`, fuera de `/api/v1/auth/**` (que es público y al que el frontend nunca envía `Authorization`).
- **Política de datos:** sigue en la versión **1.0**. En «¿Cómo ejercerlos?» se agrega una línea informativa con un enlace a «Mi cuenta»: «También puedes eliminar tu cuenta y todos tus datos tú mismo desde «Mi cuenta». Lo hacemos de inmediato.». Es un medio para ejercer un derecho que la política ya reconoce, no un cambio del tratamiento, así que no exige volver a aceptarla (decisión del responsable del tratamiento, 14 de diciembre de 2026). La línea llega con la página «Mi cuenta» en el frontend.

### Riesgos aceptados

- **Token de acceso vigente:** como en ADR-0014, un token ya emitido vale hasta 15 minutos. Tras el borrado, los cuadernos y la cuenta no existen: el `GET` devuelve vacío o 404, el `PUT` del editor da 404 y el refresh da 401. Solo un `POST /notebooks` deliberado con ese token podría crear un cuaderno huérfano. Una lista de cuentas borradas consultada al validar el JWT se puede agregar con HU-26.
- **Carrera de eventos:** un `NotebookCreated` o `UserRegistered` que `metrics` procese después de `UserDeleted` (o que se republique al reiniciar) deja una fila de uso con un UUID que ya no identifica a nadie, es decir, un dato anónimo. `SendEmailVerificationService` ya ignora usuarios que no existen.
- **Copias y proveedores:** los correos ya enviados quedan en el buzón del usuario, y Resend conserva sus registros de envío según su política de encargado. Los respaldos llegan con HU-27, que deberá fijar su retención en la política.
- **Los totales de métricas bajan** cuando alguien elimina su cuenta; OE-5 y HU-22 lo deben tener en cuenta.

## Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| *Soft delete* o anonimizar la fila del usuario | Obligaría a liberar el correo cambiándolo y deja datos sin finalidad (Ley 1581, principio de finalidad). |
| Anonimizar los eventos de uso (UUID aleatorio) | Conservaría los totales históricos de OE-5, pero exige cambiar la política (versión 1.1 y que todos vuelvan a aceptarla, sin flujo para eso). Se puede reconsiderar con HU-22. |
| Pedir también la contraseña | Más seguro ante un token robado, pero cambia el criterio de aceptación de HU-04. |
| `DELETE /api/v1/account` con cuerpo | La semántica de un cuerpo en DELETE no está definida. |
| Leer el correo del JWT para «Mi cuenta» | El JWT no lo trae: ADR-0009 solo pone `sub` y `role`. |
| Tabla de lápidas para la carrera de eventos | Más esquema para un caso de milisegundos. |

## Consecuencias

**Positivas:** se cumple RF-04 y el derecho de supresión de la Ley 1581 sin que `identity` conozca a los demás módulos; todas las sesiones se cierran; el correo queda libre para registrarse de nuevo.

**Negativas (costos aceptados):** los de la sección «Riesgos aceptados», y que la eliminación no se puede deshacer.

**Cómo se verifica:** `UserTests`, `DeleteAccountServiceTests`, `GetAccountServiceTests`, `AccountControllerTests`, `AccountDeletionIntegrationTests` (las filas de `identity` desaparecen, el refresh anterior da 401 y el mismo correo se registra otra vez), `AccountDeletionListenerModuleTests`, `UsageEventListenerModuleTests`, `AccountDeletionEndToEndIntegrationTests` (los cuadernos, temas, conceptos y eventos de uso del usuario llegan a 0 y no quedan publicaciones incompletas), `ModularityTests` y el E2E de eliminación de la cuenta.
