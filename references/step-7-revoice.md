# Stage 7: Re-voice the dialogue

Goal: every spoken line uses its character's locked ElevenLabs voice, with the timing unchanged so Veo's lip movement still matches.

How it works: ElevenLabs **speech-to-speech** keeps the timing, rhythm and emotion of the input performance and swaps the voice. Veo's own delivery is the performance; the locked voice ID is the actor's voice.

## For each selected clip with dialogue

### 1. Extract and isolate the speech

```bash
ffmpeg -y -i clips/selected/S03.mp4 -vn -ac 1 -ar 44100 work/S03-orig.wav
node <skill-dir>/scripts/elevenlabs.mjs isolate work/S03-orig.wav work/S03-voice.mp3
```

Isolation strips Veo's ambience and any stray music so the conversion hears only the voice.

### 2a. One speaker in the clip

```bash
node <skill-dir>/scripts/elevenlabs.mjs sts <C1 voice_id> work/S03-voice.mp3 audio/dialogue/S03.mp3
```

### 2b. Two or more speakers in the clip

Get word timings with speakers (`elevenlabs.mjs transcribe work/S03-voice.mp3 work/S03-words.json`). For each speaker, make a copy where every other speaker's words are silenced, convert that copy with the speaker's voice, then mix the converted copies. Silence stays silence, so each line keeps its place:

```bash
# C1 track: mute C2's spans (from the transcript)
ffmpeg -y -i work/S03-voice.mp3 -af "volume=0:enable='between(t,2.10,3.85)+between(t,5.0,6.2)'" work/S03-C1-in.wav
node <skill-dir>/scripts/elevenlabs.mjs sts <C1 voice_id> work/S03-C1-in.wav work/S03-C1.mp3
# ...same for C2 with C1's spans muted...
ffmpeg -y -i work/S03-C1.mp3 -i work/S03-C2.mp3 -filter_complex "amix=inputs=2:normalize=0" audio/dialogue/S03.wav
```

Pad each muted span by about 0.05s on both sides so breaths and word edges are not clipped from the wrong speaker.

### 3. Verify

- **Duration:** `ffprobe` the result. It should be within about 0.05s of `S03-orig.wav`. If it drifted, use the original timing: reconvert or align it in the edit.
- **Words:** transcribe the result and compare with the script line.
- **Sound:** spot-check that the voice matches the audition. Send one or two converted lines to the user the first time a character is re-voiced.

If a converted line sounds wrong (artefacts, wrong emotion), try `--denoise`, or as a last resort generate the line with `tts` and align it in the edit, noting that lip sync may drift for that line.

## Website route (free plan: the API refuses library voices)

Learned 2026-10-18 on the first run:
- Page: `elevenlabs.io/app/speech-synthesis/speech-to-speech` ("Voice Changer"; the old `/app/voice-changer` URL is gone). Cost 1,000 credits per minute of input, billed to the fraction of a second (4.5 s = 75 credits); the balance shows under the Generate button.
- Convert only the windows the edit will use, with handles; a multi-speaker window is converted once per speaker and the edit takes each speaker's spans from their own conversion.
- Settings: model **Eleven Multilingual v2** for accented voices, **Remove Background Noise on** (strips ambience and footsteps), MP3 44.1 kHz. A voice change loads that voice's own saved stability/style; keep them unless a line sounds wrong.
- Voice picker: search by name, then find the exact row by its button label (`Select <name>`), hover the row and click its **Use** button (it only appears on hover). Several voices share first names: match the full name.
- Upload without a file picker: the page's hidden `input[type=file]` accepts a File built in the page (DataTransfer + dispatch `change`). The page's CSP blocks fetching from localhost, so embed the bytes in the script: make a small Opus copy first (`-c:a libopus -b:a 40k`, ~5 KB/s) to keep the script short. Remove the previous upload (trash icon) before the next.
- Large inputs: split the base64 into 9,000-character lines (`base64 -w 9000`), append one line per script call, then compare a SHA-256 of the decoded bytes in the page (`crypto.subtle.digest`) with `sha256sum` of the local file before uploading. After the trash icon removes an upload, the file input re-renders: poll for `input[type=file]` (up to ~6 s) before injecting.
- Download: the result row's download icon opens a two-item menu; choose **Download**. Files land in the user's Downloads folder named `ElevenLabs_<time>_<voice>_..._m2.mp3`; move each straight to `work/revoice/out/`. Click the menu item by its ref (`find "Download"` → `menuitem "Download"`): coordinate clicks on it sometimes do nothing, and the row's position shifts with the file's length and during re-renders. A download can take up to a minute to land; wait for it before clicking again, then check Downloads for a duplicate before starting the next watcher.
- Timing: outputs are delayed by 0.025 s (MP3 encoder padding; 0.027-0.030 at 1 ms resolution). Measure every output with `node <skill-dir>/scripts/align.mjs <input> <output>` (envelope cross-correlation, expect 0.025 and correlation 0.8-0.93) and trim that offset in the edit: clip time c sits at file time c - window start + 0.025.
- Before converting everything, send the user one line per character as before/after clips (original, short gap, converted). Then convert the rest after their OK.
- Two-speaker windows: decide who says what before splitting. When the audio is ambiguous, read a contact sheet of the frames for open mouths. A laugh inside a converted window comes out in the converted speaker's voice, so in the edit take laughs by other characters from the clip's own audio, or from their own speaker's conversion.
- Cost on the first film: 10 conversions, 43.5 s of input, 691 credits.
- Keep `PROMPTS.md` part 6 current: each conversion's clip window, speaker to voice, credits and status, with the shared settings line.

Learned 2026-10-20 (creator-ad film):
- The Settings tab can open on **Eleven English v2**: switch to Multilingual v2 and turn Remove Background Noise on every time. A **Speaker boost** toggle appears after the upload; leave it on.
- **Easier upload with Claude in Chrome:** give the hidden `input[type=file]` an `aria-label` and make it visible for a moment, `find` it, and use `file_upload` with the window's WAV. The tool reads only this session's folders, so copy the file into the scratchpad first. Restore the input's style afterwards.
- The offset measured 0.02 s (correlation 0.72 with noise removal on); measure it each time.
- **Check the payoff word's level after converting.** The hook's "FREE?!" came back about 7 dB weaker relative to the line than in Flow's original, so the hook fizzled. Give that word its own stem piece with a hotter `target` in `build-stems` (a `file` piece over its converted-file range) rather than reconverting.

Learned 2026-10-28 (walk-and-talk film):
- **One window per clip** when a clip holds two lines from the same speaker: the breath between them stays natural and the gap costs only a few credits. Find speech spans with `silencedetect` on the clip's own audio (`highpass=120,lowpass=5000,silencedetect=n=-32dB:d=0.25`), then pad 0.15 s before and 0.3 s after.
- A **fresh Voice Changer tab** keeps the last voice and model but resets **Remove Background Noise to off**: check the switches (`button[role=switch]` `aria-checked`) before every conversion.
- The Voice Changer applies the library voice's own saved settings (for example speed 1.04, stability 76, similarity 82, style 34; visible in the output filename `..._sp104_s76_sb82_se34_..._m2.mp3`), the same as its Text to Speech audition.
- For the user's OK, a **lip-sync preview** (the clip's picture with the converted audio placed at window start minus the offset) says more than an audio before/after; send both.

## Narrator lines

Off-screen narration has no lip sync to keep, so generate it directly:

```bash
node <skill-dir>/scripts/elevenlabs.mjs tts <narrator voice_id> "<line>" audio/dialogue/N-S05.mp3
```

On the free plan (no library voices through the API), first look in the website's Text to Speech **History** tab: the casting auditions often already contain the line in the right voice (on the creator-ad film the whole narration came from the audition take, at no extra cost). Otherwise generate it on the website, after an OK on the credits.

**Keep narration whole.** Take one continuous stretch of the take, from just before the first word to where its tail falls under about -60 dB, with a short fade-out. Don't cut it into phrases at the silences and close the gaps. On the creator-ad film that made the voice sound "cut short as if she did not complete her script": no word was missing, but every phrase lost its decay and breath. If the take is longer than the reference allows, lengthen the film and cut the picture to the voice (`onsets.mjs` gives each word's start for cuts and clicks). Trim only leading and trailing silence, and between sentences only a pause that is clearly too long.

## Ambience

The converted dialogue has no room sound. Clips without dialogue keep Veo's own audio. For dialogue clips, the edit adds ambience back: a matching room tone or atmosphere from `elevenlabs.mjs sfx` or the HyperFrames SFX library, low under the voice.

Log ElevenLabs credits (`check` before and after), tick checklist item 7, continue to stage 8.
