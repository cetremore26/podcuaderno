/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Contact email for data protection requests, shown on the privacy policy page. Empty until published. */
  readonly VITE_PRIVACY_CONTACT_EMAIL?: string;
  /** `synthetic` for the voice of the E2E stack (ADR-0021 §18); anything else is Supertonic. */
  readonly VITE_VOICE_ENGINE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
