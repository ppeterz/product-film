# Footage edits: the user's own clips

Goal: a finished vertical edit (a "day in my life", vlog, trip or event recap) from clips the user filmed themselves, with a colour grade, cuts on the music's beat, animated text, sound effects, and, when asked, stock b-roll. There is no product and nothing to generate: stages 2-7 don't apply, and stage 8 is the whole job.

The worked example is a "day in my life" film (2026-10-25) made from five phone clips and one selfie photo. It became two cuts:
- **v1**, cinematic: 20.7 s, 8 shots, 90 BPM lo-fi, chapter lower-thirds.
- **v2**, a fast TikTok re-cut: 23 s, 23 shots plus 8 flashes, 125 BPM, timestamp-style captions, 12 Pexels b-roll clips. It was made after three reference videos arrived, and was the one kept.

The last section lists the scripts to write for each film.

## 0. Setup

- **Film type:** `Footage edit` in `PRODUCTION.md`.
- **Folder:** with no code project, use `<Desktop>/product-films/personal/<film-slug>/`, with `Project: none - personal footage`.
- **Copying files in:**
  - Copy, never move, the clips from Downloads into `source/` with short names (`A.mp4`... in the order sent).
  - Copy a photo pasted into chat (its temp path is in the attachment) into `images/`.
  - Put videos the user sends later into `incoming/` until you know what they are: footage, references or technique clips.
- **PRODUCTION.md, lighter than the template:**
  - Brief and a Sources table (file, length, picture, use).
  - Music, the cut list in beats, the grade and a build log.
  - A Delivery section, then the References and v2 notes if they come.
- **Stops:** nothing here costs credits, so a first cut can go straight to delivery and then stop for notes. The user asked for a finished video, not a plan. Still stop before any download (stock, a new music track) and before any spend.

## 1. Intake: know every clip before cutting

Phone and WhatsApp clips hide problems that surface only after the grade and the render. Measure each one:

| Check | Command | What it found (2026-10-25) |
|---|---|---|
| Format, rotation, frame rate | `ffprobe -show_entries format=duration:stream=width,height,r_frame_rate:stream_side_data=rotation` | Three clips stored 1024x576 with `rotation=-90` (FFmpeg rotates on decode, so later values are portrait). Odd rates (`600/19`, `149/6`), so render at 30 fps |
| Baked-in bars | `ffmpeg -ss 1 -i x.mp4 -t 5 -vf cropdetect=24:2:0 -f null -` | A: the picture was only 460x562 inside 576x1024. C: 108 px bars top and bottom. Crop them before anything else |
| Usable sound | `-af volumedetect` | Mean -61 dB means silent. Music peaking at 0 dB with a -19 dB mean means a TikTok download, a reference rather than footage |
| What's in it | timed contact sheet (below) | One sheet per clip: every 1 s for short clips, every 3 s for long takes, then every 0.5 s on the moments you might use |
| Cuts inside a clip | `-vf "select='gt(scene,0.15)',showinfo"` | E jumped to a close-up at 1.81 s, so its shots start after it |

```bash
ffmpeg -i source/C.mp4 -vf "fps=1/3,scale=200:-2,drawtext=fontfile='C\:/Windows/Fonts/arialbd.ttf':text='C %{pts\:flt}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=7x4:padding=4" -frames:v 1 reference/sheet-C.jpg
```

List the usable moments per clip: a long take is several shots. An 84 s take gave three, a 70 s take three, and a 14 s clip five (eyes on the lens, pulling back, typing, looking away). That decides how fast the edit can cut before shots repeat.

## 2. Grade: normalise each clip, then one look

**One look on raw phone clips never matches.** First neutralise each clip's white balance and exposure, then put one shared look on all of them. The five clips arrived yellow (selfie), near black-and-white (B), magenta-cast (indoors), and very dark (two night clips).

- **Pick the look from a sheet, not by guessing.** `work/look-test.mjs` renders the same frame of every clip in rows, one row per candidate look: warm film, teal-orange, cream mono. "Warm film" won because it made the four colour worlds read as one day:
  ```
  eq=saturation=0.62:contrast=1.04,
  colorbalance=rs=-0.07:gs=-0.01:bs=0.06:rm=0.03:bm=-0.03:rh=0.07:gh=0.03:bh=-0.04,
  curves=master='0/0.06 0.2/0.2 0.5/0.52 0.8/0.82 1/0.94'
  ```
- **Per-clip fixes that worked:**
  - Yellow cast: `colorbalance=rm=-0.03:bm=0.05:bh=0.04`.
  - Magenta: `colorbalance=rs=-0.02:gs=0.035:bs=-0.03:gm=0.02`.
  - A dark night clip: `hqdn3d=4:3:8:6,eq=gamma=1.45`. Denoise before lifting, or the lift shows the noise.
  - A face crushed in a near-B&W mirror clip: `eq=gamma=1.32`. Raising the contrast had made it worse.
- **Order:** crop bars → denoise at source size → fix → cover 1080x1920 (lanczos) → `unsharp=5:5:0.55` → look → `yuv420p`. Export one file per shot, libx264 CRF 14-15, `-g 10` (short GOP for frame seeking), `-r 30`, `-an`.
- **A low-resolution clip shouldn't be blown up to fill the frame.** A 460x562 picture would need 3.4x. Show it as a print instead: a 4:5 card with a 12 px warm-white border, rotated -2°, over a blurred, darkened copy of itself (v1). Or use it only for one-beat cuts (v2).
- **Sharp stock next to phone footage looks pasted in.** Soften it (`scale=720:-2` and back to 1080) before the look.
- **The film finish goes last, over the render,** so the text gets the same texture: `vignette=angle=PI/4.6,noise=c0s=5:c0f=t+u`. Grain is the most expensive thing to encode: `c0s=7` at CRF 17 made the 20.7 s film 79 MB, and `c0s=5` at CRF 19 made it 13.9 MB with the same look.

## 3. Music and the beat grid

- **Look for music the user already owns first.** Every earlier film folder's `audio/music/` holds Gemini tracks: run `rhythm.mjs` on each and reuse one at no cost.
  - A track rejected for an ad can suit a vlog. "Barefoot on the Lawn" (125 BPM, warm acoustic pop) was turned down for the first film's tension and carried v2.
  - "Light Through Blinds" (90 BPM lo-fi, from the UGC film) carried v1.
  - Otherwise make a new Gemini track (step-8), or deliver a silent copy for a trending sound added in the app.
  - A reference's own music is a trending sound: never reuse it.
- **Grid:** beat = 60 / BPM. Run `onsets.mjs` over 10 s windows. Lo-fi swings, so half its onsets fall on the off-beat (+0.333 s at 90 BPM); cut on the main beats.
- **Anchor the track on the first cut:** srcStart = the track's hit or lift minus the cut time.
  - v1: "Light Through Blinds" has its own stop at 18.15-18.38 s and a hit at 18.43 s, with the cut at 2.667 s, so srcStart is 15.76. The stop sits under the hook's zoom-through.
  - v2: "Barefoot on the Lawn" lifts at 14.80 s, with the hook ending at 3.84 s, so srcStart is 10.96.
- **Every cut is a whole number of beats.** Write times as `k * beat`. At 90 BPM a beat is exactly 20 frames at 30 fps.
- **Pace sets the style:**
  - Calm and cinematic: 2-6 beats a shot at about 90 BPM (v1 averaged 2.6 s).
  - TikTok day-in-my-life: 2 beats a shot (0.87-0.96 s at 125-137 BPM), one-beat stutters, half-beat flashes in the hook. The references N1 and N2 both ran at about 137 BPM.

## 4. Sound: one pre-mixed WAV

- **Mix music and effects in FFmpeg into one WAV** (`work/mix.mjs`, `work/v2/mix-v2.mjs`) instead of placing a dozen `<audio>` elements. The mix is deterministic, and loudness is measured once on the real result.
- **Place a whoosh by its own peak, not its start.** Measure the effect file (`whoosh.mp3` peaks 0.17 s in) and start it at cut minus peak.
- **Pairings used** (every visual effect has a sound):
  - a whoosh on every zoom-through, whip, card expand and strip slide;
  - `click-soft` as a camera shutter on each flash of a preview montage;
  - `typing` as a sound bridge into a keyboard shot and under code shots;
  - `chime` on the end card.
- **Levels:**
  - Set the music's gain from the window actually used.
  - `alimiter=limit=0.79` (-2 dBFS) keeps peaks under HyperFrames' -1.5 dBFS ceiling.
  - A music-only short lands at -15 to -16 LUFS.
  - Fade the music over the end card (1.6-1.9 s).

## 5. Two edit styles from the same footage

### Cinematic (v1)
| Moment | Move |
|---|---|
| Hook | The best still (the selfie in shades) swipes down with blur, then a slow push and drift. The title builds letter by letter |
| Still → print | Zoom-through into a feature (the shades) on the beat |
| Print → full frame | The card scales up, straightens and blurs while the next mirror selfie fades in on top. A match cut, since both are mirror selfies |
| Between places | A whip: both wrappers slide 1080 px with blur peaking on the cut |
| Same clip, later moment | A punch-in jump cut (1.14 → 1) on the beat, with typing as a sound bridge |
| Day → night | Dip through black with blur |
| Screen → screen | Zoom-through into the bright monitor, landing out of the laptop screen in the next shot |
| End | Darken and blur under "and repeat." with a loop arrow drawing on, then fade to black so the loop restarts clean |

Text: chapter lower-thirds. A tracked Inter label behind a drawn rule ("01 — morning"), over a Palatino italic line whose words rise out of masks, plus one "fit check" with an SVG tick drawn on (`pathLength="1"` + `strokeDashoffset`).

### Fast TikTok (v2)
- **Hook, 8 beats:**
  - Three horizontal strips, one per part of the day (morning / midday / night), slide in from alternate sides on beats 0-2. This is N3's "break the vertical habit": a collage of horizontal clips interrupts the scroll.
  - Over them, a typed "a day in my life" with a blinking cursor and a curiosity line in two halves (a setup, then a turn the viewer didn't expect).
  - Then 8 flashes of half a beat each preview the day.
  - A warm light leak (a screen-blended radial gradient, 0 → 0.95 → 0) carries the cut into the day.
- **The day:**
  - One- and two-beat shots. Two-beat shots drift, alternating push-in and pull-out. One-beat shots snap in.
  - N2-style captions: a big label over a small activity line that types on, held across the shots of one moment, with a hard swap on the cut.
  - A second light leak carries the cut into the evening.
- **Stock b-roll** fills what the user didn't film: alarm, coffee, commute, keyboard, lunch, night city, rain.

## 6. Captions: true, and kept in one place

- **Never invent times, job titles or places.** Use time-of-day labels ("morning / wake up", "midday / lunch", "late night / one more hour") until the user gives real times. Ask once, then carry on: the user kept the labels.
- **Tone lines read from the footage are fine** ("coffee first", "one more hour"). A caption over stock stays generic ("commute", "traffic, as usual"), never a city.
- **The hook line:** N3's chaos-or-curiosity opener, drawn from what the footage shows. Set up what the viewer expects, then turn it, rather than a bare "a day in my life".
- **Keep every caption in the shot data file** (`work/v2/shots.mjs` `CAPTIONS`), so swapping "morning" for "7:00" is a rebuild, not an HTML edit.

## 7. Stock b-roll from Pexels (no API key)

Only when the user asks for stock. Their request is consent to the downloads; still report the file count and total size (12 clips, 153 MB).

1. **Search** in the built-in browser pane: `https://www.pexels.com/search/videos/<query>/?orientation=portrait`. One query per missing beat of the day (alarm clock, pouring coffee, driving in city traffic, typing on a keyboard, code on screen, a rice dish, city lights at night, rain on a window).
2. **Collect IDs** with JS on the results page. Match `article a[href^="/video/"]`: the looser `a[href*="/video/"]` also matches each result's download link.
   ```js
   [...document.querySelectorAll('article a[href^="/video/"]')].slice(0, 8).map(l => l.getAttribute('href').slice(7, -1)).join('\n')
   ```
3. **Thumbnails:** `https://images.pexels.com/videos/<id>/pexels-photo-<id>.jpeg?auto=compress&w=240`. About a third of clips name the file differently, and curl gets text back. For those, fetch the video page from a Pexels tab (same origin), read its `og:image`, and swap its crop parameters for `?auto=compress&w=240`. Tile all the thumbnails with their IDs into one sheet and pick by eye.
4. **Files:** fetch each chosen video page and regex `https://videos.pexels.com/video-files/<id>/[^"\\]+?\.mp4`. Take the `*_1080_1920_*` rendition (some clips only offer 720p). Check sizes with `curl -sI`, download with `curl -L -A "Mozilla/5.0"` in parallel into `broll/`, and verify each with ffprobe.
5. **Choose b-roll that reads as the user's own day:**
   - No faces.
   - Objects, places and screens over people.
   - No stranger's hands where the user's hands appear elsewhere: a different skin tone breaks it. Crop them out where needed (the lunch plate was cropped to hide a reaching hand).
   - Don't let a place claim a city: an aerial road that looked like Dhaka was captioned only "commute".
6. **In-points:** a six-frame strip per clip (`fps=6/<duration>`), all clips on one sheet.
7. **Licence:** Pexels allows free use with no attribution required. Log every ID in `PRODUCTION.md`.

## 8. Reading reference and technique videos

- **A clip with loud music and a TikTok watermark is a reference,** not footage. `analyze-reference.mjs` gives shot lengths, and `rhythm.mjs` on its `audio.wav` gives tempo. N1 and N2 at about 137 BPM explained their 0.87 s cuts: two beats each.
- **Title animations:** a 4 fps strip of the first 5 s shows the build. N1 builds "A / DAY / IN / MY" one word per beat, then "LIFE" in a serif, with a film-burn transition. N2 types "day in my life" on with a cursor, plus an identity subtitle ("<age> year old <role>"), over 0.2 s flashes.
- **Tips videos with burned-in captions:** read the captions rather than transcribing (no Whisper model was cached, and fetching one is a download to ask about). Use `fps=2`, crop to the caption area, tile 10x7 per 35 s, and read the sheets. A tips video is a technique clip (step-1): note its moves, and keep the user's references as the template.
- **N3's four day-in-the-life rules** (@jade_beason, "No more boring DITL"):
  1. Open on chaos or curiosity, not a routine.
  2. Break the vertical habit with horizontal clips or a collage.
  3. Separate the spoken hook from the visual one.
  4. Record the voiceover first and fit the clips to it.

## 9. HyperFrames lessons from these builds

- **One data file drives everything.** `shots.mjs` holds the beat, the music offset, the sources, the cut list in beats, the hook strips, the flashes and the captions. The grade, mix and build scripts all import it, so a retime can't leave the sound or the text behind.
- **Text blocks sharing one zone fail `content_overlap`** even while their words are masked away. Give each block an `autoAlpha` window on its untimed wrapper (allowed: it isn't a clip).
- **The linter reads the source text,** so `immediateRender: false` inside a spread (`...late`) is invisible to it. Write it out on every tween after an element's first.
- **Contrast:**
  - A hook over a white shirt needed its own scrim, faded out with the zoom-through.
  - A full-width band behind captions showed as a grey stripe on bright shots (the coffee pour, the white keyboard). A soft radial ellipse shadow behind the text passed 52/52 and is invisible as a shape.
- **A big italic line's descenders** ("y" in "my") overlapped the line below and failed `content_overlap`. Add margin.
- **Typewriter text:** one span per character with a staggered opacity step. The cursor blinks with a finite `repeat` plus `yoyo`.
- **Windows system fonts work** as `@font-face` TrueType: Palatino italic `palai.ttf` was copied into `assets/fonts`.
- **Studio preview:**
  - It listens on `127.0.0.1` only, so `localhost` fails.
  - Start it from the session's `.claude/launch.json` (`npx.cmd -y hyperframes@<v> preview --foreground --no-open --port <p> <composition dir>`), one port per composition (v1 on 3002, v2 on 3003).
  - Open `http://127.0.0.1:<p>/#project/<folder name>?t=<seconds>`. The timeline fills in a few seconds after the preview.
- **Rendered MP4s:** give each `work/serve-preview.mjs` its own `launch.json` entry and port (4311, 4312).
- **Render times** (1080x1920, 30 fps, hardware GPU): 20.7 s with 8 clips took 5 min 41 s; 23 s with 34 clips took 6 min 2 s.
- **Snapshots catch what `check` can't:** mid-transition frames, masked exits, and the poster frame.

## 10. Deliver

- **Files:**
  - `film.mp4` (`film-v2.mp4` for a second cut).
  - `film-silent.mp4`, the same picture with no audio, for adding a trending sound in the app.
  - `film.jpg`: the poster, baked into frame 0, taken from the hook with its title settled (1.95 s on v1, 1.7 s on v2).
- **When the user asks for a caption,** write `POSTS.md`:
  - a searchable first line ("day in my life: …") that echoes the hook;
  - a question that invites comments;
  - 4-5 hashtags;
  - an Instagram version with the keywords in the sentence;
  - nothing the video doesn't show (a role goes in [brackets] for the user to fill).
- **Before you post:**
  - The user's own Gemini track falls under Google's generative-AI terms: check commercial use if the post promotes something.
  - Pexels needs no credit.
  - No AI label is needed when everyone on screen is real footage.

## Templates

These are not included in this repository. Write them per film in the film folder's `work/`, from the recipes above; once you have one finished film, copy and adapt its versions:

| File | Does |
|---|---|
| `look-test.mjs` | One frame per clip under each candidate look, as rows |
| `grade.mjs` | v1: per-clip fix + look, one file per shot, the print card's blurred background, before/after sheet |
| `mix.mjs` | v1: music from srcStart + SFX placed by peak, one WAV, loudness report |
| `build.mjs` | v1 composition: beat-cut table, transitions, chapter lower-thirds, end card |
| `deliver.mjs` | Finish (vignette + grain), poster in frame 0, silent copy, checks, 20-frame contact sheet |
| `v2/shots.mjs` | v2 data: beat, srcStart, sources with fixes, cut list in beats, strips, flashes, captions |
| `v2/grade-v2.mjs`, `v2/mix-v2.mjs`, `v2/build-v2.mjs`, `v2/deliver-v2.mjs` | The v2 pipeline, all reading `shots.mjs` |
| `serve-preview.mjs` | Range-capable MP4 player page for the browser pane |
