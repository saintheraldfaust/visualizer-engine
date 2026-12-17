# Visualizer Engine

A programmable motion graphics studio for coding agents. Prompt your agent in your editor to create or revise `scene.json`. Studio reloads saved changes, previews portrait and landscape layouts, and exports video for DaVinci Resolve.

See the [session creative brief](studio/CREATIVE-BRIEF.md) for film direction, sound and review defaults.

## Layout

- `studio/` — macOS desktop app (Tauri/Rust) with a headless Chromium Canvas worker. Handles local projects, revisions, preview, and H.264, ProRes 422 HQ, and ProRes 4444 exports. See [studio/README.md](studio/README.md) and [SCENE-AUTHORING.md](studio/SCENE-AUTHORING.md).
- `proofs/` — shared scene engine, browser gallery, renderer benchmarks, and standalone build.
- `design/` — visual system, motion grammar, environment catalogue, interface specs, and revisioned guidance.
- `research/` — reference audit, renderer comparison, source ledger, measurements, and implementation status.
- `architecture/decisions/` — ADRs for the desktop host, scene packages, and authoring/export pipeline.

## Run

Gallery:

```sh
cd proofs
npm ci
npm run gallery
```

Studio (Apple Silicon macOS; requires Node, Rust/Cargo, FFmpeg, and Playwright Chromium):

```sh
cd studio
npm ci
npm run worker:install
npm run build
open 'src-tauri/target/release/bundle/macos/Visualizer Engine.app'
```

Tests:

```sh
(cd proofs && npm test)
(cd studio && npm run prepare:studio && npm test)
cargo test --manifest-path studio/src-tauri/Cargo.toml
```

Generated previews, exports, caches, dependencies, and owner-supplied reference inputs are not tracked. Raw benchmark and Resolve results are in `research/measurements/`.
