#!/usr/bin/env node
// Builds the film's music bed from one long generated track, cut to the reference's stop-start structure:
// sections of the track are placed so their transients land on the film's cuts, gaps between sections are hard stops,
// and a HyperFrames volume lane ducks the music under speech found in the dialogue stems.
// Run from the film folder: node <skill-dir>/scripts/build-music.mjs <config.mjs>
//
// The config module's default export (paths relative to the film folder):
//   src        - the generated track (e.g. audio/music/<name>.mp3)
//   film       - film length in seconds
//   target     - LUFS for the full-level music before ducking (-16 sat well under -18 LUFS dialogue)
//   levelFrom  - [a, b] source range used to measure the level (a main driving section)
//   sections   - [[t0, t1, srcStart], ...]  timeline window and where in the track it starts; first section fades in 0.25 s,
//                every section ends with a 30 ms fade (hard stop), the last one with 0.5 s
//   dips       - [[from, to, volume], ...]  extra level dips (e.g. 0.6 under a payoff so diegetic sound reads)
//   stems      - [[start, file], ...]  dialogue stems on the timeline, scanned for speech (50 ms RMS > -40 dBFS)
//   duck       - { value: 0.32, attack: 0.12, release: 0.3, lighterFrom: [t, value] }  (lighterFrom optional)
//   out        - { music, lane, qc }  output WAV, lane JSON for `data-automation`, and a QC copy with the lane baked in
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';

const [cfgPath] = process.argv.slice(2);
if (!cfgPath) { console.log('Usage: node build-music.mjs <config.mjs>'); process.exit(1); }
const C = (await import(pathToFileURL(resolve(cfgPath)).href)).default;
const duck = { value: 0.32, attack: 0.12, release: 0.3, ...(C.duck || {}) };
const out = { music: 'audio/music/music-edit.wav', lane: 'audio/music/duck-lane.json', qc: 'work/qc/music-ducked.wav', ...(C.out || {}) };
const dips = C.dips || [];

const ff = args => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
const lufs = (file, a, b) => { const r = spawnSync('ffmpeg', ['-v', 'info', '-nostats', '-ss', String(a), '-to', String(b), '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }); return Number(String(r.stderr).match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)/)[1]); };
for (const p of Object.values(out)) mkdirSync(dirname(p), { recursive: true });

// 1. Music bed.
const gain = C.target - lufs(C.src, C.levelFrom[0], C.levelFrom[1]);
const ins = C.sections.flatMap(([t0, t1, s]) => ['-ss', s.toFixed(3), '-t', (t1 - t0).toFixed(3), '-i', C.src]);
const chains = C.sections.map(([t0, t1], i) => {
  const last = i === C.sections.length - 1, len = t1 - t0, fin = i === 0 ? 0.25 : 0.005, fout = last ? 0.5 : 0.03, d = Math.round(t0 * 1000);
  return `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${gain.toFixed(2)}dB,afade=t=in:d=${fin},afade=t=out:st=${(len - fout).toFixed(3)}:d=${fout},adelay=${d}|${d}[m${i}]`;
});
ff([...ins, '-filter_complex', [...chains, `${C.sections.map((_, i) => `[m${i}]`).join('')}amix=inputs=${C.sections.length}:normalize=0,alimiter=limit=0.84:level=disabled,apad=whole_dur=${C.film},atrim=0:${C.film}[out]`].join(';'), '-map', '[out]', '-ar', '48000', '-ac', '2', out.music]);

// 2. Speech spans from the stems (gaps under 0.35 s merged).
const spans = [];
for (const [start, file] of C.stems || []) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 26 });
  const pcm = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2), W = 400; let on = -1;
  for (let i = 0; i + W <= pcm.length; i += W) {
    let s = 0; for (let j = 0; j < W; j++) s += pcm[i + j] ** 2;
    const loud = 20 * Math.log10(Math.sqrt(s / W) / 32768 + 1e-9) > -40, t = start + i / 8000;
    if (loud && on < 0) on = t; if (!loud && on >= 0) { spans.push([on, t]); on = -1; }
  }
  if (on >= 0) spans.push([on, start + pcm.length / 8000]);
}
spans.sort((p, q) => p[0] - q[0]);
const merged = []; for (const s of spans) { const l = merged[merged.length - 1]; if (l && s[0] - l[1] < 0.35) l[1] = Math.max(l[1], s[1]); else merged.push([...s]); }
const ducked = merged.filter(([a, b]) => C.sections.some(([t0, t1]) => a < t1 && b > t0));

// 3. Volume lane: sampled every 20 ms (the lowest of all ducks and dips wins), then simplified.
const ramp = (t, a, b, v, up, down) => t < a - up || t > b + down ? 1 : t < a ? 1 + (v - 1) * (t - (a - up)) / up : t <= b ? v : v + (1 - v) * (t - b) / down;
const duckFor = a => (duck.lighterFrom && a >= duck.lighterFrom[0] ? duck.lighterFrom[1] : duck.value);
const vol = t => Math.min(1, ...ducked.map(([a, b]) => ramp(t, a, b, duckFor(a), duck.attack, duck.release)), ...dips.map(([a, b, v]) => ramp(t, a, b, v, 0.25, 0.1)));
const samples = []; for (let t = 0; t <= C.film + 1e-9; t += 0.02) samples.push({ t: +t.toFixed(2), v: +vol(t).toFixed(3) });
const pts = [samples[0]];
for (let i = 1; i < samples.length - 1; i++) { const p = pts[pts.length - 1], c = samples[i], n = samples[i + 1]; if (Math.abs(p.v + (n.v - p.v) * (c.t - p.t) / (n.t - p.t) - c.v) > 0.004) pts.push(c); }
pts.push(samples[samples.length - 1]);
writeFileSync(out.lane, JSON.stringify({ version: 1, lanes: [{ target: 'volume', points: pts }] }));

// 4. QC copy with the lane baked in (for loudness checks only; the composition applies the lane itself).
let expr = '1';
for (let k = pts.length - 2; k >= 0; k--) { const a = pts[k], b = pts[k + 1]; const seg = a.v === b.v ? `${a.v}` : `(${a.v}+(${b.v - a.v})*(t-${a.t})/${(b.t - a.t).toFixed(4)})`; expr = `if(lt(t\\,${b.t})\\,${seg}\\,${expr})`; }
ff(['-i', out.music, '-af', `volume=eval=frame:volume='${expr}'`, out.qc]);
console.log(JSON.stringify({ gain: +gain.toFixed(2), speechSpans: merged.map(([a, b]) => `${a.toFixed(2)}-${b.toFixed(2)}`), duckedSpans: ducked.length, lanePoints: pts.length, out }));
