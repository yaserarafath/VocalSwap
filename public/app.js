const form = document.getElementById("convert-form");
const presetSelect = document.getElementById("preset");
const presetDesc = document.getElementById("preset-desc");
const presetPreviewWrap = document.getElementById("preset-preview-wrap");
const presetPreviewBtn = document.getElementById("preset-preview-btn");
const presetPreviewAudio = document.getElementById("preset-preview-audio");
const pitchInput = document.getElementById("pitch");
const pitchValue = document.getElementById("pitch-value");
const fileHint = document.getElementById("file-hint");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");
const progressWrap = document.getElementById("progress-wrap");
const progressBar = document.getElementById("progress-bar");
const progressLabel = document.getElementById("progress-label");
const progressMeta = document.getElementById("progress-meta");
const resultsEl = document.getElementById("results");
const resultLabel = document.getElementById("result-label");
const audioPreview = document.getElementById("audio-preview");
const videoPreview = document.getElementById("video-preview");
const downloadLink = document.getElementById("download-link");
const videoInput = document.getElementById("video");

let presets = [];
let selectedDurationSec = null;

function formatDuration(sec) {
  if (sec == null || Number.isNaN(sec) || sec < 0) return "—";
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m <= 0) return `${r}s`;
  return `${m}m ${r.toString().padStart(2, "0")}s`;
}

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setStatus(message, type = "") {
  statusEl.hidden = !message;
  statusEl.textContent = message || "";
  statusEl.className = `status${type ? ` ${type}` : ""}`;
}

function showProgress(percent, label, meta) {
  progressWrap.hidden = false;
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  progressBar.style.width = `${pct}%`;
  progressBar.setAttribute("aria-valuenow", String(pct));
  progressLabel.textContent = label;
  progressMeta.textContent = meta || "";
}

function hideProgress() {
  progressWrap.hidden = true;
  progressBar.style.width = "0%";
}

function updatePitchLabel() {
  const v = Number(pitchInput.value);
  pitchValue.textContent = (v >= 0 ? "+" : "") + v.toFixed(1);
}

function updatePresetDesc() {
  const preset = presets.find((p) => p.id === presetSelect.value);
  presetDesc.textContent = preset ? preset.description : "";

  presetPreviewAudio.pause();
  presetPreviewAudio.currentTime = 0;
  presetPreviewBtn.textContent = "Play sample";

  if (preset?.previewUrl) {
    presetPreviewWrap.hidden = false;
    presetPreviewAudio.src = preset.previewUrl;
  } else {
    presetPreviewWrap.hidden = true;
    presetPreviewAudio.removeAttribute("src");
    presetPreviewAudio.load();
  }
}

function togglePresetPreview() {
  if (presetPreviewAudio.paused) {
    presetPreviewAudio.play().catch(() => {
      presetPreviewBtn.textContent = "Play sample";
    });
    presetPreviewBtn.textContent = "Stop sample";
  } else {
    presetPreviewAudio.pause();
    presetPreviewAudio.currentTime = 0;
    presetPreviewBtn.textContent = "Play sample";
  }
}

function readVideoDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const d = video.duration;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(d) ? d : null);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    video.src = url;
  });
}

function uploadWithProgress(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const body = new FormData();
    body.append("video", file);

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(event.loaded, event.total);
    };

    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error("Invalid upload response."));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new Error(data.error || "Upload failed."));
    };

    xhr.onerror = () => reject(new Error("Upload failed (network error)."));
    xhr.open("POST", "/api/upload");
    xhr.send(body);
  });
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function pollJob(jobId) {
  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not read job status.");
  return data;
}

async function loadPresets() {
  const res = await fetch("/api/presets");
  if (!res.ok) throw new Error("Could not load voice presets.");
  const data = await res.json();
  presets = data.presets || [];

  pitchInput.min = data.pitchFineMin ?? -2;
  pitchInput.max = data.pitchFineMax ?? 2;

  presetSelect.innerHTML = "";
  for (const p of presets) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label;
    presetSelect.appendChild(opt);
  }

  if (presets.length) {
    presetSelect.value = presets[0].id;
  }
  updatePresetDesc();
  updatePitchLabel();
}

videoInput.addEventListener("change", async () => {
  const file = videoInput.files?.[0];
  selectedDurationSec = null;
  if (!file) {
    fileHint.textContent = "Choose a short clip first (30–90 seconds).";
    return;
  }

  fileHint.textContent = `Selected: ${file.name} (${formatBytes(file.size)}) — reading duration…`;
  selectedDurationSec = await readVideoDuration(file);
  const durText =
    selectedDurationSec != null
      ? ` · length ~${formatDuration(selectedDurationSec)}`
      : "";
  const eta =
    selectedDurationSec != null
      ? ` · convert est. ~${formatDuration(selectedDurationSec * 1.35 + 6)}`
      : "";
  fileHint.textContent = `Selected: ${file.name} (${formatBytes(file.size)})${durText}${eta}`;
});

presetSelect.addEventListener("change", updatePresetDesc);
presetPreviewBtn.addEventListener("click", togglePresetPreview);
presetPreviewAudio.addEventListener("ended", () => {
  presetPreviewBtn.textContent = "Play sample";
});
pitchInput.addEventListener("input", updatePitchLabel);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  resultsEl.hidden = true;
  setStatus("", "");
  hideProgress();
  submitBtn.disabled = true;

  const file = videoInput.files[0];
  if (!file) {
    setStatus("Please choose a video file.", "error");
    submitBtn.disabled = false;
    return;
  }

  try {
    // Phase 1 — upload
    const uploadStart = Date.now();
    showProgress(0, "Uploading video…", `0% · ${formatBytes(file.size)}`);

    const uploadResult = await uploadWithProgress(file, (loaded, total) => {
      const pct = total ? (loaded / total) * 100 : 0;
      const elapsed = (Date.now() - uploadStart) / 1000;
      const speed = elapsed > 0 ? loaded / elapsed : 0;
      const remainBytes = Math.max(0, total - loaded);
      const etaSec = speed > 0 ? remainBytes / speed : null;
      showProgress(
        pct * 0.35,
        "Uploading video…",
        `${Math.round(pct)}% · ${formatBytes(loaded)} / ${formatBytes(total)}` +
          (etaSec != null ? ` · ~${formatDuration(etaSec)} left` : "")
      );
    });

    const estimateSec =
      uploadResult.estimateSec ||
      Math.round((selectedDurationSec || 60) * 1.35 + 6);

    showProgress(
      35,
      "Upload complete — starting conversion…",
      `Video ~${formatDuration(uploadResult.durationSec ?? selectedDurationSec)} · convert est. ~${formatDuration(estimateSec)}`
    );

    // Phase 2 — convert
    const startRes = await fetch(
      `/api/jobs/${encodeURIComponent(uploadResult.jobId)}/convert`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presetId: presetSelect.value,
          pitchFine: pitchInput.value,
        }),
      }
    );
    const startData = await startRes.json();
    if (!startRes.ok) {
      throw new Error(startData.error || "Could not start conversion.");
    }

    let job = startData;
    while (job.status === "processing" || job.status === "uploaded") {
      await sleep(500);
      job = await pollJob(uploadResult.jobId);

      const convertPct = Math.max(0, Math.min(100, job.percent || 0));
      // Map convert 0–100 onto overall bar 35–100
      const overall = 35 + convertPct * 0.65;
      const metaParts = [
        job.message || "Converting…",
        `elapsed ${formatDuration(job.elapsedSec || 0)}`,
      ];
      if (job.remainingSec != null && job.status === "processing") {
        metaParts.push(`~${formatDuration(job.remainingSec)} left`);
      }
      showProgress(overall, `Converting (${job.stage || "processing"})…`, metaParts.join(" · "));

      if (job.status === "done" || job.status === "error") break;
    }

    if (job.status === "error") {
      throw new Error(job.error || job.message || "Conversion failed.");
    }

    const result = job.result;
    if (!result) throw new Error("Conversion finished without a result.");

    showProgress(100, "Done", `Total ~${formatDuration(job.elapsedSec || 0)}`);
    setStatus(`Done — applied “${result.presetLabel}”.`, "ok");
    resultLabel.textContent = `Preset: ${result.presetLabel}`;
    audioPreview.src = result.audioUrl + `?t=${Date.now()}`;
    videoPreview.src = result.videoUrl + `?t=${Date.now()}`;
    downloadLink.href = result.videoUrl;
    downloadLink.download = `vocalswap_${result.presetLabel
      .replace(/\s+/g, "_")
      .toLowerCase()}.mp4`;
    resultsEl.hidden = false;
  } catch (err) {
    hideProgress();
    setStatus(err.message || "Something went wrong.", "error");
  } finally {
    submitBtn.disabled = false;
  }
});

loadPresets().catch((err) => {
  setStatus(err.message, "error");
});
