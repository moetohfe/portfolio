# Princess Tower HQ 3D viewer: notes

Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.

## Files
index.html, viewer.js, tower-hq.js, world.js, vendor/ (three r187, OrbitControls). Development only: compare.py, compare-render.html, qa.py, qa_motion.py, qa/, ref/.

## API
```js
import { createTowerHQ } from './model-hq/viewer.js';
const hq = createTowerHQ(container, { quality: 'auto', time: 'golden', view: 'overview', onReady, onError, autoRotate: true, adaptive: true, context: true });
hq.setTime('dusk'); hq.goTo('crown'); hq.getStats(); hq.dispose();
```
Needs an import map: three -> r187 module. Do not load two copies of three.

## Metrics (software rendering only, no real GPU or phone frame rate measured)
- High: 41 draw calls, about 198k triangles (tower 171k), 4096 shadow map, pixel ratio cap 2.
- Lite: 32 draw calls, about 71k triangles (tower 69k), 1024 shadow map, pixel ratio cap 1.5.
- Silhouette IoU against marina.webp: overall 0.9847, crown 0.9599, shaft 0.9873, podium 0.9681. In-sample fit to the same photo, partly hand-traced rows.

## Assumed, not measured
Square plan 43.5 m, four identical faces, entrance and podium size, fin counts (30 and 36), 24 dome gores, colours, 89 floor rows against 101 official floors, window lighting pattern, water side and quay. Context blocks are random generic massing, not real neighbours.

## Known weaknesses
Reads as a 3D illustration, not a photograph. Cladding joints too regular. Crown simpler than the real one. One shadow map only. Planar reflection is half resolution. Not tested on Safari, iOS or real GPUs. Frame rate unmeasured.

## What would improve it
Architect drawings (plan, floor count, podium, entrance), straight-on long-lens photos of each side, close photos of one fin and one dome gore, a real-device test.
