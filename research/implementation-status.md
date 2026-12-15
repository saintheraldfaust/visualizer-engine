# Implementation status · 15 December 2026

## Delivered

- Research audit of seven supplied files, six distinct visuals, three matched art directions, four dual-aspect explainer studies and three short motion studies. The research gallery exposes real scrub controls, first-pass comparisons, editable scene import and the remaining decision questions.
- Apple Silicon Tauri studio with local project creation, brief import or narration entry, versioned portable scene data, a deterministic worker, independently designed profiles, editable declared settings and last-good revisions. It supports four launch activities, three creative studies and an original dual-layout custom drawing program. Eight [full-HD launch exports](../studio/evidence/launch-exports/) each contain the complete eight-second study at 30 fps.
- The authoring path starts offline. The opt-in Codex adapter assembles guidance and brief context and returns a bounded drawing program or a proposed shuffle revision. It exposes proposals for review before saving. The release has no arbitrary generated JavaScript execution.
- H.264, ProRes HQ and a shuffle-only ProRes 4444 overlay preset. Renderer output uses exact frame ranges, verified stream properties, unique export names, progress/cancel controls and a JSON handoff record.
- Owner-approved visual families, motion behavior and initial exemplar. Working files and the r0.1 and r0.2 guidance snapshots live in [design](../design/). Project-local editable guidance keeps its original owner text if modified.

## Verification

- MacBook Air M4 target measurements compare Chromium Canvas, Chromium SVG, Motion Canvas, native Rust resvg, WKWebView and Electron. See [renderer comparison](renderer-comparison.md).
- Resolve Studio 20.3.3 imported H.264 portrait and 4K, ProRes 422 HQ, ProRes 4444, a PNG still and a PNG sequence. All eight launch exports also imported at their expected dimensions, 30 fps and 240 frames. Resolve recognized straight alpha and rendered a ProRes overlay over a light/dark plate in a separate test project. The test still sits with [editorial assets](../proofs/output/editorial-tests/).
- The Apple Silicon app launched from its bundle, created a local project and displayed a composition using Chromium 159. The packaged application and worker share no runtime JavaScript privileges.
- Tests exercise model invariants, backward seek, profile-specific renders, custom drawing syntax, revision recovery, local agent prompting with a mock, full-resolution encoder output and cancellation. A live Codex provider was outside this test.

## Open production work

Run the studies through the owner's scripts, captions, picture grade and timeline. Confirm remaining art choices in the gallery. Expand the manually curated artifact library, add full font coverage and shaping tests, and connect a real Content Engine instance using the handoff record. The project has no signed standalone installer, supplied narration tests, audio stem delivery or full scene SDK for isolated executable custom modules. See [open questions](open-questions.md) for research decisions still pending.
