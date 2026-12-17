# Working in Visualizer Engine

Before authoring or revising a film, read [the session creative brief](studio/CREATIVE-BRIEF.md), [project instructions](studio/PROJECT.md) and [scene contract](studio/SCENE-AUTHORING.md). Use the current user direction for exceptions. Preserve unrelated user edits.

For new films, start in portrait Arcade at 24 fps. Choose from the [five current players](design/environment-catalog.md). Show one action per beat inside the display, use section cues for cut points and keep narration off the screen unless the script requires it. Check the phone proof, the other orientation and the encoded result.

For engine changes, update the source files and rebuild generated resources with `npm run prepare:studio` from `studio/`. Check both orientations, run `npm test` and run `cargo test` from `studio/src-tauri/`. Rebuild the desktop bundle with `npm run build` when the app changes.

Write direct technical documentation. Explain behaviour and architecture with concrete details. Commit messages should describe the change and follow the repository's existing convention.
