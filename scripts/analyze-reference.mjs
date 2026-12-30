#!/usr/bin/env node
// Measure a reference video: format, shots (scene cuts), one frame per shot,
// contact sheets, mono audio, loudness and pauses. Needs ffmpeg + ffprobe.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const USAGE = `Usage: node analyze-reference.mjs <video> <outDir> [--threshold 0.3] [--min-shot 0.4] [--end <s>]

  --threshold  scene-change sensitivity, 0-1 (lower finds more cuts). Default 0.3
  --min-shot   shots shorter than this (seconds) merge into the previous one. Default 0.4
  --end        analyse only up to this time, e.g. to leave out TikTok's download end card
               (the dark card with the TikTok logo and @handle in a saved video's last ~4 s)

Writes into <outDir>: analysis.json, analysis.md, frames/shot-NNN.jpg,
contact-sheet-N.jpg (6x6 shots each), audio.wav (mono 16 kHz, if the video has sound).`;

const args = process.argv.slice(2);
if (args.length < 2) { console.log(USAGE); process.exit(1); }
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : def; };
const video = resolve(args[0]);
const outDir = resolve(args[1]);
const threshold = opt('--threshold', 0.3);
const minShot = opt('--min-shot', 0.4);
if (!existsSync(video)) { console.error(`Not found: ${video}`); process.exit(1); }

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) { console.error(`Could not run ${cmd}: ${r.error.message}`); process.exit(1); }
  return r;
}

// --- Format ---------------------------------------------------------------
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', video]).stdout);
const vs = probe.streams.find(s => s.codec_type === 'video');
const as = probe.streams.find(s => s.codec_type === 'audio');
if (!vs) { console.error('No video stream found.'); process.exit(1); }
const fullDuration = Number(probe.format.duration || vs.duration);
const endAt = opt('--end', null);
const duration = endAt ? Math.min(endAt, fullDuration) : fullDuration;
const ffEnd = endAt ? ['-t', duration.toFixed(3)] : []; // input option: read only up to --end
const rate = (r) => { const [n, d] = (r || '0/1').split('/').map(Number); return d ? n / d : n; };
const fps = rate(vs.avg_frame_rate) || rate(vs.r_frame_rate) || 30;
// Screen recordings run at a variable rate: the average is far from the nominal rate.
const vfr = rate(vs.r_frame_rate) > 0 && Math.abs(fps - rate(vs.r_frame_rate)) / rate(vs.r_frame_rate) > 0.05;
const rotation = Math.abs(Number(vs.side_data_list?.find(d => d.rotation !== undefined)?.rotation ?? vs.tags?.rotate ?? 0));
let [width, height] = [vs.width, vs.height];
if (rotation === 90 || rotation === 270) [width, height] = [height, width];

const ratio = width / height;
const ASPECTS = [['16:9', 16 / 9, '1920x1080'], ['9:16', 9 / 16, '1080x1920'], ['1:1', 1, '1080x1080'],
  ['4:5', 4 / 5, '1080x1350'], ['4:3', 4 / 3, '1440x1080'], ['21:9', 21 / 9, '2560x1080']];
const match = ASPECTS.find(([, r]) => Math.abs(ratio - r) / r < 0.04);
// Taller than 9:16 (e.g. 384x832, a phone's 9:19.5 screen): a screen recording with the app's UI around the video.
const phoneScreen = !match && ratio > 0.4 && ratio < 9 / 16;
const aspect = match ? match[0] : phoneScreen ? `${ratio.toFixed(3)}, taller than 9:16: a phone screen recording?` : ratio.toFixed(3);
const suggested = match ? match[2] : phoneScreen ? '1080x1920' : `${Math.round(1080 * ratio / 2) * 2}x1080`;

// --- Shots ------------------------------------------------------------------
const sc = run('ffmpeg', ['-hide_banner', '-nostats', ...ffEnd, '-i', video, '-an',
  '-filter:v', `scale=320:-2,select='gt(scene,${threshold})',showinfo`, '-f', 'null', '-']);
const cuts = [...sc.stderr.matchAll(/pts_time:([\d.]+)/g)].map(m => Number(m[1])).filter(t => t > 0 && t < duration);
const bounds = [0, ...cuts, duration];
let shots = [];
for (let i = 0; i < bounds.length - 1; i++) {
  const start = bounds[i], end = bounds[i + 1];
  if (shots.length && end - start < minShot) shots[shots.length - 1].end = end; // merge flashes
  else shots.push({ start, end });
}
if (shots.length > 1 && shots[0].end - shots[0].start < minShot) { shots[1].start = 0; shots.shift(); }
shots = shots.map((s, i) => ({ index: i + 1, start: +s.start.toFixed(3), end: +s.end.toFixed(3), duration: +(s.end - s.start).toFixed(3) }));

// --- Frames + contact sheets -------------------------------------------------
const framesDir = join(outDir, 'frames');
rmSync(framesDir, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });
const pad = n => String(n).padStart(3, '0');
for (const s of shots) {
  const t = s.start + s.duration / 2;
  s.frame = `frames/shot-${pad(s.index)}.jpg`;
  run('ffmpeg', ['-y', '-v', 'error', '-ss', t.toFixed(3), '-i', video, '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '3', join(outDir, s.frame)]);
}
const sheets = [];
for (let first = 1, n = 1; first <= shots.length; first += 36, n++) {
  const count = Math.min(36, shots.length - first + 1);
  const cols = Math.min(6, count), rows = Math.ceil(count / cols);
  const name = `contact-sheet-${n}.jpg`;
  run('ffmpeg', ['-y', '-v', 'error', '-start_number', String(first), '-i', join(framesDir, 'shot-%03d.jpg'),
    '-vf', `scale=320:-2,tile=${cols}x${rows}:padding=6:margin=6:color=white`, '-frames:v', '1', join(outDir, name)]);
  sheets.push({ file: name, shots: `${first}-${first + count - 1}` });
}

// --- Audio ---------------------------------------------------------------------
let audio = null;
if (as) {
  const wav = join(outDir, 'audio.wav');
  run('ffmpeg', ['-y', '-v', 'error', ...ffEnd, '-i', video, '-vn', '-ac', '1', '-ar', '16000', wav]);
  const lr = run('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']);
  const lufs = Number(lr.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  const sr = run('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'silencedetect=noise=-35dB:d=0.4', '-f', 'null', '-']);
  const starts = [...sr.stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map(m => Math.max(0, Number(m[1])));
  const ends = [...sr.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => Number(m[1]));
  const silences = starts.map((s, i) => ({ start: +s.toFixed(2), end: +(ends[i] ?? duration).toFixed(2) }));
  audio = { file: 'audio.wav', codec: as.codec_name, integratedLufs: Number.isFinite(lufs) ? lufs : null, silences };
}

// --- Write -----------------------------------------------------------------------
const avgShot = duration / shots.length;
const analysis = {
  source: video, duration: +duration.toFixed(3), ...(endAt ? { fileDuration: +fullDuration.toFixed(3) } : {}),
  width, height, fps: +fps.toFixed(3), variableFrameRate: vfr, aspect,
  suggestedResolution: suggested, longReference: duration > 60,
  shotCount: shots.length, averageShot: +avgShot.toFixed(2), threshold, shots, contactSheets: sheets, audio,
};
writeFileSync(join(outDir, 'analysis.json'), JSON.stringify(analysis, null, 2));

const md = [
  `# Reference analysis`,
  ``,
  `- Source: ${video}`,
  `- Duration: ${duration.toFixed(2)}s${endAt ? ` (analysed up to --end; the file runs ${fullDuration.toFixed(2)}s)` : ''}${duration > 60 ? '  **(over 60s: warn about credits before planning)**' : ''}`,
  `- Format: ${width}x${height} (${aspect}) at ${fps.toFixed(2)} fps${vfr ? ' (variable frame rate)' : ''} -> render at ${suggested}`,
  `- Shots: ${shots.length}, average ${avgShot.toFixed(2)}s`,
  audio ? `- Audio: ${audio.codec}, ${audio.integratedLufs ?? '?'} LUFS integrated, ${audio.silences.length} pauses over 0.4s` : `- Audio: none`,
  `- Contact sheets: ${sheets.map(s => `${s.file} (shots ${s.shots})`).join(', ')}`,
  ``,
  `| Shot | Start | End | Dur | Frame |`,
  `|---|---|---|---|---|`,
  ...shots.map(s => `| ${s.index} | ${s.start.toFixed(2)} | ${s.end.toFixed(2)} | ${s.duration.toFixed(2)} | ${s.frame} |`),
].join('\n');
writeFileSync(join(outDir, 'analysis.md'), md + '\n');
console.log(md);
