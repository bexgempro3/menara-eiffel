# Parisian Iron Atelier — Style Bible

> Tactile 19th-century architectural diorama PBR fused with precision world-projected engineering drafts: weathered riveted wrought iron, Parisian limestone, and atmospheric European skies anchored by crisp hairline 2D telemetry locked to 3D geometry.
> References (visual grammar only): Belle Époque structural lithography, museum architectural cutaways, high-contrast European daylight cinematography, and Swiss technical drafting.

## 1. Essence, and what it is not
- **Core Premise:** Weighty, sunlit physical engineering models that breathe inside a real atmospheric city, paired with razor-sharp 2D vector diagrams projected directly from 3D world coordinates so the viewer feels both physical scale and mathematical clarity simultaneously.
- **One-Glance Traits:**
  1. Warm reddish-bronze wrought-iron surfaces with multi-octave patina, beveled flange edges, and dark contact grounding at every bolted or riveted joint.
  2. High-contrast directional sunlight casting crisp architectural lattice shadows against cool atmospheric sky fill, evolving naturally from dawn mist to high sun, storm indigo, and amber night illumination.
  3. Clean, capped underground and structural cutaways whose interiors carry real masonry/soil texture and warm practical bounce light.
  4. Hairline 2D engineering callouts (`1–1.5px` strokes, small anchor dots, monospace telemetry) projected cleanly into open negative space—never overlapping hero silhouettes.
  5. Full-frame vertical `9:16` staging populating all three vertical bands (sky/summit, hero mid-subject, living ground/cutaway/foreground).
- **What it is NOT:**
  1. NOT flat grey untextured CAD blocks, bare primitive boxes/cylinders, or glossy plastic toy miniatures.
  2. NOT dark neon sci-fi HUD clutter, bulky opaque boxed callout cards, or full-width dark subtitle bars slicing the frame.
  3. NOT noisy speckled SSAO, muddy flat ambient lighting, or floating isolated objects in an empty void.
  4. NOT stiff camera-only drift over frozen static geometry.

## 2. Materials & rendering
- **Medium & Render Pipeline:** True Hybrid — Three.js WebGL2 PBR (`THREE.WebGLRenderer({ antialias: true })`, `SRGBColorSpace`, `ACESFilmicToneMapping`, `PCFSoftShadowMap` 2048px on tight frustums, `bias = -0.0004`, `normalBias = 0.025`, procedural `PMREMGenerator` environment IBL at restrained intensity `0.45–0.65`) stacked beneath a pixel-locked transparent HTML5 Canvas 2D layer for world-projected technical drawings and typography.
- **Scale & Form Construction:** Metric spatial scale (`1 unit = 1 meter` in macro/cutaway rigs; consistent `1 unit = 10 meters` or unified metric scale per stage with explicit `groundY(x, z)` grounding). Strict 3-tier detail hierarchy on every hero/foreground asset:
  - *Primary:* Real-world curved/tapered silhouettes (`ExtrudeGeometry`, `LatheGeometry`, `TubeGeometry`, parametric truss curves).
  - *Secondary:* Distinct structural sub-assemblies (open X-bracing, beveled flanges, gussets, bogies, pulleys, airlocks, masonry courses, multi-cluster branching trees).
  - *Tertiary:* Fasteners, rivets, clamps, railings, cable anchors, weathering streaks, and baked contact shadow planes.
- **Surface Finish & Textures:** 512–1024px multi-octave procedural `<canvas>` textures (`map` + `roughnessMap` + `bumpMap`):
  - Wrought iron: fine metallic grain, riveted seam lines, subtle oxide darkening at crevices (`metalness: 0.72`, `roughness: 0.42–0.58`).
  - Limestone & masonry: carved ashlar blocks with fine mineral speckle and darkened mortar recesses (`metalness: 0.0`, `roughness: 0.82–0.92`).
  - Timber & soil: directional wood grain with plank joints (`roughness: 0.78`); stratified alluvial silt/gravel for cutaway cross-sections (`roughness: 0.92`).
- **Lighting & Shadows:** One strong directional key light (`intensity: 2.4–3.6`) casting crisp 2048px soft shadows, paired with cooler hemisphere sky/ground fill (`0.45–0.75`) and warm practical point lights inside underground cutaways, forge glow, and night uplights. Zero high-ambient washout; zero speckled post-process AO.
- **Effects in This Medium:** Custom GLSL `ShaderMaterial` for atmospheric sky dome + drifting clouds, deterministic river water ripples/reflections, physical blackbody thermal glow/cooling on heated metal, and soft volumetric light beams; Canvas 2D projected aerodynamic streamlines, pressure/load vectors, and dimension hairlines.

## 3. Colour logic
- **Color Relationships:** Earthy architectural neutrals (limestone cream, warm slate, muted gravel, desaturated Paris foliage) hold 70% of the frame so warm bronze-iron hero structures pop cleanly against cool sky/river hues. High-saturation amber and cyan are reserved strictly for active physical forces, thermal glow, practical lights, and 2D technical vectors.
- **Palette:**

| Role | Hex | Usage & Coverage |
| :--- | :--- | :--- |
| Primary Background / Sky | `#4A77A8` -> `#E9C598` | Evolving sky dome: dawn blue-gold, crisp midday `#5D92C6`, storm slate `#2C3B4E`, Paris night `#0D1626` |
| Shadow / Dark Anchor | `#161B24` | Deep structural crevices, cast shadow core, night sky zenith, high-contrast caption drop-shadow |
| Midtone / Structure | `#D8CEBC` / `#8A7F6E` | Parisian limestone buildings, masonry pedestals, Champ de Mars gravel, alluvial soil strata |
| Hero Subject | `#7A4230` / `#9A5B42` | Historic *Rouge Venise* / bronze wrought iron (`fer puddlé`), riveted steel trusses & iron machinery |
| Focal Accent / Light | `#F4B942` / `#4FD1E8` / `#FF6B1A` | Amber force/load vectors & night uplights; cyan airflow/hydraulic pressure; incandescent 900°C rivet heat |
| Typography / Caption | `#F7F4EC` on `#0F141D` shadow | Crisp off-white captions & titles with soft local readability halo (never opaque full-width bars) |

## 4. Type & subtitles
- **Self-Hosted Fonts:** Bundled locally in `assets/fonts/` (`Fraunces` for editorial titles, `Plus Jakarta Sans` for clean readable captions, `IBM Plex Mono` for measurements, altitudes, and physical telemetry). Loaded via `@font-face` and awaited via `await document.fonts.ready`.
- **Medium-Native Treatment:**
  - *Titles & Chapter Markers:* Minimal floating editorial lettering with thin hairline accent rules tucked cleanly in the upper safe zone.
  - *Engineering Callouts:* World-projected `1.2px` leader line + `3.5px` anchor dot + concise 1–3 word label with subtle soft dark halo behind text so colored telemetry never washes out against bright sky or emissive glow.
  - *Subtitles:* Clean floating lower-safe-zone captions (`y ≈ 84–89%` height in `9:16`), max 2 concise lines, soft feathered shadow backing only around the text—zero full-width dark bars.

## 5. Motion quality
- **Cadence & Weight:** Smooth `24 fps` physical inertia with heavy industrial mass. Large iron girders and cranes accelerate slowly, settle with damped weight (`easeInOutCubic` / critically damped springs), and hold stillness once seated. Fast impacts (hammer blows, locks) use sharp anticipation (`-0.18s`), crisp strike peak, micro-recoil, and damped settle.
- **Contrast Between Layers:** Heavy structural subjects move with deliberate mechanical weight; secondary world reactions (sparks, steam puffs, cable swing, wind-bent foliage) respond briskly with natural follow-through; 2D drafting lines draw cleanly with crisp stroke-reveal easing (`0.25–0.45s`).

## 6. Camera grammar
- **Lenses & Framing:** Purpose-built for `9:16` vertical (`720×1280`):
  - `24–28mm` wide for monumental vertical scale reveals and full-tower storm physics.
  - `40–50mm` natural for construction yard, scaffolding, cutaway caisson, and crane tracking.
  - `85–110mm` telephoto/macro for riveting impacts, hydraulic jacks, and curved-rail elevator gimbal detail.
- **Movement Vocabulary:** Motivated vertical cranes/tilts, slow architectural arcs (`>= 30°` angle shifts between cuts), locked tripod macro inserts for physical impact weight, and smooth push-ins into cutaway chambers—never aimless continuous orbiting.

## 7. Sound palette
- **Foley & Material Texture:** Real CC0 metallic clangs, anvil/hammer impacts, heavy winch chains, steam hisses, river water, and storm wind gusts layered with `dsp.py` modal wrought-iron resonance and sub-bass structural weight.
- **Space, Voice & Silence:** Natural outdoor stereo space (`room(size=0.38, mix=0.18, damp=0.55)`) shifting to tighter resonant stone/iron enclosure inside underground cutaways; measured, authoritative documentary narrator; deliberate `0.6–0.8s` breathing silence right before the night illumination climax.

## 8. Native moves
- **Blueprint-to-Iron Materialize:** Orthographic/projected 2D technical drafting lines sweep vertically up a structure, resolving seamlessly into full lit PBR wrought iron.
- **Capped Architectural Dive Cutaway:** Camera descends smoothly across ground level into a cleanly capped cross-section revealing underground chambers with warm practical lighting and 2D pressure arrows.
- **World-Projected Telemetry Lock:** Live 2D force vectors, streamlines, and altitude ticks stay pixel-locked to moving 3D parts during camera moves.
- **Thermal-to-Mechanical Macro Insert:** Tight telephoto cut onto glowing heated metal (`ShaderMaterial`) showing physical deformation and cooling contraction synced frame-accurately to hammer hits.
- **Lighting-Act Time-Lapse Crossfade:** Continuous sky dome, sun elevation, and practical light transition carrying the viewer across construction seasons and day-to-night finale.

## 9. Pitfalls of this medium
- **Boxy or primitive truss geometry** -> Build open four-sided lattice trusses with distinct chords, diagonal X-bracing, gusset plates, and beveled flanges; audit every asset in 4-view `renderAsset` sheets.
- **Dead empty top/bottom bands in `9:16` vertical framing** -> Compose every shot with active sky/summit elements at top, hero subject centered, and textured ground/cutaway/foreground at bottom.
- **Unlit dark cutaway walls or terrain blocking camera** -> Light cutaway interiors with warm practical bounce lights, cap section edges cleanly, and verify camera sightlines mathematically.
- **Washed-out or colliding 2D callouts / subtitles** -> Project anchors to screen space, offset callouts into clear margin corridors, add subtle dark halo/shadow behind all text, and keep subtitles free of full-width bars.
- **Flat washed-out lighting or noisy shadows** -> Keep directional key strong against cool restrained fill, tighten shadow frustums per shot, and use clean baked contact shadow planes under bases.
- **Floating props or Z-fighting coplanar plates** -> Derive all ground placements from shared `groundY(x, z)` and separate overlapping plates/decals by `>= 0.008` units.
