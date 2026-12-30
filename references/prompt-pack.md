# PROMPTS.md - the asset prompt pack

`PROMPTS.md` in the film folder holds **the prompt or settings for every asset the film needs**, in the order they are made, with each file's save path and status. The user can copy any block from it or follow it end to end. It is written in full at stage 4 (later parts as drafts), and each later stage refines its own part in place. `PRODUCTION.md` stays the source of truth: when a prompt changes there, update the pack in the same step.

How big the pack gets, by film type:
- **Character drama:** the full pack: images, voices, every Flow prompt as used (11 on one film), re-voicing, music and SFX.
- **Creator ad:** much shorter: two laptop plates (L1, L2), the user's own presenter still as C1 (DONE, no prompt), one S01 edit prompt, one voice with its tagged script and any retest of the opening, one Flow clip, one Voice Changer line, narration cut from the audition (no new generation), and the music with any rejected track and why.
- **Creator ad, sound only:** the shortest: one reverse-angle laptop plate (L1), the user's still as C1 and S01 (DONE), "Voices: none" and "Re-voicing: none", one silent Omni clip, and one music track with the window used.

## Rules

- **Every generated asset has an entry:**
  - locations, characters and scenes;
  - voices: briefs and audition scripts;
  - video clips;
  - re-voice settings;
  - music and SFX.
- **Not generated:** list anything captured or built in a closing "Not generated" section, so nothing looks missing: product screens, UI scenes, prompt cards, the end card.
- **Entry header:** each entry's heading line carries its ID, the tool with exact settings, what to attach, the save path, and a status: `TODO`, `DONE`, or `DRAFT (refined at stage N)`. Prompts sit in ```prompt blocks, settings in a single line.
- **Verbatim blocks:** paste look blocks and the style bible word for word, as in stage 4's rules.
- **Credits:** the top of the file carries a cost summary per service, with "ask before each batch" next to anything that spends credits.

## Template

````markdown
# <Film title> - asset prompt pack

Generated from PRODUCTION.md on <YYYY-MM-DD>. Status: TODO · DONE · DRAFT (refined at stage N).
Estimated cost: Flow <clips> x <price> = <n> credits (asked per batch) · ElevenLabs auditions ~<n> + re-voicing ~<n> credits · music <route, cost>.

## Order of work
1. **Locations** (you): L1 first, then the sheets with L1 attached. Save in `images/locations/`.
2. **Characters** (you): set up `AGENT-CHARACTER-SHEET.md`, send one request per character. Save `images/characters/C1.png` ...
3. **Scene start frames** (you): set up `AGENT-SCENE-FRAMES.md`; attach the character sheets under "Uses" and the location sheet. Save `images/scenes/S01.png` ...
4. **Voices, video, re-voicing, music** (director, with your OK on each spend): parts 4-7 below. You can also run any of them yourself.

## 1. Locations (empty sets, no people)
#### L1 - <location>, wide establishing · <image tool> · <aspect> · save images/locations/L1.png · TODO
```prompt
Wide establishing photograph of an empty <location> ... <set dressing list> ... <STYLE BIBLE verbatim>. <Aspect>. No people, no readable text, no logos.
```
#### L1-sheet - <location> from six angles · attach L1 · 16:9 · save images/locations/L1-sheet.png · TODO
```prompt
Location reference sheet for a film set: six photographs of the SAME room as the attached reference image, in a 3x2 grid ... <the six camera positions the scenes use> ...
```

## 2. Characters (character sheets)
Agent brief: `AGENT-CHARACTER-SHEET.md`. Requests, one per character:
#### C1 - <name> · save images/characters/C1.png · TODO
```prompt
Character sheet for C1 - <name>, <role>. LOOK: <look block + lower-body wardrobe and shoes>. Story expressions: <two expressions>.
```
Fallback single photo (if not using the agent): <the stage 4 character prompt>.

## 3. Scene start frames
Agent brief: `AGENT-SCENE-FRAMES.md`.
#### S01 - <scene> · Uses: C1, C2 + L1-sheet · Product screen: none | P2 (green screen) · <aspect> · save images/scenes/S01.png · TODO
```prompt
<stage 4 scene prompt>
```

## 4. Voices (ElevenLabs) - stage 5
#### C1 - <name> · route: <design | library search | website> · TODO
Voice brief: <voice card as prose: gender, age, pitch, pace, accent, texture, delivery>
Library search: `elevenlabs.mjs search "<keywords>" --gender <g> --age <a> --accent <x> [--free]` · shortlist: <names, when known>
```prompt
<tagged audition script: the character's own lines, e.g. [thoughtful] ... [surprised] ...>
```
Locked voice: <name + voice_id, after approval>

## 5. Video clips (Google Flow) - stage 6
#### S01 · start frame images/scenes/S01.png · Characters C1, C2 · Cuts: S01, S02 · Omni 1.1 Flash · Frames · 16:9 · 720p · 8s · x1 · 12 credits · DRAFT (refined at stage 6)
```prompt
<stage 6 prompt in the Omni style; props described as they are in the first frame>
```

## 6. Re-voicing (ElevenLabs Voice Changer) - stage 7
Settings for every line: Eleven Multilingual v2 · Remove Background Noise on · MP3 44.1 kHz · each voice's own stability/style.
| # | Clip | Window (s) | Speaker -> voice | Line | ~Credits | Status |
|---|---|---|---|---|---|---|

## 7. Music and sound - stage 8
#### M1 - music bed · <Gemini Create music: Length Standard, Vocals Instrumental | user track | ElevenLabs Music (paid plans)> · save audio/music/<name>.mp3 · TODO
```prompt
<music only: tempo, instruments, energy, "sudden stops and breaks followed by big punchy re-entries"; no use-case words, no timestamps>
```
Structure to cut it to (from the stage 1 profile): <BPM; stops at ...; peak ...; drop at the reveal; final hit on the logo>
#### SFX · bundled media-use library (Pixabay) · <whoosh on zoom-throughs, typing on prompt cards, click on UI taps, pop on the logo, ...>

## Not generated
- Product screens P1-Pn: captured from the app in stage 2 (`screens/`).
- UI scenes, prompt cards, end card, whip-pans, screen inserts: built in stage 8.
````
