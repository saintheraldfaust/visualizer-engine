# 0002 · Scene packages and revisions

Status: proposed for gate C.

Retain the incoming Content Engine brief and stable project/segment IDs. The scene snapshot pins source, model, fonts, assets, provenance, environment/container/palette revisions and authored layouts. Store approved revisions as immutable local directories, with validated temporary workspaces for pending edits. Use local metadata to index project state and keep binary assets on disk. A render uses the selected revision, so an interrupted job cannot advance the last-good pointer or overwrite an existing export.

A scene should express preparation, layout and frame evaluation as separate operations. Use integer frames and rational frame rate. Require deterministic seeds and model invariants. An unprivileged display-list contract gives the renderer a narrow interface for geometry, text and allowed assets. Scene-specific TypeScript may build the display list in an isolated context after the boundary is tested.

The lab validates a JSON shuffle package with authored text, aspect headings and lineage, imports it into an already-built gallery and renders it through the CLI. The whitelist is intentionally small for the lab. Plan SDK language and format versioning separately from that fixture.

A first production slice should open and reopen local work, import brief and scene packages, expose timing and parameters, seek, revise, protect last-good source and return export metadata. Formal Content Engine compatibility needs a real counterpart fixture.
