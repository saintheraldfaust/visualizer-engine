# Renderer comparison · r0.1

## Owner selection at decision gate C

The owner chose a Rust/Tauri editor, a TypeScript scene SDK and a single controlled Chromium composition worker for faithful preview and export. Use Canvas 2D for offline rasterization. Keep the validated drawing data, native project orchestration and frame clock independent of the browser. Carry Electron forward as a viable host choice. It rendered faster in this run and simplifies delivering a single known browser engine. The remaining Tauri question is the process, signing and packaging cost of including a separately pinned renderer.

### What was measured

MacBook Air Mac16,13, Apple M4, 16 GB, macOS 26.5 (25F71). Chrome 158.0.8127.108 via Playwright 1.65.1 after the Playwright browser CDN download timed out. Electron 43.0.0 includes Chromium 150.0.7871.46. Swift hosted Apple's system WKWebView and is a webview test for the Tauri alternative. Motion Canvas 3.17.2 wraps the same Canvas drawing contract through its generator timeline, scene graph and stage. Native SVG uses resvg through its macOS arm64 Node binding 2.6.2. FFmpeg 8.1.2 encoded every timed export.

A single model supplied 36 seeded track tokens, 720 procedural objects, mixed Latin/₦/Chinese typography, a waveform, transparent overlay and independently authored profiles. Each backend made a 150-frame 1080×1920 MP4 at 30 fps and a 48-frame 3840×2160 MP4 at 24000/1001. Start time includes launch and font readiness; render time includes per-frame transfer, PNG serialization and H.264 encoding. Preview uses 40 sampled animation callbacks at 540×960 and excludes encoding. Draw P95 includes Canvas 1 px readback or SVG layout access. Native and offscreen Swift previews were skipped where there was no equivalent RAF presentation. One pass per backend on the target machine, with ordinary system activity. Use results to choose a first integration, and repeat for a packaged runtime before promising throughput.

| Pipeline | Startup s | Preview callbacks/s · P95 draw ms | 1080p 5 s wall / median capture | 4K 2.002 s wall / median capture | Peak process-tree RSS MiB | Output 1080p / 4K MB |
|---|---:|---:|---:|---:|---:|---:|
| Chromium Canvas 2D | 1.16 | 60.0 / 4.5 | 5.36 s / 32.4 ms | 6.33 s / 98.0 ms | 2,402 | 1.78 / 1.48 |
| Chromium SVG screen capture | 1.17 | 57.2 / 6.5 | 18.26 s / 96.6 ms | 10.64 s / 198.1 ms | 2,233 | 1.75 / 1.45 |
| Motion Canvas + Chromium | 1.32 | 60.0 / 7.2 | 4.73 s / 26.9 ms | 5.89 s / 96.8 ms | 2,564 | 1.78 / 1.48 |
| Swift + system WKWebView Canvas | 0.77 | — | 6.14 s / 37.0 ms | 8.05 s / 133.9 ms | 1,678* | 1.68 / 1.34 |
| Electron Canvas | 0.90 | 60.0 / 3.9 | 3.93 s / 24.1 ms | 5.68 s / 86.1 ms | 2,216 | 1.78 / 1.48 |
| Native Rust resvg | <0.01 after import | — | 9.91 s / 60.4 ms | 10.96 s / 179.4 ms | 1,895 | 1.73 / 1.41 |

Peak RSS sums sampled descendant process RSS, including FFmpeg and shared memory counted across descendants. *WebKit services can live outside the observed process tree. Native startup excludes Node and the module’s initial loading time. Electron's unpacked runtime measured 276 MiB. Motion Canvas added a 376 KiB bundled test adapter and requires lifecycle/seek integration. No comparison of signed bundle sizes. A clean Tauri install and its sidecar startup were outside this test.

### Determinism and pixels

All six resought frames were byte-identical when re-rendered on that route and the common display-list hash agreed. Compared frame 117 as decoded RGB against Chromium Canvas. Share of pixels with any channel differing by more than 8/255 was 0% Motion Canvas, 0.00063% Electron, 0.056% SVG, 1.26% WKWebView and 1.49% resvg. This measures one frame and includes text and antialiasing. Confirm all-frame start/reseek repeatability and visual tolerance on saved revisions. The Swift and native backends should not silently replace the exact composition renderer. See [raw results](measurements/) and [stills and movies](../proofs/output/render-spikes/).

### Alternatives and implementation cost

| Approach | Evidence | Recommendation |
|---|---|---|
| Tauri + Canvas composition worker | Native Tauri capabilities and system webview are documented. Swift WKWebView proves local raster capture and quantifies the cross-engine difference. Chrome Canvas generates all required frame layouts. | Favor Rust ownership of projects and jobs. Show worker pixels for trustworthy preview. Package and test a pinned browser first. |
| Tauri + Motion Canvas | Real integration used a Scene2D custom node, Stage and PlaybackManager; sought backwards and rendered 1080p and 4K. Same Canvas output at the sample. Core/2D package MIT. | Revisit for choreography-heavy commissions. The current proof reused a direct evaluator, so the results do not measure a complex Motion Canvas-native scene or plugin editor integration. |
| Electron | Measured hidden sandboxed BrowserWindow with the same fixture and direct raster export. Built-in Chromium removes a preview/render engine split when both use the same runtime. | First alternate. Prototype packaging with a maintained release; laboratory 43.0.0 had an npm security advisory with a later patch available. No untrusted packages were run. |
| Native Rust graphics | resvg provides an SVG path and shaping check without browser APIs. Skia and wgpu documentation identify richer native/GPU options, each requiring a new scene/typography bridge for this workload. | Keep native SVG for static fallbacks and testing. A full native/GPU editor adds authoring scope without a measured need in the representative workload. |
| Remotion | Explicit frame composition and an established React pipeline. Qualifying Free License users may build automation under v5 terms; commercial distribution may change eligibility. | No need for a React rendering dependency in the first 2D fixture. Revisit if React-authored composition becomes a real owner workflow. |
| PixiJS / WebGL | Renderer and scene graph for GPU workloads. Implies a second adapter and possible GPU-specific parity work. | Wait for a demanding effect or object-count goal that beats the Canvas envelope. |
| Manim / p5.js / Processing / Rive | Tools illustrate mathematical transforms, explicit randomized seeds and stateful artifact design. | Transfer those design tactics into the SDK; avoid another primary runtime. |

### Media transfer and export

The proof exports scene-only, streaming a bounded PNG pipe. Opaque H.264 and ProRes HQ are converted from sRGB to BT.709 transfer and tagged limited-range BT.709. The 4444 specimen converts the color planes and remerges the straight alpha plane. Representative files are [editorial-test assets](../proofs/output/editorial-tests/). The local 1080p portrait MP4 and landscape ProRes HQ each contain 240 frames at 30 fps. The 4444 clip contains 47 frames at 24000/1001, after flooring the duration.

The gallery uses eight-second, 540 px short-side review MP4 files at 24 fps for the four launch studies, with full-size clips supplied for pipeline checks. All production handoff should record actual duration, dimensions, profile, revision, renderer and color tags. Resolve Studio 20.3.3 imported six assets and recognized ProRes and PNG as straight alpha. A dedicated local review timeline rendered one ProRes overlay frame over a split light/dark plate. The composed edges are visible in [the Resolve still](../proofs/output/editorial-tests/resolve-composite00086411.png). The owner’s production timeline color settings and swatches remain to be compared. See [import](measurements/resolve-import.json) and [composite](measurements/resolve-composite.json) results.
