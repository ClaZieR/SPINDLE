const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const readline = require('readline');
const { fetchLyrics, fetchHdArtwork } = require('./services/lrclib');

let mainWindow = null;
let bridgeProc = null;
let currentTrackKey = null;
let cachedThumbnail = null;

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
  });

  mainWindow.on('leave-full-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('fullscreen-changed', false);
    }
  });

  mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
    console.error('[Spindle] did-fail-load:', code, desc);
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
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
        mainWindow.webContents.send('audio-update', data);
        return;
      }

      if (data.thumbnail === '__KEEP__') {
        data.thumbnail = cachedThumbnail;
      } else {
        cachedThumbnail = data.thumbnail || null;
      }

      mainWindow.webContents.send('media-update', data);

      const trackKey = data.active ? `${data.title}|${data.artist}|${data.album}` : null;
      if (trackKey !== currentTrackKey) {
        currentTrackKey = trackKey;
        if (!trackKey) {
          mainWindow.webContents.send('lyrics-update', {
            status: 'empty',
            synced: false,
            lines: []
          });
        } else {
          mainWindow.webContents.send('lyrics-update', {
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
              mainWindow.webContents.send('hd-art-update', hdArtUrl);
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
