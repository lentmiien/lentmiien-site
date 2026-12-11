# Art and audio

The cooperative edition carries forward the original Emberwake Isles art and its vendored MIT-licensed Three.js renderer. Its own generator draws the rearranged navigation chart, a 128 × 480 pixel atlas and 361 SVG inventory illustrations. The harbor pennant and brass-trimmed salvager’s coffer use the same palette and geometry as their world models.

Rebuild from the repository root with `node multiplayer/emberwake/scripts/generate-assets.cjs`. The generator uses Node’s standard library. Its inventory-art.cjs companion draws silhouettes for tools, provisions, expedition seals and raw materials. Furniture icons project the same component boxes and materials as the chunk mesher. Terrain icons sample the pixel atlas. No external image service or image model is involved. The runtime draws the live chart from terrain and shared edits. Crew models and callsign pennants are drawn in `js/crew-avatars.js`. `js/renderer.js` handles daylight, underwater lighting, creatures and boats. `js/audio.js` synthesizes the sound effects in the browser.

The app supplies the Graphite/Ember/Golden Amber stylesheet. All game art, audio and scripts run locally in the browser. The Three.js license and checksums are in `../vendor/`.
