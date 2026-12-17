# Studio project

Read [the session creative brief](CREATIVE-BRIEF.md) before creating or revising a film. Follow its defaults unless the user directs otherwise.

Edit `scene.json` for new shots and revisions. Studio watches this file and saves valid changes as revisions. Keep the project ID, existing layer IDs and user edits where applicable. Leave Studio's parent directory and revision history alone.

Read the local `contract.ts` and `SCENE-AUTHORING.md` for the scene format. For custom motion use `activity: "custom"` and a program with a title and matching mark IDs in portrait and landscape. See `simulation.md` for procedural illustration. Write complete JSON in one save.

Check timing, labels, motion and framing in both layouts. For custom scenes run `node proof.mjs` in this folder after opening Studio on this Mac. Inspect the printed JPEG path and check the reported edge and label contacts. Generated proofs live in the temporary directory.

## Player selection

Start in portrait Arcade at 24 fps. Use `arcade`, `workshop`, `crt`, `handheld` or `circuit`. Keep the housing around the action. Use the shared commuter for the presenter in yellow frames and a blue shirt. Check the open hand, blink, planted steps and exit on the phone sheet.

## Shorts

Build each beat around one immediately readable action. Use the player display as the setting. Let a shutter close across it or a character walk out through its edge. Avoid nested screens, tiny room scenes and multiple competing diagrams. Aim for one subject filling 70–85% of a display dimension. Leave room for the voiceover. Use large type as the action when the words or numbers are the point.

Review `phone.jpg` at native size. Look at each panel briefly before reading the caption. Remove secondary details or split a beat when the action needs explanation. Review the timing of entrances and exits in both formats. Small-subject and empty-frame warnings can be intentional during transitions.

For illustrated objects use the registered PNG props in a sketch layer. For example, `send('prop','alarm',0,0,320,0)` places the axle at the current origin. The last two values are width and clockwise degrees. The clocks are `alarm`, `kitchen` and `atomic`. Draw the hands and numbers separately. Switch `lamp-cool` to `lamp` at the lighting cue. The artwork includes the bulb. Draw the beam behind it through the lower display edge using the current placement and scale. New artwork requires a Studio build from the engine repository. See SCENE-AUTHORING.md for registration and motion.

## Writing for the screen

Start with the action and the spoken script. Remove a line if the image or the voice already says it. Keep titles, useful labels, numbers and dialogue that changes the scene. Avoid a question followed by its own answer, descriptions of visible actions and captions telling viewers how to feel. Read the remaining lines aloud in sequence. Preserve supplied dialogue and accessibility captions.

Use IDs beginning with `section-` for navigation. Reserve ordinary cues for intentional on-screen copy. For a personal object, show a particular detail such as a name on a mixtape. Use highlights and symbols only when they communicate a change. Keep the ink, physical controls and translucent materials consistent with the Arcade cabinet.

Measure against the current display's W and H. Fit the whole type block including ascenders and descenders. Check Arcade separately in both aspects, particularly when adapting a full-frame design.
