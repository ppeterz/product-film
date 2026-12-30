# Stage 6: Shooting in Flow (Omni or Veo)

Goal: one selected take per shot in `clips/`, made in Google Flow from the user's scene images, with every credit batch approved by the user.

Use the built-in browser pane (`mcp__Claude_Browser__*`), where the user signs in to Google themselves, or Claude in Chrome (`mcp__claude-in-chrome__*`) when it connects. Read [flow-notes.md](flow-notes.md) first, and update it with anything you learn about the current Flow interface.

## 1. Shot plan and shot economy

Write `## Shot direction` in `PRODUCTION.md`: one entry per Flow clip. A clip is about 8 seconds, longer than most reference shots, so **get several cuts from one clip** where the setup allows:
- Two consecutive reference shots in the same place with the same people become one clip, cut in two in the edit.
- Wide-then-close coverage: generate the wide shot and make the close-up as a punch-in in the edit (1.2-1.25x holds up on a 1080p upscale).
- End cards, prompt cards, and full-screen UI moments need no Flow clip; HyperFrames builds them.
- A camera move that must keep framing (a slow push on a wide) is shot **locked off** and pushed digitally in the edit.

Record `Cuts from this clip` on each entry. Fewer clips means fewer credits.

The shot prompts were drafted at stage 4 (`## Shot direction` and `PROMPTS.md` part 5). Refine each one now against its actual start frame: who stands where, and props exactly as they appear. Keep the pack in sync: every reshoot's revised prompt goes into part 5 too, with the take it produced and its status.

## 2. Model

Prices per 8 s 720p output (2026-10-18): Veo 3.1 Lite 10, **Omni 1.1 Flash 12**, Veo 3.1 Fast 20, Veo 3.1 Quality 100. All take the scene image as the start frame and generate audio.

Shoot the hardest dialogue shot on Omni 1.1 Flash and on Veo 3.1 Fast with the same prompt, and let the user choose. On the first film the user chose **Omni** for its natural acting and camera feel once it was directed in the Omni style below. Veo plays comedy bigger but burns in subtitles more easily. Change one variable at a time when comparing.

## 3. Video prompts

Each clip starts from its scene image (`images/scenes/SNN.*`) as the **first frame**. The prompt describes what happens *after* that frame, in the Omni style that worked:

```prompt
Camera: <handheld documentary-style medium shot ... with a very subtle, natural handheld drift like a real camera operator, easing slightly closer | static locked-off wide shot, as if on a tripod; the camera stays perfectly still>. One continuous take, no cuts. Action: <who is where (name the frame side for anyone who moves); props described exactly as they are in the first frame; actions in time order, each reaction with a physical beat ("eyebrows shooting up", "smile grows", "glances from the screen to the lens and grins")>. <Short look reminder> says, <exact emotion word: "in quiet, delighted disbelief" not "stunned">, in a <voice card in 8-12 words> voice: "<line>". Natural, understated, believable reactions with real micro-expressions, no exaggerated mugging. Keep <faces, outfits and accessories> exactly as in the first frame. Ambience: <room sounds>. No background music. No brand logos. <STYLE BIBLE verbatim>.
```

- **Never write "no subtitles" or "no on-screen text":** it invites burned-in subtitles on Veo. Leave the words out entirely.
- **Describe props as they are in the first frame** ("his clear safety goggles over his eyes exactly as in the first frame"); a contradiction makes the model add a second copy.
- **Gaze:** for a character who must keep their eyes down while speaking, make it the first and last instruction, give the line "to nobody in particular" while their hands keep working, and don't mention the camera or lens anywhere.
- **Camera:** a "slow glide/push" on a deep wide travels far and pushes people out of frame, and a distance limit is ignored. Use locked-off ("The camera never moves", with no other camera-move words) and add the push in the edit.
- **Lines:** one spoken line per character per clip is ideal, two short lines at most. Write each character's voice description the same way every time; even though stage 7 re-voices the line, it gives better lip movement and delivery.
- **Green-screen shots:** "holds the open laptop steady ... its screen a solid, flat, evenly lit chroma green the whole time and fully visible; fingers on the edges". Handheld drift is fine; stage 8 tracks the screen.
- Ask for "no background music": music is added in the edit, and stage 7 needs clean speech.
- **Hooks and object-to-lens exits** (step-3): make the move the first action ("in the first second she lowers her headphones onto her head") or the last one ("after about five seconds she raises her open palm towards the lens"), with nothing else competing. Omni keeps a hand meant to fill the lens at arm's length (sound-only S01, 2026-10-21), so plan the edit's push-in into the cut (step-8) rather than a reshoot.
- **Silent shots:** "she keeps her lips closed in a smile the whole time and does not speak", and no quoted words anywhere: Omni lip-syncs a quoted word ("as if to say 'easy'") even in a silent shot.
- **A start frame that already shows the brand** (a sign, poster, whiteboard, screen or packaging with the product's name): leave out "No brand logos" and write "keep the <sign> and its lettering exactly as in the first frame". The contradiction invites the model to blur or rewrite the lettering.

## 4. Batches and credits (STOP before each)

1. **Batch 1 is a calibration batch:** 1-2 clips (the hardest dialogue shot and one product shot), one take each. It shows how identity, lip sync, and the green screen hold before money is spent on the rest.
2. Later batches: 4-6 clips, 1 take each by default; reshoots go into the next batch with the prompt change written down.
3. **Before every batch**, read the balance (account menu) and the "Generating will use N credits" line. Tell the user which shots, which model, the total, and the balance after. Set `Stage: 6-batch-approval`, `Waiting on: user`, and end the turn. A batch runs only after an explicit yes for that batch.

## 5. Generate (after approval)

For each clip in the batch:
1. Check every setting before generating, because the chip can reset after a reload: Video, Frames, aspect, model, resolution, length, count. Then attach the scene image in the Start slot through the asset picker; the page can't fetch local files.
2. Paste the prompt and generate. Flow queues generations, so set up the next clip while the last renders.
3. Read the balance after the batch and log it in `## Credit log`. Log each take by its edit id (`/edit/<id>`), not its auto title, which can repeat.

## 6. Review in the page, then download (ask first)

Review before downloading:
- **Frames:** open the clip, pause it, seek with JS (`v.currentTime = t`, wait for `seeked`), and zoom the video rect. Five samples across 8 s show identity, action, and burned-in text.
- **Gaze:** enlarge the face with a temporary CSS scale.
- **Audio:** play muted for about 2 s and compare `webkitAudioDecodedByteCount` before and after; growth means the clip has an audio track.
- **Camera stillness:** draw the first and last frames to a canvas and patch-match static areas.
- The user must watch the takes for performance and lip sync.

**Check every frame the edit will use for real brand logos** (learned 2026-10-28, walk-and-talk film): Omni drew an HP logo on a plain laptop lid as it opened, and a partial one on the closed lid in another clip, although every prompt said "No brand logos". Crop the prop at several times across the cut range. Fixes, cheapest first: cut before the logo appears; on a still camera, a soft patch in the prop's own colour (inside the shot's zoom wrapper so it rides any push); a reshoot only if neither works.

Pass a take only if:
- **Identity** holds: face, hair, outfit, and signature detail match the `C*` image throughout.
- **Action** matches the direction; no morphing hands, melting objects, or jump artefacts.
- **Dialogue** is the line as written, spoken by the right character, with no burned-in text.
- **Green screen** (product shots): clean, flat, and visible over the range the edit will use.

When every shot has a selected take, list them with sizes (a HEAD request on `video.currentSrc` gives `content-length`) and ask before downloading. **1080p upscaled downloads cost 0 credits on Pro** (4K is Ultra-only, 50 credits): in the clip editor, the top bar's **Download media** button > 1080p upscaled (older layout: ⋮ > Download media > 1080p). Do one at a time, about 1 minute each. Move each file from the Downloads folder to `clips/SNN-tN.mp4` and check it with `ffprobe` (1920x1080, 24 fps, AAC).

Fill the `## Takes` table with the reason for each choice, and mark the chosen take **SELECTED** in its row; `check-assets.mjs --stage clips` reads that mark. Run it, tick checklist item 6, and continue to stage 7. Screen inserts are built in stage 8, on the exact cut ranges.
