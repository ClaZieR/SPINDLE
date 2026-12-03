# Spindle

A glassmorphic desktop vinyl & spatial lyric visualizer for Windows, powered by **Windows GSMTC**, **NAudio WASAPI Loopback**, **LyricsPlus**, and **LRCLIB** — zero Spotify API keys required.

## Features
- **Live Now Playing (No API Keys):** Hooks directly into Windows `GlobalSystemMediaTransportControlsSessionManager` (`GsmtcBridge.exe`) to track Spotify title, artist, album, `1200×1200` HD album art, playback status, and millisecond timeline position + play/pause/skip controls.
- **Word-by-Word Synced Lyrics:** Fetches exact millisecond word/syllable timings via **LyricsPlus**, falling back to **LRCLIB** line-synced/plain lyrics.
- **Real-Time Audio Reactivity:** Uses `NAudio` WASAPI loopback FFT (`30–180 Hz` bass & `300–3400 Hz` vocals) to drive the sweeping neon perimeter border and visualizers.
- **Dual-Monitor Companion Mode:** Automatically detects multi-monitor setups (orientation & resolution) and opens a fullscreen Companion Player on the second screen with a centered HD cover, aligned player card, and matching liquid-glass + neon border.
- **4 Fullscreen Lyric Modes (Right-Edge Vinyl Sleeve Dock):**
  - **Star Map:** Continuous rolling 3D constellation with an accent-tinted 4-point shooting-star reticle.
  - **Orbit:** Aligned 3D orbital track with expanding bass sonar ripples.
  - **Kinetic:** Forward-flying 3D galaxy camera with 280 warp-speed light streaks.
  - **iMessage:** Animated chat bubbles with word-by-word typing, ghost-echo snap, neighbor word jolt, and expanding pulse rings.
- **WebGL Liquid-Glass Backdrop:** 60fps GPU refraction & frosted blur over HD album art + sweeping neon perimeter border.

## Download & Run
1. Download and extract `Spindle-0.2.0-win-x64.zip` from [Releases](https://github.com/ClaZieR/spindle/releases) (requires [.NET 9 Desktop Runtime](https://dotnet.microsoft.com/en-us/download/dotnet/9.0) on Windows).
2. Run `Spindle.exe`.

## Development
```bash
npm install
npm run build:bridge
npm start
```
