# core/

Framework-free logic shared by every feature, testable without a browser.
Nothing here imports React, TanStack Query or React Hook Form, and `core/` depends only on `core/`.

Areas:

- `core/http`: the only code that talks to the network. `requestJson` adds the
  `/api/v1` base path, the bearer token and turns RFC 9457 problem details into `ApiError`
  (`isProblem` checks its `type` and `code`).
  - `session.ts` keeps the access token only in memory and notifies subscribers (ADR-0011). Its
    `subject` is the `sub` claim, read without verifying it, to keep apart the drafts of each user.
  - `refreshSession.ts` renews it with the `HttpOnly` refresh cookie: a single renewal in flight,
    serialized across tabs with the Web Locks API, because the backend rotates the refresh token
    and treats a reused one as theft (ADR-0009).
  - A 401 triggers one renewal and one retry; a token close to its expiry is renewed first.
    Requests with `{ authenticated: false }` (the `/auth/**` endpoints) never send `Authorization`.
- `core/audio`: in-browser voice and audiobook assembly (ADR-0018, ADR-0021).
  - `script/`: the text to listen to of a concept (HU-12), the speech script of a notebook
    (`buildSpeechScript`: «Tema: …» per topic, title + 0.6 s + text per concept) and the key of
    each segment (`segmentKey`: SHA-256 of the voice, the model revision, the speed and the
    prepared texts, so only what changed is generated again).
  - `text/`: Spanish normalization for a voice that reads characters: numbers, dates, times,
    ordinals, units, signs, acronyms, Roman numerals and respelled anglicisms.
  - `adapters/supertonic/`: the text preparation and chunking of Supertonic (MIT, Supertone Inc.).
- `core/storage`: browser storage behind interfaces. `DraftStore` keeps the unsaved notebook changes in
  `localStorage`, one entry per user and notebook (ADR-0015); never the access token (ADR-0011).

Rules from docs/05 §6.2, enforced by ESLint:

- Rule 1: only `core/http` may call `fetch` or `XMLHttpRequest`.
- Rule 2: no framework imports (`react`, `@tanstack/*`, `react-hook-form`, ...).
- `core/` never imports from `app/`, `features/` or `shared/`.
- Rule 4: voice generation and audio assembly run in a Web Worker.
