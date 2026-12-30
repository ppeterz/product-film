# Stage 2: Read the project and capture the product

Goal: a **product brief** and **real screenshots** of the product (`screens/P*.png`) that will be composited into the film.

## 1. Read the project

Same discipline as `/brag` step 1. Read in this order and stop when you can fill the product brief:

1. README, `package.json` (name, description), docs folder
2. The landing page or main entry (`index.html`, `app/page.*`, `pages/index.*`, `src/App.*`): headline, tagline, section headings, calls to action
3. Styles: CSS custom properties in `:root`, Tailwind config, theme files - exact background, accent and text colours, display and body fonts
4. Routes and key feature components: the screens a real user goes through. Find the **flow worth showing**: entry -> key action -> result
5. Seed data, fixtures, demo or example folders: realistic sample content to show on screen
6. `public/` or `assets/`: logo, icons, product imagery

Do not read build output (`dist/`, `.next/`, `build/`), lock files, `.git/`, env files (`.env*`), keys and credentials (`.pem`, `.key`, service-account JSON, `secrets/`, `credentials/`), or anything `.gitignore` excludes for those reasons.

Fill `## Product brief` in `PRODUCTION.md`. Every claim the film makes later must trace back to something here.

## 2. Decide the screens

From the flow worth showing, list 2-5 screens the film needs, each with an ID (`P1`, `P2`...): what state the screen is in (empty, mid-action, success), and roughly which beat will use it. Prefer the product doing its job over the marketing page.

**When to capture:** read the project (sections 1-2) before the story, but capture screens **after the story is approved**, so only the screens the script uses get captured.

**Signed-in products (preferred when the app needs a login):** capture from the user's own signed-in Chrome with the Claude in Chrome tools. Never sign in for the user; if the session signs out, stop and ask them to sign back in.
- Use saved content from the user's library or history rather than generating new items: generating can spend the user's plan allowance.
- Before capturing, hide upsell banners, trial pop-ups (close with their X, never accept) and anything personal (name, initials, email) with `javascript_tool` (`style.display = 'none'`). This changes only the open tab.
- Capture with `computer` action `zoom` on the region you need and `save_to_disk: true`, with **no `scale`** (scale also shrinks the saved file). Zoom saves a native-resolution PNG; plain `screenshot` saves a downscaled JPEG.
- Move the mouse out of the region first (`hover` in a corner): the pointer is captured.
- For a small UI element that will fill the frame (an action bar, a button), enlarge just that element in the page (`el.style.zoom = '2.2'`) and capture it; then re-locate it with a fresh screenshot, since the layout shifts.
- Stop animated hints or pulses (inject `animation: none !important`) so they are not captured mid-frame.
- Long pages: capture section by section and stack the parts later (`ffmpeg ... vstack`).
- Copy each saved file from the tool-results path into `screens/` right away.

Learned on the creator-ad film (2026-10-20):
- **Zoom can time out** (`Page.captureScreenshot timed out`) on heavy pages, even for half the window. Fall back to `screenshot` with `save_to_disk: true` and no `scale`: a full-window JPEG is sharp enough for a screen shown on a filmed laptop.
- **Record the viewport size.** `read_page` prints it (e.g. `Viewport: 2133x1038`) while screenshots come back at the coordinate frame (1519x784). That ratio is how much the UI was shrunk; the edit shows screens at true laptop scale ([phone-laptop-scenes.md](phone-laptop-scenes.md)).
- **Floating controls:** a deck viewer's prev/next pills rendered as blank dark pills and covered the sidebar. Hide such controls for the capture, like the avatar (find fixed elements in the bottom corners with `getComputedStyle(el).position === 'fixed'`).
- **Let the user steer the content.** The user swapped the deck for a better one by sending a screenshot of it. Ask, or offer two or three saved items, when the film shows a result.
- **Show states, don't trigger them.** Fill form fields to show them (typing is fine), but never press Generate (it spends the plan). Rebuild a loading state from the app's own source (the button markup and spinner) in the edit.
- **Free-plan facts come from the code** (plan limits, which options carry a "Pro" badge in the UI). Write them into the product brief: they bound what the captions may call free.
- **Public pages** (a home page) capture best headlessly: `capture-screens.mjs` at 1440x900 @2x gives a crisp 2880x1800 image at true laptop scale.

Learned on the walk-and-talk film (2026-10-28):
- **Sharp captures in the built-in pane:** its screenshots come out at the pane's own width (about 787 px), too soft for a laptop screen. Emulate the desktop viewport (`resize_window` 1440x900), hide the scrollbar, then scale the page with `document.documentElement.style.transform = scale(1440/787) translate(-tx px, -ty px)` (origin 0 0) and screenshot four tiles at (0,0), (653,0), (0,408), (653,408): one image pixel per CSS pixel. Each screenshot's saved JPEG path is in the tool result; stitch them with ffmpeg `crop` + `hstack`/`vstack`. Remove the transform and reset the viewport afterwards.
- **Pick saved content that matches the film's claim:** a film ending on "Start for FREE" should show something the free plan can make. Saved items often use paid-only options, so check each candidate and take a free one.

## 3. Get the product running (local or public apps)

Pick the first that works:

1. **Already running** - a dev server on a known port (check `package.json` scripts, `.claude/launch.json`, README).
2. **Start it** - use the project's own dev command (`npm run dev`, etc.). Run long-running servers in the background. If `.claude/launch.json` already exists, use it (the `run` skill's conventions apply); do not create one, since that writes into the project.
3. **Live URL** - if it will not run locally, ask the user for the deployed URL.
4. **Static** - a plain HTML project can be opened as `file:///...`. On Windows, Chrome fails on file paths longer than about 250 characters (`ERR_FILE_NOT_FOUND`); serve the folder on localhost instead (for example `npx serve`).

If screens need a signed-in state, use the project's own seed or test accounts on `localhost` only. If none exist, ask the user to provide a test account or a demo mode. Never use real customer data or the user's personal passwords.

## 4. Find the clicks, then capture

Explore the app in the built-in browser (`mcp__Claude_Browser__*`) to learn the URLs, selectors, and clicks that reach each screen state. Then encode them in a shot list and capture real PNG files headlessly:

```json
{
  "viewport": { "width": 1440, "height": 900, "scale": 2 },
  "shots": [
    { "id": "P1", "url": "http://localhost:3000/" },
    { "id": "P2", "url": "http://localhost:3000/new",
      "steps": [
        { "type": { "selector": "#title", "text": "Plan the launch party" } },
        { "click": "button[type=submit]" },
        { "waitFor": ".task-card" },
        { "wait": 500 }
      ] },
    { "id": "P3", "url": "http://localhost:3000/app", "viewport": { "width": 390, "height": 844, "scale": 3, "mobile": true },
      "steps": [ { "hide": [".cookie-banner", "#intercom"] } ] }
  ]
}
```

```bash
node <skill-dir>/scripts/capture-screens.mjs work/screens.json screens
```

Step types: `click` (selector), `type` ({selector, text}), `wait` (ms), `waitFor` (selector), `scroll` (pixels), `hide` (selectors), `eval` (JavaScript). The script uses its own temporary Chrome profile, so the user's browser and sessions are untouched.

**Viewport choice:** phone screens in the film get a mobile viewport (390x844 at scale 3); laptop or monitor screens get desktop (1440x900 at scale 2). Match whatever device the characters will hold or look at.

## 5. Check every screenshot

Look at each PNG. Re-capture if it shows a loading state, an error, a cookie banner, or dev overlays. If it shows personal data (real names, emails, customer records), replace it with plausible fictional stand-ins using an `eval` step and note that in `PRODUCTION.md`.

Fill the `## Product screens` table and tick checklist item 2.
