#!/usr/bin/env node
// Compare the IDs planned in PRODUCTION.md with the files that have arrived.
// Exit 0 when complete, 2 when something is missing or wrong. Needs ffprobe for size checks.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const USAGE = `Usage: node check-assets.mjs <filmDir> [--stage images|clips]

images  location prompts  (#### L1 ..., #### L1-sheet ...) -> images/locations/L1.(png|jpg|jpeg|webp), L1-sheet.*
        character prompts (#### C1 ...) -> images/characters/C1.(png|jpg|jpeg|webp)
        scene prompts     (#### S01 ...) -> images/scenes/S01.(png|jpg|jpeg|webp), checked against the film aspect
clips   shot direction    (#### S01 ...) -> the take marked SELECTED in the Takes table, downloaded as clips/<take>.mp4
        (e.g. clips/S01-t5.mp4); falls back to clips/selected/S01.mp4 for older films`;

const args = process.argv.slice(2);
if (!args[0]) { console.log(USAGE); process.exit(1); }
const dir = args[0];
const stage = args.includes('--stage') ? args[args.indexOf('--stage') + 1] : 'images';
const prodPath = join(dir, 'PRODUCTION.md');
if (!existsSync(prodPath)) { console.error(`No PRODUCTION.md in ${dir}`); process.exit(1); }
const md = readFileSync(prodPath, 'utf8');

// Collect IDs by the section they are declared in.
const ids = { characters: [], scenes: [], shots: [], locations: [] };
let h2 = '', h3 = '';
for (const line of md.split(/\r?\n/)) {
  if (/^##\s/.test(line) && !/^###/.test(line)) { h2 = line.slice(3).trim().toLowerCase(); h3 = ''; continue; }
  if (/^###\s/.test(line) && !/^####/.test(line)) { h3 = line.slice(4).trim().toLowerCase(); continue; }
  const loc = line.match(/^####\s+(L\d+(?:-sheet)?)(?=[\s-]|$)/i);
  if (loc && h2 === 'prompts' && h3.startsWith('location')) { ids.locations.push(loc[1].toUpperCase().replace('-SHEET', '-sheet')); continue; }
  const m = line.match(/^####\s+([CS]\d+)\b/i);
  if (!m) continue;
  const id = m[1].toUpperCase();
  if (h2 === 'prompts' && h3.startsWith('character') && id.startsWith('C')) ids.characters.push(id);
  else if (h2 === 'prompts' && h3.startsWith('scene') && id.startsWith('S')) ids.scenes.push(id);
  else if (h2.startsWith('shot direction') && id.startsWith('S')) ids.shots.push(id);
}
const norm = id => id[0].toUpperCase() + String(Number(id.slice(1)));   // S01 == S1
const aspectLine = md.match(/Aspect:\s*([\d.]+)\s*:\s*([\d.]+)/);
const targetAspect = aspectLine ? Number(aspectLine[1]) / Number(aspectLine[2]) : null;

function filesIn(sub, exts) {
  const p = join(dir, sub);
  if (!existsSync(p)) return [];
  return readdirSync(p).filter(f => exts.some(e => f.toLowerCase().endsWith(e)));
}
function size(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const [w, h] = (r.stdout || '').trim().split(',').map(Number);
  return w && h ? { w, h } : null;
}

let problems = 0;
function check(label, expected, sub, exts, { aspect = false } = {}) {
  const files = filesIn(sub, exts);
  const byId = new Map();
  const unexpected = [];
  for (const f of files) {
    const m = f.match(/^([CS]\d+)(?=[-_ .])/i);
    const key = m && norm(m[1]);
    if (!key || !expected.some(e => norm(e) === key)) { unexpected.push(f); continue; }
    const primary = f.slice(m[1].length).startsWith('.');
    if (!byId.has(key)) byId.set(key, { primary: null, extras: [] });
    primary ? (byId.get(key).primary = f) : byId.get(key).extras.push(f);
  }
  console.log(`\n${label} (${sub}/): ${expected.length} expected`);
  if (!expected.length) { console.log('  none planned in PRODUCTION.md'); return; }
  for (const id of expected) {
    const got = byId.get(norm(id));
    if (!got?.primary) { problems++; console.log(`  MISSING  ${id}${got?.extras.length ? `  (found ${got.extras.join(', ')}, but no ${id}.<ext>)` : ''}`); continue; }
    let note = got.extras.length ? `  + ${got.extras.join(', ')}` : '';
    let status = 'ok      ';
    if (aspect && targetAspect) {
      const s = size(join(dir, sub, got.primary));
      if (s && Math.abs(s.w / s.h - targetAspect) / targetAspect > 0.03) { problems++; status = 'WRONG   '; note += `  aspect ${s.w}x${s.h}, expected ${aspectLine[1]}:${aspectLine[2]}`; }
      else if (s) note += `  ${s.w}x${s.h}`;
    }
    console.log(`  ${status} ${id}  ${got.primary}${note}`);
  }
  for (const f of unexpected) console.log(`  ?        ${f}  (not a planned ID)`);
}

const IMG = ['.png', '.jpg', '.jpeg', '.webp'];
// Locations: the file's base name equals the ID, case-insensitive (L1.jpg, L1-sheet.png).
function checkLocations() {
  const files = filesIn('images/locations', IMG);
  const base = f => f.replace(/\.[^.]+$/, '').toLowerCase();
  console.log(`\nLocations (images/locations/): ${ids.locations.length} expected`);
  if (!ids.locations.length) { console.log('  none planned in PRODUCTION.md (### Location prompts)'); return; }
  for (const id of ids.locations) {
    const f = files.find(x => base(x) === id.toLowerCase());
    if (!f) { problems++; console.log(`  MISSING  ${id}`); continue; }
    const s = size(join(dir, 'images/locations', f));
    console.log(`  ok       ${id}  ${f}${s ? `  ${s.w}x${s.h}` : ''}`);
  }
  for (const f of files) if (!ids.locations.some(id => base(f) === id.toLowerCase())) console.log(`  ?        ${f}  (not a planned ID)`);
}
if (stage === 'images') {
  checkLocations();
  check('Characters', ids.characters, 'images/characters', IMG);
  check('Scenes', ids.scenes, 'images/scenes', IMG, { aspect: true });
} else if (stage === 'clips') {
  // Selected take per shot from the Takes table: the first SNN-tN in a row that says SELECTED.
  const selected = new Map();
  for (const line of md.split(/\r?\n/)) {
    if (!/^\|/.test(line) || !/SELECTED/i.test(line)) continue;
    const t = line.match(/\b(S\d+)-t(\d+)\b/i);
    if (t) selected.set(norm(t[1].toUpperCase()), `${t[1].toUpperCase()}-t${t[2]}`);
  }
  const unique = [...new Set(ids.shots.map(norm))];
  console.log(`\nSelected takes (clips/): ${unique.length} shots in Shot direction`);
  for (const key of unique) {
    const id = ids.shots.find(s => norm(s) === key);
    const take = selected.get(key);
    const candidates = take ? ['.mp4', '.mov', '.webm'].map(e => join('clips', take + e)) : [];
    candidates.push(...['.mp4', '.mov', '.webm'].map(e => join('clips', 'selected', id + e)));
    let found = candidates.find(p => existsSync(join(dir, p))), note = '';
    if (!found && !take) {
      // No SELECTED mark: accept the shot's only downloaded take, and say so.
      const takes = filesIn('clips', ['.mp4', '.mov', '.webm']).filter(f => { const m = f.match(/^(S\d+)-t\d+\./i); return m && norm(m[1].toUpperCase()) === key; });
      if (takes.length === 1) { found = join('clips', takes[0]); note = '  (only take in clips/; mark it SELECTED in the Takes table)'; }
      else if (takes.length > 1) note = `  (${takes.length} takes in clips/: ${takes.join(', ')}; mark one SELECTED)`;
    }
    if (!found) { problems++; console.log(`  MISSING  ${id}  ${take ? `${take} not downloaded to clips/` : 'no take marked SELECTED in the Takes table'}${note}`); continue; }
    const s = size(join(dir, found));
    console.log(`  ok       ${id}  ${found.replace(/\\/g, '/')}${s ? `  ${s.w}x${s.h}` : ''}${note}`);
  }
} else { console.log(USAGE); process.exit(1); }

console.log(problems ? `\n${problems} problem(s). Not ready.` : '\nAll present. Ready.');
process.exit(problems ? 2 : 0);
