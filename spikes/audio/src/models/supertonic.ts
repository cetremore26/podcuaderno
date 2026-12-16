import type { ModelFile } from './catalog';

/**
 * Supertonic 2 (Supertone Inc.), downloaded from Hugging Face at a fixed revision. The repository
 * is archived (read-only) since September 2026; the newer Supertonic 3 is out of the plan.
 */
export const SUPERTONIC_REPO = 'supertone-oss-archive/supertonic-2';
/** Commit of supertone-oss-archive/supertonic-2 checked on 2026-12-15. */
export const SUPERTONIC_REVISION = '7edbcd0bba8cd579100a353a9e0b2b49cad7c875';

function hf(path: string, bytes: number, sha256: string): ModelFile {
  return {
    url: `https://huggingface.co/${SUPERTONIC_REPO}/resolve/${SUPERTONIC_REVISION}/${path}`,
    bytes,
    sha256,
  };
}

/** The four ONNX graphs and the two JSON files every Supertonic voice shares (about 263 MB). */
export const SUPERTONIC_FILES = {
  durationPredictor: hf(
    'onnx/duration_predictor.onnx',
    1_521_526,
    '6d556b3691165c364be91dc0bd894656b5949f5acd2750d8ec2f954010845011',
  ),
  textEncoder: hf(
    'onnx/text_encoder.onnx',
    27_431_318,
    'dd5f535ed629f7df86071043e15f541ce1b2ab7f1bdbce4c7892b307bca79fa3',
  ),
  vectorEstimator: hf(
    'onnx/vector_estimator.onnx',
    132_471_364,
    '105e9d66fd8756876b210a6b4aa03fc393b1eaca3a8dadcc8d9a3bc785c86a35',
  ),
  vocoder: hf(
    'onnx/vocoder.onnx',
    101_405_066,
    '19bd51f47a186069c752403518a40f7ea4c647455056d2511f7249691ecddf7c',
  ),
  config: hf(
    'onnx/tts.json',
    8_699,
    'ee531d9af9b80438a2ed703e22155ee6c83b12595ab22fd3bb6de94c7502fe96',
  ),
  indexer: hf(
    'onnx/unicode_indexer.json',
    262_196,
    'b7662a73a0703f43b97c0f2e089f8e8325e26f5d841aca393b5a54c509c92df1',
  ),
} as const;

export interface SupertonicVoice {
  readonly id: string;
  readonly engine: 'supertonic';
  readonly label: string;
  readonly accent: string;
  readonly revision: string;
  /** Voice style (`style_ttl` and `style_dp`). */
  readonly style: ModelFile;
  readonly license: string;
  readonly attribution: string;
}

export const SUPERTONIC_LICENSE =
  'BigScience OpenRAIL-M (2022-08-18), con las restricciones de uso del anexo A';
const ATTRIBUTION =
  'Supertonic 2, de Supertone Inc. (huggingface.co/supertone-oss-archive/supertonic-2), bajo la licencia BigScience OpenRAIL-M. Voz generada por computador.';

export const SUPERTONIC_VOICES: readonly SupertonicVoice[] = [
  {
    id: 'supertonic-2-F1',
    engine: 'supertonic',
    label: 'Supertonic 2 F1',
    accent: 'español (variante no declarada)',
    revision: SUPERTONIC_REVISION,
    style: hf(
      'voice_styles/F1.json',
      420_050,
      '6106950ebeb8a5da29ea22075f605db659cd07dbc288a68292543d9129aa250f',
    ),
    license: SUPERTONIC_LICENSE,
    attribution: ATTRIBUTION,
  },
  {
    id: 'supertonic-2-M1',
    engine: 'supertonic',
    label: 'Supertonic 2 M1',
    accent: 'español (variante no declarada)',
    revision: SUPERTONIC_REVISION,
    style: hf(
      'voice_styles/M1.json',
      420_510,
      'a04c823cbda6dd1c7de131ec68fea83bbb70d7f29d61623304eb871e3b83b5a1',
    ),
    license: SUPERTONIC_LICENSE,
    attribution: ATTRIBUTION,
  },
];
