# /product-film

A [Claude Code](https://claude.com/claude-code) skill that directs a short film or ad for the product in your current project folder. Give it a reference video you like, and it plans, shoots, voices and edits an original film with that rhythm and look, using real screenshots of your product.

It can make:

- **A character drama:** a short story with several characters and dialogue.
- **A creator ad (UGC):** one presenter hooks the viewer, then shows the real product on a laptop.
- **A sound-only creator ad:** a silent hook, captions and music.
- **An edit of your own clips:** a "day in my life", vlog or recap (`--footage`).

## Install

The same command works in PowerShell, macOS and Linux:

```
git clone https://github.com/ppeterz/product-film "$HOME/.claude/skills/product-film"
```

Start a new Claude Code session, then type `/product-film`.

To update later:

```
git -C "$HOME/.claude/skills/product-film" pull
```

## Use

Run it from your product's project folder:

```
/product-film                                  # resume, or start with no reference
/product-film path/to/reference.mp4            # start from a reference video
/product-film ref.mp4 make it 15s, vertical    # overrides in plain language
/product-film --footage a.mp4 b.mp4 c.mp4      # edit your own clips
```

Files go in `product-films/` on your Desktop, not in your project. Progress is saved in `PRODUCTION.md`, so you can stop and resume. The skill is written to stop for your approval at the story, the voices, each batch of paid clips and the final render.

## What you need

| For | You need |
|---|---|
| Everything | [Claude Code](https://claude.com/claude-code), [Node.js](https://nodejs.org) 22 or later, and [FFmpeg](https://ffmpeg.org) on your PATH |
| Editing and rendering | The [HyperFrames](https://github.com/heygen-com/hyperframes) skills: `npx skills add heygen-com/hyperframes --all` |
| Shooting video clips | A Google account with [Flow](https://flow.google.com) credits, and a browser Claude can control |
| Voices | An [ElevenLabs](https://elevenlabs.io) account |

Footage mode needs only the first two rows.

Generating clips and voices spends credits on **your own** accounts. Prices and page layouts in the notes were recorded in October 2026 and will change.

## Before you publish a film

- Check the commercial-use terms of ElevenLabs, Google and any music you use. ElevenLabs' free plan did not cover commercial use when these notes were written.
- Label realistic AI-generated people where the platform asks for it.
- Use a reference for its style only, never its footage, music or likenesses.
- Get consent before using a real person's image.

## What's inside

- `SKILL.md`: the pipeline and rules
- `footage.md`: the mode for editing your own clips
- `references/`: a guide for each stage
- `scripts/`: Node scripts for analysis, screenshots, audio and screen inserts, with no npm dependencies

The worked examples come from real films made with the skill.

## Licence

[MIT](LICENSE)
