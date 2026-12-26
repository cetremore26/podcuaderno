/**
 * The voice of Sprint 4: Supertonic 2 F3 int8 (ADR-0018 §1, ADR-0021 §1), downloaded from Hugging
 * Face at fixed revisions, never `main`, and checked against the SHA-256 of each file before it is
 * kept. Sizes and hashes were checked on 2026-12-15 (docs/licencias.md).
 */

export interface ModelFile {
  readonly url: string;
  readonly bytes: number;
  /** SHA-256 of the file in hexadecimal (the LFS object id on Hugging Face). */
  readonly sha256: string;
}

/** Supertonic 2 (Supertone Inc.); the repository is archived (read-only) since September 2026. */
export const SUPERTONIC_REPO = 'supertone-oss-archive/supertonic-2';
export const SUPERTONIC_REVISION = '7edbcd0bba8cd579100a353a9e0b2b49cad7c875';

/** The int8 vector estimator and vocoder of sherpa-onnx (k2-fsa), the same model quantized. */
export const SUPERTONIC_INT8_REPO = 'csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06';
export const SUPERTONIC_INT8_REVISION = '5dec5897b86e2b293790eedb5e1f561a3295651f';

function file(repo: string, revision: string, path: string, bytes: number, sha256: string) {
  return { url: `https://huggingface.co/${repo}/resolve/${revision}/${path}`, bytes, sha256 };
}

function base(path: string, bytes: number, sha256: string): ModelFile {
  return file(SUPERTONIC_REPO, SUPERTONIC_REVISION, path, bytes, sha256);
}

function int8(path: string, bytes: number, sha256: string): ModelFile {
  return file(SUPERTONIC_INT8_REPO, SUPERTONIC_INT8_REVISION, path, bytes, sha256);
}

/** The files of one Supertonic voice: four ONNX graphs, two JSON files and the voice style. */
export interface SupertonicFiles {
  readonly durationPredictor: ModelFile;
  readonly textEncoder: ModelFile;
  readonly vectorEstimator: ModelFile;
  readonly vocoder: ModelFile;
  readonly config: ModelFile;
  readonly indexer: ModelFile;
  readonly style: ModelFile;
}

export interface VoiceDefinition {
  readonly id: string;
  /** What the page says about the voice (B35). */
  readonly description: string;
  /** Both revisions the files come from; part of the key of every segment (ADR-0021 §6). */
  readonly revision: string;
  readonly files: SupertonicFiles;
  readonly attribution: string;
}

export const SUPERTONIC_F3_INT8: VoiceDefinition = {
  id: 'supertonic-2-F3-int8',
  description: 'Voz femenina, acento latinoamericano.',
  revision: `${SUPERTONIC_REVISION}+${SUPERTONIC_INT8_REVISION}`,
  files: {
    durationPredictor: base(
      'onnx/duration_predictor.onnx',
      1_521_526,
      '6d556b3691165c364be91dc0bd894656b5949f5acd2750d8ec2f954010845011',
    ),
    textEncoder: base(
      'onnx/text_encoder.onnx',
      27_431_318,
      'dd5f535ed629f7df86071043e15f541ce1b2ab7f1bdbce4c7892b307bca79fa3',
    ),
    vectorEstimator: int8(
      'vector_estimator.int8.onnx',
      40_686_657,
      '9cce89801068dc998719fbc91777f99f3f4d16ee36592281f8703f32e305daa2',
    ),
    vocoder: int8(
      'vocoder.int8.onnx',
      25_977_132,
      'db99c36fb871fbfb128b903662995f2e22213e875f2434f319f8d10ee0f10e90',
    ),
    config: base(
      'onnx/tts.json',
      8_699,
      'ee531d9af9b80438a2ed703e22155ee6c83b12595ab22fd3bb6de94c7502fe96',
    ),
    indexer: base(
      'onnx/unicode_indexer.json',
      262_196,
      'b7662a73a0703f43b97c0f2e089f8e8325e26f5d841aca393b5a54c509c92df1',
    ),
    style: base(
      'voice_styles/F3.json',
      419_887,
      '7eda5bccb4e6eb7f228fa182462d5fcf982d77628234603599027f0734d70c29',
    ),
  },
  attribution: 'Voz generada por computador (Supertonic 2, de Supertone).',
};

/** Every file of a voice, in the order they are downloaded. */
export function voiceFiles(voice: VoiceDefinition): ModelFile[] {
  return Object.values(voice.files);
}

/** Bytes downloaded the first time the voice is used (about 92 MB for F3 int8). */
export function downloadBytes(voice: VoiceDefinition): number {
  return voiceFiles(voice).reduce((total, model) => total + model.bytes, 0);
}
