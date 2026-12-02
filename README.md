# Spindle

A glassmorphic desktop vinyl & spatial lyric visualizer for Windows, powered by **Windows GSMTC**, **NAudio WASAPI Loopback**, **LyricsPlus**, and **LRCLIB** — zero Spotify API keys required.

## Features
- **Live Now Playing (No API Keys):** Hooks directly into Windows `GlobalSystemMediaTransportControlsSessionManager` (`GsmtcBridge.exe`) to track Spotify title, artist, album, album art, playback status, and millisecond timeline position + play/pause/skip controls.
- **Word-by-Word Synced Lyrics:** Fetches exact millisecond word/syllable timings via **LyricsPlus**, falling back to **LRCLIB** line-synced/plain lyrics.
- **Real-Time Audio Reactivity:** Uses `NAudio` WASAPI loopback FFT (`30–180 Hz` bass & `300–3400 Hz` vocals) to drive the perimeter border glow and visualizers.
- **Desktop Widget & Compact Mode:** Draggable frosted-glass vinyl player with animated tonearm, dynamic album-art accent glow, Always-on-Top pin, and Compact widget mode.
- **Fullscreen Modes (Right-Edge Sleeve Switcher):**
  - **Star Map:** Continuous rolling 3D constellation with a 4-point shooting-star reticle.
  - **Orbit:** Aligned 3D orbital track with expanding bass sonar ripples.
  - **Kinetic:** Forward-flying 3D galaxy camera with 280 warp-speed light streaks.
  - **WebGL Liquid-Glass Backdrop:** 60fps GPU refraction & frosted blur over 1200×1200 HD album art.

## Download & Run
1. Extract `dist/Spindle-0.1.0-win-x64.zip` (requires [.NET 9 Desktop Runtime](https://dotnet.microsoft.com/en-us/download/dotnet/9.0) on Windows).
2. Run `Spindle.exe`.

## Development
```bash
npm install
npm run build:bridge
npm start
```

### Build Windows Package
```bash
npm run build:bridge
```
Then assemble `dist/Spindle` and `dist/Spindle-0.1.0-win-x64.zip` from `dist/win-unpacked` + `bridge/publish`.
