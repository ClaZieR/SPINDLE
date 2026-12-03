const glassShell = document.getElementById('glassShell');
const fsArtBackdrop = document.getElementById('fsArtBackdrop');
const fsArtBlurred = document.getElementById('fsArtBlurred');
const liquidGlassCanvas = document.getElementById('liquidGlassCanvas');
const turntableWrap = document.querySelector('.turntable-wrap');
const statusDot = document.getElementById('statusDot');
const sourcePill = document.getElementById('sourcePill');
const albumArt = document.getElementById('albumArt');
const labelFallback = document.getElementById('labelFallback');
const trackTitle = document.getElementById('trackTitle');
const trackArtist = document.getElementById('trackArtist');
const posTime = document.getElementById('posTime');
const durTime = document.getElementById('durTime');
const progressFill = document.getElementById('progressFill');
const playIcon = document.getElementById('playIcon');
const pauseIcon = document.getElementById('pauseIcon');
const lyricsBadge = document.getElementById('lyricsBadge');
const lyricsViewport = document.getElementById('lyricsViewport');
const lyricsList = document.getElementById('lyricsList');

const fsDate = document.getElementById('fsDate');
const fsTime = document.getElementById('fsTime');
const constellationSvg = document.getElementById('constellationSvg');
const constellationWords = document.getElementById('constellationWords');
const shootingStar = document.getElementById('shootingStar');
const orbitStage = document.getElementById('orbitStage');
const orbitCanvas = document.getElementById('orbitCanvas');
const orbitCtx = orbitCanvas.getContext('2d');
const orbitWordsLayer = document.getElementById('orbitWordsLayer');
const kineticStage = document.getElementById('kineticStage');
const kineticWordsLayer = document.getElementById('kineticWordsLayer');
const chatStage = document.getElementById('chatStage');
const chatThread = document.getElementById('chatThread');
const warpCanvas = document.getElementById('warpCanvas');
const warpCtx = warpCanvas.getContext('2d');
const crateDock = document.getElementById('crateDock');
const crateList = document.getElementById('crateList');

const fullscreenBtn = document.getElementById('fullscreenBtn');
const fsEnterIcon = document.getElementById('fsEnterIcon');
const fsExitIcon = document.getElementById('fsExitIcon');
const fsBtnLabel = document.getElementById('fsBtnLabel');
const pinBtn = document.getElementById('pinBtn');
const compactBtn = document.getElementById('compactBtn');
const minBtn = document.getElementById('minBtn');
const closeBtn = document.getElementById('closeBtn');
const prevBtn = document.getElementById('prevBtn');
const playPauseBtn = document.getElementById('playPauseBtn');
const nextBtn = document.getElementById('nextBtn');

let demoMode = false;
let demoTimer = null;
let demoPosMs = 0;
let demoPlaying = true;
let isPinned = false;
let isCompact = false;
let isFullscreen = false;

let currentLyrics = { status: 'empty', synced: false, wordSynced: false, provider: '', lines: [] };
let lastActiveLineIndex = -1;
let lastPositionMs = 0;
let lastDurationMs = 0;

// 60fps local clock interpolation + audio-reactive border loop
let syncPlaying = false;
let lastSyncPosMs = 0;
let lastSyncWallTime = performance.now();
let audioBass = 0;
let audioVoice = 0;
let borderAngle = 0;
let lastFrameTime = performance.now();

// Progressive Continuous Rolling Constellation + 3D Depth + Kinetic state
const MAX_CONSTELLATION_WORDS = 11;
let constellationNodes = []; // { id, x, y, vx, vy, depth, word, dot, el, edges: [] }
let constellationEdges = []; // { fromNode, toNode, el }
let lastGlobalWordKey = '';

const FS_MODES = [
  {
    id: 'constellation',
    label: 'Star Map',
    labelBg: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
    artSvg: `<svg viewBox="0 0 100 100">
      <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#312e81"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#g1)"/>
      <polyline points="18,68 38,34 64,54 82,24" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.6"/>
      <line x1="38" y1="34" x2="82" y2="24" stroke="rgba(255,255,255,0.25)" stroke-width="1"/>
      <circle cx="18" cy="68" r="2.5" fill="#93c5fd"/><circle cx="38" cy="34" r="3" fill="#c4b5fd"/><circle cx="64" cy="54" r="2.5" fill="#93c5fd"/>
      <path d="M82 13 L84 22 L93 24 L84 26 L82 35 L80 26 L71 24 L80 22 Z" fill="#fff"/>
    </svg>`
  },
  {
    id: 'orbit',
    label: 'Orbit',
    labelBg: 'linear-gradient(135deg, #ec4899, #f97316)',
    artSvg: `<svg viewBox="0 0 100 100">
      <defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#831843"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#g2)"/>
      <ellipse cx="50" cy="52" rx="38" ry="15" transform="rotate(-14 50 52)" fill="none" stroke="rgba(244,114,182,0.75)" stroke-width="2.2"/>
      <ellipse cx="50" cy="52" rx="24" ry="9" transform="rotate(-14 50 52)" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.4" stroke-dasharray="4 3"/>
      <circle cx="50" cy="52" r="7" fill="#fff"/>
      <circle cx="22" cy="60" r="3" fill="#fb923c"/>
      <circle cx="78" cy="44" r="3" fill="#f472b6"/>
    </svg>`
  },
  {
    id: 'kinetic',
    label: 'Kinetic',
    labelBg: 'linear-gradient(135deg, #10b981, #06b6d4)',
    artSvg: `<svg viewBox="0 0 100 100">
      <defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#064e3b"/><stop offset="100%" stop-color="#0e7490"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#g3)"/>
      <rect x="18" y="38" width="8" height="24" rx="4" fill="rgba(255,255,255,0.45)"/>
      <rect x="32" y="24" width="8" height="52" rx="4" fill="#6ee7b7"/>
      <rect x="46" y="18" width="8" height="64" rx="4" fill="#ffffff"/>
      <rect x="60" y="30" width="8" height="40" rx="4" fill="#67e8f9"/>
      <rect x="74" y="40" width="8" height="20" rx="4" fill="rgba(255,255,255,0.45)"/>
    </svg>`
  },
  {
    id: 'chat',
    label: 'iMessage',
    labelBg: 'linear-gradient(135deg, #0a84ff, #38bdf8)',
    artSvg: `<svg viewBox="0 0 100 100">
      <defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#g4)"/>
      <rect x="14" y="24" width="52" height="20" rx="10" fill="rgba(255,255,255,0.22)"/>
      <rect x="32" y="52" width="54" height="22" rx="11" fill="#0a84ff"/>
      <circle cx="46" cy="63" r="2.2" fill="#fff"/><circle cx="54" cy="63" r="2.2" fill="#fff"/><circle cx="62" cy="63" r="2.2" fill="#fff"/>
    </svg>`
  }
];
let currentFsMode = 'constellation';
let lastOrbitGlobalIdx = -1;
let orbitAngle = 0;
let orbitTargetAngle = 0;
let orbitNodes = new Map(); // globalIdx -> { el }

const DEMO_TRACK = {
  title: 'Midnight Vinyl (Demo)',
  artist: 'Spindle Preview',
  album: 'Glassmorphism Sessions',
  durationMs: 36000,
  lyrics: [
    {
      timeMs: 0,
      text: 'And even though we are going away',
      words: [
        { timeMs: 0, text: 'And' },
        { timeMs: 500, text: 'even' },
        { timeMs: 1100, text: 'though' },
        { timeMs: 1700, text: 'we' },
        { timeMs: 2100, text: 'are' },
        { timeMs: 2550, text: 'going' },
        { timeMs: 3250, text: 'away' }
      ]
    },
    {
      timeMs: 4500,
      text: 'I know that you are worth the wait',
      words: [
        { timeMs: 4500, text: 'I' },
        { timeMs: 4950, text: 'know' },
        { timeMs: 5500, text: 'that' },
        { timeMs: 5950, text: 'you' },
        { timeMs: 6400, text: 'are' },
        { timeMs: 6850, text: 'worth' },
        { timeMs: 7450, text: 'the' },
        { timeMs: 7900, text: 'wait' }
      ]
    },
    {
      timeMs: 9200,
      text: 'Shooting stars across the midnight glass',
      words: [
        { timeMs: 9200, text: 'Shooting' },
        { timeMs: 9900, text: 'stars' },
        { timeMs: 10600, text: 'across' },
        { timeMs: 11300, text: 'the' },
        { timeMs: 11750, text: 'midnight' },
        { timeMs: 12600, text: 'glass' }
      ]
    },
    {
      timeMs: 14000,
      text: 'Every word lights up the sky',
      words: [
        { timeMs: 14000, text: 'Every' },
        { timeMs: 14650, text: 'word' },
        { timeMs: 15250, text: 'lights' },
        { timeMs: 15850, text: 'up' },
        { timeMs: 16300, text: 'the' },
        { timeMs: 16750, text: 'sky' }
      ]
    }
  ]
};

function updateClock() {
  const now = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  fsDate.textContent = `${days[now.getDay()]} ${now.getDate()} ${months[now.getMonth()]}`;
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  fsTime.textContent = `${hh}:${mm}`;
}
updateClock();
setInterval(updateClock, 5000);

function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

let accentRgb = [96, 165, 250];
let borderPhase = 0;

function extractAccentFromImage(dataUrl) {
  if (!dataUrl) {
    accentRgb = [96, 165, 250];
    document.documentElement.style.setProperty('--accent', '#60a5fa');
    document.documentElement.style.setProperty('--accent-rgb', '96, 165, 250');
    return;
  }
  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 16, 16);
      const { data } = ctx.getImageData(0, 0, 16, 16);
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = data[i] + data[i + 1] + data[i + 2];
        if (lum > 90 && lum < 680) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
      }
      if (count > 0) {
        r = Math.min(255, Math.round(r / count) + 28);
        g = Math.min(255, Math.round(g / count) + 28);
        b = Math.min(255, Math.round(b / count) + 28);
        accentRgb = [r, g, b];
        document.documentElement.style.setProperty('--accent', `rgb(${r}, ${g}, ${b})`);
        document.documentElement.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
      }
    } catch {
      // Ignore canvas errors
    }
  };
  img.src = dataUrl;
}

function clearConstellation() {
  constellationSvg.innerHTML = '';
  constellationWords.innerHTML = '';
  shootingStar.classList.remove('visible');
  constellationNodes = [];
  constellationEdges = [];
  lastGlobalWordKey = '';
}

// =========================================================
// RIGHT-SIDE ROUND ROLLER SWITCHER (6-slot loop, 3 visible)
// =========================================================
function getLineWordsWithTiming(lineIdx) {
  const line = currentLyrics.lines[lineIdx];
  if (!line) return [];
  if (Array.isArray(line.words) && line.words.length > 0) return line.words;
  const tokens = (line.text || '').split(/\s+/).filter(Boolean);
  const nextLine = currentLyrics.lines[lineIdx + 1];
  const startMs = line.timeMs ?? 0;
  const endMs = nextLine && nextLine.timeMs ? nextLine.timeMs : startMs + 3600;
  const spanMs = Math.max(900, Math.min(8000, endMs - startMs));
  return tokens.map((t, i) => ({
    text: t,
    timeMs: startMs + Math.round((i / Math.max(1, tokens.length)) * spanMs)
  }));
}

function initCrateSwitcher() {
  glassShell.dataset.fsMode = currentFsMode;
  crateList.innerHTML = '';

  FS_MODES.forEach((mode) => {
    const btn = document.createElement('button');
    btn.className = `sleeve-box${mode.id === currentFsMode ? ' active' : ''}`;
    btn.dataset.mode = mode.id;
    btn.innerHTML = `
      <div class="sleeve-vinyl">
        <div class="sleeve-vinyl-grooves"></div>
        <div class="sleeve-vinyl-label" style="background: ${mode.labelBg}"></div>
      </div>
      <div class="sleeve-cover">
        ${mode.artSvg}
        <div class="sleeve-title">${mode.label}</div>
      </div>
    `;
    btn.addEventListener('click', () => setFsMode(mode.id));
    crateList.appendChild(btn);
  });
}

function setFsMode(modeId) {
  currentFsMode = modeId;
  glassShell.dataset.fsMode = currentFsMode;
  clearOrbitStage();
  clearKineticStage();
  clearChatStage();
  Array.from(crateList.children).forEach((el) => {
    el.classList.toggle('active', el.dataset.mode === modeId);
  });
  updateFullscreenVisuals(lastPositionMs);
}

initCrateSwitcher();

// =========================================================
// MODE 2: 3D VINYL ORBIT (ALIGNED RING + SONAR RIPPLE BG)
// =========================================================
const ORBIT_STEP_RAD = 0.72; // Wide angular spacing so words spread cleanly
const orbitRipples = []; // { scale, alpha }

function spawnOrbitRipple() {
  orbitRipples.push({ scale: 0.72, alpha: 0.65 });
  if (orbitRipples.length > 6) orbitRipples.shift();
}

function clearOrbitStage() {
  orbitWordsLayer.innerHTML = '';
  orbitNodes.clear();
  orbitRipples.length = 0;
  lastOrbitGlobalIdx = -1;
}

function updateOrbitStage(positionMs) {
  if (!globalWordsCache.length) {
    clearOrbitStage();
    return;
  }

  let activeIdx = 0;
  for (let i = 0; i < globalWordsCache.length; i++) {
    if (globalWordsCache[i].timeMs <= positionMs + 60) {
      activeIdx = i;
    } else {
      break;
    }
  }

  if (activeIdx === lastOrbitGlobalIdx) return;
  lastOrbitGlobalIdx = activeIdx;
  orbitTargetAngle = activeIdx * ORBIT_STEP_RAD;
  spawnOrbitRipple();

  const minIdx = Math.max(0, activeIdx - 3);
  const maxIdx = Math.min(globalWordsCache.length - 1, activeIdx + 5);

  for (const [idx, item] of orbitNodes.entries()) {
    if (idx < minIdx || idx > maxIdx) {
      item.el.remove();
      orbitNodes.delete(idx);
    }
  }

  for (let i = minIdx; i <= maxIdx; i++) {
    let item = orbitNodes.get(i);
    if (!item) {
      const el = document.createElement('div');
      el.className = 'orbit-word';
      el.textContent = globalWordsCache[i].text;
      orbitWordsLayer.appendChild(el);
      item = { el };
      orbitNodes.set(i, item);
    }
    item.el.classList.toggle('active', i === activeIdx);
  }
}

function animateOrbitRing(dt, bass, voice) {
  if (!isFullscreen || currentFsMode !== 'orbit') return;

  orbitAngle += (orbitTargetAngle - orbitAngle) * Math.min(1, dt * 6.5);

  const w = orbitStage.clientWidth || 1200;
  const h = orbitStage.clientHeight || 700;
  const rx = w * 0.41;
  const ry = h * 0.13;
  const rz = 260;

  // Draw aligned 3D orbital track + expanding bass sonar ripples on orbitCanvas
  if (orbitCanvas.width !== w || orbitCanvas.height !== h) {
    orbitCanvas.width = w;
    orbitCanvas.height = h;
  }
  orbitCtx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.4;
  const [ar, ag, ab] = accentRgb;
  const energy = Math.min(1, bass * 0.8 + voice * 0.5);

  // Main aligned orbital track (exact same rx, ry as the words; active word sits at cy + ry = 53% middle!)
  orbitCtx.save();
  orbitCtx.beginPath();
  orbitCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  orbitCtx.lineWidth = 1.6 + energy * 1.4;
  orbitCtx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.32 + energy * 0.38).toFixed(2)})`;
  orbitCtx.stroke();

  // Expanding elliptical sonar ripples triggered on each word
  for (let i = orbitRipples.length - 1; i >= 0; i--) {
    const r = orbitRipples[i];
    r.scale += dt * (0.45 + energy * 0.4);
    r.alpha -= dt * 0.42;
    if (r.alpha <= 0) {
      orbitRipples.splice(i, 1);
      continue;
    }
    orbitCtx.beginPath();
    orbitCtx.ellipse(cx, cy, rx * r.scale, ry * r.scale, 0, 0, Math.PI * 2);
    orbitCtx.lineWidth = 1.5;
    orbitCtx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${r.alpha.toFixed(2)})`;
    orbitCtx.stroke();
  }
  orbitCtx.restore();

  // Position words directly ON the aligned ellipse (theta=0 sits at middle-middle cy + ry)
  for (const [idx, item] of orbitNodes.entries()) {
    const theta = idx * ORBIT_STEP_RAD - orbitAngle;
    const x = Math.sin(theta) * rx;
    const y = Math.cos(theta) * ry;
    const z = (Math.cos(theta) - 1) * rz;

    const frontness = Math.max(0, (Math.cos(theta) + 1) * 0.5);
    const opacity = Math.pow(frontness, 1.35);
    const blurPx = (1 - frontness) * 5.0;
    const scale = 0.58 + frontness * 0.52;

    item.el.style.opacity = opacity.toFixed(2);
    item.el.style.filter = `blur(${blurPx.toFixed(1)}px)`;
    item.el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), ${z.toFixed(1)}px) scale(${scale.toFixed(2)})`;
  }
}

// =========================================================
// MODE 3: FORWARD GALAXY-FLY CAMERA KINETIC WORDS
// =========================================================
let globalWordsCache = []; // [{ idx, text, timeMs, wx, wy }]
let kineticNodes = new Map(); // globalIdx -> { el, wx, wy, z, targetZ }
let lastKineticGlobalIdx = -1;
let galCamX = 0;
let galCamY = 0;
let galTargetCamX = 0;
let galTargetCamY = 0;

// 280 warp-speed stars: rich floating starfield at idle, surging into warp streaks on lyric changes
const warpStars = Array.from({ length: 280 }, () => ({
  x: (Math.random() - 0.5) * 2.5,
  y: (Math.random() - 0.5) * 2.5,
  z: Math.random(),
  pz: 1
}));
let warpBoost = 0;
let warpCamX = 0.5;
let warpCamY = 0.44;
let targetCamX = 0.5;
let targetCamY = 0.44;

function seededGalaxyRand(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function rebuildGlobalWordsCache() {
  globalWordsCache = [];
  if (!currentLyrics.lines || !currentLyrics.lines.length) return;
  let idx = 0;
  for (let l = 0; l < currentLyrics.lines.length; l++) {
    const words = getLineWordsWithTiming(l);
    for (let w = 0; w < words.length; w++) {
      // Normalized spatial coordinates (-0.38..+0.38 width, -0.24..+0.24 height)
      const wxFrac = (seededGalaxyRand(idx * 3 + 1) - 0.5) * 0.76;
      const wyFrac = (seededGalaxyRand(idx * 3 + 2) - 0.5) * 0.48;
      globalWordsCache.push({
        idx,
        text: words[w].text,
        timeMs: words[w].timeMs,
        wxFrac,
        wyFrac
      });
      idx++;
    }
  }
}

function triggerWarpPulse(strength = 1.2) {
  warpBoost = Math.min(1.4, Math.max(warpBoost, strength));
}

function renderWarpStreaks(dt, bass, voice) {
  if (!isFullscreen || currentFsMode !== 'kinetic') return;
  const w = glassShell.clientWidth;
  const h = glassShell.clientHeight;
  if (!w || !h) return;
  if (warpCanvas.width !== w || warpCanvas.height !== h) {
    warpCanvas.width = w;
    warpCanvas.height = h;
  }

  warpCtx.clearRect(0, 0, w, h);

  // Smooth exponential decay back to gentle floating stars between lyric changes
  warpBoost *= Math.exp(-4.8 * dt);

  // Smoothly pan warp vanishing point toward the active word
  const camLerp = Math.min(1, dt * 3.8);
  warpCamX += (targetCamX - warpCamX) * camLerp;
  warpCamY += (targetCamY - warpCamY) * camLerp;

  const cx = w * warpCamX;
  const cy = h * warpCamY;
  const spread = Math.max(w, h) * 0.58;
  const energy = Math.min(1, bass * 0.55 + voice * 0.45);
  const speed = (0.075 + warpBoost * (1.08 + energy * 0.42)) * dt;
  const [ar, ag, ab] = accentRgb;

  warpCtx.lineCap = 'round';

  for (let i = 0; i < warpStars.length; i++) {
    const s = warpStars[i];
    s.pz = s.z;
    s.z -= speed * (0.65 + (1 - s.z) * 0.9);

    if (s.z <= 0.02) {
      s.x = (Math.random() - 0.5) * 2.2;
      s.y = (Math.random() - 0.5) * 2.2;
      s.z = 1;
      s.pz = 1;
      continue;
    }

    const sx = cx + (s.x / s.z) * spread;
    const sy = cy + (s.y / s.z) * spread;
    const trailZ = s.z + (s.pz - s.z) * (1 + warpBoost * 2.45);
    const px = cx + (s.x / trailZ) * spread;
    const py = cy + (s.y / trailZ) * spread;

    const alpha = Math.min(0.95, 0.25 + (1 - s.z) * (0.55 + warpBoost * 0.4));
    const width = Math.max(1.2, (1 - s.z) * (2.6 + warpBoost * 1.6));
    const color = i % 3 === 0
      ? `rgba(${ar}, ${ag}, ${ab}, ${alpha.toFixed(2)})`
      : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;

    // Always draw visible star particle dot
    warpCtx.beginPath();
    warpCtx.arc(sx, sy, Math.max(1.1, width * 0.68), 0, Math.PI * 2);
    warpCtx.fillStyle = color;
    warpCtx.fill();

    // Draw light streak when moving/warping
    if (Math.hypot(sx - px, sy - py) > 0.8) {
      warpCtx.beginPath();
      warpCtx.moveTo(px, py);
      warpCtx.lineTo(sx, sy);
      warpCtx.lineWidth = width;
      warpCtx.strokeStyle = color;
      warpCtx.stroke();
    }
  }
}

function updateGalaxyCamera(dt, nowSec) {
  if (!isFullscreen || currentFsMode !== 'kinetic' || kineticNodes.size === 0) return;

  const w = kineticStage.clientWidth || 1200;
  const h = kineticStage.clientHeight || 700;

  const camEase = Math.min(1, dt * 4.2);
  galCamX += (galTargetCamX - galCamX) * camEase;
  galCamY += (galTargetCamY - galCamY) * camEase;

  // Silky organic galaxy drift so the camera feels fluid, never stiff
  const swayX = Math.sin(nowSec * 0.9) * 18;
  const swayY = Math.cos(nowSec * 0.7) * 12;

  for (const [_idx, item] of kineticNodes.entries()) {
    item.z += (item.targetZ - item.z) * Math.min(1, dt * 6.5);
    const rx = item.wxFrac * w - galCamX * w + swayX;
    const ry = item.wyFrac * h - galCamY * h + swayY;
    item.el.style.transform = `translate3d(calc(-50% + ${rx.toFixed(1)}px), calc(-50% + ${ry.toFixed(1)}px), ${item.z.toFixed(1)}px)`;
  }
}

function clearKineticStage() {
  kineticWordsLayer.innerHTML = '';
  kineticNodes.clear();
  lastKineticGlobalIdx = -1;
}

function updateKineticStage(positionMs) {
  if (!globalWordsCache.length) {
    clearKineticStage();
    return;
  }

  let activeIdx = 0;
  for (let i = 0; i < globalWordsCache.length; i++) {
    if (globalWordsCache[i].timeMs <= positionMs + 60) {
      activeIdx = i;
    } else {
      break;
    }
  }

  if (activeIdx === lastKineticGlobalIdx) return;
  lastKineticGlobalIdx = activeIdx;

  const activeWord = globalWordsCache[activeIdx];
  // Camera banks 42% toward the word so active words spread across left, center, and right
  galTargetCamX = activeWord.wxFrac * 0.42;
  galTargetCamY = activeWord.wyFrac * 0.42;

  targetCamX = Math.max(0.22, Math.min(0.78, 0.5 + activeWord.wxFrac * 0.55));
  targetCamY = Math.max(0.24, Math.min(0.74, 0.46 + activeWord.wyFrac * 0.55));

  triggerWarpPulse(1.2);

  const minIdx = Math.max(0, activeIdx - 1);
  const maxIdx = Math.min(globalWordsCache.length - 1, activeIdx + 7);

  // Remove words outside window
  for (const [idx, item] of kineticNodes.entries()) {
    if (idx < minIdx || idx > maxIdx) {
      item.el.remove();
      kineticNodes.delete(idx);
    }
  }

  // Create or update words in [activeIdx - 1 .. activeIdx + 4]
  for (let i = minIdx; i <= maxIdx; i++) {
    const wordData = globalWordsCache[i];
    const offset = i - activeIdx; // -1 = just passed, 0 = active, 1..4 = upcoming ahead!
    const isShort = wordData.text.replace(/[^a-zA-Z0-9]/g, '').length <= 3;

    let item = kineticNodes.get(i);
    if (!item) {
      const el = document.createElement('div');
      el.className = `kinetic-word-item${isShort ? ' short-word' : ''}`;
      el.textContent = wordData.text;
      el.style.fontSize = '98px';
      kineticWordsLayer.appendChild(el);
      const startZ = offset > 0 ? -(offset + 1) * 280 : -offset * 280;
      item = { el, wxFrac: wordData.wxFrac, wyFrac: wordData.wyFrac, z: startZ, targetZ: 0 };
      kineticNodes.set(i, item);
    }

    if (offset < 0) {
      // Just sung: flies forward past the camera (+Z) and fades out
      item.targetZ = 340;
      item.el.classList.remove('active');
      item.el.style.opacity = '0';
      item.el.style.filter = 'blur(10px)';
    } else if (offset === 0) {
      // Currently sung: right in front of the camera!
      item.targetZ = 0;
      item.el.classList.add('active');
      item.el.style.opacity = '1';
      item.el.style.filter = 'blur(0px)';
    } else {
      // Upcoming words waiting ahead in deep galaxy space (-Z)
      item.targetZ = -offset * 240;
      item.el.classList.remove('active');
      const opacity = Math.max(0.1, 0.68 - (offset - 1) * 0.085);
      const blurPx = offset * 0.85;
      item.el.style.opacity = opacity.toFixed(2);
      item.el.style.filter = `blur(${blurPx.toFixed(1)}px)`;
    }
  }
}

// =========================================================
// MODE 4: IMESSAGE CHAT BUBBLE LYRICS
// =========================================================
const MAX_CHAT_BUBBLES = 3;
let chatBubbles = new Map(); // lineIdx -> { el, wordCount }
let lastChatKey = '';

function clearChatStage() {
  chatThread.innerHTML = '';
  chatBubbles.clear();
  lastChatKey = '';
}

function updateChatStage(positionMs) {
  if (!currentLyrics.lines || !currentLyrics.lines.length) {
    clearChatStage();
    return;
  }

  const lineIdx = lastActiveLineIndex >= 0 ? lastActiveLineIndex : 0;
  const words = getLineWordsWithTiming(lineIdx);
  if (!words.length) return;

  let wordIdx = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i].timeMs <= positionMs + 60) {
      wordIdx = i;
    } else {
      break;
    }
  }

  const key = `${lineIdx}:${wordIdx}`;
  if (key === lastChatKey) return;
  lastChatKey = key;

  const minLine = Math.max(0, lineIdx - (MAX_CHAT_BUBBLES - 1));

  // Remove old bubbles above the window
  for (const [lIdx, item] of chatBubbles.entries()) {
    if (lIdx < minLine || lIdx > lineIdx) {
      item.el.remove();
      chatBubbles.delete(lIdx);
    }
  }

  // Ensure bubbles in [minLine .. lineIdx] exist
  for (let l = minLine; l <= lineIdx; l++) {
    const isCurrent = l === lineIdx;
    const isBlue = l % 3 === 2; // Mostly grey received, every 3rd line blue sent
    let item = chatBubbles.get(l);

    if (!item) {
      const el = document.createElement('div');
      el.className = `chat-bubble ${isBlue ? 'blue' : 'grey'}`;
      chatThread.appendChild(el);
      item = { el, wordCount: 0 };
      chatBubbles.set(l, item);
    }

    item.el.classList.toggle('active', isCurrent);
    item.el.classList.toggle('past', !isCurrent);

    const lineWords = getLineWordsWithTiming(l);
    const targetCount = isCurrent ? wordIdx + 1 : lineWords.length;

    if (item.wordCount !== targetCount) {
      if (item.wordCount > targetCount) {
        item.el.innerHTML = '';
        item.wordCount = 0;
      }

      // Remove .newest/.neighbor-jolt from previous words without rebuilding existing spans
      const existing = Array.from(item.el.children);
      existing.forEach((ch) => {
        ch.classList.remove('newest');
        ch.classList.remove('neighbor-jolt');
      });

      // Jolt the immediate previous neighbor word as the new word expands
      if (isCurrent && existing.length > 0 && item.wordCount < targetCount) {
        const prevWord = existing[existing.length - 1];
        void prevWord.offsetWidth;
        prevWord.classList.add('neighbor-jolt');
      }

      for (let w = item.wordCount; w < targetCount; w++) {
        const span = document.createElement('span');
        span.className = `chat-word${isCurrent && w === targetCount - 1 ? ' newest' : ''}`;
        span.textContent = lineWords[w].text;
        item.el.appendChild(span);
      }
      item.wordCount = targetCount;

      if (isCurrent) {
        item.el.classList.remove('word-jump');
        void item.el.offsetWidth;
        item.el.classList.add('word-jump');
      }
    }
  }
}

function updateFullscreenVisuals(positionMs) {
  if (!isFullscreen) return;
  if (currentFsMode === 'constellation') {
    updateConstellationWord(positionMs);
  } else if (currentFsMode === 'orbit') {
    updateOrbitStage(positionMs);
  } else if (currentFsMode === 'kinetic') {
    updateKineticStage(positionMs);
  } else if (currentFsMode === 'chat') {
    updateChatStage(positionMs);
  }
}

function pickRandomPosition(existingNodes) {
  let best = { x: 20 + Math.random() * 60, y: 24 + Math.random() * 48 };
  let bestMinDist = -1;

  for (let attempt = 0; attempt < 28; attempt++) {
    const cx = 16 + Math.random() * 68;
    const cy = 22 + Math.random() * 52;
    if (existingNodes.length === 0) {
      return { x: cx, y: cy };
    }

    let minDist = Infinity;
    for (const node of existingNodes) {
      const dx = cx - node.x;
      const dy = (cy - node.y) * 1.25;
      const d = Math.hypot(dx, dy);
      if (d < minDist) minDist = d;
    }

    // Prefer spots at least 18% away from all existing words in this phrase
    if (minDist > 22) {
      return { x: cx, y: cy };
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

function addConstellationEdge(fromNode, toNode, secondary = false) {
  const svgLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  svgLine.setAttribute('x1', `${fromNode.x}%`);
  svgLine.setAttribute('y1', `${fromNode.y}%`);
  svgLine.setAttribute('x2', `${toNode.x}%`);
  svgLine.setAttribute('y2', `${toNode.y}%`);
  svgLine.setAttribute('class', secondary ? 'constellation-line' : 'constellation-line lit');
  if (secondary) svgLine.style.opacity = '0.35';
  constellationSvg.appendChild(svgLine);
  const edgeObj = { fromNode, toNode, el: svgLine, secondary };
  constellationEdges.push(edgeObj);
  return edgeObj;
}

function retireOldestConstellationNode() {
  if (constellationNodes.length <= MAX_CONSTELLATION_WORDS) return;
  const oldest = constellationNodes.shift();
  if (!oldest) return;

  oldest.el.style.opacity = '0';
  oldest.dot.style.opacity = '0';

  const remainingEdges = [];
  for (const edge of constellationEdges) {
    if (edge.fromNode === oldest || edge.toNode === oldest) {
      edge.el.style.opacity = '0';
      setTimeout(() => edge.el.remove(), 450);
    } else {
      remainingEdges.push(edge);
    }
  }
  constellationEdges = remainingEdges;

  setTimeout(() => {
    oldest.el.remove();
    oldest.dot.remove();
  }, 450);
}

function spawnRollingConstellationWord(key, wordText) {
  const pos = pickRandomPosition(constellationNodes);
  const depth = 0.78 + Math.random() * 0.42; // 3D spatial depth scale
  const vx = (Math.random() - 0.5) * 0.45;
  const vy = (Math.random() - 0.5) * 0.35;

  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('cx', `${pos.x}%`);
  dot.setAttribute('cy', `${pos.y}%`);
  dot.setAttribute('r', '5.5');
  dot.setAttribute('class', 'constellation-node-dot active');
  constellationSvg.appendChild(dot);

  const wordEl = document.createElement('div');
  wordEl.className = 'c-word';
  wordEl.style.left = `${pos.x}%`;
  wordEl.style.top = `${pos.y}%`;
  wordEl.textContent = wordText;
  constellationWords.appendChild(wordEl);

  const newNode = { id: key, x: pos.x, y: pos.y, vx, vy, depth, word: wordText, dot, el: wordEl };

  // Connect to previous word + 1-2 nearest stars in the web
  if (constellationNodes.length > 0) {
    const prevNode = constellationNodes[constellationNodes.length - 1];
    addConstellationEdge(prevNode, newNode, false);

    // Connect to nearest other node for web-like constellation geometry
    if (constellationNodes.length >= 2) {
      let nearest = null;
      let nearestDist = Infinity;
      for (let i = 0; i < constellationNodes.length - 1; i++) {
        const cand = constellationNodes[i];
        const d = Math.hypot(cand.x - newNode.x, cand.y - newNode.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = cand;
        }
      }
      if (nearest) {
        addConstellationEdge(nearest, newNode, true);
      }
    }
  }

  constellationNodes.push(newNode);
  retireOldestConstellationNode();
  return newNode;
}

function driftConstellation(dt) {
  if (!isFullscreen || currentFsMode !== 'constellation' || constellationNodes.length === 0) return;

  for (const node of constellationNodes) {
    node.x = Math.max(12, Math.min(88, node.x + node.vx * dt));
    node.y = Math.max(20, Math.min(78, node.y + node.vy * dt));
    node.el.style.left = `${node.x.toFixed(2)}%`;
    node.el.style.top = `${node.y.toFixed(2)}%`;
    node.dot.setAttribute('cx', `${node.x.toFixed(2)}%`);
    node.dot.setAttribute('cy', `${node.y.toFixed(2)}%`);
  }

  for (const edge of constellationEdges) {
    edge.el.setAttribute('x1', `${edge.fromNode.x.toFixed(2)}%`);
    edge.el.setAttribute('y1', `${edge.fromNode.y.toFixed(2)}%`);
    edge.el.setAttribute('x2', `${edge.toNode.x.toFixed(2)}%`);
    edge.el.setAttribute('y2', `${edge.toNode.y.toFixed(2)}%`);
  }

  const activeNode = constellationNodes[constellationNodes.length - 1];
  if (activeNode) {
    shootingStar.style.left = `${activeNode.x.toFixed(2)}%`;
    shootingStar.style.top = `${activeNode.y.toFixed(2)}%`;
  }
}

function updateConstellationWord(positionMs) {
  if (!isFullscreen) return;

  if (!currentLyrics.lines || currentLyrics.lines.length === 0) {
    clearConstellation();
    return;
  }

  const lineIdx = lastActiveLineIndex >= 0 ? lastActiveLineIndex : 0;
  const words = getLineWordsWithTiming(lineIdx);
  if (!words.length) return;

  let wordIdx = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i].timeMs <= positionMs + 60) {
      wordIdx = i;
    } else {
      break;
    }
  }

  const globalKey = `${lineIdx}:${wordIdx}`;
  if (globalKey === lastGlobalWordKey) return;
  lastGlobalWordKey = globalKey;

  const activeWordText = words[wordIdx].text;
  const activeNode = spawnRollingConstellationWord(globalKey, activeWordText);

  const total = constellationNodes.length;
  constellationNodes.forEach((n, idx) => {
    const isActive = idx === total - 1;
    const age = (total - 1) - idx;
    n.el.classList.toggle('active', isActive);
    n.el.classList.toggle('visited', !isActive);
    if (!isActive) {
      const fade = Math.max(0.22, 0.78 - age * 0.055);
      n.el.style.opacity = fade.toFixed(2);
      n.el.style.transform = `translate(-50%, 16px) scale(${n.depth.toFixed(2)})`;
      n.dot.style.opacity = fade.toFixed(2);
    } else {
      n.el.style.opacity = '1';
      n.el.style.transform = 'translate(-50%, 18px) scale(1.06)';
      n.dot.style.opacity = '1';
    }
    n.dot.classList.toggle('active', isActive);
    n.dot.setAttribute('r', isActive ? '5.5' : '3.2');
  });

  shootingStar.style.left = `${activeNode.x}%`;
  shootingStar.style.top = `${activeNode.y}%`;
  shootingStar.classList.add('visible');
}

function renderLyricsList(lyricsState) {
  currentLyrics = lyricsState;
  lastActiveLineIndex = -1;
  clearOrbitStage();
  clearKineticStage();
  clearChatStage();
  rebuildGlobalWordsCache();
  lyricsList.innerHTML = '';
  clearConstellation();

  if (lyricsState.status === 'loading') {
    lyricsBadge.textContent = 'FETCHING LYRICS...';
    lyricsList.innerHTML = '<div class="lyric-placeholder">Searching LyricsPlus &amp; LRCLIB...</div>';
    return;
  }

  if (lyricsState.status === 'not_found') {
    lyricsBadge.textContent = 'NO LYRICS FOUND';
    lyricsList.innerHTML = '<div class="lyric-placeholder">No lyrics found for this track.</div>';
    return;
  }

  if (lyricsState.status === 'empty' || !lyricsState.lines || lyricsState.lines.length === 0) {
    lyricsBadge.textContent = 'LYRICS';
    lyricsList.innerHTML = '<div class="lyric-placeholder">Open Spotify &amp; play a track to see live synced lyrics.</div>';
    return;
  }

  const modeTag = lyricsState.wordSynced ? 'WORD SYNCED' : (lyricsState.synced ? 'SYNCED LYRICS' : 'PLAIN LYRICS');
  lyricsBadge.textContent = `${modeTag} · ${(lyricsState.provider || 'LRCLIB').toUpperCase()}`;

  lyricsState.lines.forEach((line, idx) => {
    const el = document.createElement('div');
    el.className = 'lyric-line';
    el.dataset.index = String(idx);
    el.textContent = line.text;
    lyricsList.appendChild(el);
  });
}

function syncLyricsToPosition(positionMs) {
  if (!currentLyrics.synced || !currentLyrics.lines.length) return;

  let activeIdx = -1;
  for (let i = 0; i < currentLyrics.lines.length; i++) {
    if (currentLyrics.lines[i].timeMs <= positionMs + 120) {
      activeIdx = i;
    } else {
      break;
    }
  }

  if (activeIdx !== lastActiveLineIndex) {
    lastActiveLineIndex = activeIdx;

    const children = lyricsList.children;
    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      el.classList.toggle('active', i === activeIdx);
      el.classList.toggle('past', i < activeIdx);
    }

    if (activeIdx >= 0 && children[activeIdx]) {
      const el = children[activeIdx];
      const targetTop = el.offsetTop - lyricsViewport.clientHeight / 2 + el.offsetHeight / 2;
      lyricsViewport.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth'
      });
    }
  }

  updateFullscreenVisuals(positionMs);
}

// GPU WebGL Liquid-Glass Refraction + Frosted Blur + Border Glow Shader (60fps)
const gl = liquidGlassCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
let glProgram = null;
let glUniforms = null;
let glTex = null;
let hasArtTexture = false;
let artAspect = 1.0;

function uploadWebGLTexture(dataUrl) {
  if (!gl || !glTex) return;
  if (!dataUrl) {
    hasArtTexture = false;
    return;
  }
  const img = new Image();
  img.onload = () => {
    artAspect = img.width / Math.max(1, img.height);
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    hasArtTexture = true;
  };
  img.src = dataUrl;
}

if (gl) {
  const vsSrc = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fsSrc = `
    precision mediump float;
    varying vec2 v_uv;
    uniform float u_time;
    uniform float u_bass;
    uniform float u_voice;
    uniform float u_fullscreen;
    uniform float u_hasTex;
    uniform float u_texAspect;
    uniform vec2 u_res;
    uniform vec3 u_accent;
    uniform sampler2D u_tex;

    #define PI 3.14159265359

    // Smooth organic 2D value noise for morphing liquid-glass patch
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p *= 2.02;
        a *= 0.5;
      }
      return v;
    }

    vec2 coverUv(vec2 uv, float screenAspect, float texAspect) {
      vec2 s = uv - 0.5;
      if (screenAspect > texAspect) {
        s.y *= texAspect / screenAspect;
      } else {
        s.x *= screenAspect / texAspect;
      }
      return clamp(s + 0.5, 0.002, 0.998);
    }

    float circDist(float a, float b) {
      float d = abs(a - b);
      return min(d, 1.0 - d);
    }

    void main() {
      vec2 uv = v_uv;
      float energy = clamp(u_bass * 0.85 + u_voice * 0.7, 0.0, 1.0);
      float screenAspect = u_res.x / max(1.0, u_res.y);

      vec3 finalCol = vec3(0.0);
      float finalAlpha = 0.0;

      if (u_fullscreen > 0.5) {
        // 1. Morphing liquid-glass patch field (drifts & reshapes organically)
        vec2 center = vec2(
          0.5 + 0.34 * sin(u_time * 0.24) + 0.1 * cos(u_time * 0.53),
          0.48 + 0.24 * cos(u_time * 0.19)
        );
        vec2 p = uv - center;
        p.x *= screenAspect * 0.75;

        float n = fbm(uv * 2.4 + vec2(u_time * 0.14, -u_time * 0.11));
        float dist = length(p) - (n - 0.5) * 0.52;
        float radius = 0.42 + energy * 0.14 + 0.06 * sin(u_time * 0.37);

        // Soft liquid edge (0 = crisp photo, 1 = heavy frosted liquid glass)
        float glass = smoothstep(radius + 0.18, radius - 0.14, dist);

        vec2 texUv = coverUv(uv, screenAspect, u_texAspect);

        if (u_hasTex > 0.5) {
          // Liquid refraction inside the glass patch
          float nDx = fbm((uv + vec2(0.02, 0.0)) * 2.8 + u_time * 0.14) - n;
          float nDy = fbm((uv + vec2(0.0, 0.02)) * 2.8 - u_time * 0.11) - n;
          vec2 refractUv = clamp(texUv + vec2(nDx, nDy) * 0.16 * glass, 0.002, 0.998);

          vec3 sharpCol = texture2D(u_tex, texUv).rgb;

          // 12-tap frosted Gaussian blur inside the glass patch
          vec3 blurCol = vec3(0.0);
          float blurR = (0.022 + energy * 0.012) * glass;
          for (int i = 0; i < 12; i++) {
            float a = float(i) * (2.0 * PI / 12.0);
            float rScale = (mod(float(i), 2.0) == 0.0) ? 1.0 : 0.55;
            vec2 off = vec2(cos(a), sin(a)) * blurR * rScale;
            off.x /= screenAspect;
            blurCol += texture2D(u_tex, clamp(refractUv + off, 0.002, 0.998)).rgb;
          }
          blurCol /= 12.0;

          // Warm light bleed + milky frosted glass sheen
          vec3 frostedCol = blurCol * 1.18 + vec3(0.14, 0.11, 0.12) * glass;
          frostedCol = mix(frostedCol, frostedCol + u_accent * 0.18, 0.45);

          finalCol = mix(sharpCol * 0.86, frostedCol, glass);
        } else {
          // Demo fallback rich gradient + frosted patch
          vec3 bg = mix(vec3(0.05, 0.07, 0.14), u_accent * 0.55, 0.4 + 0.3 * sin(uv.x * 3.0 + uv.y * 2.0));
          vec3 frost = bg * 1.45 + vec3(0.18, 0.14, 0.16) * glass;
          finalCol = mix(bg, frost, glass);
        }

        // Subtle vignette so white constellation lyrics pop cleanly
        float vig = smoothstep(1.05, 0.25, length((uv - 0.5) * vec2(1.1, 1.0)));
        finalCol *= (0.68 + 0.32 * vig);
        finalAlpha = 1.0;
      }

      // Sweeping back-and-forth wavy neon arc (part of perimeter lit, part dark, reacts to sound)
      float minDim = min(u_res.x, u_res.y);
      float dx = min(uv.x, 1.0 - uv.x) * (u_res.x / minDim);
      float dy = min(uv.y, 1.0 - uv.y) * (u_res.y / minDim);
      float angle = atan(uv.y - 0.5, uv.x - 0.5) / (2.0 * PI) + 0.5;

      // Subtle organic audio-reactive bumps/waves along the neon border
      float bump = (sin(angle * 2.0 * PI * 10.0 - u_time * 3.2) * 0.55
                  + cos(angle * 2.0 * PI * 17.0 + u_time * 2.4) * 0.45)
                  * (0.0018 + energy * 0.0045);
      float edgeDist = max(0.0, min(dx, dy) + bump);

      // Arc center sweeps back & forth; span expands & contracts with bass/voice
      float arcCenter = fract(0.18 + sin(u_time * 0.55) * 0.28 + u_time * 0.03 + u_voice * 0.08);
      float halfSpan = 0.22 + energy * 0.22 + sin(u_time * 0.95) * 0.05;
      float ad = circDist(angle, arcCenter);
      float arcMask = smoothstep(halfSpan + 0.08, halfSpan - 0.05, ad);

      float core = smoothstep(mix(0.015, 0.0085, u_fullscreen), 0.0, edgeDist);
      float halo = exp(-edgeDist / (mix(0.052, 0.034, u_fullscreen) + energy * 0.02));

      // Pure vivid neon hue (suppress grey floor so it pops even on bright covers)
      float minC = min(u_accent.r, min(u_accent.g, u_accent.b));
      vec3 pureHue = max(u_accent - vec3(minC * 0.78), vec3(0.02));
      float maxC = max(pureHue.r, max(pureHue.g, pureHue.b));
      vec3 neonAccent = clamp(pureHue / max(0.12, maxC), 0.0, 1.0);

      vec3 neonCol = neonAccent * (1.25 + core * 0.55) + vec3(0.18, 0.08, 0.04) * core;
      float borderAlpha = clamp((halo * 0.85 + core * 1.0) * arcMask, 0.0, 1.0);

      if (u_fullscreen > 0.5) {
        finalCol = mix(finalCol, neonCol, borderAlpha);
        gl_FragColor = vec4(finalCol, 1.0);
      } else {
        gl_FragColor = vec4(neonCol * borderAlpha, borderAlpha);
      }
    }
  `;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  glTex = gl.createTexture();
  glProgram = prog;
  glUniforms = {
    time: gl.getUniformLocation(prog, 'u_time'),
    bass: gl.getUniformLocation(prog, 'u_bass'),
    voice: gl.getUniformLocation(prog, 'u_voice'),
    fullscreen: gl.getUniformLocation(prog, 'u_fullscreen'),
    hasTex: gl.getUniformLocation(prog, 'u_hasTex'),
    texAspect: gl.getUniformLocation(prog, 'u_texAspect'),
    res: gl.getUniformLocation(prog, 'u_res'),
    accent: gl.getUniformLocation(prog, 'u_accent'),
    tex: gl.getUniformLocation(prog, 'u_tex')
  };
}

function renderWebGLWave(nowSec) {
  if (!gl || !glProgram) return;
  const scale = isFullscreen ? 0.65 : 0.5;
  const w = Math.max(1, Math.floor(glassShell.clientWidth * scale));
  const h = Math.max(1, Math.floor(glassShell.clientHeight * scale));
  if (liquidGlassCanvas.width !== w || liquidGlassCanvas.height !== h) {
    liquidGlassCanvas.width = w;
    liquidGlassCanvas.height = h;
    gl.viewport(0, 0, w, h);
  }
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (hasArtTexture) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.uniform1i(glUniforms.tex, 0);
  }
  gl.uniform1f(glUniforms.time, nowSec);
  gl.uniform1f(glUniforms.bass, audioBass);
  gl.uniform1f(glUniforms.voice, audioVoice);
  gl.uniform1f(glUniforms.fullscreen, isFullscreen ? 1.0 : 0.0);
  gl.uniform1f(glUniforms.hasTex, hasArtTexture ? 1.0 : 0.0);
  gl.uniform1f(glUniforms.texAspect, artAspect);
  gl.uniform2f(glUniforms.res, w, h);
  gl.uniform3f(glUniforms.accent, accentRgb[0] / 255, accentRgb[1] / 255, accentRgb[2] / 255);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

// 60fps animation loop for exact millisecond word sync & WebGL liquid glass
function animationTick(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  const t = now / 1000;
  if (demoMode && demoPlaying) {
    audioBass = 0.25 + 0.45 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 2);
    audioVoice = 0.2 + 0.35 * Math.abs(Math.sin(t * 2.7));
  }

  renderWebGLWave(t);
  driftConstellation(dt);
  animateOrbitRing(dt, audioBass, audioVoice);
  renderWarpStreaks(dt, audioBass, audioVoice);
  updateGalaxyCamera(dt, t);

  if (isFullscreen && currentFsMode === 'chat') {
    const jx = Math.sin(t * 28.0) * audioBass * 3.2 + Math.sin(t * 1.4) * 3.5;
    const jy = Math.cos(t * 24.0) * audioVoice * 2.8 + Math.cos(t * 1.1) * 3.0;
    const tjx = (Math.sin(t * 48.0) * 1.4 + Math.cos(t * 37.0) * 0.8) * (0.25 + audioVoice * 0.95);
    const tjy = (Math.cos(t * 43.0) * 1.1) * (0.2 + audioBass * 0.9);
    const ringAlpha = Math.max(0.25, Math.min(1.0, 0.55 + Math.sin(t * 34.0) * (0.2 + audioBass * 0.35)));
    document.documentElement.style.setProperty('--bass', audioBass.toFixed(3));
    document.documentElement.style.setProperty('--voice', audioVoice.toFixed(3));
    document.documentElement.style.setProperty('--chat-jx', `${jx.toFixed(2)}px`);
    document.documentElement.style.setProperty('--chat-jy', `${jy.toFixed(2)}px`);
    document.documentElement.style.setProperty('--text-jx', `${tjx.toFixed(2)}px`);
    document.documentElement.style.setProperty('--text-jy', `${tjy.toFixed(2)}px`);
    document.documentElement.style.setProperty('--ring-alpha', ringAlpha.toFixed(2));
  }

  if (syncPlaying && !demoMode) {
    const livePos = lastSyncPosMs + (performance.now() - lastSyncWallTime);
    const clamped = lastDurationMs > 0 ? Math.min(livePos, lastDurationMs) : livePos;
    syncLyricsToPosition(clamped);
  }
  requestAnimationFrame(animationTick);
}
requestAnimationFrame(animationTick);

function applyMediaState({ active, isPlaying, sourceLabel, title, artist, positionMs, durationMs, thumbnail, isDemo }) {
  statusDot.classList.toggle('live', active && !isDemo);
  statusDot.classList.toggle('demo', Boolean(isDemo));
  sourcePill.textContent = sourceLabel;

  turntableWrap.classList.toggle('playing', Boolean(isPlaying));
  playIcon.style.display = isPlaying ? 'none' : 'block';
  pauseIcon.style.display = isPlaying ? 'block' : 'none';

  trackTitle.textContent = title || 'No Track Playing';
  trackArtist.textContent = artist || 'Open Spotify & play a song';

  if (thumbnail) {
    if (albumArt.src !== thumbnail) {
      albumArt.src = thumbnail;
      fsArtBackdrop.style.backgroundImage = `url("${thumbnail}")`;
      fsArtBlurred.style.backgroundImage = `url("${thumbnail}")`;
      uploadWebGLTexture(thumbnail);
      extractAccentFromImage(thumbnail);
    }
    albumArt.classList.add('loaded');
    labelFallback.style.display = 'none';
  } else {
    albumArt.removeAttribute('src');
    albumArt.classList.remove('loaded');
    fsArtBackdrop.style.backgroundImage = '';
    fsArtBlurred.style.backgroundImage = '';
    uploadWebGLTexture(null);
    labelFallback.style.display = 'flex';
    extractAccentFromImage(null);
  }

  syncPlaying = Boolean(isPlaying);
  lastSyncPosMs = positionMs || 0;
  lastSyncWallTime = performance.now();

  lastPositionMs = positionMs || 0;
  lastDurationMs = durationMs || 0;
  posTime.textContent = formatTime(lastPositionMs);
  durTime.textContent = formatTime(lastDurationMs);
  const pct = lastDurationMs > 0 ? Math.min(100, (lastPositionMs / lastDurationMs) * 100) : 0;
  progressFill.style.width = `${pct}%`;

  syncLyricsToPosition(lastPositionMs);
}

// Live GSMTC Updates
window.spindleAPI.onMediaUpdate((data) => {
  if (demoMode) return;
  const isPlaying = data.active && data.status === 'Playing';
  const sourceName = data.source
    ? (data.source.toLowerCase().includes('spotify') ? 'Spotify' : 'Windows Media')
    : 'Idle';

  applyMediaState({
    active: data.active,
    isPlaying,
    sourceLabel: sourceName,
    title: data.title,
    artist: data.artist,
    positionMs: data.positionMs,
    durationMs: data.durationMs,
    thumbnail: data.thumbnail,
    isDemo: false
  });
});

window.spindleAPI.onLyricsUpdate((lyrics) => {
  if (demoMode) return;
  renderLyricsList(lyrics);
  syncLyricsToPosition(lastPositionMs);
});

window.spindleAPI.onHdArtUpdate((hdUrl) => {
  if (demoMode || !hdUrl) return;
  fsArtBackdrop.style.backgroundImage = `url("${hdUrl}")`;
  fsArtBlurred.style.backgroundImage = `url("${hdUrl}")`;
  uploadWebGLTexture(hdUrl);
});

window.spindleAPI.onAudioUpdate((audio) => {
  if (demoMode) return;
  audioBass = audio.bass || 0;
  audioVoice = audio.voice || 0;
});

window.spindleAPI.onFullscreenChange((flag) => {
  isFullscreen = Boolean(flag);
  glassShell.classList.toggle('fullscreen', isFullscreen);
  fullscreenBtn.classList.toggle('active', isFullscreen);
  fsEnterIcon.style.display = isFullscreen ? 'none' : 'block';
  fsExitIcon.style.display = isFullscreen ? 'block' : 'none';
  fsBtnLabel.textContent = isFullscreen ? 'Exit' : 'Full';

  if (isFullscreen) {
    if (isCompact) {
      isCompact = false;
      compactBtn.classList.remove('active');
      glassShell.classList.remove('compact');
    }
    updateFullscreenVisuals(lastPositionMs);
  } else {
    clearConstellation();
    clearOrbitStage();
    clearKineticStage();
    clearChatStage();
  }
});

// Demo Mode
function toggleDemo(force) {
  demoMode = typeof force === 'boolean' ? force : !demoMode;
  demoBtn.classList.toggle('active', demoMode);

  if (demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
  }

  if (demoMode) {
    demoPosMs = 0;
    demoPlaying = true;
    renderLyricsList({ status: 'ok', synced: true, wordSynced: true, provider: 'DEMO', lines: DEMO_TRACK.lyrics });

    const tick = () => {
      if (demoPlaying) {
        demoPosMs += 60;
        if (demoPosMs >= DEMO_TRACK.durationMs) demoPosMs = 0;
      }
      applyMediaState({
        active: true,
        isPlaying: demoPlaying,
        sourceLabel: 'Demo',
        title: DEMO_TRACK.title,
        artist: DEMO_TRACK.artist,
        positionMs: demoPosMs,
        durationMs: DEMO_TRACK.durationMs,
        thumbnail: null,
        isDemo: true
      });
    };
    tick();
    demoTimer = setInterval(tick, 60);
  } else {
    renderLyricsList({ status: 'empty', synced: false, wordSynced: false, provider: '', lines: [] });
    applyMediaState({
      active: false,
      isPlaying: false,
      sourceLabel: 'Idle',
      title: 'No Track Playing',
      artist: 'Open Spotify & play a song',
      positionMs: 0,
      durationMs: 0,
      thumbnail: null,
      isDemo: false
    });
  }
}

// Button Listeners
fullscreenBtn.addEventListener('click', () => {
  window.spindleAPI.setFullscreen(!isFullscreen);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isFullscreen) {
    window.spindleAPI.setFullscreen(false);
  }
});

pinBtn.addEventListener('click', () => {
  isPinned = !isPinned;
  pinBtn.classList.toggle('active', isPinned);
  window.spindleAPI.setAlwaysOnTop(isPinned);
});

compactBtn.addEventListener('click', () => {
  isCompact = !isCompact;
  compactBtn.classList.toggle('active', isCompact);
  glassShell.classList.toggle('compact', isCompact);
  window.spindleAPI.setCompactMode(isCompact);
});

minBtn.addEventListener('click', () => window.spindleAPI.minimizeWindow());
closeBtn.addEventListener('click', () => window.spindleAPI.closeWindow());

playPauseBtn.addEventListener('click', () => {
  if (demoMode) {
    demoPlaying = !demoPlaying;
  } else {
    window.spindleAPI.sendControl('play_pause');
  }
});

prevBtn.addEventListener('click', () => {
  if (demoMode) {
    demoPosMs = 0;
  } else {
    window.spindleAPI.sendControl('previous');
  }
});

nextBtn.addEventListener('click', () => {
  if (demoMode) {
    demoPosMs = (demoPosMs + 4500) % DEMO_TRACK.durationMs;
  } else {
    window.spindleAPI.sendControl('next');
  }
});
