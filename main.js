const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const readline = require('readline');
const { fetchLyrics, fetchHdArtwork } = require('./services/lrclib');

let mainWindow = null;
let companionWindow = null;
let bridgeProc = null;
let currentTrackKey = null;
let cachedThumbnail = null;
let lastMediaPayload = null;
let lastHdArtUrl = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 820,
    height: 450,
    title: 'Spindle',
    icon: path.join(__dirname, 'assets', 'spindle-icon.png'),
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: true,
    hasShadow: false,
    show: false,
    alwaysOnTop: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    console.log('[Spindle] Window ready-to-show');
    mainWindow.center();
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('enter-full-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('fullscreen-changed', true);
    }
    openCompanionWindow();
  });

  mainWindow.on('leave-full-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('fullscreen-changed', false);
    }
    closeCompanionWindow();
  });

  mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
    console.error('[Spindle] did-fail-load:', code, desc);
  });

  mainWindow.on('closed', () => {
    closeCompanionWindow();
    mainWindow = null;
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function pickDisplays() {
  const displays = screen.getAllDisplays();
  if (displays.length < 2) return null;

  const sorted = [...displays].sort((a, b) => {
    const areaA = a.bounds.width * a.bounds.height;
    const areaB = b.bounds.width * b.bounds.height;
    return areaB - areaA;
  });

  const mainDisplay = mainWindow
    ? screen.getDisplayMatching(mainWindow.getBounds())
    : sorted[0];

  // Pick the other monitor (if 2+, pick the largest other or smaller monitor)
  const secondary = sorted.find((d) => d.id !== mainDisplay.id);
  if (!secondary) return null;

  const describe = (d) => ({
    id: d.id,
    width: d.bounds.width,
    height: d.bounds.height,
    orientation: d.bounds.width >= d.bounds.height ? 'horizontal' : 'vertical',
    area: d.bounds.width * d.bounds.height
  });

  return {
    main: describe(mainDisplay),
    secondary: describe(secondary),
    secondaryDisplay: secondary
  };
}

function openCompanionWindow() {
  const info = pickDisplays();
  if (!info) return;
  console.log('[Spindle] Dual-monitor detected:', info.main, '-> Companion:', info.secondary);

  if (companionWindow && !companionWindow.isDestroyed()) {
    companionWindow.show();
    return;
  }

  const { x, y, width, height } = info.secondaryDisplay.bounds;
  companionWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    title: 'Spindle Companion',
    icon: path.join(__dirname, 'assets', 'spindle-icon.png'),
    frame: false,
    resizable: false,
    backgroundColor: '#05060a',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  companionWindow.once('ready-to-show', () => {
    if (!companionWindow || companionWindow.isDestroyed()) return;
    companionWindow.setBounds({ x, y, width, height });
    companionWindow.setFullScreen(true);
    companionWindow.show();
    if (lastMediaPayload) {
      companionWindow.webContents.send('media-update', lastMediaPayload);
    }
    if (lastHdArtUrl) {
      companionWindow.webContents.send('hd-art-update', lastHdArtUrl);
    }
    companionWindow.webContents.send('display-info', info.secondary);
  });

  companionWindow.on('closed', () => {
    companionWindow = null;
  });

  companionWindow.loadFile(path.join(__dirname, 'renderer', 'companion.html'));
}

function closeCompanionWindow() {
  if (companionWindow && !companionWindow.isDestroyed()) {
    companionWindow.close();
  }
  companionWindow = null;
}

function broadcastToWindows(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
  if (companionWindow && !companionWindow.isDestroyed()) {
    companionWindow.webContents.send(channel, payload);
  }
}

function startBridge() {
  const packagedExe = app.isPackaged
    ? path.join(process.resourcesPath, 'bridge', 'GsmtcBridge.exe')
    : null;
  const devExe = path.join(
    __dirname,
    'bridge',
    'bin',
    'Release',
    'net9.0-windows10.0.19041.0',
    'GsmtcBridge.exe'
  );
  const exePath = packagedExe && fs.existsSync(packagedExe) ? packagedExe : devExe;

  if (fs.existsSync(exePath)) {
    bridgeProc = spawn(exePath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
  } else {
    bridgeProc = spawn(
      'dotnet',
      ['run', '--project', path.join(__dirname, 'bridge', 'GsmtcBridge.csproj')],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );
  }

  const rl = readline.createInterface({ input: bridgeProc.stdout });
  rl.on('line', async (line) => {
    if (!line.trim() || !mainWindow || mainWindow.isDestroyed()) return;
    try {
      const data = JSON.parse(line);
      if (data.type === 'audio') {
        broadcastToWindows('audio-update', data);
        return;
      }

      if (data.thumbnail === '__KEEP__') {
        data.thumbnail = cachedThumbnail;
      } else {
        cachedThumbnail = data.thumbnail || null;
      }

      lastMediaPayload = data;
      broadcastToWindows('media-update', data);

      const trackKey = data.active ? `${data.title}|${data.artist}|${data.album}` : null;
      if (trackKey !== currentTrackKey) {
        currentTrackKey = trackKey;
        lastHdArtUrl = null;
        if (!trackKey) {
          broadcastToWindows('lyrics-update', {
            status: 'empty',
            synced: false,
            lines: []
          });
        } else {
          broadcastToWindows('lyrics-update', {
            status: 'loading',
            synced: false,
            lines: []
          });
          const [lyrics, hdArtUrl] = await Promise.all([
            fetchLyrics({
              title: data.title,
              artist: data.artist,
              album: data.album,
              durationMs: data.durationMs
            }),
            fetchHdArtwork({
              title: data.title,
              artist: data.artist
            })
          ]);
          if (currentTrackKey === trackKey && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('lyrics-update', lyrics);
            if (hdArtUrl) {
              lastHdArtUrl = hdArtUrl;
              broadcastToWindows('hd-art-update', hdArtUrl);
            }
          }
        }
      }
    } catch {
      // Ignore malformed lines
    }
  });

  bridgeProc.stderr.on('data', (chunk) => {
    console.error('[GsmtcBridge]', chunk.toString());
  });
}

ipcMain.on('media-control', (_event, cmd) => {
  if (bridgeProc && bridgeProc.stdin.writable) {
    bridgeProc.stdin.write(`${cmd}\n`);
  }
});

ipcMain.on('set-always-on-top', (_event, flag) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setAlwaysOnTop(Boolean(flag), 'floating');
  }
});

ipcMain.on('set-compact-mode', (_event, compact) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
    }
    if (compact) {
      mainWindow.setSize(420, 185, true);
    } else {
      mainWindow.setSize(820, 450, true);
    }
  }
});

ipcMain.on('set-fullscreen', (_event, flag) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setFullScreen(Boolean(flag));
  }
  if (!flag) {
    closeCompanionWindow();
  }
});

ipcMain.on('window-minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.minimize();
  }
});

ipcMain.on('window-close', () => {
  app.quit();
});

app.whenReady().then(() => {
  createWindow();
  startBridge();
});

app.on('will-quit', () => {
  if (bridgeProc && !bridgeProc.killed) {
    bridgeProc.kill();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
