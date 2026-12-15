# Typography and color · r0.1 proposals

Compare [the type and color board](../proofs/type-and-color.html) at full and mobile width.

- Anton 2.116 for compact poster headings. Barlow Condensed 1.408 Bold and Medium for explanatory copy. Space Mono 1.003 for metadata and IDs. Pixelify Sans 1.000 for short signage samples. These families are authored choices.
- Portrait labels of 35–52 px render at about 12–17 px in a 360 px viewport. Prioritize large type for mechanism labels. Set line breaks and label placements per orientation.
- Barlow lacks ₦. The browser uses an Anton face for that glyph within the Barlow role. Space Mono also contains it. Noto Sans SC 2.004 is a static subset for 声音振动抵消转账随机取样路径. Production needs full declared glyph coverage, fallback and line-break checks.
- The family sources are pinned to Google Fonts commit 99c71a05dd6b9e1224bd42d3ecef52ad91f72f65, with OFL texts in [the font folder](../proofs/fonts/). FontTools 4.60.2 instanced the CJK font at weight 400 and subset the sample characters.
- The condensed caption system and Chinese subtitle placement come from owner guidance. Verify them on supplied footage.

| Environment | Ground / ink | Meaningful accents |
|---|---|---|
| Arcade | #FFDA20 / #201448 | #7423CB cluster indicator, with letter IDs on group tiles. |
| Workshop | #D9F0FC / #132A43 | #1D52CE dashed air route, #A13622 solid internal route. |
| Transfer Relay | #000000 / #F8F4E6 | #FFDC22 marks the instruction ticket, rail endpoints and settlement sign. A hand-built bitmap glyph set carries the balances. |
| Systems light | #F4F2E8 / #181E32 | #5932A3 instruction, #226142 settlement. |
| Terminal | #F4D423 outer, #1D2525 receiver | Yellow noise, cyan opposing signal and white sum. Each trace has a name and shared axes. |
| Quiet | #F8F2E6 / #201D1A | #A62C20 result. |

Artwork is authored in sRGB. The opaque MP4 and ProRes pass through transfer conversion and BT.709 tags. Alpha delivery needs straight-alpha and input-color verification in the owner's Resolve timeline.
