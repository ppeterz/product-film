# Stage 4: Asset prompts (the prompt pack)

Goal: **the prompt for every asset the film needs**, collected in `PROMPTS.md` ([prompt-pack.md](prompt-pack.md)), then a clean hand-off and STOP. The user generates the images now: **locations**, **character sheets** and **scene start frames**, in an image generator (Flow's image tool, the Gemini app, or an image agent). The pack also carries draft prompts for the later assets the director makes with the user's OK (voice auditions, Flow video clips, re-voicing settings, music and SFX), so the user sees, and can run, every prompt from the start.

## Prompt-writing rules

- **Repeat, don't paraphrase.** Paste the character's look block and the style bible word for word into every prompt that uses them. Consistency comes from identical wording.
- **Concrete over adjectives.** Shot size, lens feel, angle, light direction, colours, wardrobe items. No "beautiful", "stunning", "8k", "masterpiece".
- **State the aspect ratio** in every scene prompt, matching the film format.
- **One moment per image.** A scene image is the first frame of the clip, so pose the characters at the start of the action, not mid-gesture or at the end.
- **No text in images.** Signs, screens, packaging: no readable words. Generated text comes out garbled; real copy is added in the edit.
- **Product UI is never generated.** Where a device screen will show the product, specify a green screen (below).

## Agent briefs (default)

The default workflow is two image agents: a **character sheet** agent (turnaround, close-up portrait, expression grid, outfit callouts) and a **scene frame** agent. Write both briefs into the film folder from [agent-briefs.md](agent-briefs.md), then the per-character sheet requests and the scene prompts below. The single-photo character prompt that follows is the fallback.

## Location prompts (`L1`, `L1-sheet`, `L2`...)

Fix the set the way the character sheets fix the faces. Write one per location the story uses, modelled on the reference's set and described concretely (wall material and colour, window frames, columns, ceiling and lights, floor, furniture, plants, art, one or two hero corners), with **no people**:
- `L1`: a wide establishing plate, generated first and approved as the master.
- `L1-sheet`: a 3x2 sheet of the same room from the six camera positions the scenes use, generated with `L1` attached.
- Further locations (`L2` ...) are generated with `L1` attached so the architecture and light match.

The scene requests attach the matching location sheet. Details and the scene-agent input line are in [agent-briefs.md](agent-briefs.md).

## Creator ads (UGC): three images instead of a full pack

When the film type is a creator ad and the user supplied their own presenter still (their AI character), skip the agent briefs and character sheets:
- **C1:** the user's still, saved as `images/characters/C1.<ext>` (DONE, no prompt). Write its look block from the image for the video prompt.
- **S01 (the hook's start frame):** usually the same still. Write an **edit prompt** only for what must change (a real book cover or product brand on the desk reads as an endorsement: "Replace only the hardcover novel ... with a plain closed hardback book ... Keep everything else exactly as it is").
- **L1 and L2:** the phone-over-laptop plates, attached to C1 so the desk and light match. Prompts and checks: [phone-laptop-scenes.md](phone-laptop-scenes.md), section 1. Put them under `### Location prompts` as `#### L1 - ...` and `#### L2 - ...` so `check-assets.mjs` expects them.

**Image edits redraw the whole frame.** Asked to swap one book, the editor also rewrote a classroom-rules board into garbled text ("DESPECT RTUERS"). Don't ask for a regeneration: paste the original region back.

```bash
node <skill-dir>/scripts/patch-region.mjs images/characters/C1.jpg images/scenes/S01.jpg <x,y,w,h in the edit's px> images/scenes/S01.jpg
```

It scales the original to the edit's size, finds the best offset (it was 2 px), and feathers the region in. Keep the raw edit in `work/`, and check the seam by eye.

**The user may deliver images in chat** rather than in the folders. Save each into its drop folder under its ID (any of png, jpg or webp), then run the check.

## Character prompts (`C1`, `C2`...), fallback

One primary image per character, the one Flow will use as the character reference:

```prompt
Character reference photo. <LOOK BLOCK verbatim>. Medium shot from the waist up, facing the camera, relaxed neutral expression, arms relaxed, plain light-grey seamless studio background, soft even front light, sharp focus on the face, natural skin texture. <STYLE BIBLE colour and texture terms only, not set or lighting terms>. No text, no props.
```

Optional extras, named `C1-full.png`, `C1-side.png`: a full-body version (same prompt, "full body, standing") and a three-quarter angle. Write those prompts only when the story has full-body shots or strong profile angles.

## Scene image prompts (`S01`, `S02`...)

One per scene. Structure:

```prompt
<Shot size and angle mirroring the reference shot>, <lens feel>. <Who is in frame: "the woman from the reference image C1" + LOOK BLOCK verbatim>. <Starting pose and expression>. <Setting with 3-4 specific set-dressing details>. <Light: direction, quality, colour temperature>. <STYLE BIBLE verbatim>. <Aspect ratio, e.g. "Vertical 9:16 frame">. No readable text anywhere.
```

Under the heading, add `Uses: C1, C2` so the user knows which character images to attach as references when generating.

### Green-screen device screens

When the story table puts a product screen on a device in this scene, add:

```prompt
The <phone/laptop> screen faces the camera squarely and fills a clear, unobstructed area of the frame. The screen shows a solid, flat, evenly lit pure chroma-key green (#00FF00) with no reflections, no glare, no interface and no text. Fingers do not cover the screen.
```

Mark the heading line `Product screen: P2 (green screen)`. Keep the device steady in the shot direction later (stage 6), or the insert will not composite cleanly.

## Draft the later prompts too

So the pack covers every asset, also draft now (each marked `DRAFT (refined at stage N)` in the pack):
- **Voices (stage 5):** per speaking character, the voice brief (the voice card as prose), library search keywords, and the audition script (their own lines with Eleven v4 audio tags).
- **Video clips (stage 6):** one Flow prompt per clip in the stage 6 style, with the settings line (model, Frames, aspect, 720p, 8s, x1, credits) and `Cuts from this clip`. Refine them at stage 6 once the start frames exist: props and positions as they are in each image.
- **Re-voicing (stage 7):** the planned table (clip, line, speaker to voice), filled with windows and credits at stage 7.
- **Music and SFX (stage 8):** the music prompt (music words only: tempo, instruments, energy, stops and re-entries), its route (Gemini, the user's track, or ElevenLabs on a paid plan), the structure to cut it to (from the stage 1 music profile), and the SFX list.

## Write and hand off

1. Write the image prompts into `## Prompts` in `PRODUCTION.md` with headings exactly `#### L1 - <name>` (under `### Location prompts`), `#### C1 - <name>` and `#### S01 - <scene name>`; `check-assets.mjs` reads these headings. Draft the shot prompts into `## Shot direction`. Then write `PROMPTS.md` from the template in [prompt-pack.md](prompt-pack.md): every part, the order of work, and the cost summary. It is much easier to copy from than PRODUCTION.md or a long chat message. Only Flow clips need scene images; scenes built in HyperFrames (UI cuts, cards) get none, and the pack lists them under "Not generated".
2. Write the two agent briefs (`AGENT-CHARACTER-SHEET.md`, `AGENT-SCENE-FRAMES.md`) from [agent-briefs.md](agent-briefs.md), and create the drop folders: `images/locations/`, `images/characters/`, `images/scenes/`.
3. Tell the user, compactly:
   - **Order:** locations first (L1, then the sheets with L1 attached). Then the characters: save each as `images/characters/C1.png` (png, jpg or webp). Then each scene with its character sheets and location sheet attached: save as `images/scenes/S01.png`.
   - **Aspect:** scene images must be <aspect>. Character and location sheets are 16:9.
   - **What good looks like:** the same face and outfit as the character sheet, the same room as the location images, a clean flat green screen where marked, no garbled text.
   - **Where the prompts are:** `PROMPTS.md` holds every asset's prompt; parts 1-3 are theirs to generate now. Paste the location and character prompts in the message too, ready to copy.
   - "When they're all in the folders, run `/product-film` again (or just say they're ready)."
4. Set `Stage: 4-images`, `Waiting on: user`. Tick checklist item 4 only when the images pass the check below. End the turn.

## When the user returns: check the images

```bash
node <skill-dir>/scripts/check-assets.mjs . --stage images
```

It checks locations, characters and scenes, and lists missing IDs and unexpected files. If anything is missing, tell the user exactly which IDs and stop again. Mark each delivered asset `DONE` in `PROMPTS.md`.

When all are present, look at every image and check:
- **Identity:** each scene's characters match their `C*` image (face, hair, outfit, signature detail)
- **Aspect:** scene images are the film's aspect ratio (`ffprobe` or the image dimensions)
- **Green screens:** solid, evenly lit, unobstructed, facing the camera
- **Composition:** the shot size and angle the scene asked for; nothing garbled

For any image that fails, give a corrected prompt for **that ID only**, explain the problem in one line, and stop again. When all pass, tick checklist item 4 and move to stage 5 (casting) in the same turn.
