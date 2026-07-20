const path = require("path");
const fs = require("fs");
const { extractAudio, remuxVideo, applyAudioFilters } = require("./audioIo");
const {
  buildFilterChain,
  getPreset,
  resolvePitchShift,
} = require("./voiceTransform");
const { estimateMedianF0 } = require("./pitchAnalyze");

/**
 * Full pipeline: video → extract → (auto pitch aim) → DSP voice transform → remux.
 *
 * @param {object} options
 * @param {string} options.videoPath
 * @param {string} options.workDir
 * @param {string} options.outputDir
 * @param {string} options.presetId
 * @param {number} [options.pitchFine=0]
 * @param {(info: { stage: string, percent: number, message: string }) => void} [options.onProgress]
 */
async function processVideo({
  videoPath,
  workDir,
  outputDir,
  presetId,
  pitchFine = 0,
  onProgress = () => {},
}) {
  const preset = getPreset(presetId);
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const stamp = Date.now();
  const extractedWav = path.join(workDir, `extracted_${stamp}.wav`);
  const convertedWav = path.join(workDir, `converted_${stamp}.wav`);
  const outputVideo = path.join(outputDir, `voice_swap_${stamp}.mp4`);

  const report = (stage, percent, message) => {
    onProgress({ stage, percent, message });
  };

  report("extract", 8, "Extracting audio from video…");
  await extractAudio(videoPath, extractedWav);

  let sourceF0 = null;
  if (preset.targetF0) {
    report("analyze", 20, "Measuring source pitch for closer preset match…");
    sourceF0 = estimateMedianF0(extractedWav);
  }

  const pitch = resolvePitchShift(preset, pitchFine, sourceF0);
  const pitchMsg =
    pitch.mode === "auto" && sourceF0
      ? ` (~${sourceF0.toFixed(0)}→${preset.targetF0} Hz, ${pitch.semitones.toFixed(1)} st)`
      : "";

  report("transform", 28, `Applying voice preset: ${preset.label}${pitchMsg}…`);
  const filter = buildFilterChain({ presetId, pitchFine, sourceF0 });
  await applyAudioFilters(extractedWav, convertedWav, filter);

  report("remux", 82, "Merging new voice into video…");
  await remuxVideo(videoPath, convertedWav, outputVideo);

  report("done", 100, "Done.");
  return {
    outputVideo,
    outputAudio: convertedWav,
    presetLabel: preset.label,
    pitchMode: pitch.mode,
    sourceF0: pitch.sourceF0,
    targetF0: pitch.targetF0,
    semitonesApplied: pitch.semitones,
  };
}

module.exports = {
  processVideo,
};
