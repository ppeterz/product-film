#!/usr/bin/env node
// Tracked screen insert: measures the chroma-green screen's box on every frame of a clip range,
// smooths it, and composites a screenshot that follows the box (size and position) frame by frame.
// The screenshot sits behind a keyed copy of the clip, so bezels, fingers and reflections stay in front.
// Usage: node track-insert.mjs <clip> <screenshot> <out.mp4> <t0> <t1> [--pad 4] [--similarity 0.14] [--blend 0.06]
// Output is the clip trimmed to t0..t1 (audio kept), so its time 0 is source time t0.
import { spawnSync } from 'node:child_process';

const [clip, shot, out, t0s, t1s, ...rest] = process.argv.slice(2);
if (!clip || !shot || !out || !t0s || !t1s) { console.log('Usage: node track-insert.mjs <clip> <screenshot> <out.mp4> <t0> <t1> [--pad 4]'); process.exit(1); }
const flag = (n, d) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : d; };
const t0 = Number(t0s), t1 = Number(t1s), dur = t1 - t0;
const pad = Number(flag('--pad', 4)), sim = flag('--similarity', '0.14'), blend = flag('--blend', '0.06');

const run = (bin, args, opts = {}) => { const r = spawnSync(bin, args, { maxBuffer: 2 ** 31, ...opts }); if (r.status !== 0) { console.error(String(r.stderr)); process.exit(1); } return r; };
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', clip], { encoding: 'utf8' }).stdout).streams[0];
const SW = probe.width, SH = probe.height;
const [fn, fd] = probe.r_frame_rate.split('/').map(Number); const fps = fn / fd;

// Decode the range once at half resolution.
const W = 960, H = Math.round(SH * W / SW / 2) * 2;
const raw = run('ffmpeg', ['-v', 'error', '-ss', String(t0), '-t', String(dur), '-i', clip, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout;
const frameBytes = W * H * 3, nFrames = Math.floor(raw.length / frameBytes);

// Largest connected green region per frame (ignores plants and other green in the scene).
function greenBox(px) {
  const mask = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) { const R = px[p * 3], G = px[p * 3 + 1], B = px[p * 3 + 2]; mask[p] = G > 110 && G - R > 55 && G - B > 55 ? 1 : 0; }
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H); let best = null;
  for (let s = 0; s < W * H; s++) {
    if (!mask[s] || seen[s]) continue;
    let top = 0, count = 0, minX = W, minY = H, maxX = -1, maxY = -1; stack[top++] = s; seen[s] = 1;
    while (top) {
      const p = stack[--top], x = p % W, y = (p - x) / W; count++;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) if (q >= 0 && mask[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
    }
    if (!best || count > best.count) best = { count, minX, minY, maxX, maxY };
  }
  if (!best || best.count < W * H * 0.002) return null;
  const k = SW / W; return { x: best.minX * k, y: best.minY * k, w: (best.maxX - best.minX + 1) * k, h: (best.maxY - best.minY + 1) * k };
}

const boxes = [];
for (let i = 0; i < nFrames; i++) boxes.push(greenBox(raw.subarray(i * frameBytes, (i + 1) * frameBytes)));
const missing = boxes.filter(b => !b).length;
for (let i = 0; i < boxes.length; i++) if (!boxes[i]) boxes[i] = boxes[i - 1] || boxes.find(Boolean);
if (!boxes[0]) { console.error('No green screen found in the range.'); process.exit(1); }

// Centred moving average over 7 frames to remove detection jitter.
const R = 3, smooth = boxes.map((_, i) => {
  const win = boxes.slice(Math.max(0, i - R), Math.min(boxes.length, i + R + 1)); const avg = k => win.reduce((s, b) => s + b[k], 0) / win.length;
  return { x: avg('x') - pad, y: avg('y') - pad, w: avg('w') + 2 * pad, h: avg('h') + 2 * pad };
});

// Piecewise-linear expression in t through knots every 3 frames (plus the last frame).
const knots = []; for (let i = 0; i < smooth.length; i += 3) knots.push(i); if (knots[knots.length - 1] !== smooth.length - 1) knots.push(smooth.length - 1);
function expr(key, even) {
  const v = i => even ? Math.round(smooth[i][key] / 2) * 2 : Math.round(smooth[i][key]);
  let e = String(v(knots[knots.length - 1]));
  for (let k = knots.length - 2; k >= 0; k--) {
    const a = knots[k], b = knots[k + 1], ta = (a / fps).toFixed(4), tb = (b / fps).toFixed(4), va = v(a), vb = v(b);
    const seg = va === vb ? `${va}` : `(${va}+(${vb - va})*(t-${ta})/${(tb - ta).toFixed(4)})`;
    e = `if(lt(t\\,${tb})\\,${seg}\\,${e})`;
  }
  return even ? `trunc(${e}/2)*2` : e;
}
const filter = [
  `[1:v]scale=eval=frame:w='${expr('w', true)}':h='${expr('h', true)}',setsar=1[ss]`,
  `[0:v]split[a][b]`,
  `[a][ss]overlay=eval=frame:x='${expr('x')}':y='${expr('y')}':shortest=1[base]`,
  `[b]chromakey=0x00FF00:${sim}:${blend},despill=type=green[fg]`,
  `[base][fg]overlay=format=auto[out]`,
].join(';');
run('ffmpeg', ['-y', '-v', 'error', '-ss', String(t0), '-t', String(dur), '-i', clip, '-loop', '1', '-i', shot, '-filter_complex', filter,
  '-map', '[out]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', String(fps), '-c:a', 'aac', '-b:a', '192k', '-t', String(dur), out]);
const first = smooth[0], last = smooth[smooth.length - 1];
console.log(JSON.stringify({ out, frames: nFrames, missing, first: Object.fromEntries(Object.entries(first).map(([k, v]) => [k, Math.round(v)])), last: Object.fromEntries(Object.entries(last).map(([k, v]) => [k, Math.round(v)])) }));
