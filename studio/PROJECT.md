# Studio project

Edit `scene.json` for new shots and revisions. Studio watches this file and saves valid changes as revisions. Keep the project ID, existing layer IDs and user edits where applicable. Leave Studio's parent directory and revision history alone.

Read the local `contract.ts` and `SCENE-AUTHORING.md` for the scene format. For custom motion use `activity: "custom"` and a program with a title and matching mark IDs in portrait and landscape. See `simulation.md` for procedural illustration. Write complete JSON in one save.

Check timing, labels, motion and framing in both layouts. For custom scenes run `node proof.mjs` in this folder after opening Studio on this Mac. Inspect the printed JPEG path and check the reported edge and label contacts. Generated proofs live in the temporary directory.

## Shorts

Build each beat around one immediately readable action. Use the player display as the setting. Let a shutter close across it or a character walk out through its edge. Avoid nested screens, tiny room scenes and multiple competing diagrams. Aim for one subject filling 70–85% of a display dimension. Put the explanation in the readout. Use large type as the action when the words or numbers are the point.

Review `phone.jpg` at native size. Look at each panel briefly before reading the caption. Remove secondary details or split a beat when the action needs explanation. Review the timing of entrances and exits in both formats. Small-subject and empty-frame warnings can be intentional during transitions.

For illustrated objects use the registered PNG props in a sketch layer. For example, `send('prop','alarm',0,0,320,0)` places the axle at the current origin. The last two values are width and clockwise degrees. The clocks are `alarm`, `kitchen` and `atomic`. Draw the hands and numbers separately. Switch `lamp-cool` to `lamp` at the lighting cue. New artwork requires a Studio build from the engine repository. See SCENE-AUTHORING.md for registration and motion.
