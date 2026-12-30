# Stage 1: Study the reference (or propose styles)

Goal: a **style bible**, the **format**, the reference's **shot list and story shape**, and a **voice card** for every speaker. With no reference, the same outputs come from a style the user picks.

## A. With a reference video

### 1. Measure it

Copy the reference into the film folder as `reference/source.mp4` first. Downloaded filenames often contain curly quotes or apostrophes that break PowerShell quoting; find the file by a wildcard pattern (`Get-ChildItem -Filter "Introducing*.mp4"`) and use `-LiteralPath` for the copy.

```bash
node <skill-dir>/scripts/analyze-reference.mjs "<reference.mp4>" reference
```

This writes into `reference/`:
- `analysis.json` - duration, resolution, aspect, fps, every shot with start/end, average shot length, loudness, pauses
- `analysis.md` - the same as a readable shot table
- `frames/shot-001.jpg`... - one frame from the middle of each shot
- `contact-sheet-1.jpg`... - shot frames in order, 36 per sheet (6 across, read left to right, top to bottom)
- `audio.wav` - mono 16 kHz audio (when the video has sound)

Format comes from here: aspect and duration match the reference unless the user overrode them. Snap the resolution to the nearest standard (1920x1080, 1080x1920, 1080x1080).

**References saved from TikTok**:
- **TikTok's download end card:** a saved video can end with about 4 s of a dark card showing the TikTok logo and the creator's @handle. Two of four had one (from 11.0 s in a 15.3 s file, from 10.0 s in a 14.2 s file). It isn't part of the video, so find where it starts on a 1 fps timeline and re-run with `--end <s>`. Then the duration, shots and audio leave it out. Never copy the card or the watermark.
- **Screen recordings:** a size taller than 9:16 (for example 384x832, a phone's 9:19.5 screen) and a variable frame rate mean the user recorded their phone. The analyser flags these. Read the video area inside TikTok's UI (tabs, right rail, caption, nav bar), and read the creator's caption and the search bar ("Search · visual hooks tutorial") for what the video is about.
- **Long single shots:** the contact sheet shows one frame per shot, which says nothing about a 15 s take. Tile one frame per second: `ffmpeg -i ref.mp4 -vf "fps=1,scale=180:-2,tile=8x2" -frames:v 1 reference/timeline.jpg`.

**Technique clips are not references.** A creator tutorial ("visual hooks to try", "use this effect with this sound", "the art of smooth transitions", "free sound effects") teaches a move, not a story to copy. Note the move, where it fits in this skill, and which story beat could use it, then keep the film's own reference as the template. Four such clips became the visual-hook catalogue (step-3), the object-to-lens and flash moves (step-8), and the effect-to-sound pairings (step-8).

### 2. Long-reference check (STOP if over 60s)

If the reference is longer than 60 seconds, stop before planning. Tell the user:
- the reference length and shot count,
- the estimated Flow generations: planned clips x 2 takes (see "Shot economy" in step-6),
- the per-clip credit price if you can read it in Flow now (Chrome connected; only read, never generate), otherwise say it will be confirmed before shooting,
- a shorter version: keep the story shape but compress to 30s or the user's choice, with the estimate for that.

Set `Stage: 1-length-ok`, `Waiting on: user`, end the turn.

### 3. Look at it

Read the contact sheets, then the individual shot frames that matter. For each shot write down: shot size (wide, medium, close-up, insert), camera angle and movement (compare frames from the start and end of long shots if needed: `ffmpeg -ss <t> -i ref.mp4 -frames:v 1 work/t.jpg`), who is in it, what happens, on-screen text, and the transition into the next shot.

Then write the **style bible**: one dense, concrete paragraph that a model can render. Name things a camera and lighting crew would name.

- Good: "35mm handheld, shallow depth of field, warm tungsten practicals with cool window fill, teal-orange grade, soft film grain, lived-in apartment sets, mid-2020s casual wardrobe"
- Bad: "cinematic, high quality, beautiful lighting"

Also record the editing style (cut rhythm, transition types, text style, captions) and sound style (music genre and tempo, ambience, effects density).

### 4. Group shots into beats (the story shape)

Group consecutive shots into story beats, e.g. `Hook (1-2) -> Problem (3-6) -> Discovery (7) -> Payoff (8-11) -> Logo (12)`. Write the beats and their total durations. Stage 3 maps the product onto this shape.

### 5. Hear it: transcript and voice cards

If the reference has speech:

```bash
# Preferred: speaker-labelled transcript (needs ELEVENLABS_API_KEY)
node <skill-dir>/scripts/elevenlabs.mjs transcribe reference/audio.wav reference/transcript.json

# Fallback without a key: Whisper, no speaker labels
npx hyperframes transcribe reference/audio.wav --model small
```

The Whisper fallback needs whisper.cpp installed (or `hyperframes models install parakeet`, a model download - ask first). If neither is available, fix the ElevenLabs key rather than installing extra tooling: phase 2 needs the key anyway.

If music sits under the voices, isolate the speech first (key required) so the pitch numbers are not skewed:

```bash
node <skill-dir>/scripts/elevenlabs.mjs isolate reference/audio.wav reference/voice-only.mp3
ffmpeg -y -i reference/voice-only.mp3 -ac 1 -ar 16000 reference/voice-only.wav
```

Then measure each speaker:

```bash
node <skill-dir>/scripts/voice-stats.mjs reference/<audio or voice-only>.wav reference/transcript.json reference/voice-stats.json
```

Without speaker labels, assign speakers yourself from the frames and timing, write the transcript with a `speaker` field per word, then run voice-stats.

Write a **voice card** per speaker:

| Field | Source |
|---|---|
| Gender presentation, apparent age | Frames plus pitch |
| Pitch | Measured median Hz and band from voice-stats |
| Pace | Measured words per minute |
| Energy | Measured loudness plus delivery |
| Accent, texture (warm, gravelly, breathy), emotion | **Ask the user to confirm**: you cannot hear these reliably |

Say plainly which fields are measured and which need the user's ear. Collect the user's confirmations together with the story approval in stage 3 rather than adding an extra stop.

Never reuse the reference's dialogue lines. They describe how people talk, not what our characters say.

### 6. Study the cuts and the music (stage 8 builds these)

**Cut grammar.** The contact sheet shows one frame per shot, which hides *how* shots join. Sample frames around each cut:

```bash
# 6 frames at 12 fps spanning 0.25 s either side of a cut at t (repeat for the cuts that look special)
ffmpeg -y -ss <t-0.25> -t 0.5 -i reference/source.mp4 -vf "fps=12,scale=320:-2,tile=6x1:padding=2" -frames:v 1 reference/cut-<t>.jpg
```

Name each move you see: hard cut, whip-pan (motion blur across the cut), device-to-screen (a person at a laptop or phone, then the UI or a macro of the input box), match on action (hands typing, then the text appearing), snap zoom or punch-in on a punchline, slow creep, cut to a white end card. Record which cut uses which move in the style bible's `Editing:` line. One reference, for example: one whip-pan, laptop inserts into full-screen UI, reaction shots into macro prompt cards (big text running off the left edge, a coloured band at the top, a red cursor), typing hands into the app's input, and a hard cut to a white logo card.

**Music profile.** Measure the reference's sound bed (voices and all; the shape still shows):

```bash
node <skill-dir>/scripts/rhythm.mjs reference/audio.wav
```

It prints tempo candidates (pick the one that matches the cutting pace, usually 100-130 BPM for ads), the level and onset count per second, and **breaks** (sudden drops of 10 dB or more). Over a talking bed the onset count can lock onto double time: the creator-ad reference read 144 BPM, a 144 BPM prompt gave a track the user called "too fast, not calm", and a calm 90 BPM bed was right. When the reference is speech-led, prefer the half-time reading and describe the energy in words. Write the `Sound:` line as a structure, not a genre: "about 120 BPM, staccato hits with tiny stops in the hook (1.1 s, 4.3 s), hard break 15.0-17.0 s then slam back in, full drive to 34 s, short stop 34.8 s, loudest 36-42 s, hard stop 43.5 s, near-silent payoff and end card". Stage 3 maps these breaks onto story beats (deadpan lines and reveals are where stops land), and stage 8 rebuilds them with an original track.

### 7. Film type, and images the user attaches

Decide the film type from the shot list and record it in `PRODUCTION.md` (`Format` section):
- **Character drama:** several characters, scenes and dialogue. The full pipeline applies.
- **Creator ad (UGC):** one presenter's hook (selfie or desk to camera), then the product filmed off a screen, step by step, with burned-in captions and usually a voiceover. Only the presenter needs Flow clips; the screen shots are built from real screenshots ([phone-laptop-scenes.md](phone-laptop-scenes.md)), so the credit cost is a fraction.
- **Creator ad, sound only:** the same shape with no voice at all: a silent hook to camera under a meme caption ("<audience> POV: ... Because I used..."; the reference said "Teacher POV", and any audience works), then the reveal of the product (on a laptop, for a web app), over a trending-style music bed. The user may say so directly ("this reference video only use sound no voice"). Record it as `creator ad (UGC), sound only`. Stages 5 and 7 are skipped. The Flow clip is directed silent (step-6), the music sits at full level with no duck lane (step-8), and the captions carry every word, so time them to read (about 0.3 s per word). One such film ran 9.7 s and cost 12 Flow credits, nothing else.

If the user attaches a still with the reference, ask what it is for before using it: their own AI character (use it as C1 and its room as the set), setting and framing only (design an original character), or a real person (use the likeness only with that person's consent). Never take it to be the reference's actor.

A transcript of the reference spends ElevenLabs credits (Speech to Text) unless local Whisper is installed. For a short reference whose captions show the words, skip it and ask the user's ear for the voice instead.

## B. Without a reference

1. Do stage 2 (project read) first. Style proposals need the product's brand, audience, and tone.
2. Propose **2-3 style directions**. Each gets a name, a one-line idea, a draft style bible, a story shape, and a voice direction. Make them genuinely different (for example "warm documentary, handheld, natural light" vs "bold studio ad, punchy cuts, saturated brand colours" vs "deadpan comedy, locked-off wides").
3. Recommend one and say why it fits this product.
4. Format defaults: 16:9 1920x1080, 30 fps, 15-27 seconds (aim about 20s), unless the user said otherwise.
5. Set `Stage: 1-style-pick`, `Waiting on: user`, end the turn. When the user picks, write the chosen style bible into `PRODUCTION.md` and continue with stage 3.

## Update PRODUCTION.md

Fill `Format`, `Reference`, `Style bible` (with the `Editing:` cut grammar and the `Sound:` music structure from section 6), and a draft `Characters` table (speakers from the reference become character slots; the story in stage 3 may add or drop characters). Tick checklist item 1.
