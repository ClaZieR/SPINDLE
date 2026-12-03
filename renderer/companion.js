const companionShell = document.getElementById('companionShell');
const companionCanvas = document.getElementById('companionCanvas');
const displayBadge = document.getElementById('displayBadge');
const compDate = document.getElementById('compDate');
const compTime = document.getElementById('compTime');
const coverImg = document.getElementById('coverImg');
const coverFallback = document.getElementById('coverFallback');
const songTitle = document.getElementById('songTitle');
const songArtist = document.getElementById('songArtist');
const posTime = document.getElementById('posTime');
const durTime = document.getElementById('durTime');
const progressFill = document.getElementById('progressFill');
const playIcon = document.getElementById('playIcon');
const pauseIcon = document.getElementById('pauseIcon');
const prevBtn = document.getElementById('prevBtn');
const playPauseBtn = document.getElementById('playPauseBtn');
const nextBtn = document.getElementById('nextBtn');

let accentRgb = [96, 165, 250];
let audioBass = 0;
let audioVoice = 0;

function updateClock() {
  const now = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  compDate.textContent = `${days[now.getDay()]} ${now.getDate()} ${months[now.getMonth()]}`;
  compTime.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
updateClock();
setInterval(updateClock, 5000);

function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, '0')}`;
}

function extractAccent(dataUrl) {
  if (!dataUrl) {
    accentRgb = [96, 165, 250];
    document.documentElement.style.setProperty('--accent', '#60a5fa');
    document.documentElement.style.setProperty('--accent-rgb', '96, 165, 250');
    return;
  }
  const img = new Image();
  img.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const ctx = c.getContext('2d');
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
    } catch {}
  };
  img.src = dataUrl;
}

// WebGL Heavy-Blur Album Backdrop + Morphing Liquid-Glass Wave + Color-Matched Border Glow
const gl = companionCanvas.getContext('webgl', { alpha: false, premultipliedAlpha: false });
let glProgram = null;
let glUniforms = null;
let glTex = null;
let hasArtTexture = false;
let artAspect = 1.0;

function uploadTex(dataUrl) {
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
    uniform float u_hasTex;
    uniform float u_texAspect;
    uniform vec2 u_res;
    uniform vec3 u_accent;
    uniform sampler2D u_tex;

    #define PI 3.14159265359

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
      return v;
    }
    vec2 coverUv(vec2 uv, float screenAspect, float texAspect) {
      vec2 s = uv - 0.5;
      if (screenAspect > texAspect) s.y *= texAspect / screenAspect;
      else s.x *= screenAspect / texAspect;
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

      // Morphing liquid-glass wave field over a very blurred album background
      vec2 center = vec2(
        0.5 + 0.34 * sin(u_time * 0.24) + 0.1 * cos(u_time * 0.53),
        0.48 + 0.24 * cos(u_time * 0.19)
      );
      vec2 p = uv - center;
      p.x *= screenAspect * 0.75;
      float n = fbm(uv * 2.4 + vec2(u_time * 0.14, -u_time * 0.11));
      float dist = length(p) - (n - 0.5) * 0.52;
      float radius = 0.44 + energy * 0.14 + 0.06 * sin(u_time * 0.37);
      float glass = smoothstep(radius + 0.2, radius - 0.15, dist);

      vec3 finalCol = vec3(0.04, 0.05, 0.09);
      if (u_hasTex > 0.5) {
        vec2 texUv = coverUv(uv, screenAspect, u_texAspect);
        float nDx = fbm((uv + vec2(0.02, 0.0)) * 2.8 + u_time * 0.14) - n;
        float nDy = fbm((uv + vec2(0.0, 0.02)) * 2.8 - u_time * 0.11) - n;
        vec2 refractUv = clamp(texUv + vec2(nDx, nDy) * 0.18 * glass, 0.002, 0.998);

        // Very blurred base + extra heavy frosted wave blur
        vec3 baseBlur = vec3(0.0);
        float baseR = 0.045 + 0.025 * glass;
        for (int i = 0; i < 12; i++) {
          float a = float(i) * (2.0 * PI / 12.0);
          float rScale = (mod(float(i), 2.0) == 0.0) ? 1.0 : 0.55;
          vec2 off = vec2(cos(a), sin(a)) * baseR * rScale;
          off.x /= screenAspect;
          baseBlur += texture2D(u_tex, clamp(refractUv + off, 0.002, 0.998)).rgb;
        }
        baseBlur /= 12.0;

        vec3 frosted = baseBlur * 1.15 + vec3(0.14, 0.11, 0.12) * glass;
        frosted = mix(frosted, frosted + u_accent * 0.18, 0.45);
        finalCol = mix(baseBlur * 0.55, frosted * 0.72, glass);
      } else {
        vec3 bg = mix(vec3(0.05, 0.07, 0.14), u_accent * 0.55, 0.4 + 0.3 * sin(uv.x * 3.0 + uv.y * 2.0));
        finalCol = mix(bg, bg * 1.45 + vec3(0.16, 0.13, 0.15) * glass, glass);
      }

      // Sweeping back-and-forth wavy neon arc (part of perimeter lit, part dark, reacts to sound)
      float minDim = min(u_res.x, u_res.y);
      float dx = min(uv.x, 1.0 - uv.x) * (u_res.x / minDim);
      float dy = min(uv.y, 1.0 - uv.y) * (u_res.y / minDim);
      float angle = atan(uv.y - 0.5, uv.x - 0.5) / (2.0 * PI) + 0.5;

      float bump = (sin(angle * 2.0 * PI * 10.0 - u_time * 3.2) * 0.55
                  + cos(angle * 2.0 * PI * 17.0 + u_time * 2.4) * 0.45)
                  * (0.0018 + energy * 0.0045);
      float edgeDist = max(0.0, min(dx, dy) + bump);

      float arcCenter = fract(0.18 + sin(u_time * 0.55) * 0.28 + u_time * 0.03 + u_voice * 0.08);
      float halfSpan = 0.22 + energy * 0.22 + sin(u_time * 0.95) * 0.05;
      float ad = circDist(angle, arcCenter);
      float arcMask = smoothstep(halfSpan + 0.08, halfSpan - 0.05, ad);

      float core = smoothstep(0.0085, 0.0, edgeDist);
      float halo = exp(-edgeDist / (0.034 + energy * 0.02));

      float minC = min(u_accent.r, min(u_accent.g, u_accent.b));
      vec3 pureHue = max(u_accent - vec3(minC * 0.78), vec3(0.02));
      float maxC = max(pureHue.r, max(pureHue.g, pureHue.b));
      vec3 neonAccent = clamp(pureHue / max(0.12, maxC), 0.0, 1.0);

      vec3 neonCol = neonAccent * (1.25 + core * 0.55) + vec3(0.18, 0.08, 0.04) * core;
      float borderAlpha = clamp((halo * 0.85 + core * 1.0) * arcMask, 0.0, 1.0);

      gl_FragColor = vec4(mix(finalCol, neonCol, borderAlpha), 1.0);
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
    hasTex: gl.getUniformLocation(prog, 'u_hasTex'),
    texAspect: gl.getUniformLocation(prog, 'u_texAspect'),
    res: gl.getUniformLocation(prog, 'u_res'),
    accent: gl.getUniformLocation(prog, 'u_accent'),
    tex: gl.getUniformLocation(prog, 'u_tex')
  };
}

function renderCompanionShader(now) {
  if (gl && glProgram) {
    const w = Math.max(1, Math.floor(companionShell.clientWidth * 0.5));
    const h = Math.max(1, Math.floor(companionShell.clientHeight * 0.5));
    if (companionCanvas.width !== w || companionCanvas.height !== h) {
      companionCanvas.width = w;
      companionCanvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    if (hasArtTexture) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.uniform1i(glUniforms.tex, 0);
    }
    gl.uniform1f(glUniforms.time, now / 1000);
    gl.uniform1f(glUniforms.bass, audioBass);
    gl.uniform1f(glUniforms.voice, audioVoice);
    gl.uniform1f(glUniforms.hasTex, hasArtTexture ? 1.0 : 0.0);
    gl.uniform1f(glUniforms.texAspect, artAspect);
    gl.uniform2f(glUniforms.res, w, h);
    gl.uniform3f(glUniforms.accent, accentRgb[0] / 255, accentRgb[1] / 255, accentRgb[2] / 255);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(renderCompanionShader);
}
requestAnimationFrame(renderCompanionShader);

window.spindleAPI.onDisplayInfo((info) => {
  if (!info) return;
  displayBadge.textContent = `${info.orientation.toUpperCase()} · ${info.width}×${info.height}`;
});

window.spindleAPI.onMediaUpdate((data) => {
  const isPlaying = data.active && data.status === 'Playing';
  playIcon.style.display = isPlaying ? 'none' : 'block';
  pauseIcon.style.display = isPlaying ? 'block' : 'none';
  songTitle.textContent = data.title || 'No Track Playing';
  songArtist.textContent = data.artist || 'Play a track on Spotify';

  if (data.thumbnail) {
    if (coverImg.src !== data.thumbnail && !coverImg.dataset.hasHd) {
      coverImg.src = data.thumbnail;
      uploadTex(data.thumbnail);
      extractAccent(data.thumbnail);
    }
    coverImg.classList.add('loaded');
    coverFallback.style.display = 'none';
  } else {
    delete coverImg.dataset.hasHd;
    coverImg.removeAttribute('src');
    coverImg.classList.remove('loaded');
    coverFallback.style.display = 'flex';
    uploadTex(null);
    extractAccent(null);
  }

  const pos = data.positionMs || 0;
  const dur = data.durationMs || 0;
  posTime.textContent = formatTime(pos);
  durTime.textContent = formatTime(dur);
  progressFill.style.width = `${dur > 0 ? Math.min(100, (pos / dur) * 100) : 0}%`;
});

window.spindleAPI.onHdArtUpdate((hdUrl) => {
  if (!hdUrl) return;
  coverImg.dataset.hasHd = '1';
  coverImg.src = hdUrl;
  coverImg.classList.add('loaded');
  coverFallback.style.display = 'none';
  uploadTex(hdUrl);
  extractAccent(hdUrl);
});

window.spindleAPI.onAudioUpdate((audio) => {
  audioBass = audio.bass || 0;
  audioVoice = audio.voice || 0;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    window.spindleAPI.setFullscreen(false);
  }
});

playPauseBtn.addEventListener('click', () => window.spindleAPI.sendControl('play_pause'));
prevBtn.addEventListener('click', () => window.spindleAPI.sendControl('previous'));
nextBtn.addEventListener('click', () => window.spindleAPI.sendControl('next'));
