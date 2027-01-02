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
- **Playlist Folder Organization**: Saves each downloaded playlist into its own separate subfolder automatically (does not create `.zip` archives).
- **Fully Standalone**: Bundles FFmpeg (`ffmpeg-static`) and `yt-dlp` — no Python, Node.js, or global FFmpeg installation required.

---

## Download & Install

Open the **Releases** page on this GitHub repository and download the installer for your operating system:

### Windows
- **`WAVDROP-Setup-1.0.0.exe`** — Standard Windows installer (adds Start Menu & Desktop shortcuts).
- **`WAVDROP-Portable-1.0.0.exe`** — Portable version (no installation required).

> **Windows SmartScreen Note:** Because the app is not code-signed with a commercial certificate, Windows may display *"Windows protected your PC"*. Click **More info → Run anyway** to continue.

### macOS
- **`WAVDROP-1.0.0-x64.dmg`** — macOS disk image (supports Intel Macs and Apple Silicon M1–M4 via Rosetta 2). Open the `.dmg` and drag **WAVDROP** into **Applications**.

> **macOS Gatekeeper Note:** Because the app is not notarized with an Apple Developer ID, macOS may show an unidentified developer warning. Right-click **WAVDROP** → **Open** (or allow it in **System Settings → Privacy & Security → Open Anyway**).

### Linux
- **`WAVDROP-1.0.0-x86_64.AppImage`** — Universal portable Linux executable:
  ```bash
  chmod +x WAVDROP-1.0.0-x86_64.AppImage
  ./WAVDROP-1.0.0-x86_64.AppImage
  ```
- **`WAVDROP-1.0.0-amd64.deb`** — Debian / Ubuntu package:
  ```bash
  sudo apt install ./WAVDROP-1.0.0-amd64.deb
  ```

---

## Development & Building from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)

### Run locally
```bash
npm install
npm start
```

### Build installers
Each platform must be built on its respective OS (or in GitHub Actions) so `ffmpeg-static` and `yt-dlp` bundle the matching native binaries into `dist/`:

- **Windows (`.exe`)**:
  ```bash
  npm run build:win
  ```
  Downloads `yt-dlp.exe` into `resources/bin/` and builds `WAVDROP-Setup-1.0.0.exe` and `WAVDROP-Portable-1.0.0.exe`.

- **macOS (`.dmg`, `.zip`)**:
  ```bash
  npm run build:mac
  ```
  Downloads `yt-dlp_macos` into `resources/bin/` and builds `WAVDROP-1.0.0-x64.dmg` and `WAVDROP-1.0.0-x64.zip`.

- **Linux (`.AppImage`, `.deb`)**:
  ```bash
  npm run build:linux
  ```
  Downloads `yt-dlp_linux` into `resources/bin/` and builds `WAVDROP-1.0.0-x86_64.AppImage` and `WAVDROP-1.0.0-amd64.deb`.

### Automated GitHub Releases
Pushing a version tag (e.g. `v1.0.0`) or running **Build & Release WAVDROP** manually from the **Actions** tab triggers `.github/workflows/release.yml` to build the Windows (`.exe`) and Linux (`.AppImage`, `.deb`) packages:
```bash
git tag v1.0.0
git push origin v1.0.0
```
