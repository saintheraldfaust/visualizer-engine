# Visualizer Engine

Visualizer Engine is a personal motion-graphics studio for Herald Faust. It converts a narration brief into a frame-addressable scene proposal, lets the creator revise its authored portrait and landscape layouts, and produces editorial assets for DaVinci Resolve.

## Review and run

- [Interactive research gallery](proofs/review.html) opens directly in a browser. It contains four explainers, three short creative tests, comparable shuffle treatments and owner feedback controls.
- [Apple Silicon studio](studio/src-tauri/target/release/bundle/macos/Visualizer%20Engine.app) is the first desktop implementation. See [launch and workflow](studio/README.md) for dependencies and sample Content Engine packages.
- [Anti-AI creative research](research/anti-ai-art-direction.md) documents visual choices to reject and the interbank before and after.
- [Studio workflow and Light Table](design/studio-workflow.md) explains blank projects, examples and the commissioned-shot loop.
- [Creative direction](design/visual-constitution.md), [environment catalogue](design/environment-catalog.md), [motion grammar](design/motion-grammar.md) and [owner decisions](design/owner-decisions.md) record the current direction.
- [Reference review](research/reference-audit.md), [creative critique](research/creative-techniques.md), [research methodology](research/methodology.md) and [renderer measurements](research/renderer-comparison.md) record the decisions and experiments.
- [Implementation status](research/implementation-status.md) records what is verified and what still needs production work.
- [Editorial test media](proofs/output/editorial-tests/) includes files imported in Resolve Studio 20.3.3 and a light/dark alpha composition it rendered.

Six distinct visuals were supplied through seven files. The originals and master mandate are stored in the workspace root. The gallery and studio use separately authored geometry and OFL font assets.

## Source layout

The research paths live under `research/`, working art direction under `design/`, and proposed architecture under `architecture/decisions/`. `proofs/` hosts creative studies and renderer spikes. `studio/` contains the macOS app. The desktop and gallery use the same scene primitives. The project runs locally.

For the module-based gallery, run `cd proofs && npm ci && npm run gallery`. For the standalone review artifact, run `node scripts/standalone.mjs` inside `proofs`. Preview movies and stills are in `proofs/output/`, with raw timings and Resolve results in `research/measurements/`.
