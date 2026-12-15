# Studio workflow

15 December 2026

## Project setup

The shipped prototype made every project from the shuffle example and showed seven scene fixtures in the Study selector. The selector replaced the active composition in the project’s single shot slot. The visible first four were the launch benchmarks.

**New shot** opens a script editor. Generating creates a project with a title derived from the script and an internal segment ID. A project currently owns one shot, its current draft, its saved revisions and its renders. A film with several shots uses several shot projects. An imported Content Engine brief carries the parent project and segment IDs.

Examples sit beside the project list. Opening one creates an independent editable project. Existing project data and the original reproducibility fixtures stay available.

## First use

1. Paste narration or a complete Markdown commission into **New shot**. Add direction if needed and select **Generate**. This saves the script before sending it, the direction and the active studio guidance to the configured Codex provider. A failed run leaves the script available for retry in the same project.
2. The editor reads supported output fields near the beginning of the script, including aspect ratio, frame rate, resolution, duration and environment. A supported duration range uses its upper end. The first generated composition saves automatically and opens in the viewer.
3. Scrub the preview, inspect 9:16 and 16:9, and use **Settings** or **Revise** to refine it. Save changes before exporting. Opening a saved revision as a draft allows comparison or recovery.
4. Export the composition for Resolve. The JSON sidecar records output timing, dimensions, the render revision and the source IDs.

Use **Files and revisions** to import an offline scene package or a Content Engine brief. Attaching a package to a brief keeps the project's script and output settings.

## Next milestone

Run one production script through generation, art direction, revision and a Resolve export. Use the Spotify commission to test whether the generated sequence can make the clustering and constraint legible through movement. The generated drawing runtime needs persistent object choreography and reusable simulation recipes for that sequence. Validate the Content Engine return handoff against the actual counterpart before automating it.

The desktop implements the selected [Light Table workspace](studio-interface.md) and Split Frame icon. The [workspace review](review/review.html) records the alternatives.
