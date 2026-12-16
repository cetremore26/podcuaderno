/**
 * The voices under test, downloaded from Hugging Face at a fixed revision. Never from `main`, a tag
 * or a mirror: the versions of these voices before November 2026 (tag `v1.0.0` and its mirrors)
 * derived from `lessac`, whose licence is for research only (plan, §1.2.1).
 */

export const PIPER_REPO = 'rhasspy/piper-voices';
/** Commit of rhasspy/piper-voices checked on 2026-12-15 (voices retrained from CC0 / CC BY 4.0 bases). */
export const PIPER_REVISION = '58a8b9408e89ae616f72cdef2df05ebce43aa58d';

export interface ModelFile {
  readonly url: string;
  readonly bytes: number;
  /** SHA-256 of the file (the LFS object id on Hugging Face); MD5 from `voices.json` for reference. */
  readonly sha256: string;
  /** Only Piper publishes it (`voices.json`). */
  readonly md5?: string;
}

export interface PiperVoice {
  readonly id: string;
  readonly engine: 'piper';
  readonly label: string;
  readonly accent: string;
  readonly revision: string;
  readonly model: ModelFile;
  readonly config: ModelFile;
  /** Speaker of a multi-speaker model (`speaker_id_map`), if any. */
  readonly speaker?: { readonly name: string; readonly id: number };
  readonly license: string;
  readonly attribution?: string;
}

function hf(path: string): string {
  return `https://huggingface.co/${PIPER_REPO}/resolve/${PIPER_REVISION}/${path}`;
}

const DAVEFX = 'es/es_ES/davefx/medium/es_ES-davefx-medium';
const ALD = 'es/es_MX/ald/medium/es_MX-ald-medium';
const SHARVARD = 'es/es_ES/sharvard/medium/es_ES-sharvard-medium';

const sharvardModel: ModelFile = {
  url: hf(`${SHARVARD}.onnx`),
  bytes: 76_753_841,
  sha256: '234dc4cf0fdb53ccb76b9b2c4d7ef1330364762674c1b78c1b62d8608c528a54',
  md5: 'f1c228def498dbfefe3b946369510748',
};
const sharvardConfig: ModelFile = {
  url: hf(`${SHARVARD}.onnx.json`),
  bytes: 6_160,
  sha256: 'c3d92a576c2fb5ac5120c9feeb6dd09e6577a564e20c75b91981ee1ceb441a90',
  md5: 'aa08e0069d839544e3384e39cc9f8b98',
};
const SHARVARD_LICENSE =
  'Dataset Sharvard (Universidad de Edimburgo), CC BY 3.0; modelo base hifi_tts_92, CC BY 4.0';
const SHARVARD_ATTRIBUTION =
  'Voz «sharvard» de Piper: dataset Sharvard (Aubanel, García Lecumberri y Cooke, CC BY 3.0) y modelo base hifi_tts_92 (Hi-Fi TTS, CC BY 4.0).';

export const PIPER_VOICES: readonly PiperVoice[] = [
  {
    id: 'es_MX-ald-medium',
    engine: 'piper',
    label: 'Piper ald (México)',
    accent: 'latinoamericano',
    revision: PIPER_REVISION,
    model: {
      url: hf(`${ALD}.onnx`),
      bytes: 63_221_984,
      sha256: '6ca4b9bc22b3fa19792c212822186fa0f34cb73c1bdced6be83e4038aa946e10',
      md5: '3b9af44658b3912214dd6397d5089764',
    },
    config: {
      url: hf(`${ALD}.onnx.json`),
      bytes: 6_173,
      sha256: '94bd0137c7736b2b13ec5c04943e4a0a121b2793ad4bf20c64d625365839edc9',
      md5: 'c2d1d1645f4b64eb0b18692fda751d81',
    },
    license: 'Dataset Ald Mexican Spanish, Unlicense; modelo base rdh, CC0',
  },
  {
    id: 'es_ES-davefx-medium',
    engine: 'piper',
    label: 'Piper davefx (España)',
    accent: 'España',
    revision: PIPER_REVISION,
    model: {
      url: hf(`${DAVEFX}.onnx`),
      bytes: 63_221_984,
      sha256: 'd2c9224e122321aac3c33343957fff4d0f465226cb74c66b0f520ca3f8c0dd07',
      md5: '0e0aa6d60c4cf692f86c27ee31801e01',
    },
    config: {
      url: hf(`${DAVEFX}.onnx.json`),
      bytes: 6_175,
      sha256: '7d82d069eccca0f87963bd23c33166fe1ef6d24a6b231543931bfe692397f256',
      md5: '8e9cb5395dc87dea98b87406b407c963',
    },
    license: 'Dataset OHF-Voice/voice-datasets, CC0; modelo base rdh, CC0',
  },
  {
    id: 'es_ES-sharvard-medium-F',
    engine: 'piper',
    label: 'Piper sharvard F (España)',
    accent: 'España',
    revision: PIPER_REVISION,
    model: sharvardModel,
    config: sharvardConfig,
    speaker: { name: 'F', id: 1 },
    license: SHARVARD_LICENSE,
    attribution: SHARVARD_ATTRIBUTION,
  },
  {
    id: 'es_ES-sharvard-medium-M',
    engine: 'piper',
    label: 'Piper sharvard M (España)',
    accent: 'España',
    revision: PIPER_REVISION,
    model: sharvardModel,
    config: sharvardConfig,
    speaker: { name: 'M', id: 0 },
    license: SHARVARD_LICENSE,
    attribution: SHARVARD_ATTRIBUTION,
  },
];
