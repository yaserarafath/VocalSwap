/**
 * Curated DSP voice presets tuned for natural human speech.
 *
 * Sample presets (Jalsa, Ivy, Anish, Aganya) use:
 * - measured targetF0 from reference MP3s
 * - auto pitch aim: shift source speech toward that F0 (clamped)
 * - stronger sample-matched tone shaping
 *
 * Still DSP — not AI cloning. Closer pitch/timbre character, not exact identity.
 *
 * Noise control: light FFT denoise, soft gate, gentle dynamics.
 */

const SAMPLE_RATE = 44100;
const { semitonesBetween } = require("./pitchAnalyze");

/**
 * @typedef {{ f: number, width: number, g: number }} EqBand
 * @typedef {{
 *   bassGain?: number,
 *   bassFreq?: number,
 *   trebleGain?: number,
 *   trebleFreq?: number,
 *   presenceGain?: number,
 *   presenceFreq?: number,
 *   airGain?: number,
 *   airFreq?: number,
 * }} ToneShape
 * @typedef {{
 *   id: string,
 *   label: string,
 *   description: string,
 *   semitones: number,
 *   eq: EqBand[],
 *   highpass: number,
 *   lowpass: number | null,
 *   compress?: boolean,
 *   previewUrl?: string,
 *   tone?: ToneShape,
 *   targetF0?: number,
 *   autoPitchMin?: number,
 *   autoPitchMax?: number,
 * }} VoicePreset
 */

/** Safe auto-pitch window for sample presets (asetrate + formants). */
const SAMPLE_AUTO_PITCH_MIN = -4.0;
const SAMPLE_AUTO_PITCH_MAX = 5.0;

/**
 * Sample-matched presets from measured reference MP3s.
 * @type {Record<string, VoicePreset>}
 */
const PRESETS = {
  jalsa: {
    id: "jalsa",
    label: "Jalsa",
    description:
      "Auto-aims toward Jalsa pitch (~229 Hz) with warm chest tone — closer character match",
    semitones: 2.4,
    eq: [],
    highpass: 80,
    lowpass: 7600,
    compress: true,
    previewUrl: "/presets/jalsa.mp3",
    targetF0: 229,
    autoPitchMin: SAMPLE_AUTO_PITCH_MIN,
    autoPitchMax: SAMPLE_AUTO_PITCH_MAX,
    tone: {
      bassGain: 2.0,
      bassFreq: 165,
      presenceGain: 0.7,
      presenceFreq: 1350,
      trebleGain: -1.8,
      trebleFreq: 4600,
      airGain: -1.2,
      airFreq: 7000,
    },
  },
  ivy: {
    id: "ivy",
    label: "Ivy",
    description:
      "Auto-aims toward Ivy pitch (~239 Hz) with mid-forward clear soft tone",
    semitones: 3.0,
    eq: [],
    highpass: 105,
    lowpass: 7200,
    compress: true,
    previewUrl: "/presets/ivy.mp3",
    targetF0: 239,
    autoPitchMin: SAMPLE_AUTO_PITCH_MIN,
    autoPitchMax: SAMPLE_AUTO_PITCH_MAX,
    tone: {
      bassGain: -1.6,
      bassFreq: 150,
      presenceGain: 1.8,
      presenceFreq: 1650,
      trebleGain: -2.2,
      trebleFreq: 5000,
      airGain: -1.5,
      airFreq: 7200,
    },
  },
  anish: {
    id: "anish",
    label: "Anish",
    description:
      "Auto-aims toward Anish pitch (~130 Hz) with deep warm bass-heavy male tone",
    semitones: -3.0,
    eq: [],
    highpass: 65,
    lowpass: 7400,
    compress: true,
    previewUrl: "/presets/anish.mp3",
    targetF0: 130,
    autoPitchMin: SAMPLE_AUTO_PITCH_MIN,
    autoPitchMax: SAMPLE_AUTO_PITCH_MAX,
    tone: {
      bassGain: 2.2,
      bassFreq: 130,
      presenceGain: -0.5,
      presenceFreq: 1900,
      trebleGain: -2.2,
      trebleFreq: 4000,
      airGain: -1.6,
      airFreq: 6500,
    },
  },
  aganya: {
    id: "aganya",
    label: "Aganya",
    description:
      "Auto-aims toward Aganya pitch (~242 Hz) with clear balanced female tone",
    semitones: 3.1,
    eq: [],
    highpass: 95,
    lowpass: 7000,
    compress: true,
    previewUrl: "/presets/aganya.mp3",
    targetF0: 242,
    autoPitchMin: SAMPLE_AUTO_PITCH_MIN,
    autoPitchMax: SAMPLE_AUTO_PITCH_MAX,
    tone: {
      bassGain: 0.9,
      bassFreq: 175,
      presenceGain: 1.2,
      presenceFreq: 1480,
      trebleGain: -2.6,
      trebleFreq: 4800,
      airGain: -1.4,
      airFreq: 7000,
    },
  },
  natural_male: {
    id: "natural_male",
    label: "Natural Male",
    description:
      "Most natural anonymization — subtle shift, still clearly a different speaker",
    semitones: -1.2,
    eq: [
      { f: 140, width: 1.0, g: 0.8 },
      { f: 400, width: 1.2, g: 0.5 },
      { f: 1800, width: 1.2, g: 0.3 },
      { f: 4200, width: 1.5, g: -1.2 },
    ],
    highpass: 80,
    lowpass: 8500,
    compress: true,
  },
  warm_male: {
    id: "warm_male",
    label: "Warm Male",
    description: "Slightly deeper, warmer chest tone — smooth and conversational",
    semitones: -2.0,
    eq: [
      { f: 130, width: 1.1, g: 1.2 },
      { f: 320, width: 1.0, g: 0.9 },
      { f: 1200, width: 1.2, g: 0.2 },
      { f: 2800, width: 1.3, g: -1.0 },
      { f: 5000, width: 1.5, g: -1.8 },
    ],
    highpass: 75,
    lowpass: 8200,
    compress: true,
  },
  deeper_male: {
    id: "deeper_male",
    label: "Deeper Male",
    description: "Lower male voice without a rumbling or monster effect",
    semitones: -2.6,
    eq: [
      { f: 110, width: 1.0, g: 1.4 },
      { f: 280, width: 1.0, g: 1.0 },
      { f: 900, width: 1.2, g: 0.3 },
      { f: 2500, width: 1.2, g: -0.8 },
      { f: 4500, width: 1.5, g: -2.2 },
    ],
    highpass: 70,
    lowpass: 7800,
    compress: true,
  },
  light_male: {
    id: "light_male",
    label: "Light Male",
    description: "Mildly lighter male voice — younger feel, not pitched-up",
    semitones: 1.1,
    eq: [
      { f: 160, width: 1.0, g: -0.6 },
      { f: 500, width: 1.2, g: 0.4 },
      { f: 1600, width: 1.1, g: 0.5 },
      { f: 3500, width: 1.4, g: -1.5 },
      { f: 6000, width: 1.5, g: -2.5 },
    ],
    highpass: 85,
    lowpass: 8200,
    compress: true,
  },
  soft_female: {
    id: "soft_female",
    label: "Soft Female",
    description:
      "Gentle female character — moderate lift with formant restore (not squeaky)",
    semitones: 2.4,
    eq: [
      { f: 180, width: 1.0, g: -1.0 },
      { f: 450, width: 1.1, g: 0.8 },
      { f: 1100, width: 1.1, g: 0.6 },
      { f: 2400, width: 1.2, g: 0.2 },
      { f: 4500, width: 1.5, g: -2.8 },
      { f: 7000, width: 1.5, g: -3.5 },
    ],
    highpass: 90,
    lowpass: 7500,
    compress: true,
  },
  clear_female: {
    id: "clear_female",
    label: "Clear Female",
    description: "Clearer female presence — intelligible and calm, not bright/harsh",
    semitones: 2.9,
    eq: [
      { f: 170, width: 1.0, g: -1.2 },
      { f: 550, width: 1.1, g: 0.6 },
      { f: 1400, width: 1.1, g: 0.8 },
      { f: 2600, width: 1.2, g: 0.3 },
      { f: 4800, width: 1.5, g: -3.0 },
      { f: 7200, width: 1.5, g: -3.8 },
    ],
    highpass: 95,
    lowpass: 7200,
    compress: true,
  },
  calm_neutral: {
    id: "calm_neutral",
    label: "Calm Neutral",
    description:
      "Barely pitched — mostly tone shaping for a quieter, less identifiable voice",
    semitones: -0.6,
    eq: [
      { f: 150, width: 1.0, g: 0.5 },
      { f: 700, width: 1.2, g: 0.3 },
      { f: 2200, width: 1.2, g: -0.8 },
      { f: 5000, width: 1.5, g: -1.5 },
    ],
    highpass: 85,
    lowpass: 8500,
    compress: true,
  },
};

/** Fine-tune kept narrow so users cannot push presets into chipmunk range. */
const PITCH_FINE_MIN = -1.5;
const PITCH_FINE_MAX = 1.5;

function listPresets() {
  return Object.values(PRESETS).map(({ id, label, description, previewUrl }) => ({
    id,
    label,
    description,
    ...(previewUrl ? { previewUrl } : {}),
  }));
}

function getPreset(presetId) {
  const preset = PRESETS[presetId];
  if (!preset) {
    const known = Object.keys(PRESETS).join(", ");
    throw new Error(`Unknown preset "${presetId}". Choose one of: ${known}`);
  }
  return preset;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Resolve final pitch shift in semitones.
 * Sample presets with targetF0 auto-aim toward the reference pitch when sourceF0 is known.
 *
 * @param {VoicePreset} preset
 * @param {number} pitchFine
 * @param {number | null | undefined} sourceF0
 * @returns {{ semitones: number, mode: "auto" | "fixed", sourceF0: number | null, targetF0: number | null }}
 */
function resolvePitchShift(preset, pitchFine = 0, sourceF0 = null) {
  const fine = clamp(Number(pitchFine) || 0, PITCH_FINE_MIN, PITCH_FINE_MAX);
  const src = typeof sourceF0 === "number" && sourceF0 > 0 ? sourceF0 : null;
  const target = typeof preset.targetF0 === "number" ? preset.targetF0 : null;

  if (src && target) {
    const needed = semitonesBetween(src, target);
    const min = preset.autoPitchMin ?? SAMPLE_AUTO_PITCH_MIN;
    const max = preset.autoPitchMax ?? SAMPLE_AUTO_PITCH_MAX;
    const semitones = clamp(needed, min, max) + fine;
    return { semitones, mode: "auto", sourceF0: src, targetF0: target };
  }

  return {
    semitones: preset.semitones + fine,
    mode: "fixed",
    sourceF0: src,
    targetF0: target,
  };
}

/**
 * Extra EQ that counters formant stretch from asetrate pitch shifting.
 * @param {number} semitones
 * @returns {string[]}
 */
function broadToneFilters(semitones) {
  if (semitones > 0.4) {
    const strength = Math.min(1.25, Math.abs(semitones) / 3);
    return [
      `bass=g=${(1.1 * strength).toFixed(2)}:f=175`,
      `treble=g=${(-2.4 * strength).toFixed(2)}:f=4200`,
    ];
  }

  if (semitones < -0.4) {
    const strength = Math.min(1.25, Math.abs(semitones) / 3);
    return [
      `bass=g=${(-0.5 * strength).toFixed(2)}:f=155`,
      `treble=g=${(0.6 * strength).toFixed(2)}:f=3400`,
    ];
  }

  return [];
}

/**
 * Formant restore scaled by actual shift — stacked with sample tone.
 * @param {number} semitones
 * @returns {string[]}
 */
function formantRestoreFilters(semitones) {
  if (semitones > 0.5) {
    const s = Math.min(1.4, semitones / 3.5);
    return [
      `bass=g=${(1.3 * s).toFixed(2)}:f=190`,
      `equalizer=f=900:width_type=h:width=700:g=${(0.5 * s).toFixed(2)}`,
      `treble=g=${(-1.8 * s).toFixed(2)}:f=4500`,
    ];
  }
  if (semitones < -0.5) {
    const s = Math.min(1.4, Math.abs(semitones) / 3.5);
    return [
      `bass=g=${(-0.4 * s).toFixed(2)}:f=150`,
      `equalizer=f=1100:width_type=h:width=800:g=${(0.35 * s).toFixed(2)}`,
    ];
  }
  return [];
}

/**
 * Sample-matched tone shaping (wide shelves only — avoids narrow EQ whistle).
 * @param {ToneShape | undefined} tone
 * @returns {string[]}
 */
function presetToneFilters(tone) {
  if (!tone) return [];

  /** @type {string[]} */
  const parts = [];
  if (typeof tone.bassGain === "number" && tone.bassGain !== 0) {
    parts.push(`bass=g=${tone.bassGain.toFixed(2)}:f=${tone.bassFreq ?? 160}`);
  }
  if (typeof tone.presenceGain === "number" && tone.presenceGain !== 0) {
    const f = tone.presenceFreq ?? 1500;
    parts.push(
      `equalizer=f=${f}:width_type=h:width=1200:g=${tone.presenceGain.toFixed(2)}`
    );
  }
  if (typeof tone.trebleGain === "number" && tone.trebleGain !== 0) {
    parts.push(
      `treble=g=${tone.trebleGain.toFixed(2)}:f=${tone.trebleFreq ?? 4500}`
    );
  }
  if (typeof tone.airGain === "number" && tone.airGain !== 0) {
    parts.push(
      `treble=g=${tone.airGain.toFixed(2)}:f=${tone.airFreq ?? 7000}`
    );
  }
  return parts;
}

/**
 * @param {number} tempo
 * @returns {string[]}
 */
function buildAtempoChain(tempo) {
  const filters = [];
  let remaining = tempo;

  while (remaining > 2.0) {
    filters.push("atempo=2.0");
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push("atempo=0.5");
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(6)}`);
  return filters;
}

/**
 * @returns {string[]}
 */
function buildNoiseControlFilters() {
  return [
    "afftdn=nr=18:nf=-40:tn=0",
    "agate=threshold=0.036:ratio=4.5:attack=4:release=75:makeup=1:detection=rms",
    "alimiter=limit=0.86:attack=3:release=40",
  ];
}

/**
 * Pitch shift preserving duration, with optional auto-aim to sample targetF0.
 *
 * @param {object} options
 * @param {string} options.presetId
 * @param {number} [options.pitchFine=0]
 * @param {number | null} [options.sourceF0]
 * @returns {string[]} Filter list for FFmpeg -af
 */
function buildFilterChain({ presetId, pitchFine = 0, sourceF0 = null }) {
  const preset = getPreset(presetId);
  const resolved = resolvePitchShift(preset, pitchFine, sourceF0);
  const semitones = resolved.semitones;
  const ratio = Math.pow(2, semitones / 12);
  const newRate = Math.round(SAMPLE_RATE * ratio);
  const tempo = 1 / ratio;

  /** @type {string[]} */
  const parts = [
    `highpass=f=${preset.highpass}:poles=2`,
    `asetrate=${newRate}`,
    `aresample=${SAMPLE_RATE}`,
    ...buildAtempoChain(tempo),
  ];

  if (preset.lowpass) {
    parts.push(`lowpass=f=${preset.lowpass}:poles=2`);
  }

  if (preset.tone) {
    // Sample presets: formant restore for the actual shift + sample tone
    parts.push(...formantRestoreFilters(semitones));
    parts.push(...presetToneFilters(preset.tone));
  } else {
    parts.push(...broadToneFilters(semitones));
  }
  parts.push("treble=g=-0.5:f=6800");

  if (preset.compress) {
    parts.push(
      "acompressor=threshold=-19dB:ratio=1.6:attack=22:release=280:makeup=1"
    );
  }

  parts.push(...buildNoiseControlFilters());

  return parts;
}

/**
 * @param {object} options
 * @returns {string}
 */
function buildFilterString(options) {
  return buildFilterChain(options).join(",");
}

module.exports = {
  PRESETS,
  PITCH_FINE_MIN,
  PITCH_FINE_MAX,
  SAMPLE_AUTO_PITCH_MIN,
  SAMPLE_AUTO_PITCH_MAX,
  listPresets,
  getPreset,
  resolvePitchShift,
  buildFilterChain,
  buildFilterString,
};
