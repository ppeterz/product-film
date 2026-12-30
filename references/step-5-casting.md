# Stage 5: Casting voices (ElevenLabs)

Goal: one approved ElevenLabs voice ID per speaking character (and the narrator, if there is one), saved in `PRODUCTION.md`, so every line in the film is re-voiced with the same voice.

Preflight: `node <skill-dir>/scripts/elevenlabs.mjs check` must succeed. It prints the plan and remaining credits; note the number for the credit log.

**Plan check (learned 2026-10-18):** on the **free** plan, voice design through the API is refused ("only available on a paid plan"), and free-plan output is not licensed for commercial use (attribution required). If `check` says `free`, stop before spending credits and tell the user: a commercial film needs a paid ElevenLabs plan. Free accounts also **cannot use library voices through the API** (402 "Free users cannot use library voices via the API"); only ElevenLabs' premade voices work, and those have no African accents. Offer: (a) add $5 of pay-as-you-go credits or upgrade, then cast from the library (and design, on a paid plan); (b) the ElevenLabs website through the user's Chrome, where free-allowed library voices work (`search --free` lists them), slower and every download needs the user's OK; (c) no ElevenLabs: Veo's own dialogue voices, with an identical voice description in every shot prompt. Library search (`search`) works on the free plan and costs nothing; for a personal (non-commercial) film the free plan's licence is fine, with attribution.

**Website route (free plan; how the first film was cast, 2026-10-18):** in the browser pane, ElevenLabs > Text to Speech. Shortlist 2 library voices per character with `elevenlabs.mjs search --free` (free, no credits), then audition each with the character's own lines. Mechanics:
- **Voice picker:** search by the full voice name, hover the row, then click its **Use** button, which only appears on hover. Many voices share first names, so check the row's full label.
- **Cost:** Eleven v4 makes 2 takes per generation at about 1 credit per character. A round of 10 voices × 2 takes cost about 1,500-1,900 credits, and a second round with Auto-tag cost about 1,950 more. Say the estimate and ask before each round.
- **Reuse:** every take stays in the History tab. A take that already says a line (e.g. an off-screen line) can be downloaded and used later for free.
- **Cards to dismiss:** dismiss "Introducing …" announcement cards with their X. Never press Upgrade or Subscribe; an "Only N% of your monthly credits remaining" pop-up closes with its X.

Learned on the creator-ad film (2026-10-20):
- **Two accounts:** the website the user is signed in to can be a different ElevenLabs account from the API key, with its own balance. Read the balance on the website ("N credits remaining" under the text box; it goes stale after a generation, so reload) and quote that one for website spends.
- **Library search in the picker:** the voice picker's own search covers only the user's voices; use **More voices** for the library, clear the search box between searches (it keeps old text), find the row's `Select <full name>` button by ref, and confirm the chip changed.
- **Audition only what the user picks.** Offer a free shortlist with one line each (accent, energy, what it suits) and let them choose; one voice cost 250 credits for a 250-character script.
- **Make the audition the narration:** for a narrator, audition with the film's full script. If the voice is approved, the same takes become the voiceover at no extra cost.
- **Test only what's in question:** when the user disliked just the opening, a 76-character retest of the first sentence settled it, rather than a 255-credit full regeneration.
- **History downloads:** hover a row, click its download icon, and pick the top **MP3 44.1 kHz** item. A file can land up to a minute later; watch Downloads and move each file straight to `voices/C1-<voice>-<take>.mp3` (two takes of a generation can share one size: compare checksums, not sizes).

## 1. Audition script

The voice briefs and audition scripts drafted at stage 4 are in `PROMPTS.md` part 4; refine them there. For each speaking character, the audition text is **their actual lines from the story**, joined into one passage. If they have fewer than about 20 words, add one neutral in-character sentence so the audition is long enough to judge.

**Eleven v4 Auto-tag (user preference):** always audition with expressive audio tags. On the website, press Auto-tag (free), review the tags against the character (swap any that fight the voice card, e.g. [annoyed] -> [deadpan] for a dry character), then generate. Through the API, write the tags into the text yourself. Keep the tagged lines in `PRODUCTION.md`: they become the delivery reference for the shot prompts and the final dialogue.

**Tuning the tags (learned 2026-10-20; the default taste is calm and natural):**
- **Auto-tag has no settings.** Its chevron opens a tag picker (Emotion, Delivery, Vocalizations, characters, sound effects). The tags are free text: `[warmly]` and `[satisfied]` aren't in the picker but v4 follows them.
- **Openings:** Auto-tag put `[excited]` on the first word, so the voice started on a high note the user called unnatural. Open with `[warmly]`, add `[short pause]` after a vocative ("Teachers..."), and lift only on the payoff word (`[playfully] ... FREE?!`).
- **Endings:** punctuation shapes them. "done." lands softer than "done!", and the full stop mattered as much as the tag.
- **Stability:** toward Creative, tags come through more strongly and takes vary more (where over-acted reads come from); toward Robust, delivery is steadier and calmer. Default middle, or nudge toward Robust for a calmer read.
- **The same wording goes into the Flow prompt** for an on-camera line ("starting at her natural, relaxed speaking pitch ... lifting into delighted disbelief only on the word FREE"). The Voice Changer keeps Flow's melody, so the tags alone can't fix a high start in a lip-synced line.

## 2. Two ways to find a voice: offer both when useful

**A. Design a voice from the voice card** (best when the card is specific):

```bash
node <skill-dir>/scripts/elevenlabs.mjs design "<voice description>" voices --name C1 --text "<audition text>"
```

The description turns the voice card into prose: gender, age, pitch, pace, accent, texture, emotion and delivery, e.g. "Woman in her early 30s, mid-low warm voice, relaxed conversational pace around 150 words per minute, light London accent, slightly amused, close-mic intimate delivery." It writes 2-3 previews (`voices/C1-design-1.mp3`...) plus `voices/C1-design.json` with their `generated_voice_id`s.

**B. Pick from the voice library** (best for common voice types):

```bash
node <skill-dir>/scripts/elevenlabs.mjs search "<keywords>" --gender female --age young --accent british
node <skill-dir>/scripts/elevenlabs.mjs tts <voice_id> "<audition text>" voices/C1-lib-<name>.mp3
```

Audition 2-3 library voices with the character's own lines rather than the library's generic previews.

## 3. Present the auditions (STOP)

Send the audition files to the user (`SendUserFile`), grouped by character, each labelled `C1 option 1`, `C1 option 2`... with one line on how it differs. Ask the user to choose one per character, or describe what to change ("older", "less polished", "more energy"). Set `Stage: 5-casting-approval`, `Waiting on: user`, end the turn.

Redesign only the characters the user asked to change.

## 4. Lock the voices

For an approved **designed** preview:

```bash
node <skill-dir>/scripts/elevenlabs.mjs save-voice <generated_voice_id> "<Film> C1 <Name>" "<voice description>"
```

For an approved **library** voice not yet in the account:

```bash
node <skill-dir>/scripts/elevenlabs.mjs add-shared <public_owner_id> <voice_id> "<Film> C1 <Name>"
```

Each prints the final `voice_id`. On the website route, record the voice's exact library name and ID instead (the Voice Changer selects voices by name). Write it into the `Characters` table and into `PROMPTS.md` part 4 (status `DONE`, with the final tagged audition script), read the balance again (`check`, or the "N credits remaining" line on the website), log the credits used, record the decision, tick checklist item 5, and continue to stage 6 in the same turn.
