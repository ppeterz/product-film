# Stage 8: Music, edit, render, deliver

Goal: the finished film `film.mp4` with the poster `film.jpg`. It is cut to the reference's rhythm *and* cut grammar, with the real product UI, synced locked voices, music built to the reference's structure, and sound.

The first film (2026-10-19) ran this way. The user's notes that shaped it: music must match the reference's "high tension, speed, breaks"; the payoff must not be "too dry"; cuts need "match cuts and other nice cuts like the reference".

## 1. Plan the edit (STOP)

Retime the story table against the real takes: dialogue spans (from stage 7), the usable action in each take, and the reference's shot times. Two-speaker exchanges usually need more time than the reference shot gave them; take it back from silent shots and keep the reference's key landmarks (payoff start, end card) in place.

Write `## Stage 8 plan` in `PRODUCTION.md`:
- **Cut list:** time, shot, source clip in/out, sound, notes.
- **Moves:** which cut gets which move (section 5) and where the music breaks land.
- **Music route and its cost** (section 2).
- **Downloads and installs needed.**
- **Open items** (missing lines, music choice).

Present it and stop. The user picks the music route here.

## 2. Music

**Routes, by what the user can download:**

| Route | Cost | Notes |
|---|---|---|
| The user's own track | 0 | Use it as is |
| **Gemini Create music** (gemini.google.com, Google AI Pro) | 0 | Upload & tools > Create music; set Length "Standard" (~3 min) and Vocals "Instrumental" in the composer dropdowns. Describe only the music (tempo, instruments, energy, "sudden stops and breaks followed by big punchy re-entries"). A brief naming a school, an ad, or timestamps was refused as "sensitive". The player is a `generated-music` element: hover for its controls, then Download track > "Audio only (MP3 track)". It may need a minute to load in the browser pane before the download works |
| ElevenLabs Music | 900 credits per 1:00 track (1 variant; the default 2 doubles it) | **Paid plans only for downloads.** On the free plan, generating works but downloading opens "Upgrade to download music". Turn off "Lyrics: Auto" for a bed |

The music prompt and SFX list were drafted at stage 4 in `PROMPTS.md` part 7. Record there the prompt and settings actually used, each generated track (with its title, tempo, and whether it was used or rejected, and why), and the final section map.

**Build it to the reference's structure,** using the stage 1 music profile:
1. Generate a long track at the reference's tempo, then profile it: `node <skill-dir>/scripts/rhythm.mjs <track>` gives tempo, the energy curve, and its own breaks.
2. Find exact entry points with `onsets.mjs <track> <t0> <t1>` and `level-envelope.mjs <track> <t0> <t1> 0.05`: a slam after one of the track's own stops makes the best re-entry.
3. Write a config (see the header of `build-music.mjs`) and run `node <skill-dir>/scripts/build-music.mjs work/music-config.mjs`:
   - Sections are placed so their transients land on cuts. For example, a build hit lands on the whip, and a slam lands on the first line after a deadpan stop.
   - Gaps between sections are hard stops (30 ms fades) under deadpan lines.
   - It writes the edited bed, a duck lane (about -10 dB under speech, 0.12 s attack, 0.3 s release), and a QC copy with the lane baked in.
4. **Don't leave the payoff dead silent,** even if the reference does: it read "too dry". At the reveal, drop into a quiet breakdown of the same track (still a break, but not dead air). Build gently under the payoff, with a dip so diegetic sound (a school bell) reads. Then land the track's own final stop and hit on the end card, with the logo pop on the hit.
5. **A speech-led creator ad wants a calm, continuous bed:** one section, no stops; often the track's own sparse opening (the creator-ad film used 0-12.6 s of "Light Through Blinds", calm lo-fi at 90 BPM), ducked to 0.32 under the voice. The lane opens by itself in the speaker's natural pauses. The user rejected a bright 144 BPM pop track ("too fast, not calm and minimalistic") before it was downloaded, so offer the track for a listen in the Gemini tab before asking to download it.
6. **A sound-only creator ad wants the music at full level, hitting the cut** (the sound-only film, 2026-10-21). Use one section with no duck lane: `stems: []` in the config leaves the lane flat. Pick the window by the cut, not by the track's start:
   - `rhythm.mjs` finds the track's own short stops ("breaks"); `onsets.mjs` and `level-envelope.mjs <track> <t0> <t1> 0.02` find the re-entry hit after one.
   - Set `srcStart = hit - cut` so the stop sits under the outgoing shot's last moment and the hit lands on the cut. "Midday Clarity" (~102 BPM) had a 0.16 s stop at 48.80 s and a hit rising at 49.02 s; with the cut at 5.875 s, `srcStart` was 43.145.
   - Measure the window you use, not the whole track, then let `target: -16` set the gain. That window read -11.6 LUFS with +0.5 dBFS peaks, so the gain was -4.4 dB and the peaks went to -3.9 dBFS, well under the mixer's -1.5 dBFS ceiling.
   - A level envelope's first row after a seek reads -180 dB, and `onsets.mjs` can report a huge "+60 dB" onset at the start of a range. Those are the decoder starting up, not a dropout in the track.

**Gemini mechanics (2026-10-20):** the composer remembers Length and Vocals within a chat, so a second track can be asked for in the same chat. Each player has its own **Download track** button: find the one for the right track by ref (the newest is the last), then choose **Audio only (MP3 track)**. Read a track's length from its player (`generated-music` holds a video element with a `duration`) before asking to download it. **Look for the player even when the text says no** (2026-10-21): Gemini answered "Direct audio generation is unavailable right now" plus a DAW production guide, yet a 2:53 track ("Midday Clarity") sat below the text. Scroll to the `generated-music` element before retrying.

**SFX:** the bundled media-use library (Pixabay, no attribution; 19 sounds in `media-use/audio/assets/sfx/`) covers whooshes, typing, clicks and pops. Use whooshes on zoom-throughs, typing on prompt cards (and as a sound bridge into a typing shot), clicks on UI taps, and a pop on the logo.

**Every visual effect gets its own sound,** timed to its first frame. This comes from a creator's "use this effect with this sound" tutorial (2026-10-21). Most of the trending edit sounds have a library equivalent:

| On screen | Sound | From the library |
|---|---|---|
| Zoom-through, swipe, white sweep, scan line, invert flash | Whoosh (about 1 s) | `whoosh.mp3`, `whoosh-short.mp3` (0.57 s); `whoosh-cinematic.mp3` (5.5 s) for a long move |
| Exposure flash, light leak, a photo-like freeze | Camera shutter or flash | Not in the library. Generate one (`elevenlabs.mjs sfx`, credits, ask first) or use `click.mp3` |
| Pixel, glitch, RGB split | Digital glitch | `glitch-1/2/3.mp3` (2.6-3.5 s; trim to the effect) |
| The run-up to a reveal ("Build Up") | A riser that peaks on the cut | `riser.mp3` (10 s): trim so its last 1.5-2 s end exactly on the reveal |
| A stutter on the beat ("Jet Set": four hits about 0.65 s apart) | Short hits on the music's beats | `whoosh-short.mp3` or `pop.mp3` placed on `onsets.mjs` beats |
| A punchline or payoff stinger ("LWK IDK") | One loud hit that decays | `impact-bass-1/2.mp3` |
| A notification or "radio beep" | Short beep | `ping.mp3`, `notification.mp3` |
| Sparkle emoji, a "magic" reveal | Shimmer | `sparkle.mp3` |

**Trending TikTok and CapCut sounds** (the names in quotes above) live inside those apps' libraries, so they can't go into a HyperFrames render. A brand's business account may only use TikTok's Commercial Music Library, so for a product ad use the library equivalents or generated sounds (check TikTok's current rules). Set effect levels by ear at the preview: on the creator-ad film, typing and clicks sat at `data-volume` 0.3-0.6 under the voice.

## 3. Dialogue stems and room tone

Pre-build the sound in ffmpeg and mute every video:
- Write a spec (the header of `build-stems.mjs` documents every field) and run `node <skill-dir>/scripts/build-stems.mjs work/audio-spec.mjs audio/shots`.
- It writes one WAV per shot, exactly the shot's length. Each converted line is placed with the 0.025 s offset removed, each speaker comes from their own conversion, each piece is levelled (lines -18 LUFS, a booming character -16.5, a dry one -19), and everything is limited at -1.5 dBFS.
- It also writes a room-tone bed made from quiet stretches of the silent clips (-42 LUFS), dipped in a different space (corridor).
- Silent shots use their own audio, levelled (-30 to -36).
- **Verify sync:** `node <skill-dir>/scripts/align.mjs <clip's own audio over the cut range> audio/shots/SNN.wav` should give 0-5 ms.
- **Laughs:** give them their own lower target. Normalising a laugh with its speaker's line gain clipped S14.

## 4. Screen inserts and built clips

**Inserts:** handheld drift moves the green screen even when the take looked steady, and a fixed box makes the UI slide.
- Run `screen-insert.mjs detect` on the take. If it reports any drift over the range you use, run `node <skill-dir>/scripts/track-insert.mjs <clip> <screenshot> clips/selected/SNN-insert.mp4 <t0> <t1> --similarity 0.22 --blend 0.08`.
- It measures the box every frame, smooths it, and drives the insert's size and position. The output covers t0..t1, so `data-media-start` is relative to t0.
- Crop the screenshot to the screen's aspect with a 20 px page-colour margin so the bezel doesn't hide edge text.
- A similarity of 0.14 left grey glare smudges; 0.22 was clean.
- Check close-ups at three times.

**Whip-pan from stills** (when the reference has one and no take moves fast enough). Accelerate across a still of the outgoing plate, then decelerate onto the incoming clip's first frame, render at 120 fps, blend frames for motion blur, and drop to 24 fps:

```bash
ffmpeg -loop 1 -i a.png -vf "scale=3840:2160,zoompan=z=1.35:x='(iw-iw/zoom)*pow((on+6)/49\,2)':y='(ih-ih/zoom)/2':d=44:s=1920x1080:fps=120" -frames:v 44 whip-a.mp4
ffmpeg -loop 1 -i b.png -vf "scale=3840:2160,zoompan=z='1.25-0.25*(1-pow(1-on/59\,3))':x='(iw-iw/zoom)*0.5*(1-pow(1-on/59\,3))':y='(ih-ih/zoom)/2':d=60:s=1920x1080:fps=120" -frames:v 60 whip-b.mp4
ffmpeg -i whip-a.mp4 -i whip-b.mp4 -filter_complex "[0][1]concat=n=2:v=1[c];[c]tmix=frames=9,trim=start_frame=8,setpts=PTS-STARTPTS,fps=24,format=yuv420p[v]" -map "[v]" -an clips/selected/SNN-whip.mp4
```

The lead-in frames plus `trim` make frame 0 already blurred; the result ends exactly on the next clip's frame 0.

## 5. Composition

Write `composition-brief.md` (output, cut list, audio rules, text rules), then build `composition/`:
- **Setup:** `HYPERFRAMES_SKIP_SKILLS=1 npx -y hyperframes@<version> init composition --non-interactive --resolution landscape`. The env var stops `init` touching the skills folder; `--no-install` ignores the npx cache.
- **Assets:** reuse local fonts and `gsap.min.js` from an earlier /brag composition if there is one; otherwise ship local woff2 files, since `lint` requires `@font-face`.
- **Skills:** load `hyperframes-core`, `hyperframes-keyframes` and `hyperframes-cli` for the contract. `/product-film` is its own workflow: don't enter the `hyperframes` intent interview.
- **Structure:**
  - One `<video>` per cut (muted, with `data-media-start` for the in point), on track 0.
  - Built scenes as `<section class="clip">`.
  - One `<audio>` per shot stem, plus the room tone, the music (with the duck lane as `data-automation`), and the SFX, each with an `id`.
- **Zooms and moves:** wrap each video that moves in an untimed `<div class="zw">`, never a timed wrapper. GSAP-animate the wrapper; set static punch-ins as CSS on the wrapper.
- **Built scenes are sub-compositions (learned 2026-10-20):** Studio's lint errors on any timed element that contains layout (`nested_structure_needs_subcomposition`) and warns past 3 timed elements per track (mounts, audio, video and caption cues don't count). So put every built scene in `compositions/<id>.html` (a `<template>` holding its `<style>`, `#root` with a matching `data-composition-id`, and its script with a timeline in local time, registered as `window.__timelines["<id>"]`), mounted from `index.html` with `data-composition-src`, `data-start`, `data-duration`, `data-track-index`, `data-width`, `data-height`. Asset paths in a scene file are `../assets/...` (the runtime rebases them onto `compositions/`). Scope every query to the scene's own root, since scenes share one DOM. Give captions the class `caption` (a caption cue). When scenes share a rig, generate the files from one script.

**Cut moves that read like the reference** (GSAP on the wrappers, global times):

| Move | Recipe |
|---|---|
| Zoom-through | Outgoing wrapper: `fromTo({scale:1, filter:"blur(0px)"}, {scale:1.6, filter:"blur(14px)", duration:0.28, ease:"power3.in", immediateRender:false})`, ending on the cut. Incoming scene: `fromTo({scale:1.25, filter:"blur(14px)"}, {scale:1, filter:"blur(0px)", duration:0.32, ease:"power3.out"})`. Set `transformOrigin` on the point you rush into (a laptop, a phone hand, a grin) |
| Snap zoom | Scale 1 to 1.14 in 0.12 s on a punchline, origin on the speaker |
| Creep | Scale 1 to 1.07 over a deadpan beat (pairs with a music stop) |
| Finger-to-cursor match cut | Rush into a pointing finger, and start the UI cursor at the fingertip's pixel position from the last frame |
| Sound bridge | Typing SFX across the cut from a prompt card into someone typing |
| White bloom | Brightness 1 to 1.7 on the last wide plus a white overlay clip (0.35 s) into a white end card |
| Object-to-lens | The outgoing shot ends on something filling the lens (step-3). Push in 1 to 1.25 over its last 0.4 s (`power2.in`, origin on the hand or object), cut on the darkest frame, and start the next shot dark or blurred, or with an object sliding away. Teacher-POV film: palm at 5.45-5.875 s into the laptop shot, the music's own stop under the push and its re-entry hit on the cut |
| White sweep | A soft-edged white shape crosses the frame in about 0.15 s and the cut sits under it (a sheet or paper whipping past the lens). Add a whoosh |
| Swipe-down hook | The opening clip's wrapper starts at `y: -35%` with `blur(12px)` and eases to 0 in 0.25 s (`power3.out`), from a colour-washed frame. Add a whoosh |
| Invert flash | `filter: invert(1) grayscale(1)` on the wrapper for 2-3 frames on a hit (CapCut's "BW Invert Shock"). Add a whoosh or bass impact |
| Exposure flash | A warm radial overlay (orange to white) blooms 0 to 0.9 to 0 over 0.25 s, like a light leak (CapCut's "Retro Exposure"). Add a camera shutter |
| Pixel or glitch | A mosaic or RGB split for 4-6 frames (CapCut's "Pixel Hole"). Add a glitch sound |

Before hand-building a flash, glitch, light leak or scanline, search the HyperFrames registry (the `hyperframes-registry` skill): it ranks about 400 ready blocks.

**Prompt cards** (reference style): a macro of the app's input box.
- A pale band across the top.
- Big Poppins text in a flex container with `justify-content:flex-end`, so the line grows leftwards from the caret and its start runs off the left edge.
- A few words already typed when the card lands, then type-on with a red caret, plus a slow drift.
- Put the per-letter spans inside an inline element, not straight into the flex box, or the spaces collapse.

**End card:** tagline typed with the caret, then logo, CTA, and the small credits line ("Voices: ElevenLabs").

**TikTok "classic" captions** (white bold text with a pink outline and glow, as on the sound-only reference):

```css
.caption { position: absolute; left: 60px; right: 60px; text-align: center; font: 700 52px/1.2 "Inter", sans-serif; color: #fff;
  -webkit-text-stroke: 7px rgb(237, 73, 151); paint-order: stroke fill; text-shadow: 0 0 16px rgba(237, 73, 151, 0.6); }
.caption .emoji { -webkit-text-stroke: 0; text-shadow: none; }
```

- **Darker pink, not neon:** a bright `#ff4fa3` outline failed the checker's contrast test on a white web page (2.64:1). Its suggestion, `rgb(237, 73, 151)`, passes and still reads as TikTok pink. Use it on every caption so they match.
- **Wrap emoji** in `<span class="emoji">` so the stroke doesn't outline them (✨ renders through Segoe UI Emoji on Windows).
- **Check the wrap:** with 110 px side margins, "My favourite AI tool for teachers ✨" pushed the ✨ onto a line of its own; 60 px margins kept it on line 1. Break lines yourself with `<br />` and look at a frame of each caption.
- **The product's spelling:** on-screen text uses the name the product's copy and domain use, even when the logo artwork spells it differently. Ask the user if the two disagree.

## 6. Check and preview (STOP)

```bash
npx -y hyperframes@<version> check --at <text-heavy times>
npx -y hyperframes@<version> snapshot --at <scene midpoints and transition frames> --no-end --output ../work/qc/snaps
```

- **check:** fix every error. Contrast is sampled at only 5 points by default, so pass `--at` with prompt-card, UI and end-card times. Mark intended overflow (zoom wrappers, scrolling strips) with `data-layout-allow-overflow`. A caption over a bright page needs a darker outline (the caption recipe above). Text inside a rotated browser can report `content_overlap`, because the checker compares axis-aligned boxes. Put `data-layout-allow-overlap` on the browser element (`.quad`) when the overlap is only the rotation.
- **Snapshots:** look at every one. A `power3.in` rush is invisible at mid-time, so snapshot it at about 80% of its duration. To prove a zoom renders, compare a snapshot with the raw source frame scaled as expected (SSIM about 0.98 when right).
- **Keyed plates trip the checker:** a full-frame PNG with a transparent screen hole counts as an opaque cover, so text "under" it reports `text_occluded`. Put `data-layout-allow-occlusion` on the plate `<img>` and on the browser's text spans (on their wrappers alone it isn't enough).
- **Audio QC:** mix every `<audio>` down in ffmpeg (with the duck lane baked in) and measure: aim for about -17 to -18 LUFS integrated (creator ads: about -16) and true peak below -1 dBFS. **HyperFrames' mixer turns the whole mix down when its peak goes above -1.5 dBFS:** keep every stem's peaks under it. On the 6 s cut, one sharp "d" cost the whole ad 0.6 dB until that word got its own, softer clip.
- **Prove the real output:** a draft render (`render --quality draft`, about 40 s for 12 s of film) shows what HyperFrames actually mixes. Its audio against the ffmpeg mixdown should give `align.mjs` correlation of about 1.0, and a 0 offset for the voice stems. When the user says something sounds wrong, check this first, then the delivery itself.
- **Preview:** start it with `npx -y hyperframes@<version> preview --background --no-open`, check the URL returns 200, and open `http://localhost:3002/#project/composition` in the browser pane. Studio stamps `data-hf-id` on every element when it saves: match tags loosely (`<audio\b[^>]*>`) when scripting edits. The preview server can stop between turns: check the port and restart it before telling the user to look. **To show a rendered MP4** (a draft with sound, the final film): the browser pane shows a file outside the project only as a still snapshot, and the film folder is on the Desktop. Serve it instead. Write a small `work/serve-preview.mjs`: a Node server with byte-range support (needed for seeking) that builds its page per request, so a re-render isn't served from cache. Add it to the project's local `.claude/launch.json` as `film-preview` and open it with `preview_start`. Studio's "fix lint issues" paste lists the structure rules (sub-compositions, caption cues).
- **Scripting edits on Windows:** Git Bash mangles backslashes in `node -e '...'` (a regex `\\b` became a backspace). Write the edit as a small `.mjs` file in `work/` and run it.
- Give the user the URL and a short summary, set `Stage: 8-preview`, and stop.

Apply the notes and re-check. A note that needs a new take goes back to stage 6 for that shot only, with its own credit approval.

## 7. Render and deliver (after an explicit OK)

```bash
npx -y hyperframes@<version> render --quality delivery --fps 24 --output ../film.mp4
```

Run it in the background: 55.5 s at 1080p24 took about 7 minutes on a laptop.

**Verify the render:**
- `ffprobe -count_frames` (frames = duration × fps).
- Loudness (the same as QC).
- Lip sync on two dialogue shots (`align.mjs` on the render's audio, expect 0).
- A contact sheet of about 20 timestamps across every move.

**Poster:**
- Pick a settled, postable frame that shows the product in a character's hands. For a creator ad, use the hook instead: the presenter mid-gesture under the hook caption (the creator-ad film used 2.75 s: pointing at the lens, grinning, under "Teachers... you can start this for FREE?!"). Feeds show frame 0 as the thumbnail.
- `ffmpeg -ss <t> -i film.mp4 -frames:v 1 -q:v 2 film.jpg`, then bake it into frame 0 with /brag's recipe: `overlay=0:0:enable='eq(n,0)'`, libx264 CRF 18 slow, audio copied, `+faststart`.
- The re-encode roughly halved the size with no visible loss. Check that the frame count and audio are unchanged, and that frame 0's SSIM against the poster is about 0.98.
- **Look at the face before baking it in:** a time chosen from the timeline can land on a blink. The sound-only poster at 3.0 s caught her eyes closed mid-nod. Crop the face from 3-4 frames about 0.4 s apart around the moment, pick eyes open on the lens, and re-bake (2.0 s was used). A `work/deliver.mjs` that does the extract, the bake, the checks and a 20-frame contact sheet in one run saves time here.

**Deliver:**
- Set `Stage: delivered`, tick item 8, and write `## Delivery`: the files, the checks, and the credits per service for the whole production.
- Stop the preview server (`preview --stop`) and send both files to the user.
- Offer a re-shoot or a cut-down (9:16, 6 s). Build a 6 s cut from the approved assets: the hook, two fast screen beats, and one short new line.

**Before you post (tell the user at delivery; added 2026-10-21):**
- **Voice licence:** ElevenLabs free-plan output is not licensed for commercial use and needs attribution. A post promoting the product is commercial, so the user needs a paid plan first. Ask them to check ElevenLabs' current terms on whether lines made on the free plan are covered after upgrading or must be regenerated; don't promise either.
- **Music and video terms:** Gemini-made music and Flow clips fall under Google's generative-AI terms. Ask the user to confirm commercial use there. The bundled SFX (Pixabay) need no attribution.
- **AI labels:** a realistic AI-generated person needs TikTok's "AI-generated content" toggle and Instagram's AI label when posting. Saying so in the caption ("<name> is our AI <role>; the product is real") also keeps viewers' trust.
- **Captions:** if asked, write per-platform post copy (a searchable first line, a comment prompt, links where each platform rewards them) and save it as `POSTS.md` in the film folder. Never promise view counts.
