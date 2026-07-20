# VocalSwap

**Version 1.0.0**

Local web app that replaces the voice on a video with a different, natural-sounding character using DSP voice presets.

- Runs on your laptop (localhost)
- **Node.js only** — no Python, no cloud API, no admin rights required
- FFmpeg is downloaded automatically with `npm install` (via `ffmpeg-static`)

> This is **not** AI voice cloning. It reshapes your existing speech with pitch and tone presets while keeping your words and timing.

---

## Requirements

| Tool | Version | Notes |
|------|---------|--------|
| [Node.js](https://nodejs.org/) | **18 or newer** (20/22 recommended) | Includes `npm` |
| Disk space | ~200 MB+ | For `node_modules` and temp files |
| OS | Windows, macOS, or Linux | Tested primarily on Windows |

You do **not** need to install FFmpeg separately.

---

## Install & run

### 1. Download the project

**Option A — Git clone**

```bash
git clone https://github.com/<YOUR_GITHUB_USERNAME>/VocalSwap.git
cd VocalSwap
```

**Option B — ZIP download**

1. Open the GitHub repository page  
2. Click **Code → Download ZIP**  
3. Unzip the folder  
4. Open a terminal inside the unzipped `VocalSwap` folder  

### 2. Install dependencies

```bash
npm install
```

First install may take a few minutes (downloads Node packages + portable FFmpeg).

### 3. Start the app

```bash
npm start
```

You should see:

```text
VocalSwap running at http://127.0.0.1:3000
```

### 4. Open in your browser

Go to: **http://127.0.0.1:3000**

### 5. Convert a video

1. Choose a video file (mp4, mov, mkv, webm, avi, m4v)  
2. Pick a voice preset (start with **Jalsa**, **Anish**, or **Natural Male**)
   - Sample presets (Jalsa, Ivy, Anish, Aganya) have a **Play sample** button  
3. Optionally adjust pitch fine-tune (−1.5 to +1.5; keep near **0** for natural results)  
4. Click **Convert voice**  
5. Watch upload + conversion progress, then preview and download  

To try another preset on the same video: keep the file selected, change the preset, and click **Convert voice** again.

Stop the server anytime with `Ctrl + C` in the terminal.

---

## Voice presets

Sample-inspired presets include a **Play sample** button so you can hear the reference voice.
Conversion still uses DSP pitch/tone shaping (not AI voice cloning).

For **Jalsa / Ivy / Anish / Aganya**, the app measures your source pitch and **auto-aims** toward the sample’s measured pitch (clamped for naturalness), then applies stronger sample-matched tone shaping.

| Preset | Intent |
|--------|--------|
| Jalsa | Higher warm voice (~229 Hz sample) |
| Ivy | Soft mid-forward female (~239 Hz sample) |
| Anish | Deeper warm male (~130 Hz sample) |
| Aganya | Clear bright female (~242 Hz sample) |
| Natural Male | Most natural anonymization — subtle shift |
| Warm Male | Slightly deeper, conversational warmth |
| Deeper Male | Lower male tone without a monster effect |
| Light Male | Mildly lighter male — not pitched-up/squeaky |
| Soft Female | Gentle female character |
| Clear Female | Clearer female presence without harsh brightness |
| Calm Neutral | Barely pitched — mostly tone shaping |

---

## Tips for best quality

- Prefer quiet recordings, single speaker, little background music  
- The app replaces the **full** audio track (music/noise changes too)  
- Keep pitch fine-tune near **0** for the most natural sound  
- Longer videos take longer; the UI shows progress and an estimate  

---

## Troubleshooting

| Problem | What to try |
|---------|-------------|
| `npm` / `node` not found | Install Node.js 18+ and reopen the terminal |
| Port 3000 already in use | Close the other app using 3000, or set `PORT=3001` then `npm start` |
| Upload / convert fails | Check disk space; try a shorter clip first |
| Page won’t load | Confirm the terminal still shows “VocalSwap running…” |
| Result sounds odd | Try **Natural Male** or **Calm Neutral** with pitch at 0 |

---

## Project layout

```text
VocalSwap/
  package.json           # App metadata (v1.0.0) + dependencies
  server.js              # Local web server + API
  public/                # Browser UI
  src/
    audioIo.js           # Extract / remux via portable FFmpeg
    voiceTransform.js    # Voice presets + filter chain
    pipeline.js          # End-to-end conversion
  uploads/               # Temp uploads (not in git)
  outputs/               # Converted files (not in git)
```

---

## API (optional)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/presets` | List presets |
| `POST` | `/api/upload` | Upload video (returns `jobId`) |
| `POST` | `/api/jobs/:jobId/convert` | Start conversion |
| `GET` | `/api/jobs/:jobId` | Job progress / result |
| `POST` | `/api/convert` | One-shot upload + convert |

---

## License

MIT — free to use, modify, and share.
