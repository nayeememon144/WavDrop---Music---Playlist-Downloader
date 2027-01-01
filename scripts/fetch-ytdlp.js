const fs = require('fs');
const path = require('path');

const BIN_DIR = path.join(__dirname, '..', 'resources', 'bin');

function getTargetInfo() {
  if (process.platform === 'win32') {
    return {
      filename: 'yt-dlp.exe',
      url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
    };
  }
  if (process.platform === 'darwin') {
    return {
      filename: 'yt-dlp',
      url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos',
    };
  }
  return {
    filename: 'yt-dlp',
    url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux',
  };
}

async function main() {
  const { filename, url } = getTargetInfo();
  const destPath = path.join(BIN_DIR, filename);

  if (fs.existsSync(destPath)) {
    const stat = fs.statSync(destPath);
    if (stat.size > 1024 * 1024) {
      console.log(`[fetch-ytdlp] Using existing binary: ${destPath}`);
      return;
    }
  }

  fs.mkdirSync(BIN_DIR, { recursive: true });
  console.log(`[fetch-ytdlp] Downloading ${url} ...`);

  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`Failed to download yt-dlp (${response.status} ${response.statusText})`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(destPath, buffer);

  if (process.platform !== 'win32') {
    fs.chmodSync(destPath, 0o755);
  }

  console.log(`[fetch-ytdlp] Saved ${destPath} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error('[fetch-ytdlp] Error:', err.message);
  process.exit(1);
});
