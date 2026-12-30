// Strongest onsets (energy rise in 10 ms frames) within a time window, plus the 0.5 s beat phase there.
// Usage: node onsets.mjs <file> <t0> <t1>
import { execFileSync } from 'node:child_process';
const [f, a, b] = process.argv.slice(2), SR = 16000, H = 160;
if (!f || a === undefined || b === undefined) { console.log("Usage: node onsets.mjs <file> <t0> <t1>"); process.exit(1); }
const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', a, '-to', b, '-i', f, '-af', 'highpass=f=60', '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 26 });
const x = new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2), n = Math.floor(x.length / H);
const e = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < H; j++) s += x[i * H + j] ** 2; e[i] = 10 * Math.log10(s / H + 1); }
const rise = e.map((v, i) => i < 3 ? 0 : v - Math.min(e[i - 1], e[i - 2], e[i - 3]));
const peaks = [...rise].map((v, i) => [v, i]).filter(([v, i]) => i > 2 && i < n - 1 && v >= rise[i - 1] && v >= rise[i + 1]).sort((p, q) => q[0] - p[0]).slice(0, 8).map(([v, i]) => `${(Number(a) + i * H / SR).toFixed(2)}s(+${v.toFixed(0)}dB)`);
let best = [0, -1e9]; for (let ph = 0; ph < 50; ph++) { let s = 0; for (let k = ph; k < n; k += 50) s += rise[k]; if (s > best[1]) best = [ph, s]; }
console.log(`${a}-${b}: top onsets ${peaks.join(' ')} | beat phase ${(Number(a) + best[0] * 0.01).toFixed(2)} (+k*0.5)`);
