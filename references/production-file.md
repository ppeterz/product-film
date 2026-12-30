# PRODUCTION.md - the production file

`PRODUCTION.md` is the film's state and its plan in one readable file. Any session resumes from it alone. The user may read or edit it between sessions; if they changed something (a dialogue line, a scene duration), respect the edit and mention that you saw it.

## Rules

- Create it at the start of a new film. Update it at the end of every stage and after every user decision, credit spend, or take selection.
- `Stage` holds exactly one of the stage keys below. `Waiting on` is `user` at every STOP, otherwise `director`.
- IDs never change once assigned: characters `C1, C2...`, scenes and shots `S01, S02...`, product screens `P1, P2...`. Files, prompts, takes, and timeline entries all use them.
- Prompt headings use exactly `#### <ID> - <name>` (IDs `L1`, `L1-sheet`, `C1`, `S01`). `scripts/check-assets.mjs` reads those headings to know which images to expect.
- `PROMPTS.md` ([prompt-pack.md](prompt-pack.md)) is the copyable mirror of every prompt; when a prompt changes here, change it there in the same step.
- Dates are absolute (`2026-10-17`), never "yesterday".

## Stage keys

| Key | Meaning |
|---|---|
| `1-reference` | Analysing the reference, or proposing styles |
| `1-style-pick` | STOP: waiting for the user to pick a style (no reference) |
| `1-length-ok` | STOP: waiting for the user to accept the credit estimate or a shorter version (reference over 60s) |
| `2-project` | Reading the project and capturing screens |
| `3-story` | Writing the story |
| `3-story-approval` | STOP: story sent for approval |
| `4-prompts` | Writing character and scene-image prompts |
| `4-images` | STOP: user is generating images |
| `5-casting` | Designing or picking voices |
| `5-casting-approval` | STOP: auditions sent for approval |
| `6-shoot` | Shooting in Flow |
| `6-batch-approval` | STOP: waiting for approval of the next credit batch |
| `7-revoice` | Re-voicing dialogue |
| `8-plan` | STOP: edit plan, music route and costs sent for approval |
| `8-edit` | Building the HyperFrames edit |
| `8-preview` | STOP: preview sent, waiting for approval before the final render |
| `delivered` | Done |

## Template

````markdown
# Production: <Film title>

Project: <project name> (<absolute project path>) · Film folder: <absolute film-dir, on the Desktop>
Created: <YYYY-MM-DD> · Last updated: <YYYY-MM-DD>

## Status
- Stage: 1-reference
- Waiting on: director
- Next action: <one line>

## Checklist
- [ ] 1 Reference analysed / style chosen
- [ ] 2 Project read, screens captured
- [ ] 3 Story approved (STOP)
- [ ] 4 Prompts written, images delivered (STOP)
- [ ] 5 Voices cast and approved (STOP)
- [ ] 6 All shots selected (STOP per batch)
- [ ] 7 Dialogue re-voiced
- [ ] 8 Preview approved (STOP), film rendered

## Format
- Film type: character drama | creator ad (UGC) | creator ad (UGC), sound only
- Source: reference | default | user override
- Aspect: <16:9 | 9:16 | 1:1 | other>  ·  Resolution: <WxH>  ·  FPS: <n>
- Target duration: <s>

## Reference
- File: <absolute path, or "none">
- Duration: <s> · Shots: <n> · Average shot: <s>
- Analysis: reference/analysis.md, reference/contact-sheet-*.jpg
- Story shape: <beat -> beat -> beat>

## Style bible
<!-- The fixed block pasted into every image and video prompt. Concrete and visual. -->
```style
<camera/lens feel, framing habits, lighting, colour palette and grade, texture/film stock, set dressing, wardrobe era, motion style>
```
Editing: <cut rhythm, transition types, on-screen text style, caption style>
Sound: <music style and tempo, ambience, SFX density>

## Product brief
- What it is: <one sentence>
- Who it is for: <one sentence>
- Problem -> solution in the product's own words: <...>
- Flow worth showing: <entry -> key action -> result>
- Brand: background <hex>, accent <hex>, text <hex>, display font <name>, body font <name>
- Must-use copy: <verbatim lines>

## Product screens
| ID | Screen | File | Used in |
|---|---|---|---|
| P1 | <screen> | screens/P1.png | S04 |

## Characters
| ID | Name | Role in story | Speaks | Voice ID |
|---|---|---|---|---|
| C1 | <name> | <role> | yes | <filled in stage 5> |

### C1 - <name>
- Look (fixed, pasted into every prompt): "<age, build, face, hair, skin tone, wardrobe, signature detail>"
- Voice card: gender <..>, age <..>, pitch <measured Hz / band>, pace <wpm>, energy <..>, accent <..>, texture <..>, delivery <..>
- Fit with product: <ok, or what was adjusted and why>

## Story
| Scene | Ref beat / shots | Dur | What happens | Dialogue (who: line) | Product |
|---|---|---|---|---|---|
| S01 | Hook / ref 1-2 | 2.5s | <action> | C1: "<line>" | - |

Approved: <date or "pending">

## Prompts
<!-- PROMPTS.md (the asset prompt pack) mirrors these plus the voice, video, re-voicing and music prompts; update both together. -->
### Location prompts
#### L1 - <location>, wide establishing
```prompt
<empty-set prompt, no people>
```

### Character prompts
#### C1 - <name>
```prompt
<character sheet prompt>
```

### Scene image prompts
#### S01 - <scene name>
Uses: C1 · Product screen: none | P1 (green screen)
```prompt
<scene image prompt>
```

## Shot direction
#### S01 - <scene name>
Start frame: images/scenes/S01.png · Characters: C1 · Cuts from this clip: <1 or more>
```prompt
<Flow prompt (Omni or Veo), in the stage 6 style: camera, action with physical beats, props as in the first frame, dialogue, voice description, sound>
```

## Takes
| Shot | Takes | Selected | Screen insert | Notes |
|---|---|---|---|---|
| S01 | S01-t1, S01-t2 | S01-t2 | - | <why> |

## Stage 8 plan
| Time | Shot | Source (clip in-out) | Sound | Notes / move |
|---|---|---|---|---|
| 0.0-2.5 | S01 | S01-t1 1.3-3.8 | C1 line | <move into the next cut> |

Music route: <user track | Gemini | ElevenLabs (paid)> · Breaks: <times and why> · Open items: <...>

## Credit log
| Date | What | Count | Flow credits before -> after | ElevenLabs credits before -> after |
|---|---|---|---|---|

## Delivery
- film.mp4: <codec, size, fps, frames, duration, file size>; poster film.jpg from <t> (baked into frame 0)
- Checks: <LUFS, true peak, lip sync, frames>
- Credits, whole production: Flow <n>, ElevenLabs <n>, other <...>

## Decisions
- <date>: <decision and who made it>
````
