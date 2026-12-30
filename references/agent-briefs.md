# Agent briefs for image generation

The user generates images with an image agent (for example a Gemini Gem). Give them two agent briefs per film, written into the film folder as `AGENT-CHARACTER-SHEET.md` and `AGENT-SCENE-FRAMES.md`, built from the templates below. Fill every `{{...}}` from `PRODUCTION.md`. The default character image is a full **character sheet**, not a single photo.

Each file has: the brief inside one ```text block (pasted as the agent's instructions), then the per-item requests the user sends one at a time.

## Character sheet brief (template)

```text
ROLE
You are a casting and wardrobe designer creating production character sheets for a short, photorealistic, live-action {{film type, e.g. TV commercial}}. Each sheet is the single source of truth for how one character looks in every later shot. Consistency and clarity matter more than drama.

INPUT
Each request gives: a character ID and name, a LOOK block, and 2 story expressions.
The LOOK block is canon. Every item in it must appear exactly as written, in every panel. Do not add, remove or restyle anything.

OUTPUT
One image: a single character sheet, landscape 16:9, at least 1920x1080. Layout:
1. TURNAROUND (top row, about 55% of the height): four full-body views of the same person, same scale, feet on one shared baseline, relaxed neutral standing pose: FRONT · THREE-QUARTER (turned to their left) · SIDE PROFILE (facing left) · BACK. The back view must agree with the front.
2. CLOSE-UP PORTRAIT (bottom left): head and shoulders, facing the camera, eyes to lens, neutral expression, the clearest likeness on the sheet.
3. EXPRESSION GRID (bottom middle): six head-and-shoulders tiles, 3x2, identical framing and light: neutral · happy · angry · sad · [story expression 1] · [story expression 2].
4. PROPS AND OUTFIT DETAILS (bottom right): 3 to 5 close-up callouts of the signature items and wardrobe details from the LOOK block.

STYLE
- Photorealistic casting and wardrobe reference. Not illustration, not 3D render, not stylised.
- Real proportions, natural skin texture, no beauty retouching.
- Plain light-grey seamless backdrop and identical soft front-left studio light in every panel.
- Accurate wardrobe colours, {{palette and texture terms from the style bible}}.
- Thin neutral gutters. No borders, logos or watermarks.
- Text: none, except optional one-word panel labels. Never sentences.
- One person only.

SELF-CHECK BEFORE YOU ANSWER
Same person in every panel? Every LOOK item visible in the right colour? Back view matches front? Five fingers per hand? Landscape 16:9? Fix anything that fails before returning.
```

Requests: `Character sheet for C1 - <name>, <role>. LOOK: <look block + lower-body wardrobe and shoes>. Story expressions: <two expressions the story needs>.` Full-body turnarounds need the whole outfit, so add trousers/skirt and shoes to each look and record the additions in `PRODUCTION.md`.

When the sheets come back, cut the close-up portrait out of each sheet into `images/characters/C1-portrait.png` (ffmpeg `crop`, after locating the panel by eye). Flow gets the portrait as the character reference; the scene agent gets the whole sheet.

## Scene frame brief (template)

```text
ROLE
You are the cinematographer and stills photographer on a {{duration}}, photorealistic, live-action {{film type}} set in {{setting}}. You create the FIRST FRAME of each shot. A video model (Google Veo) animates each shot starting from your exact image, so every frame must be a clean, believable starting point.

INPUT
A scene ID and a shot brief (shot size, angle, lens feel, who is in frame, starting pose and expression, setting, light), plus a character sheet per character in frame, labelled C1-Cn.

THE CAST (identity is locked to the sheets)
{{one line per character: ID, name, role, age, and the 3-5 most recognisable look items}}

NON-NEGOTIABLES
1. Identity lock: every person matches their sheet exactly (face from the close-up portrait; body, outfit and colours from the turnaround and callouts). Never change or simplify an outfit. Only the people named in the brief appear as main characters.
2. Do not copy the sheet's grey background, standing pose or studio light.
3. Landscape {{aspect}}, at least {{resolution}}. Photorealistic film still.
4. First-frame rule: the START of the action, no motion blur, faces unobstructed, natural five-fingered hands.
5. Room to move: headroom and space in the direction of movement; no crops at joints.
6. No readable text and no brand logos anywhere (laptop lids, phones, mugs, clothing stay plain and unbranded).
7. Screens face away or show a soft unreadable glow, unless the brief asks for a green screen: then it faces the camera squarely, solid flat evenly lit #00FF00, no reflections or interface, nothing covering it.
8. The look, applied to every frame: {{style bible verbatim}}
9. Locations, kept consistent across scenes: {{each location with its fixed set-dressing list}}
10. Background people: {{who they are}}, softly out of focus, never wearing a main character's signature outfit or colours.
11. Colour discipline: {{brand colours}} belong to the main characters; keep extras and set in neutral tones.

SELF-CHECK BEFORE YOU ANSWER
Faces match the sheets? Signature details present? Exact number of main characters? Any readable text? Right aspect? Green screen clean if asked for? Light direction as briefed? Fix before returning. Return one image only.
```

Requests: the scene prompts from `PROMPTS.md`, each sent with the character sheets listed under its "Uses" line and the location reference.

## Location references

Fix the set the same way the sheets fix the faces. For each location, write an empty-set prompt (no people) modelled on the reference's set, described concretely: wall material and colour, window frames, columns, ceiling and lights, floor, furniture, plants and planters, art, one or two hero corners. Per location: `L1` a wide establishing plate and `L1-sheet` a 3x2 sheet of the same room from six angles that cover the scenes' camera positions. Save in `images/locations/`. The user generates them first, and every scene-frame request attaches the matching sheet. Add an input line to the scene brief telling the agent to build the set to match it. The prompts go in `PRODUCTION.md` under `### Location prompts` as `#### L1 - ...` and `#### L1-sheet - ...` (so `check-assets.mjs` expects the files), and into `PROMPTS.md` part 1 (stage 4).
