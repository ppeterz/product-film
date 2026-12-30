#!/usr/bin/env node
// Find the chroma-green device screen in a clip and composite a real product screenshot into it.
// The screenshot sits behind a keyed copy of the clip, so fingers or reflections over the
// screen stay in front. Needs ffmpeg + ffprobe.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const USAGE = `Usage:
  node screen-insert.mjs detect <clip> [--samples 7]
  node screen-insert.mjs insert <clip> <screenshot.png> <out.mp4> [--rect x,y,w,h] [--similarity 0.14] [--blend 0.06]

detect  reports the green screen's bounding box at several points in the clip and whether it is
        stable enough for a clean insert (box moves less than 2% of the frame).
insert  composites the screenshot into the green area. Without --rect it uses the union of the
        detected boxes. The screenshot is scaled to cover the box (cropped, not stretched).`;

const [cmd, ...rest] = process.argv.slice(2);
if (!['detect', 'insert'].includes(cmd)) { console.log(USAGE); process.exit(1); }
const flag = (name, def) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : def; };

function run(bin, argv, opts = {}) {
  const r = spawnSync(bin, argv, { maxBuffer: 1 << 30, ...opts });
  if (r.error) { console.error(`Could not run ${bin}: ${r.error.message}`); process.exit(1); }
  return r;
}
function probe(clip) {
  const out = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', clip], { encoding: 'utf8' });
  const j = JSON.parse(out.stdout);
  return { width: j.streams[0].width, height: j.streams[0].height, duration: Number(j.format.duration) };
}

// Bounding box of the largest connected chroma-green region in one frame, in source pixels.
// Using the largest region (not every green pixel) ignores plants, clothes and other green in the scene.
function greenBox(clip, t, src) {
  const W = 480, H = Math.round(src.height * W / src.width / 2) * 2;
  const r = run('ffmpeg', ['-v', 'error', '-ss', t.toFixed(3), '-i', clip, '-frames:v', '1', '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const px = r.stdout;
  const mask = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) {
    const R = px[p * 3], G = px[p * 3 + 1], B = px[p * 3 + 2];
    mask[p] = G > 120 && G - R > 60 && G - B > 60 ? 1 : 0;
  }
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
  let best = null;
  for (let start = 0; start < W * H; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0, count = 0, minX = W, minY = H, maxX = -1, maxY = -1;
    stack[top++] = start; seen[start] = 1;
    while (top) {
      const p = stack[--top], x = p % W, y = (p - x) / W;
      count++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1])
        if (q >= 0 && mask[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
    }
    if (!best || count > best.count) best = { count, minX, minY, maxX, maxY };
  }
  if (!best || best.count < W * H * 0.002) return null; // under 0.2% of the frame: no screen
  const { count, minX, minY, maxX, maxY } = best;
  const sx = src.width / W, sy = src.height / H;
  return { x: Math.floor(minX * sx), y: Math.floor(minY * sy), w: Math.ceil((maxX - minX + 1) * sx), h: Math.ceil((maxY - minY + 1) * sy), fill: +(count / ((maxX - minX + 1) * (maxY - minY + 1))).toFixed(2) };
}

function detect(clip, samples) {
  const src = probe(clip);
  const boxes = [];
  for (let i = 0; i < samples; i++) {
    const t = src.duration * (0.05 + 0.9 * i / Math.max(1, samples - 1));
    boxes.push({ t: +t.toFixed(2), box: greenBox(clip, t, src) });
  }
  const found = boxes.filter(b => b.box).map(b => b.box);
  let stable = false, drift = null, union = null;
  if (found.length) {
    const span = k => Math.max(...found.map(b => b[k])) - Math.min(...found.map(b => b[k]));
    drift = +Math.max(span('x') / src.width, (span('x') + span('w')) / src.width, span('y') / src.height, (span('y') + span('h')) / src.height).toFixed(3);
    stable = found.length === boxes.length && drift < 0.02;
    const x0 = Math.min(...found.map(b => b.x)), y0 = Math.min(...found.map(b => b.y));
    const x1 = Math.max(...found.map(b => b.x + b.w)), y1 = Math.max(...found.map(b => b.y + b.h));
    union = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  return { clip, width: src.width, height: src.height, duration: src.duration, samples: boxes, foundIn: `${found.length}/${boxes.length}`, drift, stable, union };
}

if (cmd === 'detect') {
  const [clip] = rest;
  if (!clip || !existsSync(clip)) { console.log(USAGE); process.exit(1); }
  const r = detect(clip, Number(flag('--samples', 7)));
  console.log(JSON.stringify(r, null, 2));
  console.log(r.union
    ? (r.stable ? 'Verdict: stable green screen, good for an insert.' : `Verdict: screen moves or disappears (drift ${r.drift}, found in ${r.foundIn}). Prefer a full-screen UI cut, or check the result closely.`)
    : 'Verdict: no green screen found.');
  process.exit(0);
}

const [clip, shot, out] = rest;
if (!clip || !shot || !out || !existsSync(clip) || !existsSync(shot)) { console.log(USAGE); process.exit(1); }
let rect;
if (flag('--rect')) {
  const [x, y, w, h] = flag('--rect').split(',').map(Number);
  rect = { x, y, w, h };
} else {
  const d = detect(clip, 7);
  if (!d.union) { console.error('No green screen found in the clip. Pass --rect x,y,w,h to place the screenshot manually.'); process.exit(1); }
  if (!d.stable) console.error(`Warning: the screen moves (drift ${d.drift}, found in ${d.foundIn}); the insert may slide. Check the result.`);
  rect = d.union;
}
const even = n => Math.max(2, Math.round(n / 2) * 2);
const sim = flag('--similarity', '0.14'), blend = flag('--blend', '0.06');
const filter = [
  // Cover the box; crop anchored to the top so the app's header stays visible.
  `[1:v]scale=${even(rect.w)}:${even(rect.h)}:force_original_aspect_ratio=increase,crop=${even(rect.w)}:${even(rect.h)}:(iw-ow)/2:0,setsar=1[ss]`,
  `[0:v]split[a][b]`,
  `[a][ss]overlay=${rect.x}:${rect.y}:shortest=1[base]`,
  `[b]chromakey=0x00FF00:${sim}:${blend},despill=type=green[fg]`,
  `[base][fg]overlay=format=auto[out]`,
].join(';');
const r = run('ffmpeg', ['-y', '-v', 'error', '-i', clip, '-loop', '1', '-i', shot, '-filter_complex', filter,
  '-map', '[out]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-shortest', out], { encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
console.log(`Inserted ${shot} into ${clip} at x=${rect.x} y=${rect.y} w=${rect.w} h=${rect.h} -> ${out}`);
