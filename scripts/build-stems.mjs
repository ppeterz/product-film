#!/usr/bin/env node
// Builds one audio stem per shot (dialogue in sync, or the shot's own sound) plus a room-tone bed, from a spec module.
// Each stem is 48 kHz stereo WAV, exactly the shot's length, silence where nothing is placed, limited at -1.5 dBFS.
// Run from the film folder: node <skill-dir>/scripts/build-stems.mjs <spec.mjs> [out-dir=audio/shots]
//
// The spec module exports (paths relative to the film folder):
//   OFFSET   - seconds the converted files lag their input (Voice Changer MP3 padding: 0.025)
//   conv     - { <n>: { file, W } }  a converted line and the source-clip time W its input window started at
//   shots    - [{ id, dur, pieces: [...] }]  a piece is
//                { conv: n, clip: [c0, c1], at, target | gainLike, fadeIn?, fadeOut?, highpass? }  (clip times)
//             or { file, range: [a, b], at, target | gainLike, ... }                          (file times)
//              `at` = seconds into the stem; `target` = LUFS for that piece; `gainLike` = reuse piece k's gain
//   roomtone - { parts: [[file, a, b], ...], length, target }   (optional)
// Clip time c of a converted file sits at file time c - W + OFFSET, which is what keeps the lips in sync.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const [specPath, outDir = 'audio/shots'] = process.argv.slice(2);
if (!specPath) { console.log('Usage: node build-stems.mjs <spec.mjs> [out-dir=audio/shots]'); process.exit(1); }
const { shots, conv = {}, OFFSET = 0.025, roomtone } = await import(pathToFileURL(resolve(specPath)).href);
mkdirSync(outDir, { recursive: true });
const ff = args => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });

// Integrated loudness (LUFS) of one source range, or null when too short/quiet to measure.
function measure(file, a, b, hp) {
  const r = spawnSync('ffmpeg', ['-v', 'info', '-nostats', '-ss', String(a), '-to', String(b), '-i', file, '-af', `${hp ? `highpass=f=${hp},` : ''}ebur128=framelog=quiet`, '-f', 'null', '-'], { encoding: 'utf8' });
  const m = String(r.stderr).match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)/);
  return m ? Number(m[1]) : null;
}

const report = [];
for (const shot of shots) {
  const inputs = [], chains = [], gains = [];
  shot.pieces.forEach((p, i) => {
    let file, a, b;
    if (p.conv) { const c = conv[p.conv]; file = c.file; a = p.clip[0] - c.W + OFFSET; b = p.clip[1] - c.W + OFFSET; }
    else { file = p.file; [a, b] = p.range; }
    a = Math.max(0, a);
    let gain = 0;
    if (p.target != null) { const L = measure(file, a, b, p.highpass); gain = L == null || L < -70 ? 0 : p.target - L; }
    else if (p.gainLike != null) gain = gains[p.gainLike];
    gains[i] = gain;
    inputs.push('-ss', a.toFixed(3), '-to', b.toFixed(3), '-i', file);
    const len = b - a, fi = p.fadeIn ?? 0.02, fo = p.fadeOut ?? 0.06, delay = Math.round(p.at * 1000);
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,${p.highpass ? `highpass=f=${p.highpass},` : ''}volume=${gain.toFixed(2)}dB,afade=t=in:d=${fi},afade=t=out:st=${Math.max(0, len - fo).toFixed(3)}:d=${fo},adelay=${delay}|${delay}[p${i}]`);
    report.push(`${shot.id} piece ${i}: ${file.split('/').pop()} ${a.toFixed(3)}-${b.toFixed(3)} at ${p.at} gain ${gain.toFixed(1)} dB`);
  });
  const n = shot.pieces.length;
  const mix = n > 1 ? `${shot.pieces.map((_, i) => `[p${i}]`).join('')}amix=inputs=${n}:normalize=0:duration=longest[m]` : `[p0]anull[m]`;
  const filter = [...chains, mix, `[m]alimiter=limit=0.84:attack=2:release=60:level=disabled,apad=whole_dur=${shot.dur},atrim=0:${shot.dur}[out]`].join(';');
  ff([...inputs, '-filter_complex', filter, '-map', '[out]', '-ar', '48000', '-ac', '2', `${outDir}/${shot.id}.wav`]);
}

// Room-tone bed: chain the parts with 0.3 s crossfades into a base loop, then chain copies of the base with 0.5 s crossfades.
if (roomtone) {
  const base = `${outDir}/_roomtone-base.wav`;
  const ins = roomtone.parts.flatMap(([f, a, b]) => ['-ss', String(a), '-to', String(b), '-i', f]);
  let f = roomtone.parts.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo[r${i}]`).join(';');
  let last = 'r0';
  for (let i = 1; i < roomtone.parts.length; i++) { f += `;[${last}][r${i}]acrossfade=d=0.3[x${i}]`; last = `x${i}`; }
  ff([...ins, '-filter_complex', f, '-map', `[${last}]`, base]);
  const baseLen = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', base], { encoding: 'utf8' }));
  const copies = Math.ceil((roomtone.length + 1) / (baseLen - 0.5)) + 1;
  const ins2 = Array.from({ length: copies }, () => ['-i', base]).flat();
  let f2 = '', l2 = '0:a';
  for (let i = 1; i < copies; i++) { f2 += `${f2 ? ';' : ''}[${l2}][${i}:a]acrossfade=d=0.5[y${i}]`; l2 = `y${i}`; }
  const L = measure(base, 0, baseLen);
  f2 += `;[${l2}]atrim=0:${roomtone.length},volume=${(roomtone.target - L).toFixed(2)}dB[out]`;
  ff([...ins2, '-filter_complex', f2, '-map', '[out]', '-ar', '48000', '-ac', '2', `${outDir}/roomtone-bed.wav`]);
  report.push(`roomtone: base ${baseLen.toFixed(2)} s, ${copies} copies, gain ${(roomtone.target - L).toFixed(1)} dB`);
}
console.log(report.join('\n'));
