import type { ModelFile } from './catalog';

/**
 * Supertonic 2 (Supertone Inc.), downloaded from Hugging Face at a fixed revision. The repository
 * is archived (read-only) since September 2026; the newer Supertonic 3 is out of the plan.
 */
export const SUPERTONIC_REPO = 'supertone-oss-archive/supertonic-2';
/** Commit of supertone-oss-archive/supertonic-2 checked on 2026-12-15. */
export const SUPERTONIC_REVISION = '7edbcd0bba8cd579100a353a9e0b2b49cad7c875';

/**
 * The int8 build of sherpa-onnx (k2-fsa), mirrored on Hugging Face by its author: the vector
 * estimator and the vocoder are quantized; the other graphs and `tts.json` are byte-identical.
 */
export const SUPERTONIC_INT8_REPO = 'csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06';
/** Commit of the int8 mirror checked on 2026-12-15. */
export const SUPERTONIC_INT8_REVISION = '5dec5897b86e2b293790eedb5e1f561a3295651f';

function hf(path: string, bytes: number, sha256: string): ModelFile {
  return {
    url: `https://huggingface.co/${SUPERTONIC_REPO}/resolve/${SUPERTONIC_REVISION}/${path}`,
    bytes,
    sha256,
  };
}

function int8(path: string, bytes: number, sha256: string): ModelFile {
  return {
    url: `https://huggingface.co/${SUPERTONIC_INT8_REPO}/resolve/${SUPERTONIC_INT8_REVISION}/${path}`,
    bytes,
    sha256,
  };
}

/** The model files of one Supertonic voice (the style is per voice). */
export interface SupertonicModel {
  readonly durationPredictor: ModelFile;
  readonly textEncoder: ModelFile;
  readonly vectorEstimator: ModelFile;
  readonly vocoder: ModelFile;
  readonly config: ModelFile;
  readonly indexer: ModelFile;
}

/** The four ONNX graphs and the two JSON files every Supertonic voice shares (about 263 MB). */
export const SUPERTONIC_FILES: SupertonicModel = {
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
};

/** The same model with the int8 vector estimator and vocoder of sherpa-onnx (about 96 MB). */
export const SUPERTONIC_INT8_FILES: SupertonicModel = {
  ...SUPERTONIC_FILES,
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
};

export interface SupertonicVoice {
  readonly id: string;
  readonly engine: 'supertonic';
  readonly label: string;
  readonly accent: string;
  readonly revision: string;
  readonly model: SupertonicModel;
  /** Voice style (`style_ttl` and `style_dp`). */
  readonly style: ModelFile;
  readonly license: string;
  readonly attribution: string;
}

export const SUPERTONIC_LICENSE =
  'BigScience OpenRAIL-M (2022-08-18), con las restricciones de uso del anexo A';
const ATTRIBUTION =
  'Supertonic 2, de Supertone Inc. (huggingface.co/supertone-oss-archive/supertonic-2), bajo la licencia BigScience OpenRAIL-M. Voz generada por computador.';
const ATTRIBUTION_INT8 =
  'Supertonic 2, de Supertone Inc., bajo la licencia BigScience OpenRAIL-M, cuantizado a int8 por sherpa-onnx (huggingface.co/csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06). Voz generada por computador.';

/**
 * Styles checked for the accent on 2026-12-15 (minimal pairs such as «sumo/zumo»): F3 and M3
 * always say «z» and «c» as «s» (Latin American); F1 and M1 sometimes say them as in Spain.
 */
const STYLES = {
  F1: style('F1', 420_050, '6106950ebeb8a5da29ea22075f605db659cd07dbc288a68292543d9129aa250f'),
  M1: style('M1', 420_510, 'a04c823cbda6dd1c7de131ec68fea83bbb70d7f29d61623304eb871e3b83b5a1'),
  F3: style('F3', 419_887, '7eda5bccb4e6eb7f228fa182462d5fcf982d77628234603599027f0734d70c29'),
  M3: style('M3', 420_005, 'e8e77a56459e4dc8cdfeb88e6f778dc9a0adf22e1184414f4b0e82a5d1edbe72'),
};

function style(name: string, bytes: number, sha256: string): ModelFile {
  return hf(`voice_styles/${name}.json`, bytes, sha256);
}

const MIXED = 'español (mezcla: a veces pronuncia «z» y «c» como en España)';
const LATIN = 'latinoamericano (sesea)';

function voice(name: keyof typeof STYLES, accent: string, quantized: boolean): SupertonicVoice {
  return {
    id: `supertonic-2-${name}${quantized ? '-int8' : ''}`,
    engine: 'supertonic',
    label: `Supertonic 2 ${name}${quantized ? ' int8' : ''}`,
    accent,
    // The int8 voices name the mirror's commit: the two graphs that differ come from there.
    revision: quantized ? SUPERTONIC_INT8_REVISION : SUPERTONIC_REVISION,
    model: quantized ? SUPERTONIC_INT8_FILES : SUPERTONIC_FILES,
    style: STYLES[name],
    license: SUPERTONIC_LICENSE,
    attribution: quantized ? ATTRIBUTION_INT8 : ATTRIBUTION,
  };
}

export const SUPERTONIC_VOICES: readonly SupertonicVoice[] = [
  voice('F1', MIXED, false),
  voice('M1', MIXED, false),
  voice('F3', LATIN, false),
  voice('M3', LATIN, false),
  voice('F3', LATIN, true),
  voice('M3', LATIN, true),
];
