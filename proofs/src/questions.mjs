export const gates=[
  ['A','Visual direction',[
    ['A1','Lead environments','Choose Arcade for experiments, Graph Paper for mechanisms and Systems for relationships. Their jobs are distinct and visible across the studies.',true,[
      ['a','Arcade Experiment Lab'],['b','Graph-Paper Workshop'],['c','Systems Canvas'],['d','Public Information Terminal'],['e','Editorial Stage'],['f','Quiet Exhibit as the primary look']]],
    ['A2','Color and frame density','Choose semantic accents and light framing. The Arcade frame is useful when it groups a board. The Quiet Exhibit shows how far we can reduce it.',false,[
      ['a','Open field, one accent'],['b','Framed when useful, two or three accents'],['c','Saturated contrast with heavier panels']]],
    ['A3','Typography','Choose condensed display and information type with mono for compact IDs. The phone-size studies give condensed labels more room than the all-mono option.',false,[
      ['a','Anton / Barlow Condensed with Space Mono'],['b','Clean grotesk display with restrained mono'],['c','Explore another licensed pairing']]],
    ['A4','Recurring characters','Use the stickman only for reactions at first. A recognisable recurring character can be developed from your own art after you assess the pose study.',false,[
      ['a','Original stickman for selected reaction cuts'],['b','Recurring original mascot across families'],['c','Character-free first release']]],
    ['A5','Retro glyphs','Use bitmap styling on short Terminal readouts and occasional icons. It preserves the legibility of explanatory text and gives status a distinct voice.',false,[
      ['a','Bitmap signage and selective icons'],['b','Clean vector glyphs throughout'],['c','Pixel displays and stepped movement as a defining style']]],
  ]],
  ['B','Motion and pacing',[
    ['B1','Energy and transitions','Choose mechanical / fluid. It makes actions readable while preserving the crisp arrivals of the arcade study. A stepped version is available in the player.',false,[
      ['a','Measured glide, clean cut and brief snap'],['b','Mostly stepped or flip-like'],['c','More lively spring and recoil']]],
    ['B2','Reading and timing','Choose longer holds and a few well-placed explanatory labels. The voice route study needs more reading time than the type insert.',false,[
      ['a','One main change at a time, 0.8–1.5 s holds'],['b','Faster reveals and denser labels'],['c','Sparse labels, rely on narration']]],
    ['B3','Punctuation','Use reaction holds and selective typography as optional accents. The raw proofs are silent, so compare the picture timing before adding sound.',true,[
      ['a','Deadpan reaction or pause'],['b','Brief stamp or hard cut'],['c','Optional separate mechanical sound cue'],['d','Optional 12 characters/s typewriter'],['e','Keep it sober and silent']]],
  ]],
  ['C','Production architecture',[
    ['C1','Host and renderer','Start with Tauri and a controlled Chromium renderer, contingent on the parity test and packaging gate. Electron is the alternate if carrying Chromium plus WKWebView makes shipping harder.',false,[
      ['a','Tauri + pinned Chromium composition worker'],['b','Electron + one pinned Chromium engine'],['c','Native host and static SVG renderer first']]],
    ['C2','Scene contract and storage','Choose TypeScript for authoring with a validated drawing contract, portable source snapshots and local revision metadata. Expand the drawing surface through reviewed capabilities.',false,[
      ['a','TypeScript + versioned environment and portable scene packages'],['b','Motion Canvas authoring/runtime first'],['c','SVG and a declarative timeline first']]],
    ['C3','Agent and offline workflow','Start with scene package import and an opt-in scoped Codex adapter. An installed CLI can send private briefs to its configured provider. Stored scenes and export should work offline.',true,[
      ['a','Manual package import available offline'],['b','Scoped local Codex CLI for commissioning'],['c','Configured remote provider adapter later'],['d','Keep unpublished scripts inside the machine']]],
    ['C4','Resolve delivery order','Start with MP4 for review and ProRes 422 HQ where editorial quality matters. Verify the transparent 4444 specimen on your real timeline before making it the overlay default.',true,[
      ['a','H.264 review + PNG still or sequence'],['b','ProRes 422 HQ editorial'],['c','Alpha delivery first'],['d','Include a separate WAV option']]],
  ]],
];
