const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('spindleAPI', {
  onMediaUpdate: (cb) => ipcRenderer.on('media-update', (_event, data) => cb(data)),
  onLyricsUpdate: (cb) => ipcRenderer.on('lyrics-update', (_event, data) => cb(data)),
  onHdArtUpdate: (cb) => ipcRenderer.on('hd-art-update', (_event, url) => cb(url)),
  onAudioUpdate: (cb) => ipcRenderer.on('audio-update', (_event, data) => cb(data)),
  sendControl: (cmd) => ipcRenderer.send('media-control', cmd),
  setAlwaysOnTop: (flag) => ipcRenderer.send('set-always-on-top', flag),
  setCompactMode: (compact) => ipcRenderer.send('set-compact-mode', compact),
  setFullscreen: (flag) => ipcRenderer.send('set-fullscreen', flag),
  onFullscreenChange: (cb) => ipcRenderer.on('fullscreen-changed', (_event, flag) => cb(flag)),
  onDisplayInfo: (cb) => ipcRenderer.on('display-info', (_event, info) => cb(info)),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  closeWindow: () => ipcRenderer.send('window-close')
});
