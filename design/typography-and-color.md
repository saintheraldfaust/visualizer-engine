# Typography and color · r0.1 proposals

- Anton 2.116 for compact poster headings. Barlow Condensed 1.408 Bold and Medium for explanatory copy. Space Mono 1.003 for metadata and IDs. Pixelify Sans 1.000 for short signage samples. These families are authored choices.
- Portrait labels of 35–52 px render at about 12–17 px in a 360 px viewport. Prioritize large type for mechanism labels. Set line breaks and label placements per orientation.
- Barlow lacks ₦. The browser uses an Anton face for that glyph within the Barlow role. Space Mono also contains it. Noto Sans SC 2.004 is a static subset for 声音振动抵消转账随机取样路径. Production needs full declared glyph coverage, fallback and line-break checks.
- The family sources are pinned to Google Fonts commit 99c71a05dd6b9e1224bd42d3ecef52ad91f72f65, with OFL texts in [the font folder](../proofs/fonts/). FontTools 4.60.2 instanced the CJK font at weight 400 and subset the sample characters.
- The condensed caption system and Chinese subtitle placement come from owner guidance. Verify them on supplied footage.

| Environment | Ground / ink | Meaningful accents |
|---|---|---|
| Arcade Player | #151515 / #FFFBED | Blue #39A9FF, yellow #FFDA00, pink #FF4687. |
| Graph Player | #F5FBFF / #0D2144 | Blue #125DC9, vermilion #B33500, magenta #AB1267. |
| Transfer Relay | #000000 / #F8F4E6 | #FFDC22 marks the instruction ticket, rail endpoints and settlement sign. A hand-built bitmap glyph set carries the balances. |
| Systems light | #F4F2E8 / #181E32 | #5932A3 instruction, #226142 settlement. |
| Terminal | #F4D423 outer, #1D2525 receiver | Yellow noise, cyan opposing signal and white sum. Each trace has a name and shared axes. |

Artwork is authored in sRGB. The opaque MP4 and ProRes pass through transfer conversion and BT.709 tags. Alpha delivery needs straight-alpha and input-color verification in the owner's Resolve timeline.

## Player layout

- Compose each illustration as a complete frame before timing its entrances. Use an 8 px grid, 40–48 px clear margins and a 48 px minimum gutter between a speaker and a diagram. Align text by visible edges and baselines.
- Use a small numbered chapter, a short heading and one dominant action or quantity. Keep comparable figures the same size. Reserve Pixelify for short signage and use Barlow for quantities. Leave 16–24 px between a label and its value.
- For a two-stage comparison, order the marks identically in both layouts. Start with an optional chapter and heading, then the first label and value, one arrow, the second label and value, and an optional result underline. Use type for each label and numeric value. Two illustrated objects can replace the two quantities. The player centers each pair and aligns the arrow with the values.
- Use a 4 px separator, 8 px arrow or rule and 10 px emphasis line at the 1080 design scale. Keep 24 px clear around arrow endpoints. Draw the route as one gesture and settle the destination immediately after contact.
