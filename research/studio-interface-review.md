# Visualizer Engine workspace and icon review

15 December 2026

## Pass 1 · Diagnose the current build

The user’s screenshots expose a product problem before a color problem. A new project opens with a fixture, the Study selector mixes benchmarks with editing, and a sidebar called Projects contains portable-file actions, revision management and opaque source IDs. The inspector gives duration the same visual weight as commissioning and export. The viewer heading and application title repeat information already in the window.

The generic feeling comes from treating each area as another block of a dashboard. Two stacks of evenly spaced rounded fields frame a graphics preview. Border, fill and yellow tint repeat across controls with different jobs. The disconnected three-dot Dock mark has no visual relationship to a frame, a shot, or a piece of motion. In exported scenes the constitution already demands distinct roles for each graphic. The same standard applies to the tools around them.

| Evidence | What transfers | What to avoid |
|---|---|---|
| The two screenshots and the supplied gaming, transit and dark workflow references | Keep the neutral workspace distinct from the animated frame. Borrow disciplined type scale, clear routes and short signals. Use the supplied scene colors in the viewer. | Decorating every chrome surface with arcade colors or filling unused space with outlines and redundant labels. |
| Apple’s macOS, Sidebar and Toolbar guidance | Give navigation a stable place, put frequent commands near their target and allow less common detail to leave the foreground. Expect keyboard access and variable window size. | Rebuilding a web admin shell with always-on nesting. Copying a specific Mac app’s appearance. [Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos/) · [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars) · [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars) |
| Processing environment and Godot project manager | A project and an example are different entry points. A workspace can emphasize the script and its result. | An example that appears to be the user’s new work or a project picker nested among object settings. [Processing environment](https://processing.org/environment/) · [Godot project manager](https://docs.godotengine.org/en/stable/tutorials/editor/project_manager.html) |
| Blender Sequencer and Preview, TouchDesigner panes and Renoise Redux | Protect the space allocated to the output and timeline. Use dense controls only where repeated temporal decisions benefit from them. | A control-room aesthetic with no timing function, miniature unlabeled glyphs, or a layout that forces node editing on a writer. [Blender Sequencer and Preview](https://docs.blender.org/manual/en/latest/editors/video_sequencer/sequencer_preview.html) · [TouchDesigner panes](https://docs.derivative.ca/Pane_Bar) · [Renoise Redux](https://www.renoise.com/redux) |
| NYCTA signs, Kare’s graph-paper icon studies and Apple icon guidance | Choose a hierarchy that survives distance and a silhouette that stays distinct when reduced. Test icon fills at 16 and 32 points. | Hairline decorative details, disconnected orbit marks, sparkles, gradients and a logo whose meaning depends on its accompanying wordmark. [NYCTA manual](https://standardsmanual.com/products/nyctacompactedition) · [Susan Kare at MoMA](https://www.moma.org/collection/works/188393) · [Apple app icons](https://developer.apple.com/design/human-interface-guidelines/app-icons) |

Sources reviewed on 15 December 2026. The existing UI and original compositions were inspected locally. Public references inform interaction and composition principles. Assets and interface layouts in the options are authored for this project.

## Pass 2 · Three options with real trade-offs

| Direction | Composition and controls | Most useful for | Main cost |
|---|---|---|---|
| **A · Light Table** | Warm paper, cobalt selection, a thin project index and a dark viewing bay. A small command row changes with the shot. Open settings on demand. | Reviewing portraits and editorial graphics with room around the frame. | Repeated environment or timing changes require opening settings. A light surround can also feel bright in a dark room. |
| **B · Signal Desk** | Charcoal work surface, orange playhead and short labels. The time ruler and beat strip remain visible. A narrow action rail separates brief, review and export. | Frequent scrubbing and comparison between precisely timed beats. | Density can overwhelm a first session or make the shot feel subordinate to the controls on a small window. |
| **C · Cut Sheet** | Script and timed cues form the left-hand sequence. The viewer sits beside them. Settings live with review. | Writers checking whether each beat explains the right part of a line. | Permanent script space reduces preview width for landscape frames or small displays. |

Recommend **A** as the default with a direct route to the beat ruler. Its structure best serves the usual task of judging a composition and editing one parameter without an always-open form. Choose B if timing is the first task on most days, or C if narration context must stay visible throughout review. Combinations are possible. For example, A’s workspace with an expandable cue sheet, or B’s timeline in a quiet light palette.

The owner selected Light Table and Split Frame after reviewing the options. The original icon options are **Split Frame**, **Film Gate** and **Step Mark**. Recommend **Split Frame**. It has two interlocking masses that hold up at 16 points, and its subject is composition. Film Gate reads as a film artifact with a distinctive rectangular cutout. Step Mark communicates timing with a deliberately pixelated silhouette and may feel closer to electronic instrument software.

## Pass 3 · Review the options on equal work

Each direction has an interactive empty brief and a review screen with the same Transfer Relay footage, beat markers and aspect switch. Compare where the eye lands, whether you can locate the next action, and whether the clip receives enough space. The Dock studies show the same marks at 96, 32 and 16 pixels.

- [Interactive workspace and icon review](../design/review/review.html)
- [Project and shot workflow](../design/studio-workflow.md)

### Rules for the selected implementation

- Label the thing the user owns. A project is their shot workspace. A brief is its source. A composition appears after an import or an approved commissioning proposal. Examples are explicitly opened as copies.
- Keep the session focused on one next action. Use the blank stage to start a brief. Show a transport only when a composition exists. Move delivery controls into export and source IDs into the brief’s details.
- Use fewer edges. Group through alignment, whitespace, rules and timing marks. Preserve the color signals required for keyboard focus, selected state, playback and destructive actions.
- Make the toolbar a command row. Remove duplicated branding, generic badges, oversized CTA blocks and unhelpful runtime metadata from the working view.
- Test the workspace at the actual desktop window size, with both aspect ratios. Compare the logo at Dock and Finder sizes before packaging it.
