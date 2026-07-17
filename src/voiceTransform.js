/**
 * Curated DSP voice presets tuned for natural human speech.
 *
 * Sample presets (Jalsa, Ivy, Anish, Aganya) are pitched and tone-shaped from
 * measured F0 + spectral balance of the reference MP3s. This is still DSP —
 * not AI cloning — so output matches character (pitch/warmth/brightness), not
 * an exact speaker identity.
 *
 * Large pitch shifts (especially upward) make voices squeaky because
 * asetrate moves pitch AND formants together. Presets stay in a mild
 * semitone range and apply broad bass/treble shaping afterward.
 *
 * Noise control: light FFT denoise before pitch, soft gate after,
 * gentle dynamics (no loudnorm makeup that lifts the hiss floor).
 */

const SAMPLE_RATE = 44100;

/**
 * @typedef {{ f: number, width: number, g: number }} EqBand
 * @typedef {{
 *   bassGain?: number,
 *   bassFreq?: number,
 *   trebleGain?: number,
 *   trebleFreq?: number,
 *   presenceGain?: number,
 *   presenceFreq?: number,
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
 * }} VoicePreset
 */

/**
 * Sample-matched presets (measured approx. F0 / spectrum from reference MP3s):
 * - Anish  ~130 Hz, bass-heavy   → deeper male
 * - Jalsa  ~229 Hz, warm lows    → higher warm voice
 * - Ivy    ~239 Hz, mid-forward  → clear soft female
 * - Aganya ~242 Hz, balanced     → bright clear female
 *
 * @type {Record<string, VoicePreset>}
 */
const PRESETS = {
  jalsa: {
    id: "jalsa",
    label: "Jalsa",
    description:
      "Tuned to the Jalsa sample (~229 Hz, warm lows) — higher warm voice with chest body",
    semitones: 2.1,
    eq: [],
    highpass: 85,
    lowpass: 7800,
    compress: true,
    previewUrl: "/presets/jalsa.mp3",
    tone: {
      bassGain: 1.4,
      bassFreq: 170,
      presenceGain: 0.4,
      presenceFreq: 1400,
      trebleGain: -1.6,
      trebleFreq: 4800,
    },
  },
  ivy: {
    id: "ivy",
    label: "Ivy",
    description:
      "Tuned to the Ivy sample (~239 Hz, mid-forward) — soft clear female with light lows",
    semitones: 2.7,
    eq: [],
    highpass: 100,
    lowpass: 7400,
    compress: true,
    previewUrl: "/presets/ivy.mp3",
    tone: {
      bassGain: -1.2,
      bassFreq: 160,
      presenceGain: 1.3,
      presenceFreq: 1600,
      trebleGain: -2.0,
      trebleFreq: 5200,
    },
  },
  anish: {
    id: "anish",
    label: "Anish",
    description:
      "Tuned to the Anish sample (~130 Hz, bass-heavy) — deeper warm male chest tone",
    semitones: -2.8,
    eq: [],
    highpass: 70,
    lowpass: 7600,
    compress: true,
    previewUrl: "/presets/anish.mp3",
    tone: {
      bassGain: 1.6,
      bassFreq: 140,
      presenceGain: -0.3,
      presenceFreq: 1800,
      trebleGain: -1.8,
      trebleFreq: 4200,
    },
  },
  aganya: {
    id: "aganya",
    label: "Aganya",
    description:
      "Tuned to the Aganya sample (~242 Hz, balanced) — clear female with gentle brightness",
    semitones: 2.9,
    eq: [],
    highpass: 95,
    lowpass: 7200,
    compress: true,
    previewUrl: "/presets/aganya.mp3",
    tone: {
      bassGain: 0.6,
      bassFreq: 180,
      presenceGain: 0.9,
      presenceFreq: 1500,
      trebleGain: -2.4,
      trebleFreq: 5000,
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
 * Extra EQ that counters formant stretch from asetrate pitch shifting.
 * Gains kept modest to avoid lifting hiss.
 * @param {number} semitones
 * @returns {string[]}
 */
function broadToneFilters(semitones) {
  if (semitones > 0.4) {
    const strength = Math.min(1, semitones / 3);
    return [
      `bass=g=${(0.8 * strength).toFixed(2)}:f=180`,
      `treble=g=${(-2.2 * strength).toFixed(2)}:f=4200`,
    ];
  }

  if (semitones < -0.4) {
    const strength = Math.min(1, Math.abs(semitones) / 3);
    return [
      `bass=g=${(-0.7 * strength).toFixed(2)}:f=160`,
      `treble=g=${(0.5 * strength).toFixed(2)}:f=3500`,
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
    // Wide Hz bandwidth — safer than narrow octave EQ in ffmpeg-static
    const f = tone.presenceFreq ?? 1500;
    parts.push(
      `equalizer=f=${f}:width_type=h:width=1100:g=${tone.presenceGain.toFixed(2)}`
    );
  }
  if (typeof tone.trebleGain === "number" && tone.trebleGain !== 0) {
    parts.push(
      `treble=g=${tone.trebleGain.toFixed(2)}:f=${tone.trebleFreq ?? 4500}`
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
 * Post-pitch cleanup: denoise + gate pauses + peak limit.
 * dynaudnorm was removed — it boosted background hiss between words.
 * @returns {string[]}
 */
function buildNoiseControlFilters() {
  return [
    "afftdn=nr=16:nf=-38:tn=0",
    "agate=threshold=0.038:ratio=4:attack=4:release=70:makeup=1:detection=rms",
    "alimiter=limit=0.88:attack=3:release=40",
  ];
}

/**
 * Pitch shift preserving duration, with denoise + gate so hiss is not amplified.
 *
 * @param {object} options
 * @param {string} options.presetId
 * @param {number} [options.pitchFine=0]
 * @returns {string[]} Filter list for FFmpeg -af
 */
function buildFilterChain({ presetId, pitchFine = 0 }) {
  const preset = getPreset(presetId);
  const fine = clamp(Number(pitchFine) || 0, PITCH_FINE_MIN, PITCH_FINE_MAX);
  const semitones = preset.semitones + fine;
  const ratio = Math.pow(2, semitones / 12);
  const newRate = Math.round(SAMPLE_RATE * ratio);
  const tempo = 1 / ratio;

  /** @type {string[]} */
  const parts = [
    `highpass=f=${preset.highpass}:poles=2`,
    `asetrate=${newRate}`,
    // ffmpeg-static ships without soxr — use default swr resampler
    `aresample=${SAMPLE_RATE}`,
    ...buildAtempoChain(tempo),
  ];

  if (preset.lowpass) {
    parts.push(`lowpass=f=${preset.lowpass}:poles=2`);
  }

  // Formant compensation from pitch shift, then sample-matched tone (if any).
  // Narrow equalizer bands caused a whistle in ffmpeg-static — only wide shelves.
  if (preset.tone) {
    parts.push(...presetToneFilters(preset.tone));
  } else {
    parts.push(...broadToneFilters(semitones));
  }
  parts.push("treble=g=-0.6:f=6500");

  if (preset.compress) {
    // makeup min is 1 in FFmpeg — do not raise above unity
    parts.push(
      "acompressor=threshold=-20dB:ratio=1.5:attack=25:release=300:makeup=1"
    );
  }

  parts.push(...buildNoiseControlFilters());

  return parts;
}

/**
 * Build a single -af string (for logging / tests).
 */
function buildFilterString(options) {
  return buildFilterChain(options).join(",");
}

module.exports = {
  PRESETS,
  PITCH_FINE_MIN,
  PITCH_FINE_MAX,
  listPresets,
  getPreset,
  buildFilterChain,
  buildFilterString,
};
