/**
 * Fast median F0 estimate from a mono 16-bit WAV (autocorrelation).
 * Used to auto-aim sample presets toward a target pitch.
 */

const fs = require("fs");

/**
 * @param {string} wavPath
 * @param {object} [options]
 * @param {number} [options.maxSeconds=12]
 * @returns {number | null} median F0 in Hz, or null if unvoiced
 */
function estimateMedianF0(wavPath, options = {}) {
  const maxSeconds = options.maxSeconds ?? 12;
  const buf = fs.readFileSync(wavPath);
  if (buf.length < 44) return null;

  const sr = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  const channels = buf.readUInt16LE(22);
  if (bits !== 16 || sr < 8000) return null;

  const maxSamples = Math.floor(sr * maxSeconds);
  const samples = [];
  for (
    let i = 44;
    i + 2 <= buf.length && samples.length < maxSamples;
    i += 2 * channels
  ) {
    samples.push(buf.readInt16LE(i) / 32768);
  }
  if (samples.length < sr * 0.3) return null;

  const frameSize = Math.floor(sr * 0.04);
  const hop = Math.floor(sr * 0.025);
  const minLag = Math.floor(sr / 350);
  const maxLag = Math.floor(sr / 70);
  /** @type {number[]} */
  const f0s = [];

  for (let start = 0; start + frameSize < samples.length; start += hop) {
    let energy = 0;
    let mean = 0;
    for (let i = 0; i < frameSize; i++) {
      const x = samples[start + i];
      energy += x * x;
      mean += x;
    }
    if (Math.sqrt(energy / frameSize) < 0.025) continue;
    mean /= frameSize;

    let bestLag = minLag;
    let bestCorr = -1;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let d1 = 0;
      let d2 = 0;
      const n = frameSize - lag;
      for (let i = 0; i < n; i++) {
        const a = samples[start + i] - mean;
        const b = samples[start + i + lag] - mean;
        num += a * b;
        d1 += a * a;
        d2 += b * b;
      }
      const corr = num / Math.sqrt(d1 * d2 + 1e-12);
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }
    if (bestCorr > 0.5) f0s.push(sr / bestLag);
  }

  if (f0s.length < 8) return null;
  f0s.sort((a, b) => a - b);
  return f0s[Math.floor(f0s.length / 2)];
}

/**
 * Semitones needed to move sourceF0 toward targetF0.
 * @param {number} sourceF0
 * @param {number} targetF0
 * @returns {number}
 */
function semitonesBetween(sourceF0, targetF0) {
  if (!(sourceF0 > 0) || !(targetF0 > 0)) return 0;
  return 12 * Math.log2(targetF0 / sourceF0);
}

module.exports = {
  estimateMedianF0,
  semitonesBetween,
};
