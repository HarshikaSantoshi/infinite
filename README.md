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

- **Cosmos**: deep indigo/black space with a camera-oriented 3D fBm nebula sky using domain warp, separate emission and dust absorption layers, a dark diagonal dust lane, three depth layers of seeded stars, two shader-rendered spiral galaxies, and a clustered crystal relic with restrained selected-edge accents. Three seeded instanced crystal clusters, a slow comet with a tapered procedural trail and drifting dust, and a stylized curved-ring anomaly enrich the field. The expanded procedural **Aurora Veil** drives five spatially separated curtain formations around the environment — the approved 0° pair plus distinct formations toward 90° (−X), 180° (+Z) and 270° (+X) — with varied seeds, heights, curvature, opacity, colour shift and pink-fringe weight. Tall silk-like vertical rays, fine filaments, broken emerald lower hems, gaps and subtle parallax preserve dark negative space, visible stars and separate nebulae while the crystal relic stays the primary focal point. Curtain planes are frustum-culled so only formations in view render. Exploration adds bounded orbit, pan and forward/back drift plus five discoverable points of interest under Within Reach: the distant spiral, a quiet star nursery, drifting crystal shards, a luminous anomaly, and the Aurora Veil with a dedicated viewing composition.
- **Botopia**: a warm handcrafted floating island with layered soil/rock strata, visible path network with curbs and instanced cobble edging, garden beds, flower beds, benches, signs, street lamps, fences, solar array, rooftop vents/antennas, framed warm windows, workshop doors, barrels and a working gear, observatory details, charger indicators, scaffolded construction, resource crates, and ten inspectable robots with role accessories, visors, articulated arms, wheels, cargo, state-coloured indicators, contact shadows and contextual role/task descriptions. Selecting a bot triggers a brief friendly wave/head tilt without changing its task. The camera can approach to near-street level, smoothly focus on places, and follow any selected bot performing its real simulated task. A slow ~160 s day/night cycle starts in daylight and can be previewed with the Night/Day control; night keeps warm windows and street lamps readable. Actual construction completion triggers a one-time visual celebration.
- **Morph — Musée Morphé, the Parisian-inspired sculpture museum**: an enclosed, explorable Beaux-Arts museum-palace drawing on the Louvre’s gilded Galerie d’Apollon and sculpture halls, the Palais Garnier Grand Foyer and grand staircase, and white château galleries. A long five-bay nave has a gilded coved ceiling with painted panels, dentilled cornices, acanthus frieze, fluted Corinthian columns with foliage/scroll capitals, tall arched dawn windows, arched mirrors, wall panels, wainscot and parquet de Versailles. A domed crossing has a colonnade, gilded ribs, coffered dome, oculus sky lens and marble medallion. West and east transept chapels hold living exhibits on marble pedestals with checker floors, coffered ceilings and arched windows. The apse has an elliptical gold-mosaic half-dome, arched niche, eight-step grand stair with balustrades and a raised dais. A sealed entrance wall carries glazed arched doors, a gilded inscription and painted tympanum. All architecture and ornament are procedural and procedurally textured: parquet, marble veining, gilded patina colour and roughness, bronze patina, coffers, dome, cove, painted ceiling scenes, mosaic, dawn sky, frieze, reliefs, plaques and light pools. Decorations include four crystal chandeliers, chapel sconces, draped marble Muses and Victories, bronze lamp-bearing stair figures with glowing orbs, marble busts, oval reliefs and gilded plaques. The four living mathematical exhibits remain: **The Gyroid** in the west chapel (marching-tetrahedra isosurface of `sin x cos y + sin y cos z + sin z cos x = 0`, resolution 24, analytic smooth normals, shader breathing), **The Knot** in the east chapel (closed `(2,3)` torus-knot tube with two slender companion strands), **The Bloom** at the crossing centre (four instanced rings of curved petals breathing open and responding to pointer proximity), and **The Seed** on the apse dais, off-centre and balanced by a marble Muse, cradling the patterned aperture portal to Abyss. Each has direct raycast focus, an accessible list entry, contextual description and smooth focus pose. Final lighting and materials use warm western directional sunlight, cool hemisphere fill, two restrained warm chandelier point lights, static soft architectural shadows (one-time 1024 shadow map, intensity 0.5), instanced contact shadows, merged sun pools and window light beams, polished parquet/medallion/checker, ivory marble with veining, antique gold with varied roughness, patina bronze, restrained crystal and chandelier glow, exposure 1.04 and subtle cool-neutral fog. Q/E walks the bounded orbit rig through the galleries; camera containment keeps orbit, pan and zoom inside the architecture; empty click or Space freezes autonomous motion. No external assets or HDRIs are used.
- **Abyss**: a GPU escape-time Mandelbrot shader at the curated location `(-0.814, 0.173)` with initial zoom `78`, smooth escape count, bounded adaptive iterations, a midnight/ultramarine/turquoise/amber/ivory cyclic palette, fine boundary filigree, cursor- and touch-centred zoom, pan, precision clamp and gentle idle drift. Four curated discovery regions (The Amber Spiral, The Seahorse Gate, The Small Garden, and the revised Tidal Filigree at `(-0.069, 0.90)`, zoom `20`) can be reached by drifting or free exploration. A small luminous core with partial arcs remains a stable, always-accessible portal back to Cosmos.

## Controls

| Input | Action |
| --- | --- |
| Drag / touch drag | Orbit or pan the current world; in Morph, pointer position also influences nearby surfaces and the camera stays inside the museum volumes |
| Shift-drag / right-drag / two-finger drag | Pan the camera target (or fractal coordinates in Abyss) |
| Wheel / pinch | Move forward/back or zoom within safe bounds; in Abyss, zoom is centered on the cursor or touch centroid |
| `Q` / `E` or `PageDown` / `PageUp` | Walk the orbit rig backward/forward within the current world's bounded envelope (in Morph, through the galleries) |
| Shift + Left/Right arrows | Pan; Shift + Up/Down arrows move forward/back |
| Click / tap portal or object | Enter a portal, inspect or follow a bot, focus a place, inspect a discovery, replenish a resource patch, or boost the charger |
| Follow button / `Escape` | Enter or exit live bot-follow mode; Escape otherwise goes back |
| Click a Morph sculpture, pedestal or list entry | Smoothly focus that sculpture and open its contextual description |
| Click the Morph gallery floor or empty architecture | Freeze or resume autonomous sculpture motion |
| Preview night / Return daylight | Preview Botopia's warm night state or return to daylight |
| Arrow keys / WASD | Orbit the camera |
| `+` / `-` | Zoom |
| `Enter` | Enter the first portal in the current world |
| `Space` in Morph | Freeze or resume autonomous motion |
| Back / Restart / Sound / Pause / Reduce motion | Minimal persistent controls |
| Within reach list | Accessible contextual list of current interactables, discoveries and regions; not a world selector |

Sound is synthesized locally with Web Audio, muted by default, and starts only after an explicit gesture. Each world has its own procedural ambient soundscape with a smooth 1.8 s crossfade on travel; pause fades audio to silence while keeping navigation available, and mute fades out and closes the audio context. `prefers-reduced-motion` is respected on load and can be toggled manually; reduced-motion travel uses a brief gentle dissolve without forced camera zoom.

Each world's poetic headline appears on arrival, then fades after roughly five seconds. Nonessential interface elements hide during portal transitions while Back, Restart, Pause, Sound and Reduce motion remain available. Approaching a portal or entering follow mode reveals a concise contextual hint; discovery and bot cards restore details on interaction.

## Architecture

```
src/
  App.tsx                    React overlay: editorial copy, controls, contextual list, bot card, fallback
  styles.css                 Responsive editorial UI, focus states, mobile layout, Morph legibility scrims
  engine/
    Experience.ts            Single renderer, scene, camera, rAF loop, cached worlds, idle prewarm, transitions, follow/focus/discovery state
    BaseWorld.ts             Shared world lifecycle, bounded orbit/pan/move camera, raycast hit resolution, disposal
    InputManager.ts          Pointer, drag/tap threshold, shift/right pan, two-finger pan/pinch, wheel, hover and capture
    transition.ts            TransitionMachine: pure transition state machine and reentrancy guard
    graph.ts                 Authored portal graph
    math.ts                  Cursor-centred zoom and screen raycasting
    random.ts                Mulberry32 seeded RNG and interpolation helpers
    audio.ts                 Procedural Web Audio soundscape engine: per-world graphs, generated reverb, limiter, crossfades, pause/mute cleanup
    visuals.ts               Shared glow, emissive and material helpers
  simulation/
    BotopiaSimulation.ts     Pure deterministic simulation, BFS navigation, state machines
  worlds/
    Cosmos.ts                Layered nebula sky, depth stars, spiral galaxies, crystal relic, five-formation Aurora Veil
    Botopia.ts               Layered island, detailed settlement, expressive robots, interactive scenery
    Morph.ts                 Museum orchestrator: living exhibits, focus/hit targets, lighting, shadow setup, bounded camera, aperture portal
    morph/
      architecture.ts        Procedural Parisian museum shell: nave/crossing/chapels/apse, parquet, marble, gilding, coffers, windows, arches, Corinthian capitals, painted ceilings, mosaic
      decor.ts               Procedural chandeliers, sconces, Muses/Victories/lamp bearers/busts, reliefs, plaques, contact shadows, sun pools and window beams
    Abyss.ts                 Curated fractal shader, pan/zoom, small luminous core portal
tests/                       Vitest unit tests for graph, transitions, simulation, input math and exploration bounds
```

One `WebGLRenderer`, one canvas, one animation loop, one perspective camera and one scene manager own all four worlds. Each world implements `enter`, `exit`, `update`, `resize`, `hitTest`, `drag`, `zoom`, `pinch`, `getPose`, `setPose`, `setReducedMotion` and `dispose`, and exposes portal descriptors with target, world-space anchor, entry pose support, colour and matching motif. Botopia’s pure simulation lives in `Experience`, so its state is preserved and paused while the world is absent.

Worlds are built lazily and cached in-session: leaving a world hides its root instead of disposing it, and portal destinations are prewarmed off the click path. Botopia and Abyss prewarm through a 1×1 scissored canvas render that uploads shaders, textures and geometry in the correct screen output space; Morph uses a faster compile-and-texture prewarm because full-scene 1×1 prewarming of its museum took several seconds and caused idle hitches. All remaining worlds are queued at startup, cheapest first, so warm portal clicks find the destination already built and compiled. `beginTransition` no longer compiles synchronously or leaves the destination visible during the approach phase, which removed multi-second freezes and double-rendered frames while preserving transition aesthetics and timing. Worlds are disposed on restart of the current world and when the experience unmounts. The tradeoff is that up to four worlds remain cached in memory during a session. Per-frame updates allocate no new geometry; repeated ornaments, statues, crystals and shadows use shared geometry, materials and instancing.

### Transition pipeline

All five portals use one reusable object-centred match-cut pipeline with per-portal approach distance, colour and destination landmark:

1. **Approach** (`0–55%`): input locks and the camera eases toward the clicked object’s actual world-space anchor until the object fills the frame.
2. **Crossing** (`55–72%`): the scene swaps while the landmark fills the frame. A brief, localized soft emission/occlusion bloom centred on the portal masks the handoff; there is no repeating pattern or black fade. The destination starts at a matched landmark pose: Botopia’s close settlement, Morph’s Seed aperture, Abyss’s curated fractal detail, or Cosmos’s relic core.
3. **Arrival** (`72–100%`): the destination camera pulls back from that landmark to its composed default pose, or to the saved pose on Back. Abyss arrival interpolates zoom and centre as well as camera position.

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

### Procedural audio

The earlier audio engine created three bare low-frequency oscillators (55 Hz sine, 82.4 Hz sine and a 110 Hz triangle) into a fixed 2.5% gain, with no filtering, envelope, reverb or world awareness. The 110 Hz triangle’s odd harmonics and the non-harmonic beating against 82.4 Hz produced a continuous buzzy/static-like drone on laptop speakers, identical in every world. An interim environmental-sound design was rejected in human listening review for resembling horns, machinery and construction noise. The final design is a gentle ambient musical composition built only from soft sine-based additive synthesis, warm pads, long natural decays, consonant D major / B minor chord progressions and a shared procedurally generated stereo convolution reverb; there are no noise layers, chirps, ticks, gear swells or harsh oscillator waveforms.

- **Cosmos**: celestial, dreamlike, delicate shimmering harmonies — Dmaj9 / Bm9 / Gmaj9 / Aadd9 pad progression with slow chorus/vibrato, a low warm sub layer, high celesta-like shimmer partials and a sparse rising arpeggio of soft glassy notes.
- **Botopia**: cozy, whimsical, soft music-box and wooden plucked tones — a lilting 16-step music-box phrase alternating between two melodies with rests, soft wooden kalimba/marimba plucks on chord roots, and a warm pad under D / Bm / G / A harmony.
- **Morph**: elegant, contemplative, soft piano-like notes and warm harmonies — a felt-piano additive voice (decaying harmonic partials, soft attack, low-passed warmth) playing sparse phrases with left-hand roots and fifths over a warm Dmaj7 / Bm7 / Gmaj7 / Aadd9 pad.
- **Abyss**: peaceful underwater atmosphere, fluid evolving chords — deep B/E sine layers with slow vibrato and stereo drift, evolving Bm9 / Gmaj9 / Dmaj9 / Aadd9 pad chords and sparse long-decay glass notes.

All sources use smooth attack/release envelopes and ramps, long exponential note decays, low-pass filtering and restrained velocities; no oscillator or scheduler leaks. World changes crossfade buses over 1.8 s, retiring graphs are stopped and disconnected after the fade, pause/resume ramps the master gain, mute fades out and closes the context, and repeated/rapid toggles are generation-guarded. The context is created only inside the Sound button gesture; if `resume()` is rejected by autoplay policy the engine leaves sound off, cleans up and stays silent. All audio is synthesized in-browser with no assets, dependencies or network requests.

## Accessibility, lifecycle and performance

- Keyboard-operable controls and interactables, visible focus rings, semantic buttons, canvas label, live status announcements on world change and actions, and a dismissible bot detail panel.
- Drag threshold prevents accidental clicks after drags; pointer lock is not used.
- Resize/orientation updates the camera, renderer and worlds; mobile compositions keep the crystal and Abyss core on-screen.
- `visibilitychange` cancels rAF and pauses audio; returning resets delta time and resumes safely.
- WebGL unavailability shows an explanatory fallback with a retry action instead of a blank screen; `webglcontextlost` is also handled.
- Default DPR cap is 1.5 on desktop and 1 on mobile. Sustained frame times above 30 ms reduce DPR to 1.
- Morph uses one static 1024 shadow map (generated once, `shadow.intensity = 0.5`) plus instanced contact shadows, merged sun pools/light beams and restrained additive glow; this keeps soft architectural shadows without per-frame shadow-map updates. Chandelier/crystal glow and fog are deliberately restrained.
- No external runtime requests, fonts, images, HDRIs, analytics or services. All museum architecture, textures, reliefs, plaques, chandeliers and patinas are generated procedurally at runtime.

## Limitations

- **Abyss precision is finite.** The zoom clamp at `96` keeps the curated range inside reliable 32-bit float precision; deeper zoom is intentionally blocked before visible numeric collapse. No arbitrary-precision implementation is included.
- Transitions are authored match cuts with matched landmark framing and a localized emission crossing, not literal continuous geometry across unrelated renderers. The Morph entry pose frames the Seed aperture and pulls back to the museum overview.
- **Morph is an authored finite interior, not an infinite museum.** The Gyroid remains a marching-tetrahedra isosurface sampled in a compact periodic volume (resolution 24); cut boundary openings are intentional and it is not an infinite sheet. Its shading is physically inspired analytic/procedural lighting, not true refraction or path tracing. Marble veining, gilded patina, bronze patina, painted ceilings, reliefs and plaques are procedural artistic approximations rather than scans; no external textures or HDRI are used. The architectural shadow map is static (generated once from the opening pose), so shadows do not animate as the living exhibits move; instanced contact shadows and sun pools provide additional grounding. The camera is constrained to authored interior corridors and never enters the side chapels or behind the apse screen.
- **World caching/prewarm tradeoff.** All four worlds are eventually cached in memory so warm transitions are fast; they are hidden when inactive and disposed on unmount/restart of the current world. Morph uses a lighter prewarm than Botopia/Abyss, so its first entry still uploads museum geometry and its shadow map (typically a few hundred milliseconds) before later visits are instant.
- Botopia pathfinding is BFS over a small grid, sufficient for the authored island. Robots are not physics-simulated. Decorative props are placed beside main paths and outside portal hit targets. The day/night cycle is visual only; it does not alter simulation rules. Botopia remains the heaviest draw-call world (~645 calls) and is most sensitive to host CPU contention in headless measurements.
- The Vite production bundle is 990.62 kB minified (277.13 kB gzip), mostly Three.js; it triggers Vite’s 500 kB chunk-size warning. Source maps are disabled for release. This is a single-canvas installation with all worlds loaded lazily and cached, not a route-split app.
- State does not persist across page reloads. Restart returns to Cosmos and clears portal history; Botopia simulation state, daylight preview and the one-time celebration flag are preserved across in-session visits. Leaving Botopia releases follow mode; Back restores the saved camera pose, not an active follow lock.
- Exploration is intentionally bounded by per-world pan radius, pitch, distance and zoom clamps. Botopia close views are not collision-simulated against every roof or tree; Morph close views use interior containment volumes rather than mesh collision.
- Ambient audio is fully synthesized Web Audio: four gentle musical soundscapes sharing a D major/B minor harmonic identity, generated convolution reverb, limiter and 1.8 s world crossfades. It is off by default and starts only after a user gesture. Fresh 30-second stereo WAV samples were captured from the live AudioContext into the gitignored `review/audio/` directory for human listening; final aesthetic approval and physical-phone speaker/headphone character remain manual checks.
- Browser smoke and FPS were observed in Chromium headless on this machine’s Intel Iris Xe ANGLE/D3D11 renderer. Host contention produced variable headless numbers (especially Botopia’s draw-call-bound frame rate); software SwiftShader is much slower and not representative. Physical-phone/Safari performance and speaker/headphone audio remain manual checks.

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

- `index.html` is verified to contain the page title, description, author, robots directive, SVG/ICO favicons, Open Graph metadata and Twitter `summary_large_image` metadata.
- `public/favicon.svg` (SVG) and `public/favicon.ico` (64 × 64 ICO) are the site icons and return HTTP 200 in the production preview.
- `public/og-image.jpg` is a 1200 × 630 JPEG social card rendered from the project’s own Cosmos scene and returns HTTP 200.
- `og:image`, `og:image:secure_url`, and `twitter:image` use the preserved absolute production URL `https://infinite-universes.vercel.app/og-image.jpg`.
- `og:url` and `<link rel="canonical">` point to `https://infinite-universes.vercel.app/`.
- `vercel.json` is verified as framework `vite`, build command `npm run build`, output directory `dist`, `cleanUrls: true`, with no functions, rewrites or environment requirements.
- `.gitignore` excludes `node_modules/`, `dist/`, `review/` (screenshots, reference images, recordings and review scripts), `HANDOFF.md`, `INFINITE_*.md`, logs, env files, secrets (`secrets/`, `*.pem`, `*.key`, `*.p12`), temporary files and caches. No secrets are tracked.
- No external fonts, images, analytics, cookies, secrets or runtime network requests are used.

## Verification

- `npm run typecheck`: passed.
- `npm test`: 5 files, 21 tests passed. Covers graph connectivity/loop, transition phases/reentrancy, seeded simulation determinism, BFS path validity, energy/cargo/resource invariants, delivery-driven construction, recharge energy restoration, cursor zoom math and bounds, exploration camera bounds, curated discovery data, four Morph sculptures/focus/portal recovery, Botopia daylight cycling, reduced-motion cycle freeze, greeting task integrity and celebration state.
- `npm run build`: passed (Vite 6.4.6; Three.js chunk-size warning noted above). Output: 990.62 kB JS / 277.13 kB gzip and 10.14 kB CSS / 2.85 kB gzip; `dist/` contains `index.html`, hashed CSS/JS assets, `favicon.svg`, `favicon.ico` and `og-image.jpg`; source maps are disabled.
- Production metadata/assets check: all required title, description, author, robots, canonical, Open Graph and Twitter tags verified in the served `index.html`; `og:url`/canonical/`og:image`/`twitter:image` point to `https://infinite-universes.vercel.app/`; favicon SVG, favicon ICO and 1200 × 630 OG JPEG returned HTTP 200; `vercel.json` fields verified; zero external runtime requests and zero console/page errors.
- Navigation smoke in production preview (Chromium, D3D11): actual portal clicks completed Cosmos → Botopia → Morph → Abyss → Cosmos, the Botopia → observatory → Abyss branch, Back to Botopia, Restart to Cosmos, focus for all four Morph sculptures, pause/resume, reduced-motion toggle, mobile portrait overflow check (none), single canvas, five Morph interactables, and the Morph aperture portal after focusing The Seed. All passed with no console/page errors and no external requests.
- Transition performance profile (headless Chromium, Intel Iris Xe ANGLE/D3D11): warm portal clicks had ~0.5–2.3 ms synchronous click cost; typical max rAF gaps were 0–50 ms with no long tasks. First Morph entry after a fresh prewarm showed a ~317 ms upload window, and a cold first click before idle prewarm completed showed ~133 ms gap; host contention occasionally produced larger headless rAF outliers without JavaScript long tasks. The authored transition duration remains 2.05 s (0.72 s reduced motion).
- FPS observed over 2 s rAF windows (headless Chromium on this machine’s Intel Iris Xe ANGLE/D3D11, subject to host contention): Cosmos 60.0–60.6, Abyss 60.6, Morph 48.9–60.6 desktop / 59.4–60.6 portrait, Botopia 26.7–60.6 under load (unchanged world; clean runs earlier measured 60.0–60.5). Morph uses 165 draw calls, ~307k triangles and 40 procedural textures in its default view.
- Audio verification (headless Chromium, live AudioContext, 30 s 48 kHz stereo WAV captures in `review/audio/`): initial state sound off with no AudioContext; enabling via the Sound button started a running context; actual-click navigation and portal transitions crossfaded and switched graphs for Cosmos → Botopia → Morph → Abyss → Cosmos while sound stayed on; pause capture was digital silence (peak/RMS −180 dBFS); resume restored sound; mute closed the old context (`closed`) and cleared refs; unmute/restart recovered cleanly; mobile touch viewport enabled and captured cleanly with no overflow; simulated autoplay rejection left sound off with no page errors. Captured 30 s peaks were −5.6 to −7.8 dBFS with 0 clipped samples; RMS was −21.5 to −22.5 dBFS. Spectral centroids were Cosmos 556 Hz, Botopia 634 Hz, Morph 341 Hz and Abyss 206 Hz, with distinct instrument palettes, register, envelope patterns and harmonic movement.
- Representative final screenshots and profiles remain in the gitignored `review/` directory: `morph-part3-default.png`, `morph-part3-entrance.png`, `morph-part3-crossing.png`, `morph-part3-chandelier.png`, `morph-part3-sculpture-{gyroid,knot,bloom,seed}.png`, `morph-part3-mobile.png`, `morph-part3-profile.json`, `release-verification.json`, `audio-report.json`, and `audio/*.wav`. Earlier Cosmos/Botopia/Abyss captures and recordings are retained there as internal review artifacts and are not part of the Git repository.

## License

MIT © 2026 Harshika Santoshi. See [LICENSE](LICENSE).
