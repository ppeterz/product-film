#!/usr/bin/env node
// Per-speaker voice measurements from audio + a word-level transcript:
// pitch (median F0 via YIN), pace (words per minute), loudness. Needs ffmpeg.
// Pitch is approximate; music or noise under the voice skews it, so isolate the voice first when possible.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const USAGE = `Usage: node voice-stats.mjs <audio> <transcript.json> <out.json>

<transcript.json> is a word list, either a JSON array or { "words": [...] }, where each
word has { text, start, end } and optionally { speaker } or { speaker_id }.
Words without a speaker count as speaker "S1". Entries with type other than "word" are ignored.`;

const [audioPath, transcriptPath, outPath] = process.argv.slice(2);
if (!outPath) { console.log(USAGE); process.exit(1); }

const SR = 16000;
const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', audioPath, '-f', 's16le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
if (dec.error || dec.status !== 0) { console.error(`ffmpeg could not decode ${audioPath}: ${dec.error?.message ?? dec.stderr}`); process.exit(1); }
const pcm = new Int16Array(dec.stdout.buffer, dec.stdout.byteOffset, Math.floor(dec.stdout.byteLength / 2));
const x = Float32Array.from(pcm, v => v / 32768);

const raw = JSON.parse(readFileSync(transcriptPath, 'utf8'));
const words = (Array.isArray(raw) ? raw : raw.words ?? [])
  .filter(w => (w.type ?? 'word') === 'word' && Number.isFinite(+w.start) && Number.isFinite(+w.end))
  .map(w => ({ text: String(w.text ?? '').trim(), start: +w.start, end: +w.end, speaker: String(w.speaker ?? w.speaker_id ?? 'S1') }))
  .sort((a, b) => a.start - b.start);
if (!words.length) { console.error('Transcript has no timed words.'); process.exit(1); }

// Group consecutive words from the same speaker into utterances.
const utterances = [];
for (const w of words) {
  const u = utterances[utterances.length - 1];
  if (u && u.speaker === w.speaker && w.start - u.end < 0.8) { u.end = w.end; u.words++; }
  else utterances.push({ speaker: w.speaker, start: w.start, end: w.end, words: 1 });
}

// YIN pitch estimate for one frame starting at sample i. Returns Hz or 0 when unvoiced.
const W = 640, TAU_MIN = Math.floor(SR / 400), TAU_MAX = Math.ceil(SR / 65), HOP = 320;
const d = new Float32Array(TAU_MAX + 1);
function yin(i) {
  for (let tau = 1; tau <= TAU_MAX; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const diff = x[i + j] - x[i + j + tau]; s += diff * diff; }
    d[tau] = s;
  }
  let running = 0;
  for (let tau = 1; tau <= TAU_MAX; tau++) { running += d[tau]; d[tau] = running ? d[tau] * tau / running : 1; }
  for (let tau = TAU_MIN; tau < TAU_MAX; tau++) {
    if (d[tau] < 0.15) {
      while (tau + 1 < TAU_MAX && d[tau + 1] < d[tau]) tau++;
      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const shift = (a - 2 * b + c) ? (a - c) / (2 * (a - 2 * b + c)) : 0;
      return SR / (tau + shift);
    }
  }
  return 0;
}
const rmsDb = i => { let s = 0; for (let j = 0; j < W; j++) s += x[i + j] * x[i + j]; return 10 * Math.log10(s / W + 1e-12); };
const pct = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const band = hz => hz == null ? 'unknown' : hz < 110 ? 'low' : hz < 165 ? 'mid-low' : hz < 220 ? 'mid-high' : 'high';

const speakers = {};
for (const u of utterances) {
  const sp = speakers[u.speaker] ??= { f0: [], db: [], words: 0, seconds: 0, utterances: 0 };
  sp.words += u.words; sp.seconds += u.end - u.start; sp.utterances++;
  const last = x.length - W - TAU_MAX - 1;
  for (let i = Math.floor(u.start * SR); i <= Math.min(Math.floor(u.end * SR), last); i += HOP) {
    const db = rmsDb(i);
    if (db < -45) continue; // too quiet to judge
    const hz = yin(i);
    if (hz) { sp.f0.push(hz); sp.db.push(db); }
  }
}

const result = {};
for (const [name, sp] of Object.entries(speakers)) {
  const median = pct(sp.f0, 0.5);
  result[name] = {
    pitchMedianHz: median && +median.toFixed(1),
    pitchRangeHz: sp.f0.length ? [+pct(sp.f0, 0.1).toFixed(1), +pct(sp.f0, 0.9).toFixed(1)] : null,
    pitchBand: band(median),
    wordsPerMinute: sp.seconds ? Math.round(sp.words / (sp.seconds / 60)) : null,
    loudnessDbfs: sp.db.length ? +(sp.db.reduce((a, b) => a + b, 0) / sp.db.length).toFixed(1) : null,
    words: sp.words, speakingSeconds: +sp.seconds.toFixed(2), utterances: sp.utterances, voicedFrames: sp.f0.length,
  };
}
writeFileSync(outPath, JSON.stringify({ audio: audioPath, transcript: transcriptPath, speakers: result }, null, 2));

console.log('| Speaker | Pitch (median, p10-p90) | Band | Pace | Loudness | Words |');
console.log('|---|---|---|---|---|---|');
for (const [name, r] of Object.entries(result)) {
  const pitch = r.pitchMedianHz ? `${r.pitchMedianHz} Hz (${r.pitchRangeHz.join('-')})` : 'n/a';
  console.log(`| ${name} | ${pitch} | ${r.pitchBand} | ${r.wordsPerMinute ?? 'n/a'} wpm | ${r.loudnessDbfs ?? 'n/a'} dBFS | ${r.words} |`);
}
console.log('\nPitch bands are rough: typical adult male speech sits around 85-155 Hz, adult female around 165-255 Hz.');
