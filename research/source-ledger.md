# Source ledger · r0.1

Accessed 15 December 2026. These sources informed the prototype and its constraints. Inspection does not transfer rights. The owner reference files are inventoried in [reference-audit.md](reference-audit.md).

## Creative and production

| Source | Evidence and use |
|---|---|
| [La Loge site](https://www.lalogeparis.fr/accueil-1) | Primary design subject and title corroborated. Typography analysis also drew on the supplied local image. |
| [BFI on Bass](https://www.bfi.org.uk/lists/celebrating-saul-basss-centenary-10-essential-title-sequences), [Academy Whitney Collection](https://www.oscars.org/film-archive/collections/whitney-collection) | Archival description and critical context for graphic motifs and procedural motion. |
| [LOC Film Registry](https://www.loc.gov/programs/national-film-preservation-board/film-registry/descriptions-and-essays/), [UPA historical analysis](https://bura.brunel.ac.uk/bitstream/2438/6436/1/FulltextThesis.pdf#page=244) | Film context and flat, economical pose treatment. Footage timing unverified. |
| [NYCTA manual reproduction](https://standardsmanual.com/products/nyctacompactedition), [NASA manual reproduction](https://standardsmanual.com/products/nasa-graphics-standards-manual) | Publisher pages and available previews support consistent treatments across signage and objects. Direct nasa.gov PDF seed was inaccessible. |
| [Gerd Arntz visual archive](https://gerdarntz.org/content/gerd-arntz.html), [IBM technical diagrams](https://www.ibm.com/design/language/infographics/technical-diagrams/design/) | Repeated symbols, geometry and artboards. Preserve data cardinality and visual scale. |
| [WipEout creator interviews](https://mixmag.net/feature/wipeout-first-rave-inspired-video-game-dance-music-soundtrack-designers-republic-psygnosis) | Creator accounts for fictional-world identity. The attempted studio project URL did not load. |
| [Every Frame a Painting archive](https://everyframe.ca/projects/everyframeapainting), [visual comedy video entry](https://www.youtube.com/watch?v=3FOzD4Sfgag) | Creator description and video metadata. No timecoded analysis from unavailable full footage. Elliot Ulm and specific channel episode cuts remain future research. |
| [W3C flash guidance](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), [Google Ads video guidance](https://support.google.com/google-ads/answer/13676244) | Avoid flashes; ask for real Shorts reference capture before fixing guide offsets. |
| [Blackmagic Resolve 21.1 codec list](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_21_Supported_Codec_List.pdf?_v=1790578810000) | Vendor reference for a later Resolve version. Target installed version observed via plist is 20.3.3. Local Developer Scripting README dated 7 October 2025 documents headless and script APIs. |

## Brief mechanisms

| Source | Evidence and use |
|---|---|
| [Spotify engineering](https://engineering.atspotify.com/2025/11/shuffle-making-random-feel-more-human), [Spotify newsroom](https://newsroom.spotify.com/2025-11-13/shuffle-update-fewer-repeats/), [Spotify support](https://support.spotify.com/us/article/shuffle-play/) | Understand advertised Standard Shuffle and Fewer Repeats. Separate a mathematical permutation, deliberate artist spacing and history-aware option. |
| [NIBSS Instant Transfer overview](https://nibss-plc.com.ng/glossary/instant-transfer-nip-nibss-instant-payment/), [NIBSS settlement helpdesk](https://contactcentre.nibss-plc.com.ng/support/solutions/articles/47001265117-how-does-settlement-happen-on-the-service-), [CBN 2018 EFT regulation](https://www.cbn.gov.ng/out/2018/bpsd/regulation%20on%20instant%20payment.pdf#page=10) | Debits and credits and timing of settlement are distinct. Sources give context for deferred net settlement; the prototype assumes a single fee-free transfer and omits schedule and bank specifics. |
| [Reinfeldt et al. postprint](https://www.diva-portal.org/smash/get/diva2%3A345783/FULLTEXT01.pdf#page=1), [original DOI](https://doi.org/10.1121/1.3458855) | Primary measurements on air and bone contributions to hearing one’s voice. The size and relative contribution depend on phoneme and frequency. A separate voice-discrimination paper was search-indexed but full-text opening was challenged. |
| [OpenStax, Interference of Waves](https://openstax.org/books/university-physics-volume-1/pages/16-5-interference-of-waves), [MathWorks Audio Toolbox, filtered-X LMS](https://www.mathworks.com/help/pdf_doc/audio/audio_ug.pdf#page=125), [Bose headphones explainer](https://www.bose.com/stories/do-noise-cancelling-headphones-work-without-music) | Equal opposite-phase waves can cancel at a point. Reference microphones, correction and the propagation path matter in an actual system. |

## Implementation evidence

| Source | Evidence and use |
|---|---|
| [Tauri webview](https://v2.tauri.app/reference/webview-versions/), [capabilities](https://v2.tauri.app/security/capabilities/), [sidecars](https://v2.tauri.app/develop/sidecar/) | macOS system WebKit and capability assignment. Native bridge scope and browser isolation are separate concerns. |
| [Electron process sandbox](https://www.electronjs.org/docs/latest/tutorial/sandbox/), [Playwright browsers](https://playwright.dev/docs/browsers) | Consider one Chromium build across preview and export. Local browser fallback was used after Playwright’s Chrome for Testing download failed. |
| [Motion Canvas rendering](https://motioncanvas.io/docs/rendering/), [source](https://github.com/motion-canvas/motion-canvas) | Generator timeline, scene system and export. The 3.17.2 installed core and 2D npm manifests report MIT. |
| [resvg](https://github.com/linebender/resvg), [wgpu](https://github.com/gfx-rs/wgpu), [rust-skia](https://github.com/rust-skia/rust-skia) | Compare SVG rasterization, lower-level GPU and native bindings. Measured resvg through the 2.6.2 MPL-2.0 Node wrapper. A Skia or wgpu authoring/runtime experiment would need its own text and geometry bridge. |
| [Remotion pricing](https://www.remotion.dev/docs/license/pricing), [terms v5.0](https://www.remotion.dev/docs/terms) | Free tier can include automations for qualifying users. Company terms depend on use and headcount. A distribution decision would require rereading terms for the actual version and model. |
| [PixiJS renderers](https://pixijs.com/8.x/guides/components/renderers), [Manim](https://docs.manim.community/en/stable/tutorials/building_blocks.html), [p5.js seed control](https://p5js.org/reference/p5/randomSeed/), [Rive state machines](https://rive.app/docs/runtimes/state-machines) | GPU-managed scene graph, mathematical transforms, explicit seeds and artifact state are reusable ideas. Renderer-specific tooling would expand scope today. |
| [OpenAI Codex non-interactive mode](https://developers.openai.com/codex/noninteractive), [Codex security](https://developers.openai.com/codex/security) | Installed CLI 0.177.4 has JSON output, schema-constrained results and a workspace sandbox option. No real provider generation was run. |
| [FFmpeg licensing](https://www.ffmpeg.org/legal.html), [Apple ProRes 4444](https://developer.apple.com/documentation/avfoundation/avvideocodectype/prores4444) | Local GPL-enabled FFmpeg is useful for laboratory encodes. Redistribution, color and alpha require their own decisions. |
| [Pinned Google Fonts source](https://github.com/google/fonts/tree/99c71a05dd6b9e1224bd42d3ecef52ad91f72f65/ofl) | Local fonts stored with family OFL texts. Noto Sans SC is a static subset for the proof glyphs. Consult [typography and color](../design/typography-and-color.md). |
