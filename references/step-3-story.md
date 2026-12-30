# Stage 3: Write the story

Goal: a scene-by-scene story that keeps the reference's shape (or the chosen style's shape) and tells **this product's** problem and solution, approved by the user.

## 1. Map the product onto the story shape

Take the beats from stage 1 and fill each one with this product:

| Reference beat | Becomes |
|---|---|
| Hook | The moment the target user feels the problem, made specific to this product's audience |
| Problem | What goes wrong without the product, in the product's own words where possible |
| Discovery | The character meets the product: a real screen (`P*`) |
| Payoff | The result screen, and the character's life after |
| Logo / end card | Product name, the real tagline, call to action |

The reference decides rhythm and shape. The product decides content. If a reference beat does not fit (for example a romance beat for a payroll tool), adapt the beat and say why.

## 2. Cast the characters

Decide who the story needs, usually 1-3 characters. Each is the product's real audience, not a generic model:
- Who they are and why this product matters to them
- Their fixed **look** block: age, build, face, hair, skin tone, wardrobe, one signature detail that makes them recognisable across shots
- Whether they speak, and their **voice card** adapted from the reference speaker they replace

**Fit check:** compare each voice card with the product's audience and tone. If the reference voice clashes (a slow, laid-back drawl for a high-energy fintech product, a child's voice for a B2B tool), propose an adjustment and give the reason. Never silently copy a voice that does not fit.

Characters are original. They must not resemble the reference's actors or any real person.

## 3. Scenes, timing and dialogue

Write the `## Story` table. One row per scene (`S01`, `S02`...):
- **Ref beat / shots**: which reference shots it mirrors
- **Duration**: scene durations must add up to the target duration (count them)
- **What happens**: one or two concrete visual sentences
- **Dialogue**: who says what. Keep lines short: speech runs about 2.5 words per second, and Veo clips are about 8 seconds, so at most about 15 words per clip and usually far fewer. Original lines only.
- **Product**: which `P*` screen appears, and how: green-screen insert on a device, a full-screen cut to the UI, or none

**Product moments:** prefer a **full-screen UI cut** (an over-the-shoulder shot, then cut to the real screen animated in HyperFrames). Use a **green-screen device insert** only when the device is held steady and roughly facing the camera. A moving, tilted screen will not composite cleanly; a slowly drifting one can be tracked in stage 8 (`track-insert.mjs`).

**Dialogue timing is real time:** a two-speaker exchange with a reaction needs 4-7 s, not the reference shot's 2 s. Budget it now; give the time back from silent shots, or stage 8 will have to retime the cut.

**Creator ads (UGC):** the shape is a hook to camera (one Flow clip), then the how-to over the real screens, then the payoff. The presenter narrates the screens as a voiceover in the same voice; one caption per phrase, TikTok style, carried across cuts like the reference. Expect the real voice to run longer than the reference: the 11.0 s reference became 12.6 s because the lip-synced hook ran 2.75 s and the narration was kept whole. Plan the screen cuts as "cut just before each phrase" rather than fixed reference times, and say so in the approval message. Mirror the reference's how-to steps with the product's real steps (its own form, picker, Generate button), and end on a result the user's library already contains. **Sound only** (no voice): two scenes are enough, a silent hook under the meme caption, then one reveal shot of the product. Switch the caption to the product's line 3 frames before the cut, as the reference did. Leave the hook through an object-to-lens cut (below).

**Visual hooks: the first second moves.** A creator video opens on motion that resolves as the first word or caption lands, about 1 s in, never on a still pose. Pick one for the hook scene and write it into "What happens". The catalogue below is from a creator's "visual hooks to try" tutorial (2026-10-21), with how we make each:

| Hook | The move | How we make it |
|---|---|---|
| Top down | Something comes down into frame onto the presenter: headphones on, glasses down, a cap | Flow: start frame with the object raised, "in the first second she lowers..." |
| Side sit | The presenter enters from the side and sits into frame, mic or phone in hand, talking as they land | Flow. Untested: the start frame needs them already half in frame to keep their face |
| Close turn out | Starts right at the lens, then turns and steps back to a medium shot | Flow: start frame close and soft-focus |
| Sit back | Leans into the lens, then sits back as they start talking | Flow |
| Swipe down | A blurred colour frame swipes down onto the presenter | The edit: the clip enters from above with motion blur and a whoosh (step-8). No extra credits |
| Walk to camera | The presenter walks toward the lens while a title builds word by word ("VISUAL" / "HOOKS" / "TO TRY") | Flow plus the edit's title |

Trim the first 0.3-0.5 s of a Flow clip in the edit so frame 0 is already moving: a clip starts from its still start frame. The sound-only film started S01 at 0.45 s.

**The object-to-lens cut** is the smoothest way out of a shot. Something fills the lens: a palm, a page turning, a laptop lid, a person passing. The cut hides in those dark frames, and the next shot starts dark, blurred, or with an object sliding away. The sound-only film used her palm raised to the lens into the laptop shot. A creator's "art of smooth transitions" did it with a page turn and with a white sheet whipping past. When the story wants it, write the motion into both shots now, so the shot prompts (stage 6) include it.

**Cut moves and music beats:** mark where the reference's cut grammar and music breaks (stage 1, section 6) land in our story: which cut is the whip, which reaction shot leads into a prompt card, where a pointing finger can match-cut to the app cursor, which deadpan line gets a music stop, where the music drops for the reveal. Put these in a `Moves` note under the table so the shot prompts (stage 6) leave room for them, for example a held reaction before a zoom-through.

## 4. Send for approval (STOP)

Show the user, compactly:
1. The story shape and how the product fits it (2-3 lines)
2. The scene table
3. Characters: one line each, plus the voice card fields that need their ear (accent, texture, emotion) and any fit adjustments
4. The format and duration

Ask for an explicit approval or changes. Set `Stage: 3-story-approval`, `Waiting on: user`, end the turn. Fold in edits and ask again until approved, then record the approval date and tick checklist item 3.
