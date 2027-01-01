<p align="center">
  <img src="logo.jpeg" alt="WAVDROP" width="420" />
</p>

<h1 align="center">WAVDROP</h1>

<p align="center">
  A standalone desktop music downloader &amp; audio toolkit for converting <strong>YouTube</strong> and <strong>Spotify</strong> links (and local audio files) into <strong>MP3, FLAC, WAV, M4A, or OGG</strong> with automatic metadata and cover art tagging.
</p>

---

## Features
- **YouTube & Spotify URL Support**: Inspects single videos/tracks, albums, and playlists.
- **Intelligent Tagging**: Automatically embeds Title, Artist, Album, and high-resolution Cover Art.
- **Inline Tag Editor**: Edit metadata fields directly in the queue before downloading or converting.
- **Local Audio Converter**: Drag and drop local audio files to convert between MP3, FLAC, WAV, M4A, and OGG.
- **Playlist ZIP Export**: Bundle downloaded playlists into a `.zip` archive in one click.
- **Fully Standalone**: Bundles FFmpeg (`ffmpeg-static`) and `yt-dlp` — no Python, Node.js, or global FFmpeg installation required.

---

## Download & Install (Windows)

1. Open the **Releases** page on this GitHub repository.
2. Download one of the following:
   - **`WAVDROP-Setup-1.0.0.exe`** — Standard Windows installer (adds Start Menu & Desktop shortcuts).
   - **`WAVDROP-Portable-1.0.0.exe`** — Portable version (no installation required).
3. Double-click the downloaded `.exe` to install or launch **WAVDROP**.

> **Windows SmartScreen Note:** Because the app is not code-signed with a commercial certificate, Windows may display *"Windows protected your PC"*. Click **More info → Run anyway** to continue.

---

## Development & Building from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)

### Run locally
```bash
npm install
npm start
```

### Build Windows Installer (`.exe`)
```bash
npm run build:win
```
This downloads `yt-dlp.exe` into `resources/bin/` (if not already present) and builds both `WAVDROP-Setup-1.0.0.exe` and `WAVDROP-Portable-1.0.0.exe` in `dist/`.

### Automated GitHub Releases
Pushing a version tag (e.g. `v1.0.0`) triggers `.github/workflows/release.yml` to build the Windows `.exe` files and publish them to **GitHub Releases**:
```bash
git tag v1.0.0
git push origin v1.0.0
```
