const path = require("path");
const fs = require("fs");
const ffmpeg = require("fluent-ffmpeg");
const ffmpegPath = require("ffmpeg-static");

if (!ffmpegPath) {
  throw new Error(
    "ffmpeg-static binary not found. Run npm install and try again."
  );
}

ffmpeg.setFfmpegPath(ffmpegPath);

/**
 * Extract mono 44.1 kHz WAV audio from a video file.
 * @param {string} videoPath
 * @param {string} outputWavPath
 * @returns {Promise<string>}
 */
function extractAudio(videoPath, outputWavPath) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(outputWavPath), { recursive: true });

    ffmpeg(videoPath)
      .noVideo()
      // Clean extract only — denoise runs after pitch shift where hiss is created
      .audioFilters(["highpass=f=80:poles=2", "lowpass=f=14000:poles=1"])
      .outputOptions(["-ac", "1", "-ar", "44100"])
      .audioCodec("pcm_s16le")
      .format("wav")
      .on("error", (err) => reject(new Error(`Audio extract failed: ${err.message}`)))
      .on("end", () => resolve(outputWavPath))
      .save(outputWavPath);
  });
}

/**
 * Replace video audio with a new WAV track. Video stream is copied.
 * @param {string} videoPath
 * @param {string} audioPath
 * @param {string} outputMp4Path
 * @returns {Promise<string>}
 */
function remuxVideo(videoPath, audioPath, outputMp4Path) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(outputMp4Path), { recursive: true });

    ffmpeg()
      .input(videoPath)
      .input(audioPath)
      .outputOptions([
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        "-movflags", "+faststart",
      ])
      .on("error", (err) => reject(new Error(`Remux failed: ${err.message}`)))
      .on("end", () => resolve(outputMp4Path))
      .save(outputMp4Path);
  });
}

/**
 * Apply an FFmpeg audio filter chain and write WAV output.
 * @param {string} inputWavPath
 * @param {string} outputWavPath
 * @param {string|string[]} filterComplex Single graph string or list of filters
 * @returns {Promise<string>}
 */
function applyAudioFilters(inputWavPath, outputWavPath, filterComplex) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(outputWavPath), { recursive: true });

    const filters = Array.isArray(filterComplex)
      ? filterComplex
      : String(filterComplex)
          .split(",")
          .map((f) => f.trim())
          .filter(Boolean);

    ffmpeg(inputWavPath)
      .audioFilters(filters)
      .outputOptions(["-ac", "1", "-ar", "44100"])
      .audioCodec("pcm_s16le")
      .format("wav")
      .on("error", (err) =>
        reject(new Error(`Voice transform failed: ${err.message}`))
      )
      .on("end", () => resolve(outputWavPath))
      .save(outputWavPath);
  });
}

module.exports = {
  extractAudio,
  remuxVideo,
  applyAudioFilters,
  ffmpegPath,
};
