# Visualizer Engine Studio · 0.1

Read [the session creative brief](CREATIVE-BRIEF.md) before creating or revising a film. Follow its defaults unless the user directs otherwise.

A macOS motion graphics studio for coding agents. Author scenes in your editor and use Studio for live preview, visual edits, revisions and export.

## Launch

The local Apple Silicon app is built at [Visualizer Engine.app](src-tauri/target/release/bundle/macos/Visualizer%20Engine.app). The build uses Homebrew Node and FFmpeg and a Playwright Chrome Headless Shell provisioned in the current user's cache. A fresh machine needs these tools before the first offline launch.

For a local build from the studio directory:

```sh
npm ci
npm run worker:install
npm run build
open 'src-tauri/target/release/bundle/macos/Visualizer Engine.app'
```

The shell expects arm64 Rust and Cargo, macOS Command Line Tools and Node. `npm run worker:install` installs Playwright 1.65.1's pinned Chromium Headless Shell 159.0.8154.6. The renderer never silently switches to a different browser. FFmpeg with the H.264 and ProRes encoders and ffprobe are needed for export. The package bundles app and Playwright worker code. Node, Chromium and FFmpeg are separately provisioned on this workstation. Signing and notarized distribution are separate packaging work.

## Use

1. Choose **New**, name the project and optionally choose a parent folder in your editor workspace. Studio creates a project folder with `scene.json`, `AGENTS.md` and local authoring notes.
2. Choose **Source** to open the folder in your editor or Finder. Give your agent the prompt, references and revision requests there. Save `scene.json` to update Studio.
3. Scrub the timeline and check both layouts. Use **Layers** and **Shot** for visual adjustments. **Save revision** writes them back to the source. **Export** renders a saved revision to H.264 or ProRes.

Studio checks the active project about once a second. Valid source changes become revisions. Invalid JSON leaves the last saved composition available. Unsaved visual edits pause automatic reload. If both versions change, save a portable copy under **Projects → Files and revisions** before choosing **Source → Reload source** to discard the local draft.

Studio keeps revision history and default project folders in `~/Library/Application Support/studio.heraldfaust.visualizer/projects`. See [Scene authoring](SCENE-AUTHORING.md) for the drawing format.

For a custom scene, run `node proof.mjs` in its folder to render paired samples from both layouts. The command prints the contact sheet path and any potential clipping or label collisions.

Open **Layers** at any playhead position to select artwork in the preview or from the layer list. Drag to reposition it or use the inspector to edit its text, color, scale, rotation, opacity and visibility. **Whole layer** applies an edit whenever that layer appears. **At playhead** sets keyframes. Set **Format** to apply changes in both layouts or in the current one. Added text and shapes have editable in and out points. Save a revision for those changes to appear in export.

Select a beat, then click artwork or search **Layers**. Double-click text to focus its editor. Drag corner handles to scale. Arrow keys nudge the selection by one output pixel and Shift increases this to ten. Escape clears selection. Use V for move, H for pan, Shift+1 for fit, T for text, R for rectangle, O for ellipse and L for line. Command+Z undoes a draft change and Shift+Command+Z redoes it.

The [project workflow](../design/studio-workflow.md) explains the entry paths in the [studio workspace](../design/studio-interface.md).

## Asset playground

Open **Assets** to choose **Characters** or **Narrative**. Retro Computer, Crystal Handheld and Circuit Board share Arcade’s dark display and asset selections. Blue Graph Paper keeps its own light-display assets. **Studio studies** restores the starting cards. Previous drafts remain under **Earlier designs**.

**Beanie** floats inside the authored character box. **Glasses** keeps the sweater flush with the lower display edge. Both use transparent images packaged with the app. The photographs have fixed artwork and adjustable movement. **Arcade Cat** and **Invader** are editable game characters. Use **Preview together** to see a character and lettering at the same time. Scrub to inspect the animation.

**Narrative** places words directly on the display. Choose Arcade, Condensed, Poster or Terminal lettering. Set size, color, alignment and a still, typewriter, rising or word-by-word reveal. The text field changes preview copy only. Each shot supplies its own dialogue.

**Generate variations** makes local alternatives. Name a design and choose **Resolve to library**. Select it as a default or choose it under **Library assets** for a project. Studio embeds the selected designs in the scene. The agent can place them using matching character and narrative marks.

## Shorts review

Open **Projects → Problem Finding** and choose **Shorts**. This switches the shot to portrait and limits the preview to phone width. Pause or scrub to check subject size. The project proof command also creates a `phone.jpg` sheet with 360 × 640 frames and a `phone-review.txt` report. Review the action in each frame before reading the caption.

## Export a section

Open **Projects → Creative Thief** for an 84-second master with 17 sections. Select **Export → Whole video** for the complete edit. Choose a starting section and use **Through** to include consecutive sections, or choose **Custom frames** to enter exact bounds. Frame numbering starts at zero. The last displayed frame is included. The export record stores an exclusive `endFrame`. Selecting a range leaves the saved timeline unchanged.

## Pocket sounds

Open **Shot → Sounds** in a custom project. Select a sound to audition it, set pitch, tail and gain, then choose **Add at playhead**. Select a timeline event to update, remove or jump to it. Save a revision to export changes.

Run `node scripts/sound-board.mjs` in the studio directory. Open `evidence/sounds/index.html` to audition the 28 effects offline, adjust pitch, gain and tail, or save a 24-bit WAV. Copy the event below the controls into `program.effects` and set `at` in seconds. **Projects → Have More Bad Ideas** includes a timed sound track.
