# 0001 · Desktop host and composition worker

Status: owner-approved 15 December 2026. Compare measured [host and renderer results](../../research/renderer-comparison.md).

Use Rust/Tauri as the first application host. Keep the editor and its native APIs separate from the composition renderer. The agent authors through a TypeScript SDK. The preview and export renderer consume validated data representing the same scene and explicit frame. Use a controlled Chromium build for the first Canvas 2D worker; ship the same drawing implementation for preview and export so WKWebView does not silently become a second reference rasterizer.

Measure file dependencies, startup, portrait/landscape text parity, worker responsiveness, process failure and offline packaged export. Electron can replace the shell if carrying a separate controlled worker with Tauri undermines distribution or workflow. Keep the package, renderer protocol and frame clock host-neutral.

WKWebView fell within 1.26% of pixels beyond an 8/255 channel difference for one fixture, while Chromium and Motion Canvas matched the sampled raster exactly. Electron was fastest in this laboratory run and includes its browser. Tauri requires a real packaging feasibility check before claiming installation support.
