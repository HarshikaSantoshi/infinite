# Infinite

**There is always more within.**

**Created by Harshika Santoshi** — **Day 25** of the December daily build series.

**Live demo:** [https://infinite-universes.vercel.app/](https://infinite-universes.vercel.app/)

Infinite is an immersive, client-only interactive art installation. A world exists inside an object in another world. Look, move, click or tap to follow the thread through four authored environments and back into the cosmos.

No scores, quests, inventories, sign-in, tutorial walls, external assets, backend, or paid services. The whole viewport is the artwork.

## The loop

```
Cosmos ── crystal artifact ──▶ Botopia
Botopia ── workshop sculpture ─▶ Morph ── patterned aperture ──▶ Abyss
Botopia ── observatory lens ───────────────────────────────────▶ Abyss
Abyss ── luminous core ───────────────────────────────────────▶ Cosmos
```

This is a finite authored graph with a recursive loop, not an infinite zoom claim or procedural world generator. Back restores the previous camera pose; history is capped at eight steps.

## Worlds

- **Cosmos**: deep indigo/black space with a camera-oriented 3D fBm nebula sky using domain warp, separate emission and dust absorption layers, a dark diagonal dust lane, three depth layers of seeded stars, two shader-rendered spiral galaxies, and a clustered crystal relic with restrained selected-edge accents. Three seeded instanced crystal clusters, a slow comet with a tapered procedural trail and drifting dust, and a stylized curved-ring anomaly enrich the field. A lightweight procedural **Aurora Veil** adds five spatially separated curtain formations around the environment: the approved 0° pair plus distinct formations toward 90°, 180° and 270°, with varied heights, curvature, scale, intensity and emerald/turquoise/lavender-pink color balance. Tall silk-like vertical rays, fine filaments, broken emerald lower hems, gaps and subtle parallax preserve dark negative space, visible stars and separate nebulae; the crystal relic stays the primary focal point. Exploration adds bounded orbit, pan and forward/back drift plus five discoverable points of interest under Within Reach: the distant spiral, a quiet star nursery, drifting crystal shards, a luminous anomaly, and the Aurora Veil with a dedicated viewing composition.
- **Botopia**: a warm handcrafted floating island with layered soil/rock strata, visible path network with curbs and instanced cobble edging, garden beds, flower beds, benches, signs, street lamps, fences, solar array, rooftop vents/antennas, framed warm windows, workshop doors, barrels and a working gear, observatory details, charger indicators, scaffolded construction, resource crates, and ten inspectable robots with role accessories, visors, articulated arms, wheels, cargo, state-colored indicators, contact shadows and contextual role/task descriptions. Selecting a bot triggers a brief friendly wave/head tilt without changing its task. The camera can approach to near-street level, smoothly focus on places, and follow any selected bot performing its real simulated task. A slow ~160 s day/night cycle starts in daylight and can be previewed with the Night/Day control; night keeps warm windows and street lamps readable. Actual construction completion triggers a one-time visual celebration.
- **Morph**: a dark living sculpture garden with four distinct landmarks on lit pedestals: **The Gyroid** (marching-tetrahedra isosurface of `sin x cos y + sin y cos z + sin z cos x = 0` sampled within a compact periodic volume, with analytic smooth normals and subtle shader breathing), **The Knot** (a closed parametric trefoil swept tube with two slender companion strands), **The Bloom** (layered instanced curved petals that breathe open and respond to pointer proximity), and **The Seed** (a recursive nested lantern of copper, pearl and teal ribs cradling the existing patterned aperture portal). Each sculpture has direct raycast focus, an accessible list entry, contextual description and a smooth focus pose. The gallery keeps the portal recoverable even when edge-on while free orbit, pan and forward/back exploration remain bounded.
- **Abyss**: a GPU escape-time Mandelbrot shader at the curated location `(-0.814, 0.173)` with initial zoom `78`, smooth escape count, bounded adaptive iterations, a midnight/ultramarine/turquoise/amber/ivory cyclic palette, fine boundary filigree, cursor- and touch-centered zoom, pan, precision clamp and gentle idle drift. Four curated discovery regions (The Amber Spiral, The Seahorse Gate, The Small Garden, and the revised Tidal Filigree at `(-0.069, 0.90)`, zoom `20`) can be reached by drifting or free exploration. A small luminous core with partial arcs remains a stable, always-accessible portal back to Cosmos.

## Controls

| Input | Action |
| --- | --- |
| Drag / touch drag | Orbit or pan the current world; in Morph, pointer position also influences nearby surfaces |
| Shift-drag / right-drag / two-finger drag | Pan the camera target (or fractal coordinates in Abyss) |
| Wheel / pinch | Move forward/back or zoom within safe bounds; in Abyss, zoom is centered on the cursor or touch centroid |
| `Q` / `E` or `PageDown` / `PageUp` | Drift backward/forward within the current world's envelope |
| Shift + Left/Right arrows | Pan; Shift + Up/Down arrows move forward/back |
| Click / tap portal or object | Enter a portal, inspect or follow a bot, focus a place, inspect a discovery, replenish a resource patch, or boost the charger |
| Follow button / `Escape` | Enter or exit live bot-follow mode; Escape otherwise goes back |
| Click a Morph sculpture or list entry | Smoothly focus that sculpture and open its contextual description |
| Click the Morph gallery floor | Freeze or resume autonomous sculpture motion |
| Preview night / Return daylight | Preview Botopia's warm night state or return to daylight |
| Arrow keys / WASD | Orbit the camera |
| `+` / `-` | Zoom |
| `Enter` | Enter the first portal in the current world |
| `Space` in Morph | Freeze or resume |
| Back / Restart / Sound / Pause / Reduce motion | Minimal persistent controls |
| Within reach list | Accessible contextual list of current interactables, discoveries and regions; not a world selector |

Sound is synthesized locally with Web Audio, muted by default, and starts only after an explicit gesture. Pause stops autonomous motion and the Botopia simulation while keeping navigation available. `prefers-reduced-motion` is respected on load and can be toggled manually; reduced-motion travel uses a brief gentle dissolve without forced camera zoom.

Each world's poetic headline appears on arrival, then fades after roughly five seconds. Nonessential interface elements hide during portal transitions while Back, Restart, Pause, Sound and Reduce motion remain available. Approaching a portal or entering follow mode reveals a concise contextual hint; discovery and bot cards restore details on interaction.

## Architecture

```
src/
  App.tsx                    React overlay: editorial copy, controls, contextual list, bot card, fallback
  styles.css                 Responsive editorial UI, focus states, mobile layout
  engine/
    Experience.ts            Single renderer, scene, camera, rAF loop, world manager, input wiring, transitions, follow/focus/discovery state
    BaseWorld.ts             Shared world lifecycle, bounded orbit/pan/move camera, raycast hit resolution, disposal
    InputManager.ts          Pointer, drag/tap threshold, shift/right pan, two-finger pan/pinch, wheel, hover and capture
    transition.ts            TransitionMachine: pure transition state machine and reentrancy guard
    graph.ts                 Authored portal graph
    math.ts                  Cursor-centered zoom and screen raycasting
    random.ts                Mulberry32 seeded RNG and interpolation helpers
    audio.ts                 Optional low-volume synthesized ambience
    visuals.ts               Shared glow, emissive and material helpers
  simulation/
    BotopiaSimulation.ts     Pure deterministic simulation, BFS navigation, state machines
  worlds/
    Cosmos.ts                Layered nebula sky, depth stars, spiral galaxy shader, crystal relic
    Botopia.ts               Layered island, detailed settlement, expressive robots, interactive scenery
    Morph.ts                 Four parametric fold sheets, shader materials, fractal aperture portal
    Abyss.ts                 Curated fractal shader, pan/zoom, small luminous core portal
tests/                       Vitest unit tests for graph, transitions, simulation, input math
```

One `WebGLRenderer`, one canvas, one animation loop, one perspective camera and one scene manager own all four worlds. Each world implements `enter`, `exit`, `update`, `resize`, `hitTest`, `drag`, `zoom`, `pinch`, `getPose`, `setPose`, `setReducedMotion` and `dispose`, and exposes portal descriptors with target, world-space anchor, entry pose support, color and matching motif.

Worlds are created lazily and their geometry, materials, shaders and event-facing resources are disposed when leaving that world; the destination is instantiated and compiled before each transition. Botopia's pure simulation lives in `Experience`, so its state is preserved and paused while the world is absent, while its visual scene is rebuilt on re-entry. Remaining worlds and handlers are disposed when the experience unmounts. Per-frame updates allocate no new geometry; repeated stars, windows and foliage use shared geometry/materials where practical.

### Transition pipeline

All five portals use one reusable object-centered match-cut pipeline with per-portal approach distance, color and destination landmark:

1. **Approach** (`0–55%`): input locks and the camera eases toward the clicked object's actual world-space anchor until the object fills the frame.
2. **Crossing** (`55–72%`): the scene swaps while the landmark fills the frame. A brief, localized soft emission/occlusion bloom centered on the portal masks the handoff; there is no repeating pattern or black fade. The destination starts at a matched landmark pose: Botopia's close settlement, Morph's aperture, Abyss's curated fractal detail, or Cosmos's relic core.
3. **Arrival** (`72–100%`): the destination camera pulls back from that landmark to its composed default pose, or to the saved pose on Back. Abyss arrival interpolates zoom and center as well as camera position.

Default duration is 2.05 s; reduced motion uses 0.72 s with limited camera travel and a gentle matched dissolve. `TransitionMachine` blocks reentrant starts and reports `approach`, `crossing`, `arrival`, `switchedNow` and `complete`.

### Botopia simulation

- Fixed 10 Hz ticks with an accumulator; rendering interpolates robot visuals between positions.
- Ten seeded robots with id, name, role, accent, energy, cargo, state, target and path.
- States: `idle -> seek -> gather -> deliver -> recharge` as needed.
- BFS on a 15 x 15 walkable grid with building obstacles; targets resolve to the nearest walkable cell. Resource targets are reserved and released on state changes, with timeouts and replanning.
- Resource stock decreases only on gather; depot stock or construction progress increases only on delivery. Builder deliveries advance construction; non-builders fill the depot. The building's foundation, walls and roof visibly follow construction progress.
- Energy drains while moving and restores at the charging pad. Resources regenerate slowly and are bounded, preventing permanent stalls.
- Clicking a resource patch adds stock (bounded); clicking the charging pad adds charger supply (bounded). The accessible list provides the same actions.

### Abyss

The fragment shader uses aspect-correct coordinates, the curated location `(-0.814, 0.173)` at initial zoom `78`, a bounded adaptive iteration budget (80–120, hard loop cap 120), safe smooth escape coloring, a cyclic midnight/ultramarine/turquoise/amber/ivory palette, and fine boundary-only filigree over a dark interior. Zoom is clamped to `[0.7, 96]`; cursor-centered wheel zoom and touch-centroid pinch keep the point under the gesture fixed. Idle drift orbits around the current discovery center rather than resetting the visitor. Four curated regions are listed in the accessible interactables panel; choosing one glides center and zoom over 1.8 s. A small luminous core with partial arcs stays fixed in front of the fractal on desktop and portrait, so return access cannot be lost.

## Accessibility, lifecycle and performance

- Keyboard-operable controls and interactables, visible focus rings, semantic buttons, canvas label, live status announcements on world change and actions, and a dismissible bot detail panel.
- Drag threshold prevents accidental clicks after drags; pointer lock is not used.
- Resize/orientation updates the camera, renderer and worlds; mobile compositions keep the crystal and Abyss core on-screen.
- `visibilitychange` cancels rAF and pauses audio; returning resets delta time and resumes safely.
- WebGL unavailability shows an explanatory fallback with a retry action instead of a blank screen; `webglcontextlost` is also handled.
- Default DPR cap is 1.5 on desktop and 1 on mobile. Sustained frame times above 30 ms reduce DPR to 1.
- No external runtime requests, fonts, images, HDRIs, analytics or services.

## Limitations

- **Abyss precision is finite.** The zoom clamp at `96` keeps the curated range inside reliable 32-bit float precision; deeper zoom is intentionally blocked before visible numeric collapse. No arbitrary-precision implementation is included.
- Transitions are authored match cuts with matched landmark framing and a localized emission crossing, not literal continuous geometry across unrelated renderers.
- Morph's Gyroid is a marching-tetrahedra isosurface sampled in a compact periodic volume (resolution 24); cut boundary openings are intentional and it is not an infinite sheet. Its shading is physically inspired analytic/procedural lighting, not true refraction or path tracing. Environment maps for Cosmos and Morph are procedural data textures; no external HDRI is used.
- Botopia pathfinding is BFS over a small grid, sufficient for the authored island. Robots are not physics-simulated. Decorative props are placed beside main paths and outside portal hit targets. The day/night cycle is visual only; it does not alter simulation rules.
- The Vite production bundle is 873.25 kB minified (241.24 kB gzip), mostly Three.js; it triggers Vite's 500 kB chunk-size warning. Source maps are disabled for release. This is a single-canvas installation with all worlds loaded lazily, not a route-split app.
- State does not persist across page reloads. Restart returns to Cosmos and clears portal history; Botopia simulation state, daylight preview and the one-time celebration flag are preserved across in-session visits. Leaving Botopia releases follow mode; Back restores the saved camera pose, not an active follow lock.
- Exploration is intentionally bounded by per-world pan radius, pitch, distance and zoom clamps. Botopia close views are not collision-simulated against every roof or tree.
- Ambient sound is deliberately minimal and optional.
- Browser smoke and FPS were observed in Chromium headless on this machine's Intel Iris Xe D3D11 renderer. Software SwiftShader was much slower (about 13 FPS on Cosmos) and is not representative of GPU performance. Mobile FPS was not benchmarked on a physical phone.

## Local run

Requires Node 20+ and npm.

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
npm run preview
```

`npm run dev` serves on port 5173. `npm run preview` serves the production build on port 4173.

## Deployment

Live deployment: [https://infinite-universes.vercel.app/](https://infinite-universes.vercel.app/). Static Vercel deployment, client-only. The checked-in `vercel.json` declares:

- framework: `vite`
- build command: `npm run build`
- output directory: `dist`
- `cleanUrls: true`

Import the repository into Vercel and deploy; no environment variables, serverless functions, API routes, redirects or rewrites are required. The site is a single static page with hashed assets in `dist/assets/` and metadata assets copied from `public/`. No commit, push or deploy was performed as part of this release preparation.

### Release metadata and assets

- `index.html` contains the page title, description, author, robots directive, SVG/ICO favicons, Open Graph metadata and Twitter `summary_large_image` metadata.
- `public/favicon.svg` and `public/favicon.ico` are the site icons.
- `public/og-image.jpg` is a 1200 × 630 social card rendered from the project's own Cosmos scene.
- `og:image`, `og:image:secure_url`, and `twitter:image` use the absolute production URL `https://infinite-universes.vercel.app/og-image.jpg`.
- `og:url` and `<link rel="canonical">` point to `https://infinite-universes.vercel.app/`.
- No external fonts, images, analytics, cookies, secrets or runtime network requests are used.

## Verification

- `npm run typecheck`: passed.
- `npm test`: 5 files, 21 tests passed. Covers graph connectivity/loop, transition phases/reentrancy, seeded simulation determinism, BFS path validity, energy/cargo/resource invariants, delivery-driven construction, recharge energy restoration, cursor zoom math and bounds, exploration camera bounds, curated discovery data, four Morph sculptures/focus/portal recovery, Botopia daylight cycling, reduced-motion cycle freeze, greeting task integrity and celebration state.
- `npm run build`: passed (Vite 6.4.6; Three.js chunk-size warning noted above). `dist/` contains `index.html`, hashed CSS/JS assets, `favicon.svg`, `favicon.ico` and `og-image.jpg`; source maps are disabled for release.
- Release viewport/layout check: 48/48 checks passed across 9 viewport sizes (320×568 through 1440×900), all four worlds, Botopia day/night and open bot card on narrow mobile. No horizontal document/body overflow; brand, controls, Within Reach panel/list, caption, hints and bot card stay inside the viewport. Title, description, author, Open Graph/Twitter tags and all metadata assets returned HTTP 200; zero console/page errors.
- Production browser smoke: 100 checks passed in Chromium against `vite preview` using D3D11 hardware acceleration. Covered actual portal clicks through the complete loop, workshop and observatory branches, Back pose restoration, Restart, reentrancy, bot inspection/context, live bot following and Escape release, focus transitions, Cosmos POIs and pan/drift bounds, Morph sculpture focus, off-center Seed aperture, accessible portal recovery, pan/pointer/move/freeze, Botopia night preview and return to daylight, one-time construction celebration flag, Abyss curated region drift and synthetic touch-centroid pinch, accidental-activation prevention, real gather/deliver/recharge states under test-only acceleration, delivery-driven construction, resource/charger actions, pause while navigating, sound toggle, reduced motion, keyboard navigation, touch mobile viewport, WebGL fallback, no horizontal scroll and no external requests. No console or page errors were recorded.
- Observed FPS over 2-second rAF windows on Intel Iris Xe via ANGLE/D3D11: latest run Cosmos 60.5, Botopia 60.0, Morph 60.5, Abyss 60.5 (earlier runs measured 60.5 in every realm). Authored transition duration is 2.05 s; crystal wall time including four real-time screenshot captures varied from 4.3 s to 6.9 s depending on capture overhead, not on the transition itself.
- Real browser screenshots and video are in the gitignored `review/` directory: the labeled enrichment sheet `review/enrichment-contact-sheet.png`, Cosmos captures `enrichment-cosmos-default.png`, `enrichment-cosmos-relic.png`, `enrichment-cosmos-anomaly.png`, Botopia captures `enrichment-botopia-day.png`, `enrichment-botopia-street.png`, `enrichment-botopia-workshop.png`, `enrichment-botopia-night.png`, `enrichment-botopia-active.png`, `enrichment-botopia-celebration.png`, Morph captures `enrichment-morph-default.png`, `enrichment-morph-gyroid.png`, `enrichment-morph-knot.png`, `enrichment-morph-bloom.png`, `enrichment-morph-seed.png`, Abyss captures `enrichment-abyss-amber.png`, `enrichment-abyss-seahorse.png`, `enrichment-abyss-garden.png`, `enrichment-abyss-tidal.png`, `enrichment-abyss-seahorse-mobile.png`, world desktop/mobile captures, portal phase frames, `review/smoke-report.json`, the real-time full loop `review/enrichment-loop.webm`, and the WebGL fallback. Transition 01 frames use real shipped timing; transitions 02–05 use test-only 10x slow motion for reliable phase capture.

## License

MIT © 2026 Harshika Santoshi. See [LICENSE](LICENSE).
