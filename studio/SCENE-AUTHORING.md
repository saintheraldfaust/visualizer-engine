# Studio scene authoring

Read [the session creative brief](CREATIVE-BRIEF.md) before creating or revising a film. Follow its defaults unless the user directs otherwise.

Edit the project’s `scene.json` in your coding editor. Studio reloads valid saves and keeps revision history. An editable document stores content brief IDs, narration, environment, FPS, duration and independently authored profiles. See [examples](examples/) and the [TypeScript contract](worker/contract.ts). Export metadata carries the actual file, exact timing and the saved revision. You can save a portable scene JSON from the desktop.

Supported launch activities are `shuffle`, `bank`, `voice` and `anc`. Each maps to a deterministic model and layout. The current contract covers seed and heading for shuffle, a light/dark plane for transfer, and the mismatch phase for the noise-cancellation comparison. Presentation time derives from the requested frame and rational FPS. Source activity time is scaled to the chosen editorial duration. Model values stay independent of timing.

The [shuffle comparison](examples/shuffle-comparison.scene.json) lays out 36 tracks from four artists. Its uniform pass uses the seeded Fisher–Yates model, and its constrained pass chooses an eligible artist with the most tracks remaining. The final comparison measures actual adjacent repeats in each order. Both compositions preserve each track's identity during movement. Seed, heading and timing are editable in the inspector.

## Custom drawing programs

Set `activity` to `custom` and supply `program.portrait` and `program.landscape`. Use [the graphic sequence example](examples/graphic-sequence.scene.json) as a working package. Every mark has a stable unique ID shared across the two layouts. Drawings are ordered back to front. Use rectangles, dots, text and lines with a semantic ink, surface, accent or signal role.

Coordinates are normalized to the current frame. Text y is the baseline, width caps the line, and type size is a fraction of 1080 design pixels. For a line, width and height measure displacement from its start. Dot size is bound to the overlapped box. Try a motion recipe such as `cut`, `slide` or `snap`. Enter and settle times are fractions of the full scene. Hold the result for both reading and editing. Use explicit asset type, IDs and cues for any extension to the schema.

The TypeScript worker converts validated packages to ordered drawing marks. It launches a pinned Chromium process with external page requests blocked and no Tauri IPC bridge. Simulation marks run bounded JavaScript in an isolated QuickJS runtime without native commands. Extending the drawing vocabulary and supporting arbitrary source modules are separate design decisions.

Scene builders can name an editable group with `drawing.layer(id, name, draw)`. Use the same ID in both layouts for a shared edit and a distinct ID when artwork belongs to a different beat. Saved layer properties and normalized keyframes apply after the scene draws its frame. Older artwork without IDs exposes selectors for individual marks at the inspected frame.

Reference-guided custom programs include a `style` object. It supplies hex colors for the background, artwork and grid, plus the grid texture, display and detail typefaces, outline weight and corner radius. Layer coordinates and entrance beats apply the reference's composition and pacing to separately authored portrait and landscape layouts. Programs saved without a style use their environment defaults.

## Arcade display and moving marks

Custom shots share an 872 × 1080 portrait display and a 1548 × 508 landscape display. Arcade Model Lab is the default. Retro Computer (`crt`), Crystal Handheld (`handheld`) and Circuit Board (`circuit`) share Arcade’s display geometry and dark-screen asset library. Blue Graph Paper uses a light display. Both render the same player around the artwork, including older reference programs. The player controls the background and grid. Reference colors need 4.5:1 contrast against the display or the renderer uses the default role color.

A `sprite` stores eight slash-separated rows of eight digits in `text`. Indices 0–4 map to transparent, ink, surface, accent and signal. Square pixels fit inside the mark bounds.

A dot can use `orbit`, `fall` or `travel` between distinct enter and settle times. Size specifies the moving diameter relative to the shorter display edge. The orbit fits a circle inside the box, with approximately one turn per four seconds. A drop accelerates vertically and holds at the bottom, repeating for long intervals. Travel interpolates across the box. These motions are schematic. A `cue` supplies a caption from its entrance until the next cue. The Arcade readout and the editor timeline use the same cue times.

## Presenter cuts

A request such as “Explain the topic in 30 seconds” sets the scene length. An explicit `Duration` field takes priority. To alternate the display, specify a presenter, a cut to graphics and a return to the presenter. Select a character under Library assets or name one in the brief. A library selection takes priority over a name in the script.

The generator requests one opening line and one to four illustrations, each followed by another presenter line. The compiler creates separate presenter, dialogue, caption and graphic layers. Each illustration uses local timing from 0 to 1. The compiler maps these times to the scene duration and gives each illustration 1.5 times the duration of a presenter turn.

A mark with an optional `exit` is visible from `enter` up to but excluding `exit`. The exit must be later than the entrance and at or after `settle`. A mark without an exit retains its original behavior. Seeking, preview, layer selection and export use the same intervals.

The [GDP example](examples/gdp.scene.json) switches at 5, 12.5, 17.5 and 25 seconds. Import its scene JSON to inspect the source.

## Illustrated comparisons

The [Earth vs Mars example](examples/earth-mars.scene.json) uses six ten-second comparisons. Import its scene JSON to inspect the source. The player supports durations from 3 to 600 seconds.

- `earth` and `mars` fit a rotating globe into the shorter dimension of the mark box. One Earth rotation takes 14 playback seconds. Mars spins more slowly in proportion to its sidereal period. The light direction stays fixed. In Dimensional mode, Earth uses [Natural Earth 1:110m land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) bundled in `worker/land.json` without feature attributes. Mars has illustrative surface markings. Flat mode moves stepped cream clouds across a blue disk and dark terrain across an orange disk.
- `astronaut` is the presenter slot. With no override it renders Beanie. Center a `speech` box above or beside the character. Only the latest speech mark is visible. Text wraps directly on the display. The subject color follows the current speech role.
- `metric` centers a value inside its box. Each role retains its latest value until the next mark of that role. Use the same role as the matching speech mark.
- `cue` changes the topic in the player readout. The example uses [NASA's comparison table](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html) for the measurements. The displayed rotation periods use the stars as the reference. Solar days run from noon to noon.

## Player artwork

Scene field `artifactStyle` holds `flat` or `dimensional` independently of `environment`. The renderer keeps numbered section labels in Pixelify, sets comparison values in bold condensed type and samples underlying rectangle and circle fills at the center of text boxes. If a color misses the 4.5:1 contrast target, the renderer tries the fallback and then black or white. Inspect text that crosses multiple surfaces. Layer color overrides are applied after this check.

Use one numbered heading per comparison region, one large value or action, then the diagram. Give the moving body a distinct accent. Thin dividers, trajectories and small marks stay flat in both styles.

## Library assets

The optional scene field `assets` holds one design per environment and kind. The library offers `character` and `narrative`. Character forms 6 and 7 use the packaged Beanie and Glasses cutouts respectively. The renderer fits them at their original aspect ratio. Glasses uses the lower display edge as its vertical origin, including during scale changes. Position this character horizontally. Keep the area above the head clear for narrative text.

Narrative forms 0–3 select Pixelify, Barlow, Anton and Space Mono. Motion 0–3 selects still, typewriter, rise and word by word. Detail 0–2 sets center, left or right alignment. Weight 1–4 selects type size. Layout measures the complete sentence before revealing words so line breaks stay stable. Older `bubble` assets are ignored. Existing speech marks use the default narrative style.

Each design contains `environment`, `kind`, `name`, `form`, `color`, `weight`, `detail`, `motion` and `shapes`. The form and color indexes follow the tables in `worker/assets.mjs`. Color zero follows the subject. Custom vector characters and legacy artifacts support up to 36 ordered shapes. Coordinates are integers from 0 through 100 measured from the top left. The maximum is 48 numbers per shape. The native validator rejects invalid bounds, incomplete coordinate groups and degenerate contours.

| Geometry | Points |
| --- | --- |
| polygon | At least three coordinate pairs |
| oval or box | Left, top, right, bottom |
| curve | Start pair followed by quadratic control and endpoint pairs |

The part field defaults to body. Eye layers blink around a shared pivot when nested. Mouth, foot, hand and dial control articulation. Unmarked legacy shapes use polygon geometry. The renderer evaluates poses directly from elapsed time. Still disables articulation. Gentle and Lively run one and two cycles per 3.6 seconds.

An embedded legacy artifact overrides the form specified by a mark. Otherwise the renderer matches the text to a form name in `worker/assets.mjs`. Twelve forms use bundled [Phosphor](https://github.com/phosphor-icons/core) geometry. [svgpath](https://github.com/fontello/svgpath) applies local transforms. [svg-path-properties](https://github.com/rveciana/svg-path-properties) measures route length and tangent for growing arrows and connectors. The desktop bundle includes the dependency licenses.

Use `wave` marks for outward propagation. Use text `left` or `right` to choose direction. Enter and settle bound the emission interval. Pair adjacent marks with equal timing to show a source radiating in both directions.

## Shared solar motion

The [moving solar system](examples/solar-system.scene.json) uses one `solarSystem` layer. Its box is the camera viewport. The Sun, the eight planets, the orbital plane and the star field have separate child layers. All orbital positions use the same translating center. The extent and speed of each orbit are illustrative. The Dimensional setting adds a rotating procedural photosphere and shading on the planets. Flat preserves the same camera and timing.

For a traveling solar system, place a `solarSystem` mark in each layout and add readout cues at the desired times.

## Simulation layers

A `simulation` mark owns a transparent viewport inside the player. Both layouts use the same ID and can place the viewport independently. The portrait mark stores up to 12,000 bytes of JavaScript in `text`. The landscape mark leaves that field empty. Each layout permits one active simulation at a time. The scene clock runs from the entrance to the cut boundary or the end of the shot.

The [simulation API](worker/simulation.md) defines coordinates, shapes, finishes and time variables. Each frame starts in a new QuickJS WebAssembly context with a fixed random seed, interrupt budget, 12 MiB heap limit and 384 KiB stack limit. The context has no browser or host bindings. It returns a JSON command list. The renderer checks command count, vectors, materials, group depth and geometry size before drawing. The same Three.js camera projects both flat and lit geometry. Flat uses unlit colors. Dimensional uses environment reflections, key and rim lights, shadows and optional surface grain.

## Player sketches

Use one `sketch` mark per layout with the same ID, enter at zero and omit exit. Put the JavaScript function body in portrait text only, up to 24,000 bytes. Use ordinary cue marks to change the player readout. See `studio/examples/clock-study.mjs` in the engine repository.

Each frame runs in the isolated simulation runtime. W and H are the player display dimensions in design pixels. The origin is the top left and Y increases downwards. The runtime provides t in seconds, duration D, normalized time u and the player palette. Use up to 320 commands per frame. Colors are hex or `none`.

```js
send('layer','face','Clock face')
send('place',W/2,H/2,1)
send('circle',0,0,120,accent,ink,4)
send('path','M0 -86V0L53 29',surface,9,'none')
send('rect',-6,-6,12,12,signal,ink,2,4)
send('label','SIX',0,180,48,ink,'Barlow','middle',220)
```

Each layer has a unique ID and appears in the Studio inspector. Place sets the absolute origin and scale for subsequent commands. The worker clips sketches to the player display.

## Shorts and character motion

The **Shorts** control selects portrait and caps the preview at 360 × 640 CSS pixels. On pause the inspector checks the bounds of visible program layers inside the player. It flags an empty display, a largest layer below 65% of both display dimensions, three or more substantial layers, or small standalone text. These are review hints. A bitmap can contain substantial empty space, and a busy group can occupy the whole screen. Inspect the actual phone proof as well.

Use `send('commuter', wave, cycles, energy, look, blink)` after placing the origin at the figure's centre. Allow 400 local units of height and 160 on either side. The floor sits at +186. Animate wave from 0 to 1 to raise and lower the open hand. Hold at either endpoint to walk. Advance 240 local units per two-step cycle at full energy. Energy and blink range from 0 to 1. Look ranges from −1 to 1. Choose `program.hair` once for both layouts. The options are `twists` (default), `fade`, `afro` and `locs`. Studio exposes this setting in Design for scripts that call the commuter.

## Illustrated props

Generate original transparent PNG artwork in the connected editor. For the arcade player use deep indigo outlines, bold silhouettes, hard cel shadows, cream highlights and selective halftone texture. Keep each item legible at phone width. For a character-led scene use the approved character art as a style reference. Request empty dials and blank signs. Render precise type, hands and changing information in the scene.

Use `send('prop', name, x, y, width, degrees)` inside a sketch layer. The position is the registered pivot in local units. Width scales the crop proportionally. Positive rotation is clockwise. The built-in names are `alarm`, `kitchen`, `atomic`, `lamp` and `lamp-cool`.

```js
send('layer','alarm','Wake up')
send('place',W/2,H/2,Math.min(W,H)/480)
send('prop','alarm',0,36,340,6*sin(t*36)*(1-ease(t/.5)))
const a=t*TAU/60
send('path','M0 36L'+(68*sin(a))+' '+(36-68*cos(a)),ink,9,'none')
send('circle',0,36,12,accent,ink,4)
```

To extend the library, place a PNG under `studio/images/props/`. In `catalog.json` use the filename without its extension as the sheet key. For each unique prop name provide `crop` as [left, top, width, height] and `pivot` as [x, y], both in original sheet pixels. Leave transparent gutters between items. Optional `cool.region` uses crop-relative pixels to recolour warm highlights in the lamp example. Rebuild Studio after adding artwork. Existing props can be animated immediately through the project source.

For hinges, generate separate pieces with overlap at the joint. Register each piece at its joint, then compute the next joint from the rotating segment's length and angle. Drive every pose from scene time so scrubbing reproduces playback. Test the widest swing and both resting poses in the portrait and landscape proofs.

## Master timeline

Keep all artwork inside the selected player. W and H describe its inset display. Use cue IDs beginning with `section-` and set each cue's text to its section name. Give both layouts matching cue times. Section names appear in the timeline and export menu. Arcade shows elapsed time for these cues.

See [Creative thief](examples/creative-thief.mjs) for a single 84-second program. Its section table drives both the sketch and the cue marks. Set `program.sound` to `pocket` for the short opening chime or omit the field for silence. Section renders keep the original frame positions and trim the sound to the selected interval.

## Writing for the screen

Start with the action and the spoken script. Remove a line if the image or the voice already says it. Keep titles, useful labels, numbers and dialogue that changes the scene. Avoid a question followed by its own answer, descriptions of visible actions and captions telling viewers how to feel. Read the remaining lines aloud in sequence. Preserve supplied dialogue and accessibility captions.

Use IDs beginning with `section-` for navigation. Reserve ordinary cues for intentional on-screen copy. For a personal object, show a particular detail such as a name on a mixtape. Use highlights and symbols only when they communicate a change. Keep the ink, physical controls and translucent materials consistent with the Arcade cabinet.

Measure against the current display's W and H. Fit the whole type block including ascenders and descenders. Check Arcade separately in both aspects, particularly when adapting a full-frame design.

## Sound effects

Set `program.effects` to an array of events. Each event needs `name` and `at` in seconds from the beginning of the master. For example, `{"at":2.25,"name":"bop","pitch":-3,"gain":0.5,"tail":1.4}`. Pitch ranges from −12 to 12 semitones, gain from 0 to 1 and tail from 0.25 to 2 times the base decay. The defaults are 0, 1 and 1. A program can have up to 512 events. Use absolute seconds when retiming.

The seven families group sounds by gesture.

| Family | Presets |
| --- | --- |
| Touch | key, cursor, hover, click |
| Bounce | bop, bubble, spring, drop |
| Motion | swipe, tuck, flick, ribbon |
| Hardware | latch, dial, eject, switch |
| Desk | ink, stamp, knock, paper |
| Arcade | windup, rewind, coin, jump |
| Melody | bloom, resolve, glass, boot |

Place the attack on the visible contact. Leave pauses alone and save the longer sounds for a change in the story. The renderer synthesizes audio locally at 48 kHz. A range export preserves any tail crossing its first frame.
