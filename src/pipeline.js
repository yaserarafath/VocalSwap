const path = require("path");
const fs = require("fs");
const { extractAudio, remuxVideo, applyAudioFilters } = require("./audioIo");
const { buildFilterChain, getPreset } = require("./voiceTransform");

/**
 * Full pipeline: video → extract → DSP voice transform → remux.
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

  report("transform", 28, `Applying voice preset: ${preset.label}…`);
  const filter = buildFilterChain({ presetId, pitchFine });
  await applyAudioFilters(extractedWav, convertedWav, filter);

  report("remux", 82, "Merging new voice into video…");
  await remuxVideo(videoPath, convertedWav, outputVideo);

  report("done", 100, "Done.");
  return {
    outputVideo,
    outputAudio: convertedWav,
    presetLabel: preset.label,
  };
}

module.exports = {
  processVideo,
};
