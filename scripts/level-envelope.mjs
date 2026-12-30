// Prints a coarse loudness envelope (dBFS per window) of an audio file between two times.
// Usage: node level-envelope.mjs <file> <t0> <t1> [window_s=0.1] [highpass=150]
import { execFileSync } from 'node:child_process';
const [f, a, b, w = '0.1', hp = '150'] = process.argv.slice(2);
if (!f || a === undefined || b === undefined) { console.log("Usage: node level-envelope.mjs <file> <t0> <t1> [window_s=0.1] [highpass=150]"); process.exit(1); }
const SR = 16000, buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', a, '-to', b, '-i', f, '-af', `highpass=f=${hp},lowpass=f=4000`, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
const pcm = new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2), n = Math.round(Number(w) * SR);
const rows = [];
for (let i = 0; i + n <= pcm.length; i += n) { let s = 0; for (let j = 0; j < n; j++) s += pcm[i + j] ** 2; const db = 20 * Math.log10(Math.sqrt(s / n) / 32768 + 1e-9); rows.push(`${(Number(a) + i / SR).toFixed(2)} ${db.toFixed(0).padStart(4)} ${'#'.repeat(Math.max(0, Math.round((db + 60) / 2)))}`); }
console.log(rows.join('\n'));
