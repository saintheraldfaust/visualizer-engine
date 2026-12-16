# Studio workspace

Revision 3, 16 December 2026

[Editing the acoustic terminal at 21 seconds](review/workspace.png)

The rail opens projects, the current frame’s layers, the script and examples. The project title stays above the left panel. A selected row and a blue outline identify the same object. Children follow the renderer’s parent IDs. Search matches layer names and rendered text. Hidden layers remain available through the tree.

The right panel opens on Shot. Selecting artwork opens Design. Text and duration controls appear only where the renderer supports them. The six alignment actions use the composition edges and center. Corner handles scale uniformly around the layer pivot. Offsets are percentages of composition dimensions. Zoom is relative to the fitted preview. Pan and zoom have no effect on exported frames.

The bottom toolbar creates elements at the center from the current playhead. The timeline shows the active beat and the selected layer’s keys in the active format scope. During playback, layer editing waits for an inspected still. Escape clears selection. The studio keeps up to 100 in-memory undo steps per working draft. Save revisions for persistent history.

## Application icon

The [VI icon](../studio/src-tauri/icons/icon.png) uses white bitmap letters on a black rounded square. The [Swift generator](../studio/scripts/make-icon.swift) draws a compact variant at 16 pixels. Run these commands from the studio directory to regenerate the app assets.

```sh
swift scripts/make-icon.swift src-tauri/target/vi
iconutil -c icns src-tauri/target/vi/VI.iconset -o src-tauri/icons/icon.icns
cp src-tauri/target/vi/icon.png src-tauri/icons/icon.png
```

## Design review

Reviewed 16 December 2026. The Figma Help Center’s [navigation comparison](https://help.figma.com/hc/en-us/articles/360039831974-Explore-the-navigation-bar-and-left-sidebar) shows the labeled side rail and nested layer rows. Its [right sidebar example](https://help.figma.com/hc/en-us/articles/360039832014-Design-prototype-and-explore-layer-properties-in-the-right-sidebar) groups properties by selection. [Selection](https://help.figma.com/hc/en-us/articles/360040449873-Select-layers-and-objects) informed the canvas interactions. [Motion timeline](https://help.figma.com/hc/en-us/articles/41405906446999-Use-the-Figma-Motion-timeline) informed the playback controls and keyframe markers.

Keeping a project list permanently beside the layers consumed vertical space on small displays. The rail switches between them. The previous shared drawer hid layer context while editing shot settings. The separate inspector keeps the tree visible. The timing strip retains named beats because procedural scenes can generate different artwork at every frame. It does not expose arbitrary track reordering or multi-selection.

An independent interaction review identified stale frame edits and rotated parent transforms. The editor invalidates interaction during seeks and converts screen motion through the inverse ancestor transforms. The renderer-backed browser test covers the ending text, drag undo and redo, search, format switching, added text and timeline navigation. Visual checks used 1300 × 810 and 950 × 650 windows.

## Previous direction

### Light Table workspace

Revision 1. Owner selection, 15 December 2026.

The studio uses the Light Table option from the [interface review](../research/studio-interface-review.md) and the Split Frame Dock icon. The working surface is warm paper with a cobalt selection and a dark composition bay. The exported artwork keeps its own palette and aspect.

The project index and brief share the left folio. Source IDs and files open on demand. The document title sits above the work. The stage owns the remaining space. The timing ruler appears with a composition. Short tick labels mark the source beats after retiming.

Shot settings open from the viewer toolbar. Commissioning, sending a brief, and choosing delivery settings each have a separate review surface. The main workspace shows the saved or proposed shot and enough context to use it. Renderer diagnostics and internal revision identifiers stay out of the regular view.

The first-run and new-project states lead with creating a project or writing a brief. Example projects are available through a deliberate copy action. See [the workflow](studio-workflow.md) for import, edit, save and export steps.

Split Frame was drawn from two solid registration shapes. The app package uses raster images generated at native icon sizes.
