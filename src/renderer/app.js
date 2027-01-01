const state = {
  outputDir: '',
  mode: 'playlist',
  format: 'mp3',
  quality: '0',
  localFormat: 'mp3',
  collectionTitle: 'wavdrop-playlist',
  urlQueue: [],
  localQueue: [],
};

// Apply saved theme immediately before splash paints
const initialTheme = localStorage.getItem('wavdrop-theme') || 'light';
document.documentElement.setAttribute('data-theme', initialTheme);

// Native Vector & Particle Splash Intro
const splashOverlay = document.getElementById('splashOverlay');
const splashCanvas = document.getElementById('splashCanvas');
const splashSkipBtn = document.getElementById('splashSkipBtn');
let splashAnimId = null;

function dismissSplash() {
  if (!splashOverlay || splashOverlay.classList.contains('fade-out')) return;
  splashOverlay.classList.add('fade-out');
  setTimeout(() => {
    if (splashAnimId) cancelAnimationFrame(splashAnimId);
    splashOverlay.remove();
  }, 620);
}

function startSplashParticles() {
  if (!splashCanvas) return;
  const ctx = splashCanvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const w = (splashCanvas.width = window.innerWidth * dpr);
  const h = (splashCanvas.height = window.innerHeight * dpr);
  const cx = w / 2;
  const cy = h * 0.44;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const particles = Array.from({ length: 48 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 48 + Math.random() * 0.2;
    const speed = (1.6 + Math.random() * 3.8) * dpr;
    return {
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: (1.5 + Math.random() * 2.8) * dpr,
      alpha: 0.75,
      color: isDark
        ? i % 2 === 0 ? '#ffffff' : '#a1a1aa'
        : i % 2 === 0 ? '#09090b' : '#71717a',
    };
  });

  let frame = 0;
  function tick() {
    frame += 1;
    ctx.clearRect(0, 0, w, h);

    // Subtle expanding ripple ring
    if (frame < 75) {
      const ringR = frame * 3.2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = isDark
        ? `rgba(255, 255, 255, ${Math.max(0, 0.28 - frame * 0.004)})`
        : `rgba(9, 9, 11, ${Math.max(0, 0.22 - frame * 0.003)})`;
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();
    }

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.97;
      p.vy *= 0.97;
      p.alpha *= 0.975;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    splashAnimId = requestAnimationFrame(tick);
  }
  tick();
}

if (splashOverlay) {
  startSplashParticles();
  setTimeout(dismissSplash, 2600);
}
if (splashSkipBtn) {
  splashSkipBtn.addEventListener('click', dismissSplash);
}

// Topbar & Views
const themeToggleBtn = document.getElementById('themeToggleBtn');
const viewBtns = document.querySelectorAll('.switch-btn');
const viewPanels = document.querySelectorAll('.view-panel');
const urlInput = document.getElementById('urlInput');
const pasteBtn = document.getElementById('pasteBtn');
const fetchUrlBtn = document.getElementById('fetchUrlBtn');

// Control Rail
const modePlaylistBtn = document.getElementById('modePlaylistBtn');
const modeSingleBtn = document.getElementById('modeSingleBtn');
const formatBar = document.getElementById('formatBar');
const qualityBar = document.getElementById('qualityBar');
const qualityHint = document.getElementById('qualityHint');
const outputPathDisplay = document.getElementById('outputPathDisplay');
const changeFolderBtn = document.getElementById('changeFolderBtn');
const openFolderBtn = document.getElementById('openFolderBtn');

// Queue Canvas
const urlStatusBanner = document.getElementById('urlStatusBanner');
const queueToolbar = document.getElementById('queueToolbar');
const collectionTitleEl = document.getElementById('collectionTitle');
const trackCountBadge = document.getElementById('trackCountBadge');
const clearQueueBtn = document.getElementById('clearQueueBtn');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const trackList = document.getElementById('trackList');

// Local Converter
const localFormatBar = document.getElementById('localFormatBar');
const browseLocalBtn = document.getElementById('browseLocalBtn');
const localDropzone = document.getElementById('localDropzone');
const localToolbar = document.getElementById('localToolbar');
const localCountBadge = document.getElementById('localCountBadge');
const clearLocalBtn = document.getElementById('clearLocalBtn');
const convertAllBtn = document.getElementById('convertAllBtn');
const localList = document.getElementById('localList');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showBanner(msg) {
  urlStatusBanner.textContent = msg;
  urlStatusBanner.classList.remove('hidden');
}

function hideBanner() {
  urlStatusBanner.classList.add('hidden');
}

function syncQualityAvailability() {
  const isLossless = state.format === 'flac' || state.format === 'wav';
  qualityHint.textContent = isLossless ? 'Lossless' : `${state.format.toUpperCase()} bitrate`;
  qualityBar.querySelectorAll('.bit-btn').forEach((btn) => {
    btn.disabled = isLossless;
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('wavdrop-theme', theme);
  themeToggleBtn.setAttribute('aria-checked', String(theme === 'dark'));
}

themeToggleBtn.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'light' ? 'dark' : 'light');
});

async function init() {
  const savedTheme = localStorage.getItem('wavdrop-theme') || 'light';
  applyTheme(savedTheme);

  state.outputDir = await window.yubsub.getDefaultOutputDir();
  outputPathDisplay.textContent = state.outputDir;
  outputPathDisplay.title = state.outputDir;
  syncQualityAvailability();

  window.yubsub.onProgress(({ jobId, percent, stage }) => {
    const item =
      state.urlQueue.find((t) => t.jobId === jobId) ||
      state.localQueue.find((t) => t.jobId === jobId);
    if (!item) return;

    item.percent = percent;
    item.stage = stage;

    const bar = document.getElementById(`bar-${jobId}`);
    const stageEl = document.getElementById(`stage-${jobId}`);
    if (bar) bar.style.width = `${percent}%`;
    if (stageEl) stageEl.textContent = stage;
  });
}

// View switching
viewBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.view;
    viewBtns.forEach((b) => b.classList.toggle('active', b === btn));
    viewPanels.forEach((p) => p.classList.toggle('active', p.id === `view-${target}`));
  });
});

// Output directory
changeFolderBtn.addEventListener('click', async () => {
  const chosen = await window.yubsub.selectOutputFolder();
  if (chosen) {
    state.outputDir = chosen;
    outputPathDisplay.textContent = chosen;
    outputPathDisplay.title = chosen;
  }
});

openFolderBtn.addEventListener('click', () => {
  window.yubsub.openFolder(state.outputDir);
});

// Paste
pasteBtn.addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      urlInput.value = text.trim();
      hideBanner();
    } else {
      urlInput.focus();
    }
  } catch {
    urlInput.focus();
  }
});

// Mode, Format, Quality
[modePlaylistBtn, modeSingleBtn].forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    modePlaylistBtn.classList.toggle('active', state.mode === 'playlist');
    modeSingleBtn.classList.toggle('active', state.mode === 'single');
  });
});

formatBar.querySelectorAll('.fmt-card').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.format = btn.dataset.format;
    formatBar.querySelectorAll('.fmt-card').forEach((b) => b.classList.toggle('active', b === btn));
    syncQualityAvailability();
  });
});

qualityBar.querySelectorAll('.bit-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.quality = btn.dataset.quality;
    qualityBar.querySelectorAll('.bit-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

// Fetch URL
async function handleFetch() {
  const url = urlInput.value.trim();
  if (!url) {
    showBanner('Paste a YouTube or Spotify link in the top bar first.');
    return;
  }

  hideBanner();
  fetchUrlBtn.disabled = true;
  fetchUrlBtn.textContent = 'Inspecting...';

  try {
    const res = await window.yubsub.inspectUrl(url);
    const tracks = state.mode === 'single' ? res.tracks.slice(0, 1) : res.tracks;
    state.collectionTitle = res.collectionTitle || 'wavdrop-playlist';

    state.urlQueue = tracks.map((t, idx) => ({
      ...t,
      jobId: `url-${Date.now()}-${idx}`,
      status: 'idle',
      percent: 0,
      stage: 'Ready',
      outputPath: null,
    }));

    collectionTitleEl.textContent = state.collectionTitle;
    trackCountBadge.textContent = `${state.urlQueue.length} track${state.urlQueue.length === 1 ? '' : 's'}`;
    queueToolbar.classList.toggle('hidden', state.urlQueue.length === 0);
    renderUrlQueue();
  } catch (err) {
    showBanner(err.message || 'Failed to inspect URL.');
  } finally {
    fetchUrlBtn.disabled = false;
    fetchUrlBtn.textContent = 'Inspect URL';
  }
}

fetchUrlBtn.addEventListener('click', handleFetch);
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleFetch();
});

clearQueueBtn.addEventListener('click', () => {
  state.urlQueue = [];
  queueToolbar.classList.add('hidden');
  renderUrlQueue();
});

function renderUrlQueue() {
  if (state.urlQueue.length === 0) {
    trackList.innerHTML = `
      <div class="empty-canvas">
        <div class="empty-wave" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
          <span></span><span></span><span></span><span></span><span></span><span></span>
        </div>
        <h3>Drop a Link to Start</h3>
        <p>Paste any YouTube video, YouTube playlist, Spotify track, album, or playlist URL in the bar above. Tags and artwork are embedded automatically.</p>
      </div>`;
    return;
  }

  trackList.innerHTML = state.urlQueue
    .map(
      (item, idx) => `
    <div class="track-card" data-job="${item.jobId}" style="--i:${Math.min(idx, 12)}">
      ${
        item.coverUrl
          ? `<img class="track-cover" src="${escapeHtml(item.coverUrl)}" alt="Cover" />`
          : `<div class="track-cover">♫</div>`
      }
      <div class="track-meta">
        <div class="track-inputs">
          <input type="text" value="${escapeHtml(item.title)}" placeholder="Title" data-field="title" data-job="${item.jobId}" />
          <input type="text" value="${escapeHtml(item.artist)}" placeholder="Artist" data-field="artist" data-job="${item.jobId}" />
          <input type="text" value="${escapeHtml(item.album)}" placeholder="Album" data-field="album" data-job="${item.jobId}" />
        </div>
        <div class="track-sub">
          <span class="source-pill ${item.source}">${item.source}</span>
          <span id="stage-${item.jobId}">${escapeHtml(item.stage)}</span>
          <div class="progress-wrap">
            <div class="progress-bar" id="bar-${item.jobId}" style="width: ${item.percent}%"></div>
          </div>
        </div>
      </div>
      <div>
        ${
          item.outputPath
            ? `<button class="btn-soft" data-reveal="${item.jobId}">Show File</button>`
            : `<button class="btn-gradient" data-download="${item.jobId}" ${
                item.status === 'running' ? 'disabled' : ''
              }>${item.status === 'running' ? 'Working...' : 'Download'}</button>`
        }
      </div>
    </div>`
    )
    .join('');

  trackList.querySelectorAll('input[data-field]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const item = state.urlQueue.find((t) => t.jobId === e.target.dataset.job);
      if (item) item[e.target.dataset.field] = e.target.value;
    });
  });

  trackList.querySelectorAll('button[data-download]').forEach((btn) => {
    btn.addEventListener('click', () => runDownloadJob(btn.dataset.download));
  });

  trackList.querySelectorAll('button[data-reveal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.urlQueue.find((t) => t.jobId === btn.dataset.reveal);
      if (item?.outputPath) window.yubsub.showItemInFolder(item.outputPath);
    });
  });
}

async function runDownloadJob(jobId) {
  const item = state.urlQueue.find((t) => t.jobId === jobId);
  if (!item || item.status === 'running') return;

  item.status = 'running';
  item.stage = 'Starting...';
  item.percent = 4;
  renderUrlQueue();

  try {
    const res = await window.yubsub.downloadTrack({
      jobId: item.jobId,
      track: {
        source: item.source,
        url: item.url,
        searchQuery: item.searchQuery,
        title: item.title,
        artist: item.artist,
        album: item.album,
        coverUrl: item.coverUrl,
      },
      format: state.format,
      quality: state.quality,
      outputDir: state.outputDir,
      playlistFolder: state.mode === 'playlist' ? state.collectionTitle : '',
    });
    item.status = 'done';
    item.percent = 100;
    item.stage = 'Completed';
    item.outputPath = res.outputPath;
  } catch (err) {
    item.status = 'error';
    item.stage = `Error: ${err.message}`;
  }
  renderUrlQueue();
}

downloadAllBtn.addEventListener('click', async () => {
  downloadAllBtn.disabled = true;
  downloadAllBtn.textContent = 'Downloading...';

  for (const item of state.urlQueue) {
    if (item.status !== 'done') {
      await runDownloadJob(item.jobId);
    }
  }

  downloadAllBtn.disabled = false;
  downloadAllBtn.textContent = 'Download All';
});

// Local Converter
localFormatBar.querySelectorAll('.bit-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.localFormat = btn.dataset.lformat;
    localFormatBar.querySelectorAll('.bit-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

function addLocalFiles(filePaths) {
  const newItems = filePaths.map((fp, idx) => {
    const name = fp.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
    return {
      jobId: `local-${Date.now()}-${idx}`,
      inputPath: fp,
      title: name,
      artist: '',
      album: '',
      status: 'idle',
      percent: 0,
      stage: 'Ready',
      outputPath: null,
    };
  });
  state.localQueue.push(...newItems);
  renderLocalQueue();
}

browseLocalBtn.addEventListener('click', async () => {
  const files = await window.yubsub.selectLocalFiles();
  if (files.length > 0) addLocalFiles(files);
});

localDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  localDropzone.classList.add('dragover');
});

localDropzone.addEventListener('dragleave', () => {
  localDropzone.classList.remove('dragover');
});

localDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  localDropzone.classList.remove('dragover');
  const files = Array.from(e.dataTransfer.files)
    .map((f) => f.path)
    .filter(Boolean);
  if (files.length > 0) addLocalFiles(files);
});

clearLocalBtn.addEventListener('click', () => {
  state.localQueue = [];
  renderLocalQueue();
});

function renderLocalQueue() {
  localToolbar.classList.toggle('hidden', state.localQueue.length === 0);
  localCountBadge.textContent = `${state.localQueue.length} file${state.localQueue.length === 1 ? '' : 's'}`;

  localList.innerHTML = state.localQueue
    .map(
      (item, idx) => `
    <div class="track-card" data-job="${item.jobId}" style="--i:${Math.min(idx, 12)}">
      <div class="track-cover">⇄</div>
      <div class="track-meta">
        <div class="track-inputs">
          <input type="text" value="${escapeHtml(item.title)}" placeholder="Title" data-field="title" data-job="${item.jobId}" />
          <input type="text" value="${escapeHtml(item.artist)}" placeholder="Artist" data-field="artist" data-job="${item.jobId}" />
          <input type="text" value="${escapeHtml(item.album)}" placeholder="Album" data-field="album" data-job="${item.jobId}" />
        </div>
        <div class="track-sub">
          <span class="source-pill local">local</span>
          <span id="stage-${item.jobId}">${escapeHtml(item.stage)}</span>
          <div class="progress-wrap">
            <div class="progress-bar" id="bar-${item.jobId}" style="width: ${item.percent}%"></div>
          </div>
        </div>
      </div>
      <div>
        ${
          item.outputPath
            ? `<button class="btn-soft" data-local-reveal="${item.jobId}">Show File</button>`
            : `<button class="btn-gradient" data-local-convert="${item.jobId}" ${
                item.status === 'running' ? 'disabled' : ''
              }>${item.status === 'running' ? 'Working...' : 'Convert'}</button>`
        }
      </div>
    </div>`
    )
    .join('');

  localList.querySelectorAll('input[data-field]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const item = state.localQueue.find((t) => t.jobId === e.target.dataset.job);
      if (item) item[e.target.dataset.field] = e.target.value;
    });
  });

  localList.querySelectorAll('button[data-local-convert]').forEach((btn) => {
    btn.addEventListener('click', () => runLocalConvertJob(btn.dataset.localConvert));
  });

  localList.querySelectorAll('button[data-local-reveal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.localQueue.find((t) => t.jobId === btn.dataset.localReveal);
      if (item?.outputPath) window.yubsub.showItemInFolder(item.outputPath);
    });
  });
}

async function runLocalConvertJob(jobId) {
  const item = state.localQueue.find((t) => t.jobId === jobId);
  if (!item || item.status === 'running') return;

  item.status = 'running';
  item.stage = 'Converting...';
  item.percent = 15;
  renderLocalQueue();

  try {
    const res = await window.yubsub.convertLocalFile({
      jobId: item.jobId,
      inputPath: item.inputPath,
      format: state.localFormat,
      outputDir: state.outputDir,
      metadata: {
        title: item.title,
        artist: item.artist,
        album: item.album,
      },
    });
    item.status = 'done';
    item.percent = 100;
    item.stage = 'Completed';
    item.outputPath = res.outputPath;
  } catch (err) {
    item.status = 'error';
    item.stage = `Error: ${err.message}`;
  }
  renderLocalQueue();
}

convertAllBtn.addEventListener('click', async () => {
  convertAllBtn.disabled = true;
  for (const item of state.localQueue) {
    if (item.status !== 'done') {
      await runLocalConvertJob(item.jobId);
    }
  }
  convertAllBtn.disabled = false;
});

init();
