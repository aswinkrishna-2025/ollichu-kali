import "./stub.mjs";
// validate hides: exits must be walkable (not in colliders, inside bounds)
import * as W from './src/world.js';
import * as THREE from 'three';
const R = .4;
for (let m = 0; m < W.MAPS.length; m++) {
  const root = new THREE.Group(); W.buildWorld(root, m, true);
  const bad = [], inCol = (x, z) => W.BOX.find(b => x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) || W.CIRC.find(c => Math.hypot(x - c.x, z - c.z) < c.r + R);
  W.HIDES.forEach((h, i) => { const c = inCol(h.ex, h.ez); if (c || h.ex < W.BOUNDS.x0 || h.ex > W.BOUNDS.x1 || h.ez < W.BOUNDS.z0 || h.ez > W.BOUNDS.z1) bad.push([h.name, h.ex.toFixed(1), h.ez.toFixed(1), JSON.stringify(c)]); });
  console.log(W.MAPS[m].name, 'hides', W.HIDES.length, 'spots', W.SPOTS.length); bad.forEach(b => console.log('  BAD', ...b));
  const bs = W.SPOTS.filter(s => inCol(s.x, s.z)); if (bs.length) console.log('  bad spots', bs.map(s => s.x.toFixed(1) + ',' + s.z.toFixed(1)).join(' '));
}
