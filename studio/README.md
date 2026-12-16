# Visualizer Engine Studio · 0.1

A macOS-first editor for generated and source-authored motion graphics. It uses a Rust/Tauri project host and a pinned Chromium Canvas composition worker. Project data, preview and export are local. The Generate form states which material goes to the configured Codex provider.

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

1. Choose **New**, paste narration or a full commission, and add visual direction if you have more to specify. Choose **Generate** to send it to Codex. The app names the project, saves the script, and opens the generated shot. If the provider fails, retry in the same form or reopen the saved script from the project.
2. Play or scrub. Switch orientation to inspect the separately composed layout. Use **Shot** to change shot parameters and **Revise** for a new Codex proposal. Save changes before exporting. Use **Projects → Files and revisions** to reopen a saved revision as a draft or to import [Content Engine briefs](examples/content-engine-shuffle.json) and scene packages. **Examples** opens a benchmark as its own editable project.
3. Export H.264 MP4, ProRes 422 HQ, or ProRes 4444 for a transparent shuffle overlay. The app writes the video and a sidecar with output timing, dimensions, revision, checksum, source IDs and renderer version.

Project revisions, creative guidance and agent run records live under `~/Library/Application Support/studio.heraldfaust.visualizer`. Changes in the guidance folder affect subsequent agent context; each run records document and prompt hashes. Edit or restore the markdown files there to change guidance without rebuilding.

Open **Layers** at any playhead position to select artwork in the preview or from the layer list. Drag to reposition it or use the inspector to edit its text, color, scale, rotation, opacity and visibility. **Whole layer** applies an edit whenever that layer appears. **At playhead** sets keyframes. Set **Format** to apply changes in both layouts or in the current one. Added text and shapes have editable in and out points. Save a revision for those changes to appear in export.

Select a beat, then click artwork or search **Layers**. Double-click text to focus its editor. Drag corner handles to scale. Arrow keys nudge the selection by one output pixel and Shift increases this to ten. Escape clears selection. Use V for move, H for pan, Shift+1 for fit, T for text, R for rectangle, O for ellipse and L for line. Command+Z undoes a draft change and Shift+Command+Z redoes it.

The [project workflow](../design/studio-workflow.md) explains the entry paths in the [studio workspace](../design/studio-interface.md).

## Agent setup

The app looks for `codex` on the standard tool paths, the launch environment's PATH, and the VS Code Codex extension's native binary on macOS. For a CLI in a custom location, start the app executable with `VISUALIZER_CODEX` pointing to that binary. Optional overrides `VISUALIZER_NODE`, `VISUALIZER_FFMPEG` and `VISUALIZER_FFPROBE` use the same mechanism.

The Generate dialog shows the executable and its sign-in status. During a shot it shows elapsed time, the Codex turn status, validation, saving and preview rendering. The studio starts a separate CLI session per shot. **Stop generation** terminates the active CLI process and leaves the saved script available to retry. The CLI run has an eight-minute deadline.

```sh
VISUALIZER_CODEX="$(command -v codex)" \
  'src-tauri/target/release/bundle/macos/Visualizer Engine.app/Contents/MacOS/visualizer-engine'
```

The Codex adapter runs in a fresh local directory, uses a read-only Codex sandbox, disables the shell tools, plugins, hooks and web search, and disables configured MCP servers for the run. Rust validates structured results before saving them. The renderer receives bounded drawing data with independent layouts and stable object IDs. A synthetic live request verified that the configured provider can return both layouts. Generated programs currently use the drawing and entrance recipes in [Scene authoring](SCENE-AUTHORING.md).

The app uses a local procedural scene for matching noise-cancellation and shuffle-comparison briefs when both visual direction and references are empty. These scenes draw their simulations directly and retain the project's script and delivery settings. Other briefs use Codex. A new Codex shot requests one preview draft with at most 24 marks per layout and a shorter reasoning budget. The app writes its compiled response schema into each agent run directory. Editable creative guidance remains in the application support directory.

Add or paste references in **New** or **Revise**. Use the notes under individual images to specify what to follow. Codex receives the original attached images and treats them as visual direction. The first image leads where references differ. An attachment makes a new shot use Codex, including briefs that have a local procedural scene. References stay with the saved brief for retries and revisions. Image files live in the app's local reference library, so moving a scene JSON to another machine may require reattaching them.

## Current scope

Four editable launch studies, three short creative studies and a source-authored custom program share one stage and renderer. The first native loop accepts a script brief or portable scene parameters, loads a revision, renders a preview and exports 1080p or 4K media. The shuffle also supports transparent ProRes 4444. [Launch exports](evidence/launch-exports/) contain full-HD assets for the four explainers in both formats. Full CJK, direct Content Engine integration, an audio track, batch rendering, arbitrary executable scene modules and the distribution pipeline remain later-phase tasks. The Resolve-tested alpha files and 4K benchmark remain under [editorial tests](../proofs/output/editorial-tests/) and [renderer spikes](../proofs/output/render-spikes/).

Run renderer tests with `npm run prepare:studio && npm test` and native state/agent tests with `cargo test --manifest-path src-tauri/Cargo.toml`.
