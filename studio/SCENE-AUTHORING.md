# Studio scene authoring

The desktop imports scene JSON. An editable document stores content brief IDs, narration, environment, FPS, duration and independently authored profiles. See [examples](examples/) and the [TypeScript contract](worker/contract.ts). Export metadata carries the actual file, exact timing and the saved revision. You can save a portable scene JSON from the desktop.

Supported launch activities are `shuffle`, `bank`, `voice` and `anc`. Each maps to a deterministic model and layout. The current contract covers seed and heading for shuffle, a light/dark plane for transfer, and the mismatch phase for the noise-cancellation comparison. Presentation time derives from the requested frame and rational FPS. Source activity time is scaled to the chosen editorial duration. Model values stay independent of timing.

The [shuffle comparison](examples/shuffle-comparison.scene.json) lays out 36 tracks from four artists. Its uniform pass uses the seeded Fisher–Yates model, and its constrained pass chooses an eligible artist with the most tracks remaining. The final comparison measures actual adjacent repeats in each order. Both compositions preserve each track's identity during movement. Seed, heading and timing are editable in the inspector.

## Custom drawing programs

Set `activity` to `custom` and supply `program.portrait` and `program.landscape`. Use [the graphic sequence example](examples/graphic-sequence.scene.json) as a working package. Every mark has a stable unique ID shared across the two layouts. Drawings are ordered back to front. Use rectangles, dots, text and lines with a semantic ink, surface, accent or signal role.

Coordinates are normalized to the current frame. Text y is the baseline, width caps the line, and size is relative to the short side. For a line, width and height measure displacement from its start. Dot size is bound to the overlapped box. Try a motion recipe such as `cut`, `slide` or `snap`. Enter and settle times are fractions of the full scene. Hold the result for both reading and editing. Use explicit asset type, IDs and cues for any extension to the schema.

The TypeScript worker converts validated packages to ordered drawing marks. It launches a pinned Chromium process with external page requests blocked and no Tauri IPC bridge. Custom package data cannot evaluate arbitrary JavaScript or invoke native commands. Extending the drawing vocabulary and supporting arbitrary source modules are separate design decisions.

Scene builders can name an editable group with `drawing.layer(id, name, draw)`. Use the same ID in both layouts for a shared edit and a distinct ID when artwork belongs to a different beat. Saved layer properties and normalized keyframes apply after the scene draws its frame. Older artwork without IDs exposes selectors for individual marks at the inspected frame.

Reference-guided custom programs include a `style` object. It supplies hex colors for the background, artwork and grid, plus the grid texture, display and detail typefaces, outline weight and corner radius. Layer coordinates and entrance beats apply the reference's composition and pacing to separately authored portrait and landscape layouts. Programs saved without a style use their environment defaults.
