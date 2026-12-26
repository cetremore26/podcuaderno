# Podcuaderno

**Turn your study notes into an audiobook.**
Paste or upload your notes, review the topics Podcuaderno detects, and download an audiobook with a bookmark for every topic and concept, ready for any audiobook app.

> 🚧 **Status:** v0.1.0: accounts, notebooks, import and editor. In-browser voice next (v0.2.0). Public beta planned for April 2027. See the [release notes](docs/notas-de-version.md) (in Spanish).

## Why

Many students also work and commute. Podcuaderno lets them review **their own notes, exactly as they wrote them**, on the bus or at the gym, and jump straight to any concept, instead of listening to an AI summary of their material.

## Planned features (v1.0, free)

- [x] Accounts with email verification, password recovery and account deletion.
- [x] Import plain text and Markdown, with automatic topic and concept detection.
- [ ] Import Word (DOCX).
- [x] Editor to rename, reorder, merge and split topics and concepts, with an optional text for audio per concept.
- [ ] Free voice generated **in the browser**: zero server cost, and notes never leave the device.
- [ ] Export as **M4B** (a chapter marker per concept) or **MP3** per topic.
- [ ] Guest mode with no sign-up.

**v2 (premium):** natural neural voice generated on the server, monthly plans and usage limits.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React · TypeScript · Vite · TanStack Query |
| In-browser audio | Open-source TTS model on WebAssembly, Web Workers, IndexedDB |
| Backend | Java 25 · Spring Boot 4 · Spring Modulith · Spring Security (JWT) |
| Database | PostgreSQL · Flyway |
| Quality | JUnit Jupiter 6 · Testcontainers · ArchUnit · Spring Modulith · Vitest · Playwright · SonarCloud |
| Build | Gradle (Kotlin DSL) · pnpm |
| Delivery | Docker · GitHub Actions |

## Architecture

A **modular monolith** in which each business module (`identity`, `notebooks`, `importing`, `metrics`) follows **Clean Architecture with ports and adapters**. Modules communicate through domain events, and automated tests (Spring Modulith + ArchUnit) enforce the architecture rules on every pull request.

See [docs/05_Arquitectura_y_Diseno.md](docs/05_Arquitectura_y_Diseno.md) and the [architecture decision records](docs/adr/).

## Getting started

**Prerequisites:** only [Docker](https://docs.docker.com/get-docker/) with Docker Compose.
For local development you also need Java 25, Node 22 and pnpm.

Start the whole stack (PostgreSQL, Mailpit, backend and frontend) with one command:

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| App | `http://localhost:3000` |
| API | `http://localhost:8080` |
| OpenAPI | `http://localhost:8080/swagger-ui.html` |
| Health | `http://localhost:8080/actuator/health` |
| Mailpit | `http://localhost:8025` |

The app serves the API under `/api/` from the same origin, so no CORS setup is needed locally.

**Emails stay local.** Every email the app sends (the account verification link and the password reset link) is caught by Mailpit: open `http://localhost:8025` to read it. Nothing reaches a real inbox unless the `SMTP_*` variables point to Resend (see the table below and ADR-0012).

**Importing notes.** After logging in, "Importar apuntes" takes pasted text or a `.txt`, `.md`, `.markdown` or Word `.docx` file of up to 5 MB. Markdown headings (`#` for topics, `##` for concepts) and the Word styles Heading 1 and Heading 2 («Título 1» and «Título 2») become the structure, and the Word «Title» style becomes the suggested name; notes without headings become one topic with a concept per paragraph. Code blocks, tables, images, HTML, text boxes, equations, footnotes and the table of contents are left out, because they cannot be listened to, and the preview says how many. A Word file with a password is rejected with its own message (ADR-0020). Nothing is stored until you confirm the preview and save the notebook, which holds up to 200 000 characters and 5 000 concepts (RNF-11, ADR-0013).

**Editing notebooks.** Opening a notebook from "Mis cuadernos" opens its editor: add, rename and delete topics and concepts, edit titles and texts, merge a concept with the next one or split it at the cursor. Every change is saved automatically, one second after typing stops and at once after a structural change. Without connection the changes wait on this device (also across a reload) and are sent when it is back; if the same notebook changed in another tab or device, the editor asks which version to keep (ADR-0015). Topics and concepts are reordered by dragging their ⠿ handle (a long press on touch screens, or Space and the arrow keys), or with the "Subir", "Bajar" and "Mover a otro tema" buttons (ADR-0016). Each concept can have a **text for audio**, which says how it should sound without changing the text shown (HU-12); both the shown and the listened text count against the 200 000-character limit.

**Deleting your account.** "Mi cuenta" shows your account and lets you delete it after typing your email. The account, its notebooks, consents and usage events are deleted at once, every session is closed, and the same email can register again (ADR-0017).

**Forgot your password?** The login page links to the recovery form. The reset link lasts 30 minutes, works once and closes every open session when the new password is saved (ADR-0014); locally it arrives in Mailpit.

The nginx of the `frontend` container accepts request bodies of up to 6 MB (`client_max_body_size`, enough for a 5 MB file plus the multipart envelope) and limits `POST /api/v1/imports` to 20 requests per minute per IP with bursts of 10; above that it answers 429.

A `.env` file is **optional**: every setting has a default. To override ports or credentials, copy the example and edit it (never commit `.env`):

```bash
cp .env.example .env
```

**Port 5432 already in use?** If a local PostgreSQL is running, publish the container on another port:

```bash
POSTGRES_PORT=5433 docker compose up --build
```

or set `POSTGRES_PORT=5433` in `.env`. The same applies to `BACKEND_PORT`, `FRONTEND_PORT`, `MAILPIT_UI_PORT` and `MAILPIT_SMTP_PORT`.

Other optional settings (all documented in `.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `FRONTEND_URL` | `http://localhost:3000` | Base URL of the links in the emails; must match `FRONTEND_PORT`, or the tunnel address when testing on a phone. |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Origins allowed by CORS; add the tunnel address when testing on a phone. |
| `PRIVACY_CONTACT_EMAIL` | empty | Contact email shown on the privacy policy page; empty means it has not been published yet. |
| `JWT_SECRET` | empty | Base64 of 32+ bytes that signs the access tokens; empty means a random key per start (ADR-0009). |
| `REFRESH_COOKIE_SECURE` | `true` | `Secure` flag of the refresh cookie; set it to `false` only for Safari against plain-http localhost. |
| `SMTP_*`, `MAIL_FROM` | Mailpit | Real email delivery through Resend (ADR-0012). |

Stop the stack with `docker compose down` (add `-v` to also delete the database volume).

## Testing on a phone over HTTPS

A phone needs HTTPS to use the app: OPFS, Cache Storage, `crypto.subtle`, `SharedArrayBuffer` and the `Secure` session cookie only work in a secure context, so `http://192.168.x.x:3000` is not enough. A Cloudflare quick tunnel gives the local stack a temporary HTTPS address, without an account and without installing anything on the phone (ADR-0021).

1. Install `cloudflared` once (on Windows: `winget install --id Cloudflare.cloudflared`).
2. Start the stack: `docker compose up -d --build --wait`.
3. In another terminal, open the tunnel and leave it open:

   ```bash
   cloudflared tunnel --config cloudflared-quick.yml --url http://localhost:3000
   ```

   It prints an address like `https://palabras-al-azar.trycloudflare.com`; it may take a few seconds to answer. The `--config` file stops cloudflared from using a named tunnel of `~/.cloudflared/config.yml`, which would answer 404.
4. Put that address in `.env` (create it from `.env.example` if you do not have one):

   ```bash
   FRONTEND_URL=https://palabras-al-azar.trycloudflare.com
   ALLOWED_ORIGINS=https://palabras-al-azar.trycloudflare.com,http://localhost:3000
   ```

5. Restart the backend so it reads them: `docker compose up -d backend`.
6. Open the address in Safari on the phone and log in.

Good to know:

- The address changes every time the tunnel starts: repeat steps 3 to 5.
- While the tunnel is open anyone with the address can reach the app. Use test accounts only and close it with Ctrl+C when you finish.
- Why `ALLOWED_ORIGINS`: behind the tunnel the browser sends the `https://` origin, while the backend receives plain HTTP from nginx, so Spring treats the request as cross-origin and rejects it unless the origin is allowed.
- Verification and password reset emails still arrive in Mailpit, at `http://localhost:8025` on the computer, unless the `SMTP_*` variables point to Resend.
- The voice models are downloaded by the phone directly from Hugging Face, not through the tunnel.

## Local development

### Backend

```bash
cd backend
./gradlew bootTestRun        # starts the API with a PostgreSQL container (Testcontainers)
```

Or use the PostgreSQL service from Docker Compose:

```bash
docker compose up -d postgres
cd backend
./gradlew bootRun
```

Quality checks:

```bash
./gradlew build              # format check, tests (including architecture rules) and coverage gate
./gradlew spotlessApply      # format the code
```

The Spring Modulith module documentation is generated in `backend/build/spring-modulith-docs`.

### Frontend

```bash
cd frontend
pnpm install
pnpm dev                     # http://localhost:5173, proxies /api to http://localhost:8080
```

Quality checks:

```bash
pnpm lint                    # ESLint, including the import boundary rules
pnpm test                    # Vitest unit and architecture tests
pnpm test:coverage           # the same with coverage (coverage/lcov.info feeds SonarCloud)
pnpm test:e2e                # Playwright smoke tests (run `pnpm exec playwright install chromium` once)
```

Copy `frontend/.env.example` to `frontend/.env.local` to set build-time variables such as `VITE_PRIVACY_CONTACT_EMAIL`.

**Full end-to-end tests** (registration, verification email, login and first notebook; Markdown import from upload to the editor; password reset with the emailed link; editing a notebook with autosave, text for audio, keyboard dragging, moving, splitting, merging and offline saving; account deletion and registering again with the same email), at desktop size and 360 px. They need the whole stack, because they read the emails from the Mailpit API:

```bash
docker compose up -d --build --wait
cd frontend
E2E_BASE_URL=http://localhost:3000 MAILPIT_URL=http://localhost:8025 pnpm test:e2e
```

Without those variables the end-to-end tests are skipped and only the smoke test runs against `vite preview`. The CI job `E2E` runs the full suite the same way.

## Contributing / branching

- The repository follows **Gitflow** ([ADR-0006](docs/adr/0006-flujo-de-trabajo-gitflow.md)): `main` holds released versions and `develop` integrates the work in progress.
- Create `feature/*`, `docs/*`, `chore/*` or `ci/*` branches from `develop` and open pull requests against `develop`; `release/x.y.z` and `hotfix/x.y.z` branches bring versions to `main` with an annotated `vX.Y.Z` tag.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) with a scope, for example `feat(notebooks): ...`.
- CI (backend, frontend, end-to-end and Docker Compose checks) must pass before merging.

## Project documentation (in Spanish)

| | Document |
|---|---|
| 01 | [Project charter](docs/01_Formulacion_y_Constitucion.md) |
| 02 | [Scope and requirements](docs/02_Alcance_y_Especificacion_de_Requisitos.md) |
| 03 | [Backlog, user stories and use cases](docs/03_Backlog_Historias_y_Casos_de_Uso.md) |
| 04 | [Stakeholder and project management](docs/04_Gestion_de_Interesados_y_del_Proyecto.md) |
| 05 | [Architecture and design](docs/05_Arquitectura_y_Diseno.md) |

## Repository structure

```text
podcuaderno/
├── backend/              Spring Boot API (modular monolith)
├── frontend/             React SPA
├── docs/                 Project documentation and ADRs
├── .github/              CI workflows, Dependabot and templates
├── cloudflared-quick.yml Quick tunnel settings to test on a phone over HTTPS
└── docker-compose.yml    Local stack: PostgreSQL, Mailpit, backend and frontend
```

## License

All rights reserved for now. The license will be defined in an ADR before the public beta.

## Author

**Sebastián** · Software development student (SENA, ADSO) · Medellín, Colombia
