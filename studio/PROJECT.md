# Studio project

Edit `scene.json` for new shots and revisions. Studio watches this file and saves valid changes as revisions. Keep the project ID, existing layer IDs and user edits where applicable. Leave Studio's parent directory and revision history alone.

Read the local `contract.ts` and `SCENE-AUTHORING.md` for the scene format. For custom motion use `activity: "custom"` and a program with a title and matching mark IDs in portrait and landscape. See `simulation.md` for procedural illustration. Write complete JSON in one save.

Check timing, labels, motion and framing in both layouts. For custom scenes run `node proof.mjs` in this folder after opening Studio on this Mac. Inspect the printed JPEG path and check the reported edge and label contacts. Generated proofs live in the temporary directory.
