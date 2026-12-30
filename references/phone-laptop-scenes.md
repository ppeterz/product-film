# Phone-over-laptop screen shots (creator ads)

Creator ads for a web or desktop product (TikTok/Reels "<audience>, this is free?!" style; the examples here were for teachers) show the product the way a creator films it: a phone held over a laptop, the screen tilted, the keyboard along the bottom, a cursor clicking, the page scrolling. Build these shots from **real screenshots on two still plates**, not Flow clips: no credits, perfectly legible UI, and every shot consistent. Generate all of a film's laptop scenes from one script so they share the rig.

**Other products:**
- **A mobile app:** the same rig with a phone plate, a hand holding a phone whose screen is flat green. The quad is the phone's screen, and the page is the app's own screen at phone size instead of a 1440x900 browser. The math is the same; untested.
- **A physical product:** there's no screen to composite, so the product is filmed in Flow like any other prop. Keep its real look from the user's photos, as stage 4 does for characters.

## 1. Plates (stage 4: the user generates them)

Two location prompts, both in the film's aspect, attached to the presenter's still so desk and light match:

- **L1, medium:** the whole laptop screen in frame, **all four corners visible**, filling most of the width, gentle perspective, keyboard in the bottom quarter, a plain unbranded laptop, a flat even pure green screen (#00FF00) with no glare, no hands.
- **L2, macro:** the phone close to the screen's lower edge; the green runs off the top and sides; the bezel crosses the frame slightly tilted; the top key rows in close-up, legends soft.
- **Reverse angle:** a plate looks at the laptop's screen, so the camera sits where the presenter sits, facing the other way from the presenter still. Open the prompt with that, as "the reverse angle of the attached image". Name what in the still is now behind the camera and out of view (the whiteboard, posters, shelves, the presenter). Describe what's behind the laptop (the far side of the room, softly blurred), and flip the light: a window on the left of the still is on the right of the plate. "Use the attached image only for the laptop, the desk and the props." Paste only the style bible's look sentences (grade, texture, creator look). Its camera position, light direction and room list describe the presenter's angle and pull the image back to it, with the laptop in front of the whiteboard.

Check: the corners are visible (L1), the green is flat, and there are no logos. Mac key names ("command") without a logo are fine.

## 2. Measure and key them

```bash
node <skill-dir>/scripts/plate-geometry.mjs images/locations/L1.jpg images/locations/L2.webp --frame 1080x1920
```

It writes `work/plates/<name>-keyed.png` (green turned transparent) and `geometry.json`. Use `frame.quad` (L1's corners in frame px, grown 3 px) for the homography, `frame.bottomEdge` (L2's bezel) to lay the macro along it, and `frame.plateCss` to place each plate.

## 3. The browser window

Inside the quad sits a generic browser at **1440x900** (a 16:10 laptop): a 34 px tab strip with traffic lights and one tab, a 42 px toolbar with an omnibox, then the page (1440x824). Keep it generic: no browser logos.

**True laptop scale.** Captures from the user's browser are downscaled screenshots of a wide viewport (the first run: 2,133 CSS px shown as 1,519 px). Squeezing that into 1440 px shrinks the UI to two thirds of a real laptop's and nothing reads. Show each screenshot at about 1.3-1.4 page px per screenshot px, centred on the action, inside a `.pz` wrapper whose overlays (masks, typed text, cursor) use **screenshot pixel** coordinates:

```js
// data-pz = "k, cx, cy, screenshot w, h": the screenshot point (cx, cy) at the page centre, clamped to cover the page.
const [k, cx, cy, iw, ih] = pz.dataset.pz.split(",").map(Number);
gsap.set(pz, { x: Math.min(0, Math.max(720 - cx * k, 1440 - iw * k)), y: Math.min(0, Math.max(412 - cy * k, 824 - ih * k)), scale: k, transformOrigin: "0 0" });
```

A public page captured headlessly at 1440x900 @2x (`capture-screens.mjs`) is already at laptop scale: k = 0.5 on the 2880 px image.

## 4. Map the browser onto the plate

Unit square to quad (Heckbert), scaled to the element, applied as `matrix3d` with `transform-origin: 0 0`; the keyed plate goes on top and supplies the bezel and keyboard:

```js
const W = 1440, H = 900, Q = [[tlx, tly], [trx, try], [brx, bry], [blx, bly]]; // frame.quad
const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = Q;
const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
const den = dx1 * dy2 - dy1 * dx2, g = (dx3 * dy2 - dy3 * dx2) / den, h = (dx1 * dy3 - dy1 * dx3) / den;
const M = { a: (x1 - x0 + g * x1) / W, b: (x3 - x0 + h * x3) / H, c: x0, d: (y1 - y0 + g * y1) / W, e: (y3 - y0 + h * y3) / H, f: y0, g: g / W, h: h / H };
quad.style.transform = `matrix3d(${M.a},${M.d},0,${M.g},${M.b},${M.e},0,${M.h},0,0,1,0,${M.c},${M.f},0,1)`;
const mapPt = (x, y) => { const w = M.g * x + M.h * y + 1; return [(M.a * x + M.b * y + M.c) / w, (M.d * x + M.e * y + M.f) / w]; };
```

**L2 macro:** no quad. Lay a large page div along the bezel (`transform-origin: 0 100%; rotate(<angleDeg>)`, its bottom edge just under `frame.bottomEdge`) and rebuild the one control the shot is about (a button) from the app's own markup at about 3x: crisper than an upscaled screenshot, and its real loading state (spinner + "Generating...") comes from the same source.

## 5. Framing, drift and action

- **Framing:** put a browser point at the frame's focus point (540, 820) at scale s, with `mapPt`, clamped so the plate always covers the frame. Creator framing is close: s = 1.8-2.2, so the screen fills the width and the keyboard shows at the bottom. At s = 1.45 the shot reads as "far away" and the UI is too small.
- **Camera moves:** tween between two framings. S02 opened at s = 3.0 on the omnibox while the URL typed, then pulled back to s = 1.9 as the page loaded.
- **Tilt to level** (a reference that opens the screen shot with the phone tilted, then rotates level while pushing in; the sound-only film's S02):
  - Put a `.cam` wrapper (1080x1920, `transform-origin: 540px 820px`, the focus point) around the `.rig`, and tween only its `rotation`. Then the rotation and the push ease on their own clocks. S02 used `rotation` 22 to 0 deg over 2.0 s (`power1.inOut`) on `.cam`, and the rig from `focus(700, 520, 1.75)` to `focus(854, 400, 1.95)` over the whole 3.83 s (`sine.inOut`). The phone levels off early while the push keeps going, as in the reference.
  - The sign matches what the reference shows. Text sloping down to the right is a clockwise tilt, a positive GSAP `rotation`.
  - **Coverage check:** a rotated frame needs much more plate behind it (a 1080x1920 frame at 22 deg needs about 1720x2185), so a tilted start can't be wide. Before writing any HTML, check every frame: map each frame corner back through the rotation and the framing, `P = F + R(-angle)(corner - (540, 820)) / s` with `F` the rig's focus point in plate px, and require it inside the plate with a margin for the drift (8 px). Fail the build if any frame breaks it. S02's worst margin was 33.7 px. GSAP tweens the rig's `x`, `y` and `scale` linearly in the eased progress, so recover `F` from those, not from interpolated focus points.
  - **End framing:** at s = 1.95 the 828 px headline is about 1,000 frame px wide, so it fits the 1080 frame with margins. A tighter push crops it, as the reference's own end frame does, but readable beats cropped. Put the caption in the empty band under the hero (here between the trust badges and the next section), not over the headline.
- **Handheld drift:** one `fromTo` per scene on a `.drift` wrapper (x/y ±5 px, rotation ±0.25°, scale 1 to 1.03, sine.inOut over the whole scene).
- **Phone look:** a soft diagonal glare and vignette over the screen, and `contrast(0.96) saturate(0.95)` on the page.
- **Action:** a macOS-style arrow cursor inside the `.pz` (so it gets the perspective), clicks timed to the spoken word (onsets.mjs on the narration), typing as per-character spans, a scroll as a strip moving under a fixed top bar and sidebar.
- **Honesty:** never add UI. You may hide personal data and blank a line that would mislead (a Pro-only curriculum under a "Free plan" caption), in the surrounding colour. Say so in PRODUCTION.md.

## 6. Structure (HyperFrames)

Each scene is a sub-composition (`compositions/sNN.html`: a `<template>` with its `<style>`, a `#root` with a matching `data-composition-id`, and a script whose timeline is in local time). Scope every query to the scene's own root, since scenes share one DOM. Reference assets as `../assets/...`. Generate the files from one script so the rig code has a single source. Mark the keyed plate images and the browser text with `data-layout-allow-occlusion`: the checker treats a keyed PNG as opaque.
