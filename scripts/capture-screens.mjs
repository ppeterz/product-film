#!/usr/bin/env node
// Capture real product screenshots with headless Chrome over the DevTools protocol.
// No npm dependencies: Node 22+ (built-in WebSocket) and a Chrome or Edge install.
// Uses a throwaway profile, so the user's own browser and sessions are untouched.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const USAGE = `Usage: node capture-screens.mjs <shots.json> <outDir> [--chrome <path>]

shots.json:
{
  "viewport": { "width": 1440, "height": 900, "scale": 2, "mobile": false },
  "shots": [
    { "id": "P1", "url": "http://localhost:3000/", "settle": 600,
      "viewport": { ... optional per-shot override ... },
      "steps": [ { "click": "css" }, { "type": { "selector": "css", "text": "..." } }, { "press": "Enter" },
                 { "wait": 500 }, { "waitFor": "css" }, { "scroll": 600 }, { "hide": ["css", ...] }, { "eval": "js" } ] }
  ]
}
Writes <outDir>/<id>.png for each shot.`;

const args = process.argv.slice(2);
if (args.length < 2) { console.log(USAGE); process.exit(1); }
const chromeArg = args.includes('--chrome') ? args[args.indexOf('--chrome') + 1] : null;
const spec = JSON.parse(readFileSync(resolve(args[0]), 'utf8'));
const outDir = resolve(args[1]);
mkdirSync(outDir, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

function findChrome() {
  const env = process.env;
  const candidates = [chromeArg, env.CHROME_PATH,
    ...(process.platform === 'win32' ? [
      `${env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
      `${env['ProgramFiles(x86)']}\\Google\\Chrome\\Application\\chrome.exe`,
      `${env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
      `${env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
      `${env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
    ] : process.platform === 'darwin' ? [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ] : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'])];
  for (const c of candidates) if (c && existsSync(c)) return c;
  // Fall back to the Chrome HyperFrames pins for rendering.
  const r = spawnSync('npx', ['--no-install', 'hyperframes', 'browser', 'path'], { encoding: 'utf8', shell: process.platform === 'win32', timeout: 60000 });
  const p = r.stdout?.trim().split(/\r?\n/).pop();
  if (p && existsSync(p)) return p;
  return null;
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = new Set();
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id); this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if (msg.method) for (const l of this.listeners) l(msg);
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  once(method, sessionId, timeout) {
    return new Promise(res => {
      const l = m => { if (m.method === method && (!sessionId || m.sessionId === sessionId)) { done(); res(m.params); } };
      const t = setTimeout(() => { done(); res(null); }, timeout);
      const done = () => { clearTimeout(t); this.listeners.delete(l); };
      this.listeners.add(l);
    });
  }
}

const chrome = findChrome();
if (!chrome) { console.error('No Chrome or Edge found. Pass --chrome <path> or set CHROME_PATH.'); process.exit(1); }
const profile = mkdtempSync(join(tmpdir(), 'pf-capture-'));
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
  '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });

let failures = 0;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error('Chrome did not start (no DevToolsActivePort).');
  await sleep(100);
  const [port, path] = readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  const cdp = new CDP(ws);
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId);
  await s('Page.enable'); await s('Runtime.enable');

  const evaluate = async expression => {
    const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const q = sel => JSON.stringify(sel);
  const KEYS = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39 };

  const steps = {
    async click(sel) {
      const box = await evaluate(`(() => { const el = document.querySelector(${q(sel)}); if (!el) throw new Error('click: not found ' + ${q(sel)});
        el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
        await s('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
    },
    async type({ selector, text }) {
      await evaluate(`(() => { const el = document.querySelector(${q(selector)}); if (!el) throw new Error('type: not found ' + ${q(selector)}); el.focus(); })()`);
      await s('Input.insertText', { text });
    },
    async press(key) {
      const code = KEYS[key] ?? key.toUpperCase().charCodeAt(0);
      const text = key === 'Enter' ? '\r' : undefined;
      await s('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, text });
      await s('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code });
    },
    async wait(ms) { await sleep(ms); },
    async waitFor(sel) {
      for (let i = 0; i < 100; i++) { if (await evaluate(`!!document.querySelector(${q(sel)})`)) return; await sleep(100); }
      throw new Error(`waitFor: ${sel} did not appear within 10s`);
    },
    async scroll(px) { await evaluate(`window.scrollBy(0, ${Number(px)})`); },
    async hide(sels) { await evaluate(`${JSON.stringify([].concat(sels))}.forEach(sel => document.querySelectorAll(sel).forEach(el => el.style.setProperty('visibility', 'hidden', 'important')))`); },
    async eval(code) { await evaluate(code); },
  };

  for (const shot of spec.shots ?? []) {
    try {
      const vp = { width: 1440, height: 900, scale: 2, mobile: false, ...spec.viewport, ...shot.viewport };
      await s('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: vp.scale, mobile: !!vp.mobile });
      await s('Emulation.setTouchEmulationEnabled', { enabled: !!vp.mobile });
      const loaded = cdp.once('Page.loadEventFired', sessionId, 30000);
      const nav = await s('Page.navigate', { url: shot.url });
      if (nav.errorText) throw new Error(`navigate: ${nav.errorText}`);
      await loaded;
      await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
      await sleep(shot.settle ?? 600);
      for (const step of shot.steps ?? []) {
        const [name, value] = Object.entries(step)[0];
        if (!steps[name]) throw new Error(`unknown step "${name}"`);
        await steps[name](value);
      }
      await sleep(300);
      const { data } = await s('Page.captureScreenshot', { format: 'png', fromSurface: true });
      const file = join(outDir, `${shot.id}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`ok   ${shot.id}  ${vp.width}x${vp.height}@${vp.scale}x  ${file}`);
    } catch (e) {
      failures++;
      console.error(`FAIL ${shot.id}  ${e.message}`);
    }
  }
  await cdp.send('Browser.close').catch(() => {});
  ws.close();
} catch (e) {
  failures++;
  console.error(e.message);
} finally {
  proc.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may still hold the profile briefly */ }
}
process.exit(failures ? 1 : 0);
