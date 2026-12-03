# 🏙️ Low-Poly Coin Drive

<p align="center">
  <img src="screenshot.png" width="260" alt="In-game screenshot: a low-poly car on a city street, HUD and touch buttons" />
</p>

A tiny, self-contained **three.js** web game. Drive a low-poly 3D car through a
small procedural city and collect every coin. Mobile-first, runs entirely in the
browser, and deploys straight to **GitHub Pages**.

## Features
- **Low-poly 3D city** generated procedurally in code (roads, sidewalks, tinted
  buildings, trees) — no external 3D asset files, so the repo stays tiny.
- **Elevated 3/4 camera** that smoothly follows the car ("top-down but 3D").
- **Arcade car physics**: accelerate, brake, reverse, speed-scaled steering, and
  collision with buildings + city bounds.
- **Coin collecting** for score, with a time-based win screen.
- **Controls**: on-screen touch buttons (mobile) + keyboard (WASD / arrows).
- **Performance-minded**: static geometry merged into a few draw calls, pixel ratio
  capped, single directional shadow that follows the car.

## Run locally
Option A — just open the file (simplest, uses the CDN import map):
```
open index.html
```
> Note: ES modules + import maps require a modern browser. Opening `index.html`
> directly from `file://` can hit CORS restrictions in some browsers. If that
> happens, use a local server below.

Option B — serve it (recommended):
```
# any of these work:
python -m http.server 8000
# or
npx serve .
# then open http://localhost:8000
```

## Deploy to GitHub Pages
1. Push this folder to a repository (or a sub-folder of one).
2. In the repo: **Settings → Pages → Source = GitHub Actions** (or "Deploy from
   branch" with `main` / root).
3. Because everything uses **absolute CDN URLs** and the entry script is a
   relative `./js/main.js` from `index.html`, there are **no base-path issues** —
   it works from both the site root *and* a repo sub-path.
4. Visit `https://<username>.github.io/<repo>/`.

> If your game lives in a sub-folder, make sure the `./js/main.js` script path in
> `index.html` still resolves relative to the HTML file (it already does).

## How it works / file layout
```
index.html      # canvas, HUD, touch buttons, overlays, import map
js/config.js    # tunable constants (city grid, physics, camera, coin count)
js/input.js     # keyboard + touch input -> { steer, throttle, brake }
js/car.js       # low-poly car model + arcade physics (update() -> next x/z)
js/city.js      # procedural city builder (merged meshes) + colliders + bounds
js/coins.js     # spinning/bobbing coins + collect logic
js/camera.js    # smooth follow / menu orbit
js/hud.js       # coin counter, speed, start/win overlays
js/main.js      # renderer, scene, lights, loop, collision, game state
```

## Browser support
Uses ES modules + import maps (via a CDN). Supported on modern browsers:
Safari 16.4+, Chrome 89+, Firefox 108+, Edge 89+. This covers virtually all
current mobile devices.

## Tuning
Most of the feel lives in `js/config.js`:
- `coins` — how many coins to spawn
- `car.*` — acceleration, top speed, steering rate
- `camera.offset` — how high/behind the camera sits
- `playfield` — how far the car can roam

City size comes from `blocks` / `blockSize` / `roadWidth` in the same file.
