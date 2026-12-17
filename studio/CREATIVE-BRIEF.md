# Herald Faust motion studio
## Session brief · 17 December 2026

Use this as the starting direction for new films and revisions. Follow the current script, assets and explicit requests first. The goal is a collection of shots that can carry the story under spoken narration, with enough clean time to cut back to the presenter.

## How we work

The coding editor is the authoring surface. Studio handles preview, layers, revisions and export. Open the existing project from Projects, then use Source to find its live folder. Read the current scene and its layer edits before changing anything. Edit the source in one complete save. Preserve the project ID, cue times, sound events, layer IDs and any approved material outside the requested revision. The authoring modules under `studio/examples/` supply the three bundled films. Changing a module does not update an already saved project. Compare the live source first and reconcile the requested changes.

Keep one master per story. Use named section cues for edit points. Prefix their IDs with `section-` so the label stays in navigation and the player shows elapsed time. Use ordinary cues sparingly for intentional readout copy. Export the whole video by default. The user can select a section, use Through for consecutive sections, or choose custom frame bounds. A cut must preserve the original pose and any sound already ringing through it.

## What a shot should do

1. Identify the one change the viewer needs to see. Sketch the opening pose, the change and the hold. Put the action directly inside the player. When the script mentions a desk, printout or cutting mat, translate its narrative purpose into an action on the display. Leave the live presenter footage to the edit.
2. Start with the sound off and the words hidden. A clock can run late while the keys keep moving. A character can walk out of the player. Those actions carry the point. Give a joke a moment of stillness.
3. Bring back only the words that add something. Keep names, times, useful comparisons, dialogue, chart labels and requested accessibility captions. Avoid slide headings over every shot, prompt-and-answer pairs, instructions about how to feel and labels describing a visible action. Let the voiceover do its job. Use a concrete detail such as a name on a cassette. A decorative heart or sparkle cannot substitute for a story.
4. Start in portrait Arcade at 24 fps. Keep the yellow grid, violet housing, cream controls and dark display. Retro Computer pairs a cream housing and rainbow stripe with a recessed disk drive and speaker grille. Crystal Handheld has a violet shell and directional pad. Circuit Board uses gold tracks on green. All three share Arcade’s dark stage. Blue Graph Paper provides a light alternative. Keep the player visible throughout. All five housings use the same inset dimensions. Compute placement from W and H and compose landscape independently. Use one dominant silhouette occupying roughly 70–85% of a display dimension. Avoid miniature rooms and screens inside screens. When the device itself is the subject, cut into its screen for a reaction.
5. Use the retro neobrutalist vocabulary consistently. Favour decisive outlines, limited flat colour, chunky physical controls and directional shadows. Keep translucent enamel, layered hardware and highlights where they describe material. Reserve glow for light sources. Keep the background calmer than the subject.

## Characters and objects

For the recurring commuter, keep the round yellow frames, blue T-shirt, open C-shaped hands and short twists. Use Design → Commuter hair to switch to a fade, afro or locs. Carry one choice through the film. Rotate each hand from the wrist and check the gap in the grip as it moves. Let the eyes lead a gesture. The walk advances 240 local units per two steps.

Use Pip as the character reference for small electronic companions. Begin with one readable shape, restrained eyes and a clear gesture. Show personality through weight shifts, a delayed glance, a blink or a pause. Build motion from scene time with planted feet, consistent pivots and a clear resting pose. Treat mobile scale as a constraint. Avoid dense hatching, glossy sticker faces, blush marks, ornamental sparkles and interchangeable smiling expressions.

For a hero object, original transparent illustrated artwork can supply the shell. Register its crop and pivot in the prop catalogue. Leave dials, changing information and movable pieces available to the renderer. Preserve silhouette, mounting points and material across views. An animated object needs a reason to move. Check the widest swing and the moment of contact. Use the same drawing function for a featured character and its later thumbnail.

## Three films and the decisions behind them

- **Problem Finding** · 30 seconds · `problem-finding`. Three clock designs lead into a keyboard still tapping as six o'clock passes and the sun drops. A lamp changes colour, an office closes and a commuter in round yellow glasses and a blue T-shirt waves and walks out. The empty frame with “Good for him.” is intentional. The dial unrolls into a question mark before the term appears. Earlier versions had a tiny room inside a monitor, explanatory cards and repeated readouts. Keep the single action and dry timing.
- **Creative Thief** · 84 seconds · `creative-thief`. “FOR JO / SIDE B” makes the tape personal. Three labelled properties feed a mechanical assembly. The translucent music player is a concept. Cut closer for Pip's dancing, favourite song and worried glance at three hours. The final player grows feet. Keep the hardware, original character and sense of scale. Avoid giant symbols and rhetorical prompts.
- **Have More Bad Ideas** · 86 seconds · `have-more-bad-ideas`. The same circle becomes nine drawings. A pause becomes a coffee cup. The predicted and rated creativity lines appear in order. The chart is qualitative, based on Lucas and Nordgren, [The creative cliff illusion](https://pubmed.ncbi.nlm.nih.gov/32747567/). Do not invent quantitative values. The later characters are simple animated geometry. Number 08 is a violet bowling ball whose finger holes form its face. Use it in both the close-up and the contact sheet. The final circle opens an eye.

These are references for judgement. Invent a visual mechanism specific to each new script.

## Sound

Pocket Sounds has 28 synthesized effects in seven families. Audition them in Shot → Sounds or use the offline sound board. Time the onset to the contact, then leave space. Try a rounded bop with a lingering tail for a reveal, a soft swipe for a handoff or a dry latch for a switch. Avoid a sound on every motion. Preserve silence for hesitation and punchlines. Keep a sparse mix under narration. Use the pocket ident when a signature opening is requested. Let the spoken title determine the hold. Check a cut through a tail and a later cut that should not replay the ident.

## Delivery checks

Run `node proof.mjs` in the project source folder. Inspect the paired proof and the 360 × 640 phone sheet. Check the actual player in both orientations. Inspect every section, every text transition, the first and last frames, and extremes of motion. Test at least one backward seek. Check graph labels against the lines as well as the display edges. Review the writing and bounds warnings in context. An empty frame can be the joke. Group bounds do not measure the legibility of the drawing inside.

Render one continuous portrait master unless another format is requested. Check actual encoded frames, sound, duration, section boundaries and pacing. Report missing narration or illustrative data honestly. Keep approved exports and the reusable asset and sound libraries. Cleanup is a separate user decision. Never delete other projects as part of a normal opening, revision or build.
