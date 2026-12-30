// Estimates the time offset between an input voice clip and its converted output.
// Decodes both to 16 kHz mono via ffmpeg, band-passes to the voice range, builds 5 ms RMS envelopes,
// and finds the lag (within +/-0.4 s) that maximises their normalised cross-correlation.
// Usage: node align.mjs <input-audio> <output-audio>
import { execFileSync } from 'node:child_process';

const SR = 16000, HOP = 80; // 5 ms
if (process.argv.length < 4) { console.log("Usage: node align.mjs <input-audio> <output-audio>"); process.exit(1); }
const decode = f => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-af', 'highpass=f=250,lowpass=f=3400', '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 64 * 1024 * 1024 });
  return new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2);
};
const envelope = pcm => {
  const n = Math.floor(pcm.length / HOP), env = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < HOP; j++) { const v = pcm[i * HOP + j]; s += v * v; } env[i] = Math.sqrt(s / HOP); }
  const mean = env.reduce((a, b) => a + b, 0) / n;
  return env.map(v => v - mean);
};
const [a, b] = process.argv.slice(2).map(decode).map(envelope);
const maxLag = Math.round(0.4 * SR / HOP);
let best = { lag: 0, r: -Infinity };
for (let lag = -maxLag; lag <= maxLag; lag++) {
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { const j = i + lag; if (j < 0 || j >= b.length) continue; s += a[i] * b[j]; na += a[i] * a[i]; nb += b[j] * b[j]; }
  const r = s / Math.sqrt(na * nb || 1);
  if (r > best.r) best = { lag, r };
}
console.log(JSON.stringify({ offsetSec: +(best.lag * HOP / SR).toFixed(3), correlation: +best.r.toFixed(3) }));
