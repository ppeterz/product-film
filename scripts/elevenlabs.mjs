#!/usr/bin/env node
// ElevenLabs helper for /product-film. Reads the key from ELEVENLABS_API_KEY and never prints it.
// Node 20+ (fetch, FormData, fs.openAsBlob); ffmpeg for audio conversion.
// Endpoint paths follow the ElevenLabs API reference; if one returns 404, check
// https://elevenlabs.io/docs/api-reference and update the path here.
import { spawnSync } from 'node:child_process';
import { openAsBlob, writeFileSync, readFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, dirname, resolve } from 'node:path';

const USAGE = `Usage: node elevenlabs.mjs <command> ...

  check                                         key present? plan and remaining credits
  transcribe <media> <out.json> [--speakers N] [--model scribe_v2]
                                                speaker-labelled word timings; also writes <out>.raw.json
  isolate <audio> <out>                         strip music and noise, keep the voice
  design "<description>" <outDir> --name C1 --text "<100-1000 chars>"
                                                design a voice: writes <name>-design-N.mp3 + <name>-design.json
  save-voice <generated_voice_id> "<name>" "<description>"
                                                keep a designed preview; prints voice_id
  search "<keywords>" [--gender g] [--age a] [--accent a] [--free] [--mine]
                                                find library voices (--free: only voices free-plan users may use;
                                                --mine: your own voices)
  add-shared <public_owner_id> <voice_id> "<name>"
                                                add a library voice to your account; prints voice_id
  tts <voice_id> "<text>|@file.txt" <out> [--model eleven_multilingual_v2]
  sts <voice_id> <in-audio> <out> [--denoise] [--model eleven_multilingual_sts_v2]
                                                re-voice a performance, keeping its timing
  music "<prompt>" <seconds> <out>              original instrumental track (3-600s)
  sfx "<prompt>" <seconds> <out>                sound effect or ambience (0.5-30s)

Audio outputs are mp3; give an out path ending in .wav to get WAV (converted with ffmpeg).`;

const API = 'https://api.elevenlabs.io';
const KEY = process.env.ELEVENLABS_API_KEY;
const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const pos = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) { const k = rest[i].slice(2); const v = rest[i + 1]; if (v === undefined || v.startsWith('--')) flags[k] = true; else { flags[k] = v; i++; } }
  else pos.push(rest[i]);
}
const die = msg => { console.error(msg); process.exit(1); };
if (!cmd || cmd === 'help' || cmd === '--help') { console.log(USAGE); process.exit(cmd ? 0 : 1); }
if (!KEY) die(`ELEVENLABS_API_KEY is not set.
Create a key at elevenlabs.io (Developers -> API keys) and set it yourself, then restart the app or terminal:
  PowerShell:  [Environment]::SetEnvironmentVariable("ELEVENLABS_API_KEY", "<your key>", "User")
  macOS/Linux: add  export ELEVENLABS_API_KEY="<your key>"  to your shell profile
Never paste the key into chat.`);
if (/[<>"'\s]/.test(KEY)) die(`ELEVENLABS_API_KEY contains < > quotes or spaces, so ElevenLabs will reject it.
Set it again with only the key itself (it starts with sk_), then restart the app or terminal.`);

const PERMISSIONS = `This skill needs a key with these permissions (ElevenLabs -> Developers -> API keys -> edit the key),
or a key with no restrictions:
  User: Read · Text to Speech · Speech to Speech · Speech to Text · Audio Isolation ·
  Sound Effects · Music · Voices: Read and Write (includes voice design and the voice library)`;

async function call(path, { method = 'GET', json, form, query } = {}) {
  const url = new URL(path, API);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== false) url.searchParams.set(k, String(v));
  const headers = { 'xi-api-key': KEY };
  let body;
  if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
  else if (form) body = form;
  const res = await fetch(url, { method, headers, body });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 800);
    const hint = text.includes('missing_permissions') ? `\n\n${PERMISSIONS}` : '';
    const err = new Error(`${method} ${url.pathname} -> ${res.status} ${res.statusText}: ${text}${hint}`);
    err.status = res.status;
    throw err;
  }
  return res;
}
// Try the current endpoint; fall back to an older one on 404/405.
async function callWithFallback(paths, opts) {
  for (const [i, p] of paths.entries()) {
    try { return await call(p, opts); } catch (e) { if (i === paths.length - 1 || ![404, 405].includes(e.status)) throw e; }
  }
}
function ffmpeg(argv) {
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...argv], { encoding: 'utf8' });
  if (r.error || r.status !== 0) die(`ffmpeg failed: ${r.error?.message ?? r.stderr}`);
}
async function writeAudio(res, out) {
  mkdirSync(dirname(resolve(out)), { recursive: true });
  const buf = Buffer.from(await res.arrayBuffer());
  if (out.toLowerCase().endsWith('.mp3')) { writeFileSync(out, buf); }
  else {
    const tmp = mkdtempSync(join(tmpdir(), 'pf-el-'));
    const mp3 = join(tmp, 'a.mp3');
    writeFileSync(mp3, buf);
    ffmpeg(['-i', mp3, out]);
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`wrote ${out}`);
}
const fileBlob = async p => { if (!existsSync(p)) die(`Not found: ${p}`); return openAsBlob(p); };
const VIDEO = ['.mp4', '.mov', '.webm', '.mkv', '.m4v'];

const commands = {
  async check() {
    const sub = await (await call('/v1/user/subscription')).json();
    const used = sub.character_count, limit = sub.character_limit;
    const reset = sub.next_character_count_reset_unix ? new Date(sub.next_character_count_reset_unix * 1000).toISOString().slice(0, 10) : '?';
    console.log(`Key OK. Plan: ${sub.tier} · Credits used ${used} of ${limit} · Remaining ${limit - used} · Resets ${reset}`);
  },

  async transcribe([media, out]) {
    if (!media || !out) die(USAGE);
    let input = media, tmp;
    if (VIDEO.includes(extname(media).toLowerCase())) {
      tmp = mkdtempSync(join(tmpdir(), 'pf-el-'));
      input = join(tmp, 'audio.mp3');
      ffmpeg(['-i', media, '-vn', '-ac', '1', '-ar', '44100', '-b:a', '128k', input]);
    }
    const form = new FormData();
    form.append('model_id', flags.model ?? 'scribe_v2');
    form.append('file', await fileBlob(input), basename(input));
    form.append('diarize', 'true');
    form.append('timestamps_granularity', 'word');
    form.append('tag_audio_events', 'true');
    if (flags.speakers) form.append('num_speakers', String(flags.speakers));
    const data = await (await call('/v1/speech-to-text', { method: 'POST', form })).json();
    if (tmp) rmSync(tmp, { recursive: true, force: true });
    writeFileSync(out.replace(/\.json$/i, '') + '.raw.json', JSON.stringify(data, null, 2));
    const words = (data.words ?? []).filter(w => w.type === 'word')
      .map(w => ({ text: w.text, start: w.start, end: w.end, speaker: w.speaker_id ?? 'S1' }));
    writeFileSync(out, JSON.stringify(words, null, 2));
    const lines = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last && last.speaker === w.speaker && w.start - last.end < 0.8) { last.text += ' ' + w.text; last.end = w.end; }
      else lines.push({ ...w });
    }
    console.log(`Language: ${data.language_code} · Speakers: ${[...new Set(words.map(w => w.speaker))].join(', ')} · Words: ${words.length}`);
    for (const l of lines) console.log(`[${l.start.toFixed(2)}-${l.end.toFixed(2)}] ${l.speaker}: ${l.text}`);
    console.log(`wrote ${out}`);
  },

  async isolate([audio, out]) {
    if (!audio || !out) die(USAGE);
    const form = new FormData();
    form.append('audio', await fileBlob(audio), basename(audio));
    await writeAudio(await call('/v1/audio-isolation', { method: 'POST', form }), out);
  },

  async design([description, outDir]) {
    const name = flags.name, text = flags.text;
    if (!description || !outDir || !name) die(USAGE);
    if (!text || text.length < 100 || text.length > 1000) die(`--text must be 100-1000 characters (got ${text?.length ?? 0}). Use the character's own lines, padded with an in-character sentence if short.`);
    const res = await callWithFallback(['/v1/text-to-voice/design', '/v1/text-to-voice/create-previews'],
      { method: 'POST', json: { voice_description: description, text } });
    const data = await res.json();
    mkdirSync(outDir, { recursive: true });
    const previews = (data.previews ?? []).map((p, i) => {
      const ext = (p.media_type ?? 'audio/mpeg').includes('mpeg') ? 'mp3' : 'wav';
      const file = join(outDir, `${name}-design-${i + 1}.${ext}`);
      writeFileSync(file, Buffer.from(p.audio_base_64, 'base64'));
      console.log(`wrote ${file}  generated_voice_id=${p.generated_voice_id}`);
      return { file, generated_voice_id: p.generated_voice_id, duration_secs: p.duration_secs };
    });
    writeFileSync(join(outDir, `${name}-design.json`), JSON.stringify({ description, text, previews }, null, 2));
  },

  async 'save-voice'([generatedId, name, description]) {
    if (!generatedId || !name || !description) die(USAGE);
    const res = await callWithFallback(['/v1/text-to-voice', '/v1/text-to-voice/create-voice-from-preview'],
      { method: 'POST', json: { voice_name: name, voice_description: description, generated_voice_id: generatedId } });
    const data = await res.json();
    console.log(`voice_id=${data.voice_id}  name="${data.name ?? name}"`);
  },

  async search([keywords = '']) {
    if (flags.mine) {
      const data = await (await call('/v2/voices', { query: { search: keywords, page_size: 20 } })).json();
      for (const v of data.voices ?? []) console.log(`${v.voice_id}  ${v.name}  [${v.category ?? ''}]  ${Object.values(v.labels ?? {}).join(', ')}`);
      return;
    }
    // --free keeps only voices free-plan users may use ON THE WEBSITE. Through the API, free accounts cannot use
    // library voices at all (402 "paid_plan_required"); they need Creator, or $5 of pay-as-you-go credits.
    const data = await (await call('/v1/shared-voices', { query: { search: keywords, gender: flags.gender, age: flags.age, accent: flags.accent, language: flags.language, page_size: flags.free ? 100 : 12 } })).json();
    const voices = (data.voices ?? []).filter(v => !flags.free || v.free_users_allowed === true).slice(0, 12);
    for (const v of voices) {
      console.log(`${v.voice_id}  owner=${v.public_owner_id}  ${v.name}  [${[v.gender, v.age, v.accent, v.use_case].filter(Boolean).join(', ')}]${v.free_users_allowed ? '  free-ok(website)' : ''}`);
      if (v.description) console.log(`    ${v.description.replace(/\s+/g, ' ').slice(0, 160)}`);
    }
    if (!voices.length) console.log(flags.free ? 'No free-plan voices found. Try fewer keywords or drop a filter.' : 'No voices found. Try fewer keywords or drop a filter.');
  },

  async 'add-shared'([ownerId, voiceId, name]) {
    if (!ownerId || !voiceId || !name) die(USAGE);
    const data = await (await call(`/v1/voices/add/${ownerId}/${voiceId}`, { method: 'POST', json: { new_name: name } })).json();
    console.log(`voice_id=${data.voice_id}  name="${name}"`);
  },

  async tts([voiceId, textArg, out]) {
    if (!voiceId || !textArg || !out) die(USAGE);
    const text = textArg.startsWith('@') ? readFileSync(textArg.slice(1), 'utf8').trim() : textArg;
    const res = await call(`/v1/text-to-speech/${voiceId}`, { method: 'POST', query: { output_format: 'mp3_44100_128' },
      json: { text, model_id: flags.model ?? 'eleven_multilingual_v2' } });
    await writeAudio(res, out);
  },

  async sts([voiceId, input, out]) {
    if (!voiceId || !input || !out) die(USAGE);
    const form = new FormData();
    form.append('audio', await fileBlob(input), basename(input));
    form.append('model_id', flags.model ?? 'eleven_multilingual_sts_v2');
    form.append('remove_background_noise', flags.denoise ? 'true' : 'false');
    // mp3_44100_128 works on every plan; 192 kbps needs Creator or above.
    await writeAudio(await call(`/v1/speech-to-speech/${voiceId}`, { method: 'POST', query: { output_format: 'mp3_44100_128' }, form }), out);
  },

  async music([prompt, seconds, out]) {
    if (!prompt || !seconds || !out) die(USAGE);
    let ms = Math.round(Number(seconds) * 1000);
    if (ms < 3000) { console.error('Music must be at least 3s; generating 3s.'); ms = 3000; }
    if (ms > 600000) die('Music is limited to 600s.');
    const body = { prompt, music_length_ms: ms, force_instrumental: true };
    let res;
    try { res = await call('/v1/music', { method: 'POST', query: { output_format: 'mp3_44100_128' }, json: body }); }
    catch (e) {
      if (![400, 422].includes(e.status)) throw e;
      delete body.force_instrumental;
      body.prompt = `${prompt}. Instrumental only, no vocals.`;
      res = await call('/v1/music', { method: 'POST', query: { output_format: 'mp3_44100_128' }, json: body });
    }
    await writeAudio(res, out);
  },

  async sfx([prompt, seconds, out]) {
    if (!prompt || !seconds || !out) die(USAGE);
    const d = Math.min(30, Math.max(0.5, Number(seconds)));
    await writeAudio(await call('/v1/sound-generation', { method: 'POST', json: { text: prompt, duration_seconds: d } }), out);
  },
};

if (!commands[cmd]) die(`Unknown command "${cmd}".\n\n${USAGE}`);
try { await commands[cmd](pos); }
catch (e) { die(e.message); }
