#!/usr/bin/env node
// Pastes a region of the ORIGINAL image back over an EDITED version of it, with a soft edge.
// Use when an image editor was asked to change one object but redrew the whole frame and garbled text elsewhere
// (a classroom-rules board, a poster): the original is scaled to the edit's size, the best alignment is searched
// within +-search px over the region, and the region is feathered in. Writes <out> and prints the offset and PSNR.
import { spawnSync } from 'node:child_process';

const USAGE = `Usage: node patch-region.mjs <original> <edited> <x,y,w,h> <out> [--search 4] [--feather 8]

  x,y,w,h    the region in the EDITED image's pixels (include a margin of plain surroundings)
  --search   alignment search radius in px (default 4)
  --feather  soft-edge width in px (default 8)
Check the result by eye: a PSNR in the high 20s over the region means the frames line up and only the bad detail differs.`;

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); if (i < 0) return def; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const SEARCH = Number(opt('--search', '4')), FEATHER = Number(opt('--feather', '8'));
if (argv.length < 4) { console.log(USAGE); process.exit(1); }
const [origFile, editFile, region, outFile] = argv;
const [rx, ry, rw, rh] = region.split(',').map(Number);

const probe = (f) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
const raw = (f, w, h) => spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `scale=${w}:${h}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: w * h * 3 + 1024 }).stdout;
const [W, H] = probe(editFile);
if (!W || rx < 0 || ry < 0 || rx + rw > W || ry + rh > H) { console.error(`region ${region} is outside the edited image (${W}x${H})`); process.exit(1); }
const ed = raw(editFile, W, H), og = raw(origFile, W, H); // the original scaled to the edit's size

// Best offset (dx, dy): original pixel (x+dx, y+dy) lines up with edited pixel (x, y) over the region.
let best = { dx: 0, dy: 0, mse: Infinity };
for (let dy = -SEARCH; dy <= SEARCH; dy++) for (let dx = -SEARCH; dx <= SEARCH; dx++) {
  let se = 0, n = 0;
  for (let y = ry; y < ry + rh; y += 2) for (let x = rx; x < rx + rw; x += 2) {
    const ox = x + dx, oy = y + dy;
    if (ox < 0 || oy < 0 || ox >= W || oy >= H) continue;
    const a = (y * W + x) * 3, b = (oy * W + ox) * 3;
    for (let c = 0; c < 3; c++) { const d = ed[a + c] - og[b + c]; se += d * d; }
    n += 3;
  }
  const mse = se / n;
  if (mse < best.mse) best = { dx, dy, mse };
}
const psnr = 10 * Math.log10((255 * 255) / best.mse);

// Feathered paste.
const out = Buffer.from(ed);
for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
  const ox = x + best.dx, oy = y + best.dy;
  if (ox < 0 || oy < 0 || ox >= W || oy >= H) continue;
  const edge = Math.min(x - rx, rx + rw - 1 - x, y - ry, ry + rh - 1 - y);
  const a = Math.min(1, edge / Math.max(1, FEATHER));
  const p = (y * W + x) * 3, q = (oy * W + ox) * 3;
  for (let c = 0; c < 3; c++) out[p + c] = Math.round(ed[p + c] * (1 - a) + og[q + c] * a);
}
const enc = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-q:v', '1', outFile], { input: out });
if (enc.status) process.exit(enc.status);
console.log(JSON.stringify({ out: outFile, size: [W, H], region: [rx, ry, rw, rh], offset: [best.dx, best.dy], psnrDb: +psnr.toFixed(1), feather: FEATHER }));
