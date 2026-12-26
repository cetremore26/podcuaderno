# Arquitectura y diseño

**Proyecto:** Podcuaderno
**Documento:** Arquitectura de software, diseño y estándares de código
**Versión:** 1.0 (borrador)
**Fecha:** 26 de diciembre de 2026
**Autor:** Sebastián

---

## 1. Propósito y principios

Este documento define cómo se construye Podcuaderno: la arquitectura, las reglas de dependencia, cómo se aplican SOLID y Clean Architecture, los estándares de código y cómo se verifica todo de forma automática.

**Principios rectores:**

1. **El negocio en el centro.** Las reglas de los cuadernos, temas y conceptos no dependen de Spring, de la base de datos ni de React.
2. **Las dependencias apuntan hacia adentro.** Lo técnico (web, base de datos, voz, correo) depende del negocio, nunca al revés.
3. **Límites claros entre módulos.** Cada módulo expone una API pública pequeña; lo demás es interno.
4. **Las reglas se verifican con pruebas, no con buena voluntad.** Si una regla de arquitectura se rompe, el pipeline falla.
5. **Pragmatismo.** Cada abstracción debe resolver un problema real: cambiar de proveedor, probar sin infraestructura o aislar un módulo. Se evita la arquitectura por moda (sección 12).

## 2. Vista de contexto (C4, nivel 1)

```mermaid
flowchart TB
    Est([Estudiante<br/>invitado o registrado])
    Adm([Administrador])
    SYS[Podcuaderno<br/>Aplicación web]
    MAIL[[Servicio de correo<br/>transaccional]]
    AZ[[Azure AI Speech<br/>v2]]
    MP[[Mercado Pago<br/>v2]]
    APPS[[Apps de audiolibros<br/>BookPlayer, Apple Books]]
    HF[[Hugging Face<br/>modelos de voz]]

    Est -- importa apuntes, edita,<br/>genera y descarga --> SYS
    Adm -- consulta métricas --> SYS
    SYS -- verificación y<br/>recuperación de cuenta --> MAIL
    SYS -. voz premium .-> AZ
    SYS -. suscripciones .-> MP
    Est -- abre el M4B en --> APPS
    SYS -- descarga los modelos de voz<br/>(revisión fija y SHA-256) --> HF
```

## 3. Vista de contenedores (C4, nivel 2)

| Contenedor | Tecnología | Responsabilidad |
|---|---|---|
| SPA | React + TypeScript + Vite | Interfaz, editor, generación de voz gratuita y armado del audiolibro en el navegador. |
| Motor de audio | WebAssembly dentro de Web Workers: ONNX Runtime Web con Supertonic 2 o Piper (ADR-0018) y mediabunny (ADR-0019) | Sintetizar voz y armar el M4B sin bloquear la interfaz. |
| Caché local | IndexedDB, Cache Storage y OPFS | Cuadernos del modo invitado (IndexedDB); modelos de voz verificados (Cache Storage); audio generado de cada concepto y audiolibro mientras se arma (OPFS). El audio va en OPFS y no en IndexedDB desde [ADR-0021](adr/0021-generacion-de-la-voz-del-cuaderno.md). |
| API | Java 25 + Spring Boot 4 (monolito modular) | Cuentas, cuadernos, importación, métricas; en la v2, voz premium y suscripciones. |
| Base de datos | PostgreSQL | Datos de usuarios, cuadernos y eventos de uso. |

El diagrama de contenedores está en el documento 02, sección 3.2.

## 4. Estilo arquitectónico

**Monolito modular** (ADR-0001) en el que **cada módulo aplica Clean Architecture implementada con puertos y adaptadores** (ADR-0002).

- *Monolito modular:* un solo despliegue, pero dividido en módulos de negocio independientes, con límites verificados por Spring Modulith. Si algún día un módulo necesita escalar por separado (por ejemplo, la voz premium), se puede extraer como servicio sin reescribir el resto.
- *Clean Architecture con puertos y adaptadores:* dentro de cada módulo, el dominio y los casos de uso no conocen la tecnología. Se comunican con el exterior por **puertos** (interfaces) que implementan los **adaptadores**.

```mermaid
flowchart LR
    subgraph Adaptadores de entrada
        WEB[Controladores REST]
        EVT_IN[Listeners de eventos]
    end
    subgraph Aplicación
        PIN[Puertos de entrada<br/>casos de uso]
        SVC[Servicios de aplicación]
        POUT[Puertos de salida]
    end
    subgraph Dominio
        DOM[Entidades, objetos de valor,<br/>eventos y reglas]
    end
    subgraph Adaptadores de salida
        JPA[Persistencia JPA]
        MAIL[Correo]
        TTS[Proveedor de voz]
    end

    WEB --> PIN
    EVT_IN --> PIN
    PIN --> SVC
    SVC --> DOM
    SVC --> POUT
    JPA -. implementa .-> POUT
    MAIL -. implementa .-> POUT
    TTS -. implementa .-> POUT
```

**Regla de dependencia:** Adaptadores → Aplicación → Dominio. El dominio no importa nada de las otras capas. Los adaptadores de salida implementan las interfaces que define la aplicación (inversión de dependencias).

## 5. Backend

### 5.1 Módulos

El código usa nombres en inglés (ADR-0005). La tabla relaciona cada módulo con el término del negocio.

| Módulo (código) | Negocio | Responsabilidad | Puede depender de |
|---|---|---|---|
| `identity` | Identidad | Registro, verificación, inicio de sesión, recuperación y eliminación de cuenta, consentimientos. | `shared` |
| `notebooks` | Cuadernos | Cuadernos, temas y conceptos; reglas de edición y de propiedad. | `shared` y los eventos de `identity` (`identity :: events`, ADR-0017) |
| `importing` | Importación | Leer TXT, Markdown y DOCX (Apache POI, [ADR-0020](adr/0020-importacion-de-word.md)) y detectar la estructura. No guarda nada: devuelve una vista previa. | `shared` |
| `metrics` | Métricas | Registrar eventos de uso agregados y calcular las métricas del panel. | `shared` y los eventos de `identity` y `notebooks` |
| `shared` | Núcleo compartido | Tipos comunes (`UserId`, errores base), configuración de seguridad y manejo global de errores. | — |
| `premiumvoice` (v2) | Voz premium | Cola de trabajos y síntesis con el proveedor de voz. | `shared` |
| `subscriptions` (v2) | Suscripciones | Planes, pagos, límites de uso. | `shared` |

**Ningún módulo de negocio depende de otro.** Cuando uno necesita reaccionar a algo que pasa en otro, lo hace por **eventos de dominio** (ADR-0003):

```mermaid
flowchart LR
    ID[identity] -- UserDeleted --> NB[notebooks]
    ID -- UserDeleted --> MT[metrics]
    ID -- UserRegistered --> MT
    NB -- NotebookCreated --> MT
```

Ejemplo: al eliminar una cuenta, `identity` publica `UserDeleted`. `notebooks` borra los cuadernos de ese usuario y `metrics` borra sus eventos, sin que `identity` sepa que esos módulos existen.

### 5.2 Estructura de paquetes de un módulo

```text
com.podcuaderno.notebooks
├── domain                         ← Java puro: sin Spring, sin JPA, sin Jackson
│   ├── model
│   │   ├── Notebook.java          (raíz del agregado)
│   │   ├── Topic.java
│   │   ├── Concept.java
│   │   ├── NotebookId.java        (objeto de valor, record)
│   │   └── Title.java             (objeto de valor con validación)
│   ├── event
│   │   └── NotebookCreated.java
│   └── exception
│       └── ConceptNotFoundException.java
├── application
│   ├── port
│   │   ├── in                     ← casos de uso (interfaces)
│   │   │   ├── CreateNotebookUseCase.java
│   │   │   └── MoveConceptUseCase.java
│   │   └── out                    ← lo que la aplicación necesita del exterior
│   │       └── NotebookRepository.java
│   └── service                    ← implementación de los casos de uso
│       ├── CreateNotebookService.java
│       └── MoveConceptService.java
└── adapter
    ├── in
    │   ├── web                    ← controladores, DTO de petición y respuesta
    │   └── event                  ← listeners de eventos de otros módulos
    └── out
        └── persistence            ← entidades JPA, repositorios Spring Data, mappers
```

Notas (ADR-0010):
- El puerto `DomainEventPublisher` no se repite en cada módulo: vive en `shared.application.port.out` y lo implementa `shared.adapter.out.event.SpringDomainEventPublisher`.
- Además de `adapter.out.persistence`, los adaptadores de salida pueden vivir en `adapter.out.email` (envío de correo) y `adapter.out.security` (hash de contraseñas, firma de tokens, límite de intentos). Son los únicos paquetes de adaptadores que reconoce ArchUnit; uno nuevo exige ampliar la regla `cleanLayers`.
- ADR-0013 agrega `adapter.out.document` (lectores de archivos de `importing`, adaptador `documentReading` en `cleanLayers`).

### 5.3 Responsabilidades y reglas por capa

| Capa | Contiene | Reglas |
|---|---|---|
| Dominio | Agregados, entidades, objetos de valor, eventos y excepciones de dominio. | Java puro. Protege sus invariantes: un objeto de dominio nunca queda en estado inválido. Sin getters/setters ciegos: métodos con intención (`moveConcept`, `rename`). |
| Aplicación | Casos de uso, puertos de entrada y de salida. | Orquesta: carga, invoca al dominio, guarda y publica eventos. Verifica la propiedad del recurso. Define el límite de la transacción (`@Transactional` se permite solo aquí). No contiene reglas de negocio. |
| Adaptadores de entrada | Controladores REST, DTO, listeners. | Traducen HTTP o eventos a llamadas de casos de uso. Validan formato (Bean Validation). Sin lógica de negocio. |
| Adaptadores de salida | JPA, correo, proveedores externos. | Implementan los puertos de salida. Las entidades JPA son distintas de las de dominio y se convierten con mappers. |

### 5.4 Ejemplo completo: mover un concepto a otro tema

> **Nota:** este ejemplo es **ilustrativo** de las capas. El editor real no tiene un endpoint por operación: guarda una instantánea de los temas y conceptos con versión (`PUT /api/v1/notebooks/{id}`), y mover, unir y dividir son transformaciones del modelo del frontend. El contrato vigente está en [ADR-0015](adr/0015-edicion-de-cuadernos-y-guardado-automatico.md).

**Dominio:** la regla vive en el agregado.

```java
public class Notebook {
    private final NotebookId id;
    private final UserId owner;
    private final List<Topic> topics;

    public void moveConcept(ConceptId conceptId, TopicId targetTopicId, int position) {
        Topic source = topicContaining(conceptId);
        Topic target = topic(targetTopicId);
        Concept concept = source.remove(conceptId);
        target.insert(concept, position);   // Topic valida la posición y reordena
    }

    public boolean isOwnedBy(UserId userId) {
        return owner.equals(userId);
    }
    // ...
}
```

**Puerto de entrada** (lo que la aplicación ofrece):

```java
public interface MoveConceptUseCase {
    void move(MoveConceptCommand command);
}

public record MoveConceptCommand(UserId requester, NotebookId notebookId,
                                 ConceptId conceptId, TopicId targetTopicId, int position) {}
```

**Puerto de salida** (lo que la aplicación necesita):

```java
public interface NotebookRepository {
    Optional<Notebook> findById(NotebookId id);
    void save(Notebook notebook);
}
```

**Servicio de aplicación:** orquesta, sin reglas de negocio.

```java
@Service
@Transactional
class MoveConceptService implements MoveConceptUseCase {
    private final NotebookRepository notebooks;

    MoveConceptService(NotebookRepository notebooks) {   // inyección por constructor
        this.notebooks = notebooks;
    }

    @Override
    public void move(MoveConceptCommand cmd) {
        Notebook notebook = notebooks.findById(cmd.notebookId())
                .filter(n -> n.isOwnedBy(cmd.requester()))
                .orElseThrow(() -> new NotebookNotFoundException(cmd.notebookId()));
        notebook.moveConcept(cmd.conceptId(), cmd.targetTopicId(), cmd.position());
        notebooks.save(notebook);
    }
}
```

Si el cuaderno es de otro usuario, se responde igual que si no existiera (404), para no revelar que existe.

**Adaptador de entrada:**

```java
@RestController
@RequestMapping("/api/v1/notebooks/{notebookId}/concepts")
class ConceptController {
    private final MoveConceptUseCase moveConcept;

    @PatchMapping("/{conceptId}/position")
    ResponseEntity<Void> move(@PathVariable UUID notebookId, @PathVariable UUID conceptId,
                              @Valid @RequestBody MoveConceptRequest body,
                              @AuthenticationPrincipal AuthenticatedUser user) {
        moveConcept.move(body.toCommand(user.id(), notebookId, conceptId));
        return ResponseEntity.noContent().build();
    }
}
```

**Adaptador de salida:** implementa `NotebookRepository` con Spring Data JPA y convierte entre `NotebookJpaEntity` y `Notebook` con un mapper.

**Qué se gana:**
- El dominio se prueba con pruebas unitarias puras, en milisegundos y sin base de datos.
- El servicio se prueba con un repositorio falso en memoria.
- Cambiar JPA por otra tecnología solo toca el adaptador.

### 5.5 Flujo: importar apuntes y crear un cuaderno

```mermaid
sequenceDiagram
    actor E as Estudiante
    participant UI as SPA (React)
    participant IC as ImportController<br/>(importing)
    participant IS as ImportDocumentService
    participant R as DocumentReader<br/>(estrategia por formato)
    participant D as StructureDetector<br/>(dominio)
    participant NC as NotebookController<br/>(notebooks)
    participant NS as CreateNotebookService
    participant DB as PostgreSQL

    E->>UI: Sube apuntes.docx
    UI->>IC: POST /api/v1/imports (multipart)
    IC->>IS: import(command)
    IS->>R: read(file) [DocxReader]
    R-->>IS: RawDocument
    IS->>D: detect(rawDocument)
    D-->>IS: DetectedStructure
    IS-->>IC: vista previa
    IC-->>UI: 200 OK (temas y conceptos propuestos)
    E->>UI: Revisa y confirma
    UI->>NC: POST /api/v1/notebooks (estructura confirmada)
    NC->>NS: create(command)
    NS->>DB: guardar cuaderno
    NS-->>NS: publicar NotebookCreated
    NC-->>UI: 201 Created
```

El módulo `importing` no conoce a `notebooks`: devuelve una vista previa y es el frontend el que confirma la creación. Así cada módulo tiene una sola razón para cambiar.

Contrato vigente desde el Sprint 2 ([ADR-0013](adr/0013-importacion-de-apuntes.md)):
- `POST /api/v1/imports` acepta `multipart/form-data` con la parte `file` (`.txt`, `.md`, `.markdown` o, desde el Sprint 4, `.docx`, que lee `DocxDocumentReader` según [ADR-0020](adr/0020-importacion-de-word.md)) o JSON `{"text": "…"}` para el texto pegado. Exige sesión y responde 200 con la vista previa (`suggestedTitle`, `structure`, conteos, elementos omitidos y temas con sus conceptos). No guarda nada.
- El servicio elige el lector con `DocumentReaderFactory`, una clase Java pura de `importing.application.port.out` que construye una `@Configuration` del adaptador `adapter.out.document` con los `DocumentReader` disponibles.
- `POST /api/v1/notebooks` recibe `{title, topics?}` con la estructura confirmada y responde 201 con la cabecera `Location: /api/v1/notebooks/{id}`. `GET /api/v1/notebooks/{id}` devuelve el cuaderno con sus temas y conceptos.

### 5.6 Manejo de errores

- El dominio lanza excepciones con significado de negocio (`ConceptNotFoundException`, `InvalidTitleException`).
- Un único `@RestControllerAdvice` en `shared` las traduce a respuestas con formato **Problem Details** (RFC 9457), que Spring soporta con `ProblemDetail`.
- Nunca se devuelven trazas de error ni mensajes internos al cliente.

| Situación | Código HTTP | Tipo (`type`) |
|---|---|---|
| Datos con formato inválido | 400 | `/errors/validation` |
| No autenticado o token vencido | 401 | `/errors/unauthenticated` |
| Credenciales o sesión inválidas (inicio de sesión fallido, refresh token inválido) | 401 | `/errors/unauthenticated` (mensaje genérico) |
| Recurso inexistente o de otro usuario | 404 | `/errors/not-found` |
| Archivo o petición demasiado grande (más de 5 MB) | 413 | `/errors/payload-too-large` |
| Conflicto con el estado actual (por ejemplo, el cuaderno cambió en otro dispositivo) | 409 | `/errors/conflict`, con la propiedad `code` |
| Regla de negocio violada (por ejemplo, posición inválida) | 422 | `/errors/business-rule`, con la propiedad `code` |
| Demasiadas peticiones | 429 | `/errors/rate-limit`, con la cabecera `Retry-After` y la propiedad `retryAfterSeconds` |
| Error inesperado | 500 | `/errors/internal` (se registra con un ID de correlación) |

El `title` y el `detail` de los Problem Details van en inglés porque los consume el frontend; la interfaz muestra al usuario un mensaje en español según el `type`.

Las reglas de negocio llevan además una propiedad `code` (por defecto `business-rule`) para que el frontend distinga los casos sin leer el `detail`: por ejemplo `email-not-verified`, `invalid-verification-token`, `outdated-privacy-policy`, `invalid-email`, `invalid-password` e `invalid-title`. El Sprint 2 agrega `unsupported-file-type`, `unreadable-file`, `empty-document`, `text-too-long`, `too-many-concepts`, `notebook-too-long` e `invalid-password-reset-token`. El Sprint 3 agrega `invalid-structure` y `email-confirmation-mismatch` (422) y `notebook-changed` (409, [ADR-0015](adr/0015-edicion-de-cuadernos-y-guardado-automatico.md)). El Sprint 4 agrega `protected-file` (422, un Word con contraseña, [ADR-0020](adr/0020-importacion-de-word.md)).

### 5.7 Validación en tres niveles

1. **Formato** (adaptador de entrada): Bean Validation en los DTO (`@NotBlank`, `@Size`).
2. **Reglas de negocio** (dominio): los objetos de valor y agregados validan sus invariantes al crearse y al cambiar.
3. **Autorización** (aplicación): cada caso de uso verifica que el usuario sea dueño del recurso.

### 5.8 Seguridad

- Spring Security vive en `shared` (adaptador). Los casos de uso reciben un `UserId`, nunca objetos de Spring Security.
- JWT de acceso de corta duración y refresh token en cookie `HttpOnly` (ver RNF-01 en el documento 02).
- Resumen de [ADR-0009](adr/0009-autenticacion-y-sesiones.md): contraseñas con Argon2id; token de acceso JWT HS256 de 15 minutos; refresh token opaco de 14 días, guardado como hash SHA-256, que rota en cada renovación y revoca toda su familia si se reutiliza; cookie `pc_refresh` con `HttpOnly`, `Secure`, `SameSite=Strict` y `Path=/api/v1/auth`; CORS con lista blanca; 5 intentos fallidos en 15 minutos por correo y luego 429; respuestas genéricas que no revelan si un correo está registrado.
- Los controladores reciben el usuario como `@AuthenticationPrincipal AuthenticatedUser user` (`record AuthenticatedUser(UserId id)`, en `shared`) y pasan `user.id()` al caso de uso.
- Los logs nunca incluyen contraseñas, tokens ni contenido de los apuntes.

### 5.9 Persistencia

- PostgreSQL con migraciones versionadas en **Flyway**; nunca `ddl-auto=update` fuera de las pruebas.
- Identificadores UUID generados por la aplicación, no por la base de datos, para que el dominio pueda crearlos.
- Entidades JPA separadas del dominio (costo aceptado en ADR-0002).
- Las consultas de listas usan proyecciones y `JOIN FETCH` cuando hace falta, para evitar el problema N+1.

## 6. Frontend

### 6.1 Estructura por funcionalidades

```text
frontend/src
├── app/                    ← enrutamiento, proveedores globales, layout
├── features/               ← una carpeta por funcionalidad de negocio
│   ├── auth/
│   ├── notebooks/
│   ├── editor/             ← editor del cuaderno, guardado automático (ADR-0015)
│   ├── import/
│   ├── generation/         ← pantalla del audio del cuaderno (ADR-0021)
│   ├── privacy/            ← política de datos pública y su versión
│   ├── account/            ← Mi cuenta y eliminación de la cuenta (ADR-0017)
│   └── admin/
│       └── (cada una con) components/  hooks/  api/  model/
├── core/                   ← lógica sin React, independiente de la interfaz
│   ├── audio/              ← voz del cuaderno (ADR-0018, ADR-0019 y ADR-0021)
│   │   ├── text/           ← normalización del español (números, siglas, símbolos)
│   │   ├── script/         ← texto para escuchar, guion del audio y claves de segmento
│   │   ├── ports/          ← VoiceEngine, AudioStore, AudiobookAssembler (interfaces)
│   │   ├── models/         ← catálogo de voces: archivos, revisiones y SHA-256
│   │   ├── adapters/
│   │   │   ├── models/     ← descarga y caché verificada de modelos (único fetch)
│   │   │   ├── supertonic/ ← Supertonic 2 sobre ONNX Runtime Web
│   │   │   ├── synthetic/  ← voz sintética determinista para pruebas y el CI
│   │   │   └── opfs/       ← segmentos WAV en OPFS
│   │   ├── pcm/            ← diezmador a 22 050 Hz y WAV de 16 bits
│   │   ├── services/       ← GenerateNotebookSpeech (caso de uso) y progreso
│   │   ├── worker/         ← entrada del Worker de generación y su protocolo
│   │   └── client/         ← cliente del Worker, Web Lock, diario y espacio
│   ├── storage/            ← almacenamiento local detrás de interfaces: DraftStore
│   │                         (borradores del editor en localStorage, ADR-0015)
│   └── http/               ← cliente HTTP, renovación de tokens, errores
└── shared/                 ← componentes de interfaz genéricos, utilidades
```

### 6.2 Reglas del frontend

1. **Los componentes no llaman a `fetch`.** Usan hooks, que usan la capa `api/`. Fuera de `core/http`, solo `core/audio/adapters/models` puede usar `fetch`, para descargar los modelos de voz (ADR-0021).
2. **`core/` no importa React.** Es TypeScript puro y se prueba sin navegador.
3. **Una funcionalidad no importa los archivos internos de otra.** Cada una expone su API en un `index.ts`.
4. **La voz y el armado del audio corren en un Web Worker**, para que la interfaz no se congele mientras se procesa (el hilo principal y el event loop quedan libres).
5. **Estado del servidor con TanStack Query** (caché, reintentos, sincronización). Estado local con el estado de React; se agrega una librería global solo si hace falta.
6. **Formularios con React Hook Form y validación con Zod**, con los mismos límites que el backend.
7. **Voz y audiolibro sin sorpresas en el dispositivo** (ADR-0018 y ADR-0019):
   - los modelos se descargan en una revisión fija y con el SHA-256 verificado;
   - hay un solo motor de voz cargado a la vez;
   - espeak-ng (GPL) se carga solo con la voz davefx; en el Sprint 4 solo hay Supertonic y una prueba impide que entre código GPL al build hasta el ADR de licencia (ADR-0021);
   - mediabunny va en un solo fragmento del build;
   - los temporales de OPFS se borran después de guardar.
8. **Sin atributos `style` en línea:** la CSP con `style-src 'self'` los bloquea. Se prohíben los atributos `style` en el HTML y `setAttribute('style', …)`. Se admite la prop `style` de React solo para valores calculados (las transformaciones de dnd-kit), porque React la aplica por CSSOM y la CSP no la bloquea; el E2E comprueba que no hay violaciones de la CSP (ADR-0021, T4).

### 6.2.1 Cómo quedó el Sprint 1

- **Sesión.** `core/http/session.ts` guarda el token de acceso solo en memoria. `core/http/refreshSession.ts` lo renueva con la cookie `HttpOnly`: una sola renovación en curso y, entre pestañas, serializada con la Web Locks API (ADR-0009 y ADR-0011). `requestJson` agrega el token, lo renueva si está por vencer, reintenta una vez tras un 401 y nunca envía `Authorization` a `/api/v1/auth/**`.
- **Errores.** El frontend distingue los problemas por `type` y por `code` (`isProblem`), nunca por el texto del `detail`.
- **Rutas privadas.** `RequireSession` recupera la sesión tras recargar la página o lleva a `/iniciar-sesion` y, al entrar, devuelve a la página que se quería abrir.
- **Componentes compartidos.** `shared/components` tiene `Button`, `TextField`, `CheckboxField` y `Alert`, con la ayuda y el error asociados por `aria-describedby`. Los diálogos usan el `<dialog>` nativo.
- **Variables de build.** Solo para datos públicos: `VITE_PRIVACY_CONTACT_EMAIL` es el correo de contacto de la política de datos; si está vacío, la página dice que se publicará pronto.
- **Pruebas.** Las pruebas de componentes simulan la capa `api/` con `vi.hoisted` y `vi.mock`, así respetan la regla 1 sin importar `api/` desde `components/`. El E2E de Playwright recorre registro, correo (leído desde la API de Mailpit), inicio de sesión y primer cuaderno contra el stack de Docker Compose, en escritorio y a 360 px.

### 6.2.2 Cómo quedó el Sprint 2

- **Importación orquestada por el frontend.** `features/import` resuelve los dos pasos en la misma ruta, `/cuadernos/importar`: primero el origen (texto pegado o archivo) y después la vista previa. El backend solo propone la estructura (`POST /api/v1/imports`) y no guarda nada. Al confirmar, el frontend crea el cuaderno con `POST /api/v1/notebooks` y los temas de la vista previa, usando `useCreateNotebook` del `index.ts` de `notebooks`, y abre la página del cuaderno. Mientras se ve la vista previa, el formulario del origen sigue montado pero oculto, así que al volver se conserva lo pegado o el archivo elegido. Los límites (5 MB, 200 000 caracteres y 5 000 conceptos) se repiten a propósito en `features/import/model/limits.ts`, y el comentario de esa copia lo explica.
- **`NotebookOutline` compartido.** Muestra los temas en `<h2>` y los conceptos en `<details>` nativos, que se abren con el teclado. Lo usan la página de solo lectura `/cuadernos/:notebookId` y la vista previa. `formatOutlineSummary` arma el resumen («3 temas · 5 conceptos · 214 caracteres») con `Intl.NumberFormat('es-CO')`.
- **`FormData` en `requestJson`.** Con un cuerpo `FormData` el cliente no fija `Content-Type`, para que el navegador ponga el *boundary* del *multipart*. Los 413 y 429 de nginx llegan sin Problem Details, así que la importación los distingue por el estado HTTP.
- **Componentes y hooks compartidos.** `TextAreaField` comparte con `TextField` los mensajes de ayuda y de error (`FieldMessages`). `EmailLinkRequestForm` es el formulario común para pedir un enlace por correo, sea de verificación o de recuperación, y su respuesta nunca revela si la cuenta existe. `useMutationOnce` envía una sola vez por vista la confirmación de un enlace, también bajo StrictMode.
- **Recuperación de contraseña.** `/restablecer-contrasena#token=…` lee el token del fragmento, lo borra de la barra de direcciones y comprueba el enlace apenas se abre. Al guardar la contraseña nueva, la pestaña olvida su sesión, porque el servidor revocó todas, y el inicio de sesión muestra el aviso que recibe en el `state` de la navegación (`noticeFromState`).
- **Pruebas.** Los E2E cubren la importación de Markdown, desde la subida hasta la página del cuaderno, y la recuperación de contraseña con el enlace leído en Mailpit, que busca por `to:` y `subject:`. Los ayudantes de cuentas y de correo están en `e2e/support`.

### 6.2.3 Cómo quedó el Sprint 3

- **Editor con modelo puro.** `features/editor/model` tiene, sin React, las operaciones sobre la estructura (agregar, renombrar, mover, unir, dividir y el texto para audio), la validación de los límites (`validation.ts`, la misma regla de las dos sumas de 200 000 caracteres del backend) y la igualdad de contenido. Los componentes solo llaman a esas funciones con `apply(cambio, tipo)` de `useEditor`. La página reemplaza la vista de solo lectura de `/cuadernos/:notebookId`, y `NotebookOutline` queda solo para la vista previa de la importación.
- **`AutosaveQueue`.** La cola del guardado automático también es TypeScript puro y se prueba con temporizadores falsos. Guarda un segundo después de dejar de escribir (como máximo cada 10 s) y al instante tras un cambio de estructura, con un solo `PUT` en curso. Reintenta a los 2, 5 y 10 s, luego cada 30 s y con el evento `online`. Ante un 409 trae la versión actual: si el servidor ya tiene lo mismo sigue sin avisar, y si no, abre el diálogo de conflicto. Un 404 deja el cuaderno como eliminado (ADR-0015). `useAutosave` la enlaza con React y, al salir de la página, envía lo pendiente.
- **`DraftStore`.** `core/storage/draftStore.ts` guarda en `localStorage` una instantánea por usuario y cuaderno (`podcuaderno:draft:{sub}:{notebookId}`), con el `sub` leído del JWT. Si `localStorage` no está disponible, usa un almacén que no guarda nada. Al abrir el cuaderno, el borrador se descarta, se envía o lleva al conflicto, según la versión. `useLogout` borra los borradores del usuario directamente desde `core/storage` (no desde `features/editor`, para no crear un ciclo entre funcionalidades), y `editor/index.ts` expone `hasEditorDrafts` y `clearEditorDrafts` para el aviso del encabezado y la eliminación de la cuenta.
- **`Dialog` en `shared`.** El `<dialog>` nativo pasó de `features/notebooks` a `shared/components`, porque ahora lo usan el editor, el encabezado y los cuadernos. `TextField` y `TextAreaField` aceptan un `id`, para mover el foco a un campo después de una acción.
- **dnd-kit con botones.** `SortableOutline` es el único lugar que conoce dnd-kit: los sensores (pulsación larga de 200 ms en pantallas táctiles y teclado), los anuncios en español y la detección de colisiones. Qué significa soltar lo decide la función pura `model/dropToMove.ts`. Con el teclado, las flechas recorren los lugares del esquema de uno en uno, también cuando hay un concepto abierto, e incluyen el final de cada tema. Los botones «Subir», «Bajar» y «Mover a otro tema» de los diálogos de acciones son la alternativa accesible al arrastre (ADR-0016). Tras mover, el foco vuelve a la manija.
- **`features/account`.** «Mi cuenta» (`/mi-cuenta`) y la eliminación (`/mi-cuenta/eliminar`) están dentro de `RequireSession`. La confirmación con el correo es un esquema de Zod que ignora mayúsculas y espacios. Al terminar, la pestaña olvida el token, vacía la caché de TanStack Query y los borradores del editor, y lleva al inicio con el aviso `account-deleted` (`noticeFromState`, ahora exportado por `auth`).
- **Pruebas.** Las pruebas de componentes del editor dividen sus casos por tema (edición, sin conexión, reordenar, unir y dividir, texto para audio) y limpian `localStorage` antes de cada caso, porque el editor que se cierra guarda su borrador. Los E2E nuevos editan un cuaderno, incluido el arrastre con el teclado y el guardado sin conexión (`context.setOffline`), y eliminan la cuenta para volver a registrarse con el mismo correo. `e2e/support/notebooks.ts` comparte los pasos de la importación.

### 6.2.4 Cómo quedó el Sprint 4

- **Importar Word.** El frontend sabe que el archivo es un Word por la extensión y usa el mismo `POST /api/v1/imports` de ADR-0013. La vista previa agrega los omitidos nuevos (cuadros de texto, ecuaciones, notas al pie y tabla de contenido), y `.doc`, `.odt` y `protected-file` tienen su propio mensaje en `features/import/model/errorMessages.ts`. Si el Word trae un párrafo con el estilo «Título», ese es el nombre sugerido del cuaderno.
- **`core/audio` en capas.** `text/` normaliza el español (números, porcentajes, años y una lista de pronunciaciones en `respellings.ts`); `script/` arma el guion (`SpeechScript`) y la clave de cada segmento (`SegmentKey`, el SHA-256 del formato, la voz, la revisión del modelo, la velocidad y el texto preparado). Ni los ids ni las posiciones entran en la clave, así que mover un concepto o un tema no regenera nada. `services/GenerateNotebookSpeech` salta lo que ya existe, sintetiza el resto en orden y, al terminar, borra lo que ya no está en el guion. Todo esto es TypeScript puro.
- **Adaptadores.** `adapters/models/modelStore` descarga los modelos una vez, comprueba su tamaño y SHA-256 y los guarda en Cache Storage (la única excepción de `fetch` fuera de `core/http`). `adapters/supertonic` carga ONNX Runtime solo dentro del Worker, con hasta 4 hilos cuando la página está aislada (`crossOriginIsolated`). La velocidad 1,0 de la interfaz es 1,05 en el motor, el valor normal del ejemplo oficial. `adapters/opfs` escribe cada segmento como WAV en `podcuaderno/audio/{sub}/{notebookId}/{clave}.wav`: primero las muestras y después la cabecera, así que un archivo cortado se reconoce y se borra. `adapters/synthetic` es la voz del E2E (`VITE_VOICE_ENGINE=synthetic`).
- **Worker, candado y diario.** `client/SpeechGenerationClient` corre una generación por Worker; pausar termina el Worker, lo que libera la memoria del modelo y conserva lo escrito. `client/generationLock` deja una sola generación por navegador con la Web Locks API. `client/generationJournal` guarda en `localStorage` (`podcuaderno:speech:{sub}:{notebookId}`) si la generación quedó en curso, en pausa o con el estado `left` (se salió a otra página de la app, lo que pausa sin preguntar). Al volver, una generación que quedó en curso sigue sola; tras dos cierres seguidos en el mismo segmento no sigue y sugiere un computador (R-15).
- **`features/generation`.** `/cuadernos/:id/audio` (B35 a B38) muestra el estado de cada concepto, el porcentaje y el tiempo restante (`progressEstimator`, un promedio móvil de segundos por carácter), el espacio estimado y el libre, «▶ Escuchar» de un concepto ya generado y el borrado del audio. La pantalla queda encendida con la Wake Lock API mientras genera, y los lectores de pantalla solo oyen el inicio, el 25, 50 y 75 % y el final. `index.ts` expone `deleteNotebookAudio` y `deleteUserAudio`, que usan `notebooks` y `account` al eliminar un cuaderno o la cuenta; al cerrar sesión el audio se conserva.
- **Aislamiento entre orígenes.** nginx envía COOP `same-origin`, COEP `require-corp` y CORP, y sirve los `.wasm` de `/vendor/` con caché inmutable. El E2E falla si hay violaciones de la CSP. Para probar en un iPhone se usa el túnel rápido de Cloudflare con `cloudflared-quick.yml` (README).
- **Pruebas.** Los E2E con la voz sintética generan, recargan a la mitad, editan un concepto y borran el audio. `e2e/real-voice.spec.ts` (`@voz-real`) descarga el modelo real y se corre a mano, fuera del CI. En un iPhone 15 Pro, por el túnel, se generaron 20 000 caracteres en unos 6 min con 4 hilos y se comprobaron la reanudación, la pausa, la regeneración de un solo concepto y la importación de Word (ADR-0021, «Resultado»).

### 6.3 Ejemplo: inversión de dependencias en el motor de voz

```ts
// core/audio/ports/VoiceEngine.ts
export interface VoiceEngine {
  prepare(text: string): PreparedText;            // pura: sirve para calcular la clave
  init(onProgress?: DownloadListener): Promise<void>;
  synthesize(prepared: PreparedText): Promise<SpeechAudio>;
  dispose(): Promise<void>;
}

// core/audio/services/GenerateNotebookSpeech.ts
export class GenerateNotebookSpeech {
  constructor(
    private readonly voice: VoiceEngine,          // no sabe qué motor es
    private readonly store: AudioStore,           // segmentos WAV en OPFS
  ) {}

  async execute(script: SpeechScript, onProgress: ProgressListener): Promise<void> {
    // por cada segmento: si su clave ya está guardada, se salta; si no, se sintetiza
  }
}
```

La v1.0 usa un adaptador de voz en WebAssembly. En la v2, un `PremiumVoiceEngine` llama a la API del servidor e implementa la misma interfaz. `GenerateNotebookSpeech` no cambia, y HU-19 lo compone con el `AudiobookAssembler` para armar el M4B (ADR-0021).

## 7. SOLID aplicado en este proyecto

| Principio | Dónde y cómo se aplica |
|---|---|
| **S** · Responsabilidad única | Un servicio por caso de uso (`MoveConceptService`, `CreateNotebookService`). `importing` solo lee y detecta; no guarda. El controlador solo traduce HTTP. |
| **O** · Abierto/Cerrado | Los lectores de documentos implementan `DocumentReader`. Agregar PDF en la v3 es crear `PdfReader`; no se modifica nada existente. Igual con los motores de voz. |
| **L** · Sustitución de Liskov | Todo adaptador de un puerto cumple el mismo contrato: el repositorio en memoria de las pruebas y el de JPA son intercambiables. Las pruebas de contrato del puerto corren contra ambos. |
| **I** · Segregación de interfaces | Puertos pequeños y por necesidad: `LoadNotebookPort` y `SaveNotebookPort` pueden separarse si un caso de uso solo lee. Los casos de uso tienen interfaces propias, no una interfaz gigante `NotebookService`. |
| **D** · Inversión de dependencias | La aplicación define `NotebookRepository`, `EmailSender`, `TokenIssuer`, `VoiceEngine`; la infraestructura los implementa. Inyección por constructor en todo el código, sin `@Autowired` en atributos. |

## 8. Patrones de diseño usados

| Patrón | Dónde | Para qué |
|---|---|---|
| Repository | `NotebookRepository`, `UserRepository` | Aislar el negocio de la base de datos. |
| Adapter | Adaptadores JPA, de correo, de voz y de pagos | Conectar tecnologías externas con los puertos. |
| Strategy | `DocumentReader` (TXT, MD, DOCX) y `VoiceEngine` | Cambiar el algoritmo según el formato o el plan. |
| Factory | `DocumentReaderFactory` | Elegir el lector según el tipo de archivo. |
| Observer (eventos de dominio) | `UserDeleted`, `NotebookCreated` | Comunicar módulos sin acoplarlos. |
| Aggregate y Value Object (DDD) | `Notebook`, `Title`, `NotebookId` | Proteger las reglas del negocio. |
| DTO | Peticiones y respuestas REST | No exponer el dominio en la API. |
| Builder (pruebas) | Constructores de datos de prueba | Pruebas legibles. |

## 9. Estándares de código y buenas prácticas

### 9.1 Generales

- **Idioma:** código, nombres y mensajes de commit en inglés; documentación y textos de la interfaz en español (ADR-0005).
- **Nombres que expliquen la intención:** `calculateRemainingCharacters`, no `calc`; nada de abreviaturas ni de nombres como `data`, `info` o `manager`.
- **Funciones cortas que hagan una sola cosa.** Guía: menos de 20 líneas; si se pasa, se revisa en el code review.
- **Sin números ni textos mágicos:** constantes con nombre o configuración.
- **Comentarios solo para explicar el porqué**, no el qué. Javadoc y TSDoc solo en las APIs públicas de los módulos.
- **Inmutabilidad por defecto:** `record` y campos `final` en Java; `const` y `readonly` en TypeScript.
- **Sin `null` en las APIs del dominio:** `Optional` en los retornos que pueden no tener valor.
- **Formato automático:** Spotless (Java) y Prettier (TypeScript), aplicados en el pipeline. No se discute el formato en las revisiones.
- **Boy Scout Rule:** deja el código un poco mejor de como lo encontraste.

### 9.2 Git y revisión

- Flujo Gitflow (ADR-0006): ramas `feature/`, `docs/`, `chore/` y `ci/` desde `develop`; `release/` y `hotfix/` hacia `main`.
- Conventional Commits: `feat(notebooks): allow moving concepts between topics`.
- Pull requests pequeños (idealmente menos de 400 líneas cambiadas) y enlazados a su historia.
- **Checklist del pull request:**
  - [ ] Cumple los criterios de aceptación de la historia.
  - [ ] Las pruebas cubren los casos normales y los de error.
  - [ ] Respeta la regla de dependencia (lo verifica el pipeline).
  - [ ] No hay lógica de negocio en controladores, componentes ni adaptadores.
  - [ ] No hay secretos, datos personales ni contenido de apuntes en los logs.
  - [ ] La documentación afectada está actualizada.

## 10. Estrategia de pruebas por capa

| Capa | Tipo de prueba | Herramientas | Qué se busca |
|---|---|---|---|
| Dominio | Unitarias puras | JUnit Jupiter 6, AssertJ | Reglas e invariantes. Cobertura objetivo ≥ 90 %. |
| Aplicación | Unitarias con dobles de los puertos | JUnit Jupiter 6, Mockito o implementaciones en memoria | Orquestación, permisos, eventos publicados. |
| Adaptadores web | De rebanada | `@WebMvcTest` | Rutas, validación, códigos HTTP, formato de errores. |
| Adaptadores de persistencia | De integración | Testcontainers con PostgreSQL real | Mapeos, consultas, migraciones. |
| Módulos | De módulo | `@ApplicationModuleTest` (Spring Modulith) | Que cada módulo arranque aislado y que publique o reciba sus eventos. |
| Arquitectura | De arquitectura | ArchUnit, Spring Modulith | Reglas de dependencia y límites entre módulos. |
| Frontend `core/` | Unitarias | Vitest | Lógica del audio y de la caché, sin navegador. |
| Frontend componentes | De componentes | Vitest + Testing Library | Comportamiento visible para el usuario. |
| Sistema | Extremo a extremo | Playwright | Flujo completo: registrarse, importar, editar, generar y descargar. En el CI la voz es `SyntheticVoiceEngine` (`VITE_VOICE_ENGINE=synthetic`); el motor real se prueba a mano con `@voz-real` (ADR-0021). |

## 11. Verificación automática de la arquitectura

Las reglas se ejecutan como pruebas en cada pull request (ADR-0004).

**Límites entre módulos** con Spring Modulith:

```java
class ModularityTests {
    @Test
    void modulesRespectTheirBoundaries() {
        ApplicationModules.of(PodcuadernoApplication.class).verify();
    }
}
```

Verifica que no haya ciclos entre módulos y que ningún módulo use clases internas de otro.

**Regla de dependencia dentro de cada módulo** con ArchUnit:

```java
@AnalyzeClasses(packages = "com.podcuaderno")
class CleanArchitectureTests {

    @ArchTest
    static final ArchRule domainIsFrameworkFree = noClasses()
            .that().resideInAPackage("..domain..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "org.springframework..", "jakarta.persistence..", "com.fasterxml..", "tools.jackson..");

    @ArchTest
    static final ArchRule cleanLayers = onionArchitecture()
            .domainModels("..domain..")
            .applicationServices("..application..")
            .adapter("web", "..adapter.in.web..")
            .adapter("events", "..adapter.in.event..")
            .adapter("persistence", "..adapter.out.persistence..");

    @ArchTest
    static final ArchRule noFieldInjection = noFields()
            .should().beAnnotatedWith("org.springframework.beans.factory.annotation.Autowired");
}
```

Configuración de Spring Modulith (ADR-0008): `shared` es un módulo abierto (`OPEN`) que consumen todos los módulos; los eventos de dominio se exponen como la interfaz nombrada `events` (`<módulo>.domain.event`); y las reglas de ArchUnit toleran los paquetes vacíos (`withOptionalLayers(true)` y `allowEmptyShould(true)`), para que la estructura se pueda crear de forma incremental.

**Convenciones de nombres verificadas** (ArchUnit):

| Elemento | Convención |
|---|---|
| Puerto de entrada | Interfaz `*UseCase` en `application.port.in` |
| Comando | Record `*Command` en `application.port.in` |
| Servicio de aplicación | Clase `*Service` en `application.service` que implementa un `*UseCase`; único lugar con `@Transactional` |
| Puerto de persistencia | Interfaz `*Repository` en `application.port.out` |
| Controlador | `*Controller` con `@RestController` en `adapter.in.web` |
| Listener | `*Listener` en `adapter.in.event` |
| Entidad JPA | `*JpaEntity` con `@Entity` en `adapter.out.persistence` |
| Repositorio Spring Data | `*JpaRepository` en `adapter.out.persistence` |
| Mapper | `*Mapper` en un paquete `adapter` |
| Excepción | `*Exception` que extiende `RuntimeException`; las de dominio viven en `domain.exception` y extienden `DomainException` de `shared` |
| Evento de dominio | Record en `domain.event` |
| Identificador | Record `*Id` en `domain` |

**Reglas de dependencia adicionales:**

- la aplicación no depende de web, persistencia ni Security;
- `@Transactional` solo va en `application.service`;
- `shared` no depende de los módulos de negocio;
- no se usan `System.out` ni `java.util.logging`.

**Frontend:** reglas de importación con ESLint (`no-restricted-imports` o `eslint-plugin-boundaries`): `core/` no puede importar React ni `features/`, y una funcionalidad solo puede importar el `index.ts` de otra. Desde el Sprint 4: `fetch` solo en `core/http` y `core/audio/adapters/models`; una prueba de arquitectura impide que entre código GPL al build (`@diffusionstudio/piper-wasm` o `piper_phonemize*`) y otra compara las cabeceras de `vite preview` con las de nginx (ADR-0021).

## 12. Lo que NO se hace (para no caer en sobreingeniería)

- **No microservicios.** Un desarrollador y un solo despliegue (ADR-0001).
- **No CQRS ni Event Sourcing.** No hay un problema que lo justifique.
- **No interfaces para todo.** Solo para puertos (límites con el exterior) y casos de uso. Una clase de dominio o un mapper no llevan interfaz.
- **No capas vacías.** Si un caso de uso es una lectura simple, se permite que el servicio consulte el puerto y devuelva una proyección, sin pasar por el agregado completo.
- **No librerías de mapeo "mágicas" al inicio.** Mappers escritos a mano y probados; se reconsidera MapStruct si los mappers se vuelven repetitivos.
- **No optimizar antes de medir.** El rendimiento se mejora con datos de k6 y de producción.

## 13. Lenguaje ubicuo

| Negocio (español) | Código (inglés) |
|---|---|
| Cuaderno | `Notebook` |
| Tema | `Topic` |
| Concepto | `Concept` |
| Texto para audio | `spokenText` |
| Usuario | `User` |
| Consentimiento | `Consent` |
| Enlace de verificación de correo | `EmailVerificationToken` |
| Sesión renovable (refresh token) | `RefreshToken` |
| Usuario autenticado en una petición | `AuthenticatedUser` |
| Política de datos (versión aceptada) | `PrivacyPolicy` / `PRIVACY_POLICY_VERSION` |
| Token de acceso en memoria | `AccessToken` (`core/http/session.ts`) |
| Evento de uso | `UsageEvent` |
| Tipo de evento de uso | `UsageEventType` |
| Importación / vista previa | `Import` / `ImportPreview` (DTO de respuesta) |
| Documento leído, en bloques limpios | `RawDocument` |
| Estructura detectada (temas y conceptos propuestos) | `DetectedStructure` |
| Lector de un formato de archivo | `DocumentReader` |
| Detector de temas y conceptos | `StructureDetector` |
| Enlace de un solo uso (ciclo de vida común) | `SingleUseToken` |
| Enlace de recuperación de contraseña | `PasswordResetToken` |
| Cuaderno con sus temas y conceptos (lectura) | `NotebookDetails` |
| Revisión del cuaderno enviada por el editor (instantánea con versión) | `NotebookRevision` |
| Tema o concepto tal como lo envía el editor | `TopicDraft` / `ConceptDraft` |
| Texto para audio (objeto de valor; `NONE` si no hay) | `SpokenText` |
| Cola de guardado automático del editor | `AutosaveQueue` (frontend) |
| Borradores locales del editor | `DraftStore` (`core/storage`) |
| Cuenta eliminada (evento) | `UserDeleted` |
| Datos de «Mi cuenta» | `AccountDetails` |
| Cuaderno por crear, con o sin temas importados | `NewNotebook` |
| Esquema de temas y conceptos en pantalla | `NotebookOutline` (frontend) |
| Audiolibro | `Audiobook` |
| Guion del audio de un cuaderno | `SpeechScript` |
| Segmento del audio (anuncio de un tema o un concepto) | `SpeechSegment` |
| Clave de un segmento | `SegmentKey` |
| Almacén del audio generado (OPFS) | `AudioStore` |
| Almacén de modelos de voz (Cache Storage) | `ModelStore` |
| Generar la voz del cuaderno | `GenerateNotebookSpeech` |
| Motor de voz sintética para pruebas | `SyntheticVoiceEngine` |
| Lector de Word | `DocxDocumentReader` |
| Voz gratuita / premium | `BrowserVoiceEngine` / `PremiumVoiceEngine` |

## 14. Decisiones de arquitectura registradas

| ADR | Decisión |
|---|---|
| [ADR-0001](adr/0001-monolito-modular.md) | Monolito modular en lugar de microservicios. |
| [ADR-0002](adr/0002-clean-architecture-puertos-adaptadores.md) | Clean Architecture con puertos y adaptadores en cada módulo. |
| [ADR-0003](adr/0003-comunicacion-entre-modulos.md) | Comunicación entre módulos por eventos de dominio. |
| [ADR-0004](adr/0004-verificacion-automatica-arquitectura.md) | Verificación automática con ArchUnit y Spring Modulith. |
| [ADR-0005](adr/0005-idioma-del-codigo.md) | Código en inglés, documentación en español. |
| [ADR-0006](adr/0006-flujo-de-trabajo-gitflow.md) | Flujo de trabajo Gitflow con `main` y `develop`. |
| [ADR-0007](adr/0007-gradle-kotlin-dsl.md) | Gradle con Kotlin DSL para el backend. |
| [ADR-0008](adr/0008-configuracion-spring-modulith.md) | Configuración de Spring Modulith: `shared` abierto, eventos como interfaz nombrada y registro de publicaciones con JPA. |
| [ADR-0009](adr/0009-autenticacion-y-sesiones.md) | Autenticación y sesiones: Argon2id, JWT HS256, refresh token opaco con rotación y cookie `SameSite=Strict`. |
| [ADR-0010](adr/0010-datos-y-eventos-entre-modulos.md) | Sin claves foráneas entre módulos; eventos con tipos de `shared`; `DomainEventPublisher` en `shared`. |
| [ADR-0011](adr/0011-frontend-rutas-estilos-y-sesion.md) | Frontend: react-router en modo declarativo, CSS propio, `<dialog>` nativo y token en memoria. |
| [ADR-0012](adr/0012-proveedor-de-correo-resend.md) | Correo transaccional con Resend por SMTP; Mailpit en local y en el CI. |
| [ADR-0013](adr/0013-importacion-de-apuntes.md) | Importación de texto, TXT y Markdown: commonmark-java, reglas de detección, límites, endpoint con sesión y paquete `adapter.out.document`. |
| [ADR-0014](adr/0014-recuperacion-de-contrasena.md) | Recuperación de contraseña: tabla propia, `SingleUseToken`, enlace de 30 minutos y un solo uso, y revocación de las sesiones. |
| [ADR-0015](adr/0015-edicion-de-cuadernos-y-guardado-automatico.md) | Edición de cuadernos: instantánea con versión (`PUT` y 409), ids del cliente, persistencia por diferencias, guardado automático, borradores en el dispositivo y texto para audio. |
| [ADR-0016](adr/0016-arrastrar-y-soltar-accesible.md) | Arrastrar y soltar con dnd-kit, manija táctil, teclado con anuncios en español y botones Subir, Bajar y Mover a otro tema. |
| [ADR-0017](adr/0017-eliminacion-de-cuenta.md) | Eliminación de la cuenta: borrado físico confirmado con el correo, `UserDeleted` hacia `notebooks` y `metrics`, y página «Mi cuenta». |
| [ADR-0018](adr/0018-voz-en-el-navegador.md) | Voz gratuita en el navegador: Supertonic 2 F3 y M3 int8 por defecto y Piper davefx opcional, con espeak-ng (GPL) aparte; ONNX Runtime Web en WebAssembly y modelos con revisión fija. |
| [ADR-0019](adr/0019-armado-del-m4b-en-el-navegador.md) | Armado del M4B en el navegador: AAC con WebCodecs, mediabunny por partes en OPFS, capítulos QuickTime y Nero, BookPlayer recomendado en el iPhone y MP3 por tema como alternativa. |
| [ADR-0020](adr/0020-importacion-de-word.md) | Importación de Word con Apache POI: nivel de esquema y estilos de título, estilo «Título» como nombre sugerido, listas, elementos omitidos, `protected-file` y límites contra bombas ZIP y XXE. |
| [ADR-0021](adr/0021-generacion-de-la-voz-del-cuaderno.md) | Generación de la voz del cuaderno: guion y claves por segmento, WAV de 22 050 Hz en OPFS, un Worker por generación, diario para reanudar, aislamiento entre orígenes y CSP en nginx. |

Las decisiones pendientes (licencia del código y hosting) se registrarán como ADR-0022 en adelante.

## Historial de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 26 de noviembre de 2026 | Versión inicial. |
| 0.2 | 26 de noviembre de 2026 | Gitflow, Gradle y configuración de Modulith (ADR-0006 a ADR-0008); convenciones de nombres verificadas; JUnit Jupiter 6. |
| 0.3 | 26 de noviembre de 2026 | Sprint 1: autenticación y sesiones, datos y eventos entre módulos, y frontend (ADR-0009 a ADR-0011); `code`, `Retry-After` y 401 de inicio de sesión en los errores; adaptadores de salida de correo y seguridad. |
| 0.4 | 26 de noviembre de 2026 | Cierre del Sprint 1: cómo quedaron la sesión, los errores, las rutas privadas y las pruebas del frontend (§6.2.1); términos nuevos en el lenguaje ubicuo; ADR-0012 en la tabla de decisiones. |
| 0.5 | 27 de noviembre de 2026 | Sprint 2: contrato de importación con JSON y *multipart*, `DocumentReaderFactory` y paquete `adapter.out.document` (ADR-0013); 413 y códigos nuevos de error; recuperación de contraseña (ADR-0014); términos nuevos en el lenguaje ubicuo. |
| 0.6 | 11 de diciembre de 2026 | Cierre del Sprint 2: cómo quedaron la importación, `NotebookOutline`, el `FormData` en `requestJson`, `useMutationOnce`, `EmailLinkRequestForm` y la recuperación de contraseña en el frontend (§6.2.2); términos nuevos en el lenguaje ubicuo. |
| 0.7 | 14 de diciembre de 2026 | Sprint 3: `notebooks` escucha los eventos de `identity` (§5.1); el ejemplo de §5.4 queda como ilustrativo (ADR-0015); 409 `/errors/conflict` y códigos nuevos (§5.6); `editor/`, `account/` y `DraftStore` en el frontend (§6.1); términos nuevos en el lenguaje ubicuo; ADR-0015 a ADR-0017. |
| 0.8 | 15 de diciembre de 2026 | Cierre del Sprint 3: cómo quedaron el editor, `AutosaveQueue`, `DraftStore`, `Dialog` en `shared`, el arrastre con dnd-kit y sus botones, y `features/account` en el frontend (§6.2.3). |
| 0.9 | 26 de diciembre de 2026 | Cierre de los spikes de audio: Hugging Face en el contexto (§2), motor de audio y caché local (§3), adaptadores de `core/audio` (§6.1), reglas 7 y 8 del frontend (§6.2) y ADR-0018 y ADR-0019 (§14). |
| 1.0 | 26 de diciembre de 2026 | Sprint 4: audio en OPFS (§3, enmienda de ADR-0021); DOCX en `importing` y `protected-file` (§5.1, §5.5 y §5.6, ADR-0020); estructura de `core/audio` y `features/generation` (§6.1); reglas 1, 7 y 8 del frontend (§6.2); `VoiceEngine` y `GenerateNotebookSpeech` (§6.3); voz sintética en el E2E (§10); reglas nuevas de ESLint (§11); términos nuevos (§13); ADR-0020 y ADR-0021 (§14). |
| 1.1 | 26 de diciembre de 2026 | Cierre del Sprint 4: cómo quedaron la importación de Word, las capas de `core/audio`, el Worker, el candado y el diario de la generación, `features/generation`, el aislamiento entre orígenes y las pruebas (§6.2.4). |
