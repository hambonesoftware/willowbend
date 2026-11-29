# Willowbend Studio: The First Tick
Production prototype isolated from the existing game. Open /studio/ using the existing server. The town uses the existing terrain function, road network, cottage/bakery generators, materials, props and Biscuit rig. Other destinations are authored permanent blockouts, not independently generated chunks.
 
## Run
From the repository root:
```sh
cd studio
npm install
npx playwright-core install chromium
npm test
npm run serve
```
Open http://127.0.0.1:8934/studio/ for playback, timeline scrub and day/night. The browser viewer uses the same CDN version as the game; automated capture routes Three.js to the installed package.
 
```sh
node render.mjs preview first-tick 15 day
node render.mjs preview first-tick 15 night
node render.mjs video first-tick
node mcp.mjs
```
Full video uses 1080p/24fps and ffmpeg; output is studio/output/first-tick/first-tick.mp4. Optional scene audio must be a full-length WAV mix at scenes/first-tick.wav. No voice is bundled; the placeholder mouth timing is authored, not generated from audio. Browser preview is silent.
 
## MCP
Configure an MCP client with command node and absolute argument /path/to/willowbend/studio/mcp.mjs (stdio, local). Eight tools expose the world, asset catalog, JSON scene, validation, editing, PNG preview, and synchronous video render. Full render can exceed a client's timeout; use CLI for long jobs. There is no hosted MCP endpoint. GitHub Pages can serve the viewer, not execute the server.
 
## Continuity
world.mjs pins source commit 7bc92bf179248653c53b27e7298ff712b9d919e8. The prototype uses stable IDs, single-owner tile anchors and overlap queries. The entire world is constructed before viewing. No dynamic streaming yet. Source-generated assets are not yet immutable GLB exports. Asset IDs are prototype revisions, not independently approved frozen files; pin a Git revision for repeatability.
 
## Limits
This is a technical/visual first pass, not final animation quality. Pivot rig and simple procedural poses are reused; no deforming skeletal mesh, foot IK, verified lip sync or authored Blender clips yet. Three.js renderer only; Blender parity, asset freezing, final dialogue and detailed set art remain required for milestone acceptance. No changes to original game files.

## Construction revision 3
The studio no longer imports game cottage, bakery, well, bridge, cave or watchtower geometry. Film-set structures use the studio's new architectural generators; off-set buildings remain intentionally simplified blockouts. Existing landscape/vegetation and character systems remain reused. The earlier prototype is retained in Git history. New assets remain source-generated, not independently frozen exports.
