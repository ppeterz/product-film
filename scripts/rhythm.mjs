// Rhythm profile of an audio file: tempo (BPM) from onset-strength autocorrelation, an energy curve,
// and short "breaks" (sudden drops of 10 dB or more lasting at least 0.15 s).
// Usage: node rhythm.mjs <file> [t0] [t1]
import { execFileSync } from 'node:child_process';
const [file, a = '0', b = '9999'] = process.argv.slice(2);
if (!file) { console.log("Usage: node rhythm.mjs <file> [t0] [t1]"); process.exit(1); }
const SR = 16000, N = 1024, HOP = 160; // 10 ms hop
const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', a, '-to', b, '-i', file, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 29 });
const x = new Float32Array(buf.length / 2); for (let i = 0; i < x.length; i++) x[i] = buf.readInt16LE(i * 2) / 32768;

function fft(re, im) { // in-place radix-2
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const wr = Math.cos(ang * k), wi = Math.sin(ang * k); const ur = re[i + k], ui = im[i + k]; const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; } }
}
const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
const frames = Math.floor((x.length - N) / HOP), flux = new Float32Array(frames), rms = new Float32Array(frames);
let prev = new Float32Array(N / 2);
for (let f = 0; f < frames; f++) {
  const re = new Float32Array(N), im = new Float32Array(N); let s = 0;
  for (let i = 0; i < N; i++) { const v = x[f * HOP + i]; re[i] = v * win[i]; s += v * v; }
  rms[f] = 10 * Math.log10(s / N + 1e-10);
  fft(re, im); let fl = 0; const mag = new Float32Array(N / 2);
  for (let k = 1; k < N / 2; k++) { mag[k] = Math.log1p(1000 * Math.hypot(re[k], im[k])); const d = mag[k] - prev[k]; if (d > 0) fl += d; }
  flux[f] = fl; prev = mag;
}
// Tempo: autocorrelation of mean-removed flux over 60-200 BPM, with a mild preference for 90-160.
const mean = flux.reduce((p, c) => p + c, 0) / frames; const o = flux.map(v => v - mean);
const scores = [];
for (let bpm = 60; bpm <= 200; bpm += 0.5) { const lag = 6000 / bpm; let s = 0; for (let i = 0; i + lag < frames; i++) { const j = i + lag, j0 = Math.floor(j), fr = j - j0; s += o[i] * (o[j0] * (1 - fr) + (o[j0 + 1] || 0) * fr); } scores.push({ bpm, s: s * (bpm >= 90 && bpm <= 160 ? 1.1 : 1) }); }
scores.sort((p, q) => q.s - p.s);
// Energy curve (1 s) and onset density (onsets per second).
const thr = mean + 1.5 * Math.sqrt(o.reduce((p, c) => p + c * c, 0) / frames);
const sec = []; for (let t = 0; t * 100 < frames; t++) { const sl = rms.slice(t * 100, t * 100 + 100); const sf = flux.slice(t * 100, t * 100 + 100); let on = 0; for (let i = 1; i < sf.length - 1; i++) if (sf[i] > thr && sf[i] >= sf[i - 1] && sf[i] >= sf[i + 1]) on++; sec.push(`${t + Number(a)}s:${(sl.reduce((p, c) => p + c, 0) / sl.length).toFixed(0)}dB/${on}`); }
// Breaks: 50 ms smoothed level drops >= 10 dB below the preceding 1 s median, lasting >= 0.15 s.
const sm = rms.map((_, i) => { const s = rms.slice(Math.max(0, i - 2), i + 3); return s.reduce((p, c) => p + c, 0) / s.length; });
const breaks = []; let st = -1;
for (let i = 100; i < frames; i++) { const ref = [...sm.slice(i - 100, i)].sort((p, q) => p - q)[50]; const low = sm[i] < ref - 10; if (low && st < 0) st = i; if (!low && st >= 0) { if (i - st >= 15) breaks.push(`${(st / 100 + Number(a)).toFixed(2)}-${(i / 100 + Number(a)).toFixed(2)}`); st = -1; } }
console.log('tempo candidates:', scores.slice(0, 6).map(s => s.bpm).join(', '));
console.log('per second (level/onsets):\n' + sec.reduce((acc, s, i) => acc + s + (i % 10 === 9 ? '\n' : '  '), ''));
console.log('breaks:', breaks.join('  ') || 'none');
