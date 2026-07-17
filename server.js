const path = require("path");
const fs = require("fs");
const express = require("express");
const multer = require("multer");
const { processVideo } = require("./src/pipeline");
const {
  listPresets,
  PITCH_FINE_MIN,
  PITCH_FINE_MAX,
} = require("./src/voiceTransform");
const { ffmpegPath } = require("./src/audioIo");
const { spawn } = require("child_process");

const ROOT = __dirname;
const UPLOADS = path.join(ROOT, "uploads");
const OUTPUTS = path.join(ROOT, "outputs");
const PORT = Number(process.env.PORT) || 3000;

fs.mkdirSync(UPLOADS, { recursive: true });
fs.mkdirSync(OUTPUTS, { recursive: true });

/** @type {Map<string, object>} */
const jobs = new Map();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({
  storage,
  // No fileSize limit — disk space is the practical constraint
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype.startsWith("video/") ||
      /\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(file.originalname);
    if (ok) cb(null, true);
    else cb(new Error("Please upload a video file (mp4, mov, mkv, webm, avi)."));
  },
});

function probeDurationSeconds(filePath) {
  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath, ["-i", filePath], {
      windowsHide: true,
    });
    let errOut = "";
    proc.stderr.on("data", (chunk) => {
      errOut += chunk.toString();
    });
    proc.on("close", () => {
      const match = errOut.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (!match) {
        resolve(null);
        return;
      }
      const hours = Number(match[1]);
      const minutes = Number(match[2]);
      const seconds = Number(match[3]);
      resolve(hours * 3600 + minutes * 60 + seconds);
    });
    proc.on("error", () => resolve(null));
  });
}

/**
 * Rough convert ETA from media duration (DSP is often ~0.8–2.0× realtime on CPU).
 */
function estimateConvertSeconds(durationSec) {
  if (!durationSec || durationSec <= 0) return 45;
  return Math.max(8, Math.round(durationSec * 1.35 + 6));
}

function publicJob(job) {
  return {
    jobId: job.id,
    status: job.status,
    stage: job.stage,
    percent: job.percent,
    message: job.message,
    elapsedSec: Math.round((Date.now() - job.startedAt) / 1000),
    estimateSec: job.estimateSec,
    remainingSec:
      job.status === "done" || job.status === "error"
        ? 0
        : Math.max(
            0,
            Math.round(
              job.estimateSec * (1 - Math.min(100, job.percent || 0) / 100)
            )
          ),
    durationSec: job.durationSec,
    fileSize: job.fileSize,
    result: job.result || null,
    error: job.error || null,
  };
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(ROOT, "public")));
app.use("/outputs", express.static(OUTPUTS));

app.get("/api/presets", (_req, res) => {
  res.json({
    presets: listPresets(),
    pitchFineMin: PITCH_FINE_MIN,
    pitchFineMax: PITCH_FINE_MAX,
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, engine: "dsp-ffmpeg", port: PORT });
});

app.post("/api/upload", upload.single("video"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No video file uploaded." });
  }

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const durationSec = await probeDurationSeconds(req.file.path);
  const estimateSec = estimateConvertSeconds(durationSec);

  const job = {
    id: jobId,
    videoPath: req.file.path,
    originalName: req.file.originalname,
    fileSize: req.file.size,
    durationSec,
    estimateSec,
    status: "uploaded",
    stage: "uploaded",
    percent: 0,
    message: "Upload complete. Ready to convert.",
    startedAt: Date.now(),
    result: null,
    error: null,
  };
  jobs.set(jobId, job);

  res.json({
    ok: true,
    jobId,
    fileSize: req.file.size,
    durationSec,
    estimateSec,
    message: "Upload complete.",
  });
});

app.post("/api/jobs/:jobId/convert", async (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: "Job not found. Upload the video again." });
  }
  if (job.status === "processing") {
    return res.json({ ok: true, ...publicJob(job) });
  }
  if (job.status === "done" && job.result) {
    return res.json({ ok: true, ...publicJob(job) });
  }

  const presetId = (req.body.presetId || "natural_male").trim();
  const pitchFine = Number(req.body.pitchFine ?? 0);
  const workDir = path.join(UPLOADS, job.id);

  job.status = "processing";
  job.stage = "queued";
  job.percent = 2;
  job.message = "Starting conversion…";
  job.startedAt = Date.now();
  job.estimateSec = estimateConvertSeconds(job.durationSec);
  job.error = null;
  job.result = null;

  res.json({ ok: true, ...publicJob(job) });

  try {
    const result = await processVideo({
      videoPath: job.videoPath,
      workDir,
      outputDir: OUTPUTS,
      presetId,
      pitchFine,
      onProgress: ({ stage, percent, message }) => {
        job.stage = stage;
        job.percent = percent;
        job.message = message;
      },
    });

    const videoName = path.basename(result.outputVideo);
    const audioName = path.basename(result.outputAudio);
    const previewAudio = path.join(OUTPUTS, audioName);
    if (result.outputAudio !== previewAudio) {
      fs.copyFileSync(result.outputAudio, previewAudio);
    }

    job.status = "done";
    job.stage = "done";
    job.percent = 100;
    job.message = "Conversion complete.";
    job.result = {
      presetLabel: result.presetLabel,
      videoUrl: `/outputs/${videoName}`,
      audioUrl: `/outputs/${audioName}`,
    };
  } catch (err) {
    console.error(err);
    job.status = "error";
    job.stage = "error";
    job.percent = 0;
    job.message = err.message || "Conversion failed.";
    job.error = err.message || "Conversion failed.";
  }
});

app.get("/api/jobs/:jobId", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: "Job not found." });
  }
  res.json({ ok: true, ...publicJob(job) });
});

// Backward-compatible one-shot convert (no live progress)
app.post("/api/convert", upload.single("video"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No video file uploaded." });
  }

  const presetId = (req.body.presetId || "natural_male").trim();
  const pitchFine = Number(req.body.pitchFine ?? 0);
  const workDir = path.join(UPLOADS, `job_${Date.now()}`);

  try {
    const result = await processVideo({
      videoPath: req.file.path,
      workDir,
      outputDir: OUTPUTS,
      presetId,
      pitchFine,
    });

    const videoName = path.basename(result.outputVideo);
    const audioName = path.basename(result.outputAudio);
    const previewAudio = path.join(OUTPUTS, audioName);
    if (result.outputAudio !== previewAudio) {
      fs.copyFileSync(result.outputAudio, previewAudio);
    }

    res.json({
      ok: true,
      presetLabel: result.presetLabel,
      videoUrl: `/outputs/${videoName}`,
      audioUrl: `/outputs/${audioName}`,
      message: "Conversion complete.",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err.message || "Conversion failed.",
    });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Request failed." });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`VocalSwap running at http://127.0.0.1:${PORT}`);
  console.log("DSP voice presets - local only, no Python required.");
});
