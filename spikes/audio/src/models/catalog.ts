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
  /** Overrides `noise_scale` of the `.onnx.json` (less variation per phoneme, steadier voice). */
  readonly noiseScale?: number;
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

/**
 * Community voices fine-tuned from es_ES-davefx-medium (CC0) on LibriVox recordings (public
 * domain), published under CC0 by the Hugging Face account «Dancenteno» in November 2026. That
 * account is recent and personal and publishes no training code, so their origin rests on its
 * word: they are here to be heard, not yet to ship.
 */
export const COMMUNITY_OWNER = 'Dancenteno';
const COMMUNITY_LICENSE =
  'CC0 1.0 (pesos y grabaciones de LibriVox en dominio público); modelo base davefx, CC0. Procedencia declarada por una cuenta personal reciente, sin código de entrenamiento';
/** `noise_scale` values to compare with the 0.667 of the `.onnx.json`. */
export const NOISE_SCALE_VARIANTS = [0.5, 0.333] as const;

function communityVoices(voice: {
  repo: string;
  revision: string;
  name: string;
  label: string;
  accent: string;
  model: { bytes: number; sha256: string };
  config: { bytes: number; sha256: string };
  credit: string;
  variants: boolean;
}): PiperVoice[] {
  const url = (file: string) =>
    `https://huggingface.co/${COMMUNITY_OWNER}/${voice.repo}/resolve/${voice.revision}/${file}`;
  const base: PiperVoice = {
    id: voice.name,
    engine: 'piper',
    label: `${voice.label} (${voice.accent === 'España' ? 'España' : 'latina'})`,
    accent: voice.accent,
    revision: voice.revision,
    model: { url: url(`${voice.name}.onnx`), ...voice.model },
    config: { url: url(`${voice.name}.onnx.json`), ...voice.config },
    license: COMMUNITY_LICENSE,
    attribution: `Voz «${voice.label.replace('Piper ', '')}» de Piper, afinada desde davefx con grabaciones de ${voice.credit}, publicada por ${COMMUNITY_OWNER} en Hugging Face.`,
  };
  if (!voice.variants) return [base];
  return [
    base,
    ...NOISE_SCALE_VARIANTS.map((noiseScale) => ({
      ...base,
      id: `${voice.name}-ns${String(noiseScale).replace('0.', '')}`,
      label: `${base.label}, noise ${String(noiseScale).replace('.', ',')}`,
      noiseScale,
    })),
  ];
}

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
  ...communityVoices({
    repo: 'piper-es-angelina',
    revision: '5190d9fdc6518778e4d49d2a9973de524ee5a341',
    name: 'es_ES-angelina-e1199-medium',
    label: 'Piper angelina',
    accent: 'latinoamericano (sesea)',
    model: {
      bytes: 63_516_051,
      sha256: '45beb056e7c8fb1b206afa1fb3d21de09612050e610c2827a30a3a2ad7198c74',
    },
    config: {
      bytes: 5_692,
      sha256: 'd911519e36a2ba53a52f1959dd6fd855762111b013cfc8c985bbc72b8cdd5a9e',
    },
    credit: 'Karen Savage / LibriVox (Angelina)',
    variants: true,
  }),
  ...communityVoices({
    repo: 'piper-es-victor',
    revision: 'e330c399163ac54ab28fc88ddcb0956dd924e79a',
    name: 'es_ES-victor-mejor_mos-medium',
    label: 'Piper victor',
    accent: 'latinoamericano (sesea)',
    model: {
      bytes: 63_516_051,
      sha256: '50eb1f9a30a4465b7e4a0bb5ff02308e8bbd1cd337a86c41f72b6083e8fdc6f1',
    },
    config: {
      bytes: 6_237,
      sha256: 'b2e4ca6a29d00704ae8faa971d0a2b2790c14389ada3e69be7fa1c0ac5cc9092',
    },
    credit: 'Victor Villarraza / LibriVox (Veinte mil leguas de viaje submarino)',
    variants: true,
  }),
  ...communityVoices({
    repo: 'piper-es-epachuko',
    revision: 'db1c99c7d6de5fa3bef93b47ae9398251b27ab80',
    name: 'es_ES-epachuko-ultimo-medium',
    label: 'Piper epachuko',
    accent: 'España',
    model: {
      bytes: 63_516_051,
      sha256: '12d8ae6dedaf1fa49db9641a33e4f455a971259af8a21dbc05e750b795070961',
    },
    config: {
      bytes: 6_242,
      sha256: '4ca114d8b429d92c672d53a7d3d2155aab02e8397b4cff6bbbf69c41f6d950f8',
    },
    credit: 'Epachuko / LibriVox (El conde de Montecristo, volumen 1)',
    variants: false,
  }),
];
