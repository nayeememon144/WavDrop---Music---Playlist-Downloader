const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const rawFfmpegPath = require('ffmpeg-static');
const { isSpotifyUrl, resolveSpotifyUrl } = require('./spotify');

const ffmpegPath = rawFfmpegPath
  ? rawFfmpegPath.replace('app.asar', 'app.asar.unpacked')
  : 'ffmpeg';

function getYtDlpInvocation() {
  const binName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'bin', binName) : null,
    path.join(__dirname, '..', '..', 'resources', 'bin', binName),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { command: candidate, prefixArgs: [] };
    }
  }

  try {
    execFileSync(binName, ['--version'], { stdio: 'ignore', windowsHide: true });
    return { command: binName, prefixArgs: [] };
  } catch {
    return { command: 'python', prefixArgs: ['-m', 'yt_dlp'] };
  }
}

const SUPPORTED_FORMATS = new Set(['mp3', 'wav', 'flac', 'm4a', 'ogg']);

function sanitizeFilename(name) {
  return String(name || 'audio')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150);
}

function runProcess(command, args, onOutput) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (onOutput) onOutput(text, 'stdout');
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (onOutput) onOutput(text, 'stderr');
    });

    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(stderr.trim() || `Process exited with code ${code}`));
      }
    });
  });
}

async function inspectUrl(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    throw new Error('Please enter a YouTube or Spotify URL.');
  }

  if (isSpotifyUrl(cleanUrl)) {
    const result = await resolveSpotifyUrl(cleanUrl);
    return {
      source: 'spotify',
      collectionTitle: result.collectionTitle,
      tracks: result.tracks,
    };
  }

  // Inspect YouTube (or other yt-dlp supported URL)
  const ytdlp = getYtDlpInvocation();
  const { stdout } = await runProcess(ytdlp.command, [
    ...ytdlp.prefixArgs,
    '--remote-components',
    'ejs:github',
    '--dump-single-json',
    '--flat-playlist',
    '--no-warnings',
    cleanUrl,
  ]);

  const info = JSON.parse(stdout);
  const entries = Array.isArray(info.entries) ? info.entries : [info];

  const tracks = entries
    .filter((entry) => entry && (entry.id || entry.url || entry.webpage_url))
    .map((entry) => {
      const videoUrl =
        entry.webpage_url ||
        (entry.url && entry.url.startsWith('http')
          ? entry.url
          : `https://www.youtube.com/watch?v=${entry.id}`);
      const title = entry.title || 'YouTube Audio';
      const artist = entry.uploader || entry.channel || info.uploader || '';
      const coverUrl =
        entry.thumbnail ||
        (Array.isArray(entry.thumbnails) && entry.thumbnails.length > 0
          ? entry.thumbnails[entry.thumbnails.length - 1].url
          : null) ||
        info.thumbnail ||
        null;

      return {
        source: 'youtube',
        id: entry.id || videoUrl,
        url: videoUrl,
        title,
        artist,
        album: info.title && info.entries ? info.title : '',
        coverUrl,
        durationMs: (entry.duration || 0) * 1000,
      };
    });

  return {
    source: 'youtube',
    collectionTitle: info.title || tracks[0]?.title || 'YouTube Audio',
    tracks,
  };
}

async function downloadCoverImage(coverUrl, tempDir) {
  if (!coverUrl) return null;
  try {
    const res = await fetch(coverUrl);
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    const coverPath = path.join(tempDir, `cover-${Date.now()}.jpg`);
    await fs.promises.writeFile(coverPath, buffer);
    return coverPath;
  } catch {
    return null;
  }
}

async function applyMetadataAndCover({ inputPath, outputPath, format, metadata, coverPath }) {
  const args = ['-y', '-i', inputPath];

  const canEmbedCover = coverPath && ['mp3', 'm4a', 'flac'].includes(format);
  if (canEmbedCover) {
    args.push('-i', coverPath);
    args.push('-map', '0:a', '-map', '1:v', '-c:a', 'copy');
    if (format === 'mp3') {
      args.push('-id3v2_version', '3', '-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)');
    } else if (format === 'm4a' || format === 'flac') {
      args.push('-disposition:v', 'attached_pic');
    }
  } else {
    args.push('-c:a', 'copy');
  }

  if (metadata.title) args.push('-metadata', `title=${metadata.title}`);
  if (metadata.artist) args.push('-metadata', `artist=${metadata.artist}`);
  if (metadata.album) args.push('-metadata', `album=${metadata.album}`);

  args.push(outputPath);
  await runProcess(ffmpegPath, args);
}

async function downloadTrack({ track, format, quality, outputDir, playlistFolder, onProgress }) {
  const fmt = SUPPORTED_FORMATS.has(format) ? format : 'mp3';
  const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'wavdrop-'));
  const targetDir = playlistFolder
    ? path.join(outputDir, sanitizeFilename(playlistFolder))
    : outputDir;

  try {
    await fs.promises.mkdir(targetDir, { recursive: true });

    const baseName = sanitizeFilename(
      track.artist && track.title && !track.title.toLowerCase().includes(track.artist.toLowerCase())
        ? `${track.artist} - ${track.title}`
        : track.title
    );

    const tempTemplate = path.join(tempDir, 'raw.%(ext)s');
    const sourceTarget =
      track.source === 'spotify'
        ? `ytsearch1:${track.searchQuery}`
        : track.url;

    const ytdlp = getYtDlpInvocation();
    const ytArgs = [
      ...ytdlp.prefixArgs,
      '--ffmpeg-location',
      ffmpegPath,
      '--remote-components',
      'ejs:github',
      '-x',
      '--audio-format',
      fmt,
      '--audio-quality',
      quality || '0',
      '--newline',
      '--no-playlist',
      '-o',
      tempTemplate,
    ];

    // Let yt-dlp embed metadata/thumbnail directly for YouTube when no custom Spotify cover is provided
    if (track.source === 'youtube' && fmt !== 'wav' && fmt !== 'ogg') {
      ytArgs.push('--embed-metadata', '--embed-thumbnail');
    }

    ytArgs.push(sourceTarget);

    if (onProgress) onProgress({ percent: 5, stage: 'Fetching audio stream...' });

    await runProcess(ytdlp.command, ytArgs, (chunk) => {
      const match = chunk.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
      if (match && onProgress) {
        const pct = Math.min(85, Math.round(parseFloat(match[1]) * 0.85));
        onProgress({ percent: pct, stage: 'Downloading audio...' });
      } else if (chunk.includes('[ExtractAudio]') && onProgress) {
        onProgress({ percent: 88, stage: `Converting to ${fmt.toUpperCase()}...` });
      }
    });

    const files = await fs.promises.readdir(tempDir);
    const audioFile = files.find((f) => f.startsWith('raw.') && !f.endsWith('.part'));
    if (!audioFile) {
      throw new Error('Audio conversion failed: no output file was produced.');
    }

    const rawFilePath = path.join(tempDir, audioFile);
    let finalPath = path.join(targetDir, `${baseName}.${fmt}`);

    // Avoid overwriting existing files by appending a counter if needed
    let counter = 1;
    while (fs.existsSync(finalPath)) {
      finalPath = path.join(targetDir, `${baseName} (${counter}).${fmt}`);
      counter += 1;
    }

    if (track.source === 'spotify' || track.title || track.artist || track.album) {
      if (onProgress) onProgress({ percent: 94, stage: 'Tagging metadata & artwork...' });
      const coverPath =
        track.source === 'spotify' ? await downloadCoverImage(track.coverUrl, tempDir) : null;

      await applyMetadataAndCover({
        inputPath: rawFilePath,
        outputPath: finalPath,
        format: fmt,
        metadata: {
          title: track.title,
          artist: track.artist,
          album: track.album,
        },
        coverPath,
      });
    } else {
      await fs.promises.copyFile(rawFilePath, finalPath);
    }

    if (onProgress) onProgress({ percent: 100, stage: 'Completed' });
    return { outputPath: finalPath };
  } finally {
    await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function convertLocalFile({ inputPath, format, outputDir, metadata = {}, onProgress }) {
  const fmt = SUPPORTED_FORMATS.has(format) ? format : 'mp3';
  await fs.promises.mkdir(outputDir, { recursive: true });

  const parsed = path.parse(inputPath);
  const baseName = sanitizeFilename(metadata.title || parsed.name);
  let finalPath = path.join(outputDir, `${baseName}.${fmt}`);

  let counter = 1;
  while (fs.existsSync(finalPath)) {
    finalPath = path.join(outputDir, `${baseName} (${counter}).${fmt}`);
    counter += 1;
  }

  if (onProgress) onProgress({ percent: 25, stage: `Converting to ${fmt.toUpperCase()}...` });

  const args = ['-y', '-i', inputPath];
  if (fmt === 'mp3') args.push('-codec:a', 'libmp3lame', '-q:a', '0');
  if (fmt === 'flac') args.push('-codec:a', 'flac');
  if (fmt === 'wav') args.push('-codec:a', 'pcm_s16le');
  if (fmt === 'm4a') args.push('-codec:a', 'aac', '-b:a', '256k');
  if (fmt === 'ogg') args.push('-codec:a', 'libvorbis', '-q:a', '6');

  if (metadata.title) args.push('-metadata', `title=${metadata.title}`);
  if (metadata.artist) args.push('-metadata', `artist=${metadata.artist}`);
  if (metadata.album) args.push('-metadata', `album=${metadata.album}`);

  args.push(finalPath);
  await runProcess(ffmpegPath, args);

  if (onProgress) onProgress({ percent: 100, stage: 'Completed' });
  return { outputPath: finalPath };
}

async function createZipArchive({ filePaths, outputDir, archiveName }) {
  if (!Array.isArray(filePaths) || filePaths.length === 0) {
    throw new Error('No files to archive.');
  }
  await fs.promises.mkdir(outputDir, { recursive: true });
  const safeName = sanitizeFilename(archiveName || 'yubsub-playlist');
  let zipPath = path.join(outputDir, `${safeName}.zip`);
  let counter = 1;
  while (fs.existsSync(zipPath)) {
    zipPath = path.join(outputDir, `${safeName} (${counter}).zip`);
    counter += 1;
  }

  const stagingDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'yubsub-zip-'));
  try {
    for (const fp of filePaths) {
      if (fs.existsSync(fp)) {
        await fs.promises.copyFile(fp, path.join(stagingDir, path.basename(fp)));
      }
    }
    await runProcess('powershell', [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path "${stagingDir}\\*" -DestinationPath "${zipPath}" -Force`,
    ]);
    return { zipPath };
  } finally {
    await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = {
  inspectUrl,
  downloadTrack,
  convertLocalFile,
  createZipArchive,
};
