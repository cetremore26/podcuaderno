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
  - `adapters/supertonic/`: Supertonic 2 F3 int8 (MIT code of Supertone Inc.): text preparation,
    the flow of the model (`SupertonicEngine`) and ONNX Runtime Web (`supertonicRuntime.ts`, loaded
    only inside the speech worker). `adapters/synthetic/` is the voice of tests and of the E2E stack.
  - `adapters/models/`: downloads the voice once from Hugging Face, checks its SHA-256 and keeps it in
    Cache Storage. It is the only code of `core/audio` that may call `fetch`.
  - `adapters/opfs/`: one 16-bit WAV per segment in OPFS, `podcuaderno/audio/{sub}/{notebook}/{key}.wav`;
    the header is written last, so a file cut short is known to be incomplete.
  - `pcm/`: 44 100 → 22 050 Hz with a half-band filter, and WAV files.
  - `services/`: `GenerateNotebookSpeech` (skips what is stored, writes the rest, deletes what left
    the script) and the progress with the time left.
  - `worker/` and `client/`: the speech worker, the client that starts and pauses it (pausing
    terminates it), the Web Lock of one generation per browser, the journal that resumes a
    generation after the tab closes, and the storage estimates.
- `core/storage`: browser storage behind interfaces. `DraftStore` keeps the unsaved notebook changes in
  `localStorage`, one entry per user and notebook (ADR-0015); never the access token (ADR-0011).

Rules from docs/05 §6.2, enforced by ESLint:

- Rule 1: only `core/http` may call `fetch` or `XMLHttpRequest`.
- Rule 2: no framework imports (`react`, `@tanstack/*`, `react-hook-form`, ...).
- `core/` never imports from `app/`, `features/` or `shared/`.
- Rule 4: voice generation and audio assembly run in a Web Worker.
