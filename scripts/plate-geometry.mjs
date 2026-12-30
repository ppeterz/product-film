#!/usr/bin/env node
// Measures the green screen on device plates (phone-over-laptop stills) and writes a keyed PNG of each (green -> transparent).
// The screen is the largest connected green region, so green props (sticky notes, plants) are neither keyed nor measured.
// For each plate: the screen's four extreme corners and its bottom edge (bezel) line, in plate px and in frame px
// (the plate cover-fitted to the film frame, centred), plus the corners grown outward by --grow px so the mapped screen
// never leaves a green or black fringe. Paste frame.quad into the composition's homography (see references/phone-laptop-scenes.md).
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const USAGE = `Usage: node plate-geometry.mjs <plate> [<plate> ...] [--out work/plates] [--frame 1080x1920] [--grow 3]

Writes <out>/<name>-keyed.png for each plate and <out>/geometry.json:
  plate.corners {tl,tr,br,bl}, plate.bottomEdge {y0, slope, angleDeg}, greenPct
  frame.scale / frame.offset (cover fit), frame.quad [[tl],[tr],[br],[bl]] grown by --grow px, frame.bottomEdge
A plate whose green runs off the frame edges (a macro) reports corners on the edges: use frame.bottomEdge for it.`;

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); if (i < 0) return def; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const outDir = opt('--out', 'work/plates');
const [FW, FH] = opt('--frame', '1080x1920').split('x').map(Number);
const GROW = Number(opt('--grow', '3'));
if (!argv.length) { console.log(USAGE); process.exit(1); }
mkdirSync(outDir, { recursive: true });

const probe = (f) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
// Chroma green: strongly green, little red and blue (generated plates land around #33EE00 to #00FF00).
const isGreen = (r, g, b) => g > 140 && g > r * 1.6 && g > b * 1.8;
const r1 = (v) => Math.round(v * 10) / 10;

const result = {};
for (const file of argv) {
  const [w, h] = probe(file);
  if (!w) { console.error(`cannot read ${file}`); process.exit(1); }
  const px = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: w * h * 3 + 1024 }).stdout;
  // The screen is the largest 4-connected green region. Green props (sticky notes, plant leaves) are left alone:
  // they must not become holes in the keyed plate or move the corners.
  const label = new Int32Array(w * h), queue = new Int32Array(w * h);
  let screen = 0, screenSize = 0, next = 0;
  for (let s = 0; s < w * h; s++) {
    if (label[s] || !isGreen(px[s * 3], px[s * 3 + 1], px[s * 3 + 2])) continue;
    let head = 0, tail = 0;
    label[s] = ++next; queue[tail++] = s;
    while (head < tail) {
      const p = queue[head++], x = p % w;
      for (const q of [p - w, p + w, x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1]) {
        if (q < 0 || q >= w * h || label[q] || !isGreen(px[q * 3], px[q * 3 + 1], px[q * 3 + 2])) continue;
        label[q] = next; queue[tail++] = q;
      }
    }
    if (tail > screenSize) { screenSize = tail; screen = next; }
  }
  // Spill clean-up only around the screen (its bounding box grown by 6 px).
  let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
  for (let p = 0; p < w * h; p++) if (label[p] === screen) { const x = p % w, y = (p - x) / w; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
  const nearScreen = (x, y) => x >= bx0 - 6 && x <= bx1 + 6 && y >= by0 - 6 && y <= by1 + 6;
  const rgba = Buffer.alloc(w * h * 4);
  const bottom = new Array(w).fill(-1);
  let n = 0, tl, tr, br, bl;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, o = (y * w + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2];
    const green = screen > 0 && label[y * w + x] === screen;
    // Keyed plate: screen -> transparent; green spill on the pixels around it pulled back towards grey.
    rgba[o] = r; rgba[o + 1] = green ? 0 : nearScreen(x, y) ? Math.min(g, Math.max(r, b) + 20) : g; rgba[o + 2] = b; rgba[o + 3] = green ? 0 : 255;
    if (!green) continue;
    n++;
    if (!tl || x + y < tl[0] + tl[1]) tl = [x, y];
    if (!br || x + y > br[0] + br[1]) br = [x, y];
    if (!tr || x - y > tr[0] - tr[1]) tr = [x, y];
    if (!bl || y - x > bl[1] - bl[0]) bl = [x, y];
    bottom[x] = y;
  }
  if (!n) { console.error(`${file}: no green screen found`); process.exit(2); }
  const name = basename(file, extname(file));
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', join(outDir, `${name}-keyed.png`)], { input: rgba });

  // Bezel: least-squares line through the lowest green pixel of each column.
  const cols = bottom.map((y, x) => [x, y]).filter(([, y]) => y >= 0);
  const mx = cols.reduce((s, c) => s + c[0], 0) / cols.length, my = cols.reduce((s, c) => s + c[1], 0) / cols.length;
  const slope = cols.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / cols.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  const y0 = my - slope * mx;

  // Cover-fit into the frame, centred.
  const k = Math.max(FW / w, FH / h), ox = (FW - w * k) / 2, oy = (FH - h * k) / 2;
  const toF = ([x, y]) => [r1(x * k + ox), r1(y * k + oy)];
  const grow = ([x, y], dx, dy) => [r1(x + dx * GROW), r1(y + dy * GROW)];
  const quad = [grow(toF(tl), -1, -1), grow(toF(tr), 1, -1), grow(toF(br), 1, 1), grow(toF(bl), -1, 1)];
  result[name] = {
    file, w, h, greenPct: r1((100 * n) / (w * h)), keyed: join(outDir, `${name}-keyed.png`).replace(/\\/g, '/'),
    plate: { corners: { tl, tr, br, bl }, bottomEdge: { y0: r1(y0), slope: +slope.toFixed(5), angleDeg: +((Math.atan(slope) * 180) / Math.PI).toFixed(2) } },
    frame: { size: [FW, FH], scale: +k.toFixed(5), offset: [r1(ox), r1(oy)], quad,
      bottomEdge: { y0: r1(y0 * k + oy - slope * ox), slope: +slope.toFixed(5) }, plateCss: { left: r1(ox), top: r1(oy), width: r1(w * k), height: r1(h * k) } },
  };
}
writeFileSync(join(outDir, 'geometry.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
