// Fetches word-level synced lyrics from LyricsPlus first, falling back to LRCLIB.

const lyricsCache = new Map();

const LYRICSPLUS_MIRRORS = [
  'https://lyricsplus.binimum.org',
  'https://lyricsplus.prjktla.my.id',
  'https://lyricsplus.prjktla.workers.dev'
];

/**
 * Parse LRC format "[mm:ss.xx] text" into sorted array of { timeMs, text }
 */
function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const match = rawLine.match(regex);
    if (!match) continue;
    const min = parseInt(match[1], 10);
    const sec = parseInt(match[2], 10);
    const fracStr = match[3] || '0';
    const fracMs = parseInt(fracStr.padEnd(3, '0').slice(0, 3), 10);
    const timeMs = min * 60000 + sec * 1000 + fracMs;
    const text = match[4].trim();
    if (text.length > 0) {
      lines.push({ timeMs, text });
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return lines;
}

function cleanTrackTitle(title) {
  return title
    .replace(/\s*\(feat\.?[^)]*\)/gi, '')
    .replace(/\s*\[feat\.?[^\]]*\]/gi, '')
    .replace(/\s*-\s*Remastered.*$/i, '')
    .replace(/\s*\(Remastered[^)]*\)/gi, '')
    .trim();
}

/**
 * Merge syllable-level timings into whole-word timings so each word has exact start timeMs.
 */
function mergeSyllablesToWords(syllabus) {
  if (!Array.isArray(syllabus) || syllabus.length === 0) return [];
  const words = [];
  let current = null;

  for (const seg of syllabus) {
    const rawText = seg.text || '';
    const trimmed = rawText.trim();
    if (!trimmed) continue;

    if (!current) {
      current = {
        timeMs: seg.time,
        durationMs: seg.duration || 300,
        text: trimmed
      };
    } else {
      current.text += trimmed;
      current.durationMs = Math.max(
        current.durationMs,
        (seg.time + (seg.duration || 0)) - current.timeMs
      );
    }

    // If rawText ends with whitespace, this word is complete
    if (/\s$/.test(rawText)) {
      words.push(current);
      current = null;
    }
  }

  if (current) {
    words.push(current);
  }
  return words;
}

async function fetchJson(url, timeoutMs = 5500) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Spindle/0.1.0' },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) return null;
  return await res.json();
}

async function fetchFromLyricsPlus({ title, artist, album, durationMs }) {
  const params = new URLSearchParams({
    title,
    artist,
    source: 'apple,musixmatch,spotify'
  });
  if (album) params.set('album', album);
  if (durationMs > 0) params.set('duration', String(Math.round(durationMs / 1000)));

  for (const base of LYRICSPLUS_MIRRORS) {
    try {
      const data = await fetchJson(`${base}/v2/lyrics/get?${params.toString()}`, 5000);
      if (!data || !Array.isArray(data.lyrics) || data.lyrics.length === 0) continue;

      const isWord = String(data.type).toLowerCase() === 'word';
      const lines = data.lyrics
        .map((line) => {
          const text = (line.text || '').trim();
          if (!text) return null;
          const words = isWord ? mergeSyllablesToWords(line.syllabus) : [];
          return {
            timeMs: line.time ?? 0,
            durationMs: line.duration ?? 3000,
            text,
            words
          };
        })
        .filter(Boolean);

      if (lines.length > 0) {
        return {
          status: 'ok',
          synced: true,
          wordSynced: isWord && lines.some((l) => l.words.length > 0),
          provider: 'LyricsPlus',
          lines
        };
      }
    } catch {
      // Try next mirror
    }
  }
  return null;
}

async function fetchFromLrclib({ title, artist, album, durationMs }) {
  const durationSec = durationMs > 0 ? Math.round(durationMs / 1000) : undefined;
  const params = new URLSearchParams({ artist_name: artist, track_name: title });
  if (album) params.set('album_name', album);
  if (durationSec) params.set('duration', String(durationSec));

  let data = await fetchJson(`https://lrclib.net/api/get?${params.toString()}`);

  if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
    const cleanedTitle = cleanTrackTitle(title);
    const searchParams = new URLSearchParams({ artist_name: artist, track_name: cleanedTitle });
    const results = await fetchJson(`https://lrclib.net/api/search?${searchParams.toString()}`);
    if (Array.isArray(results) && results.length > 0) {
      data = results.find((r) => r.syncedLyrics) || results[0];
    }
  }

  if (!data) return null;

  if (data.syncedLyrics) {
    const lines = parseLrc(data.syncedLyrics).map((l) => ({
      timeMs: l.timeMs,
      durationMs: 3000,
      text: l.text,
      words: []
    }));
    return { status: 'ok', synced: true, wordSynced: false, provider: 'LRCLIB', lines };
  }

  if (data.plainLyrics) {
    const lines = data.plainLyrics
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => ({ timeMs: null, durationMs: 0, text, words: [] }));
    return { status: 'ok', synced: false, wordSynced: false, provider: 'LRCLIB', lines };
  }

  return null;
}

async function fetchLyrics({ title, artist, album, durationMs }) {
  if (!title || !artist) {
    return { status: 'empty', synced: false, wordSynced: false, lines: [] };
  }

  const cacheKey = `${title}|${artist}|${album || ''}`;
  if (lyricsCache.has(cacheKey)) {
    return lyricsCache.get(cacheKey);
  }

  try {
    // 1. Try LyricsPlus for exact word-by-word timestamps
    let result = await fetchFromLyricsPlus({ title, artist, album, durationMs });

    // 2. Fallback to LRCLIB
    if (!result) {
      result = await fetchFromLrclib({ title, artist, album, durationMs });
    }

    if (!result) {
      result = { status: 'not_found', synced: false, wordSynced: false, lines: [] };
    }

    lyricsCache.set(cacheKey, result);
    return result;
  } catch (err) {
    return { status: 'error', synced: false, wordSynced: false, lines: [], error: err.message };
  }
}

async function fetchHdArtwork({ title, artist }) {
  if (!title || !artist) return null;
  try {
    const q = encodeURIComponent(`${cleanTrackTitle(title)} ${artist}`);
    const data = await fetchJson(`https://itunes.apple.com/search?term=${q}&entity=song&limit=1`, 4500);
    const url = data?.results?.[0]?.artworkUrl100;
    if (!url) return null;
    const hdUrl = url.replace('100x100bb', '1200x1200bb');
    const imgRes = await fetch(hdUrl, { signal: AbortSignal.timeout(5000) });
    if (!imgRes.ok) return null;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const mime = imgRes.headers.get('content-type') || 'image/jpeg';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

module.exports = { fetchLyrics, fetchHdArtwork, parseLrc };
