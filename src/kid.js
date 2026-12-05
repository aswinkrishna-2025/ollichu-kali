// Low-poly village kids with simple procedural animation.
import * as THREE from 'three';

export const LOOKS = [
  {shirt: 0xe9b234, pants: 0x2b3f6b, skin: 0x8a5a3c, hair: 'short'},
  {shirt: 0x3f8fd0, pants: 0xf1ebdc, skin: 0x7a4c30, hair: 'short', mundu: true},
  {shirt: 0xd2483c, pants: 0x2a2a2a, skin: 0x9a6a48, hair: 'braid'},
  {shirt: 0x4caf6a, pants: 0x5a3a24, skin: 0x6e4428, hair: 'short'},
  {shirt: 0xe07fb0, pants: 0xe07fb0, skin: 0x8c5c3c, hair: 'braid', frock: true},
  {shirt: 0xf3efe4, pants: 0x3a5a8a, skin: 0x7c4e2e, hair: 'short'},
  {shirt: 0xf08a2c, pants: 0x30302c, skin: 0x93623f, hair: 'curly'},
  {shirt: 0x8a5ad0, pants: 0x8a5ad0, skin: 0x845436, hair: 'braid', frock: true},
  {shirt: 0x2fb0a6, pants: 0xe8e0cc, skin: 0x74482c, hair: 'curly', mundu: true},
  {shirt: 0xc9c13a, pants: 0x3c2c50, skin: 0x8e5e40, hair: 'short'},
];

const mats = new Map();
const lm = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({color: c, flatShading: true})); return mats.get(c); };
const G = {
  torso: new THREE.CapsuleGeometry(.2, .3, 3, 8), head: new THREE.IcosahedronGeometry(.2, 1), limb: new THREE.CapsuleGeometry(.065, .34, 2, 6),
  leg: new THREE.CapsuleGeometry(.08, .36, 2, 6), hair: new THREE.SphereGeometry(.215, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55), braid: new THREE.CapsuleGeometry(.05, .3, 2, 5),
  curl: new THREE.IcosahedronGeometry(.235, 0), skirt: new THREE.CylinderGeometry(.19, .3, .38, 9, 1, true), mundu: new THREE.CylinderGeometry(.2, .24, .42, 9, 1, true),
  eye: new THREE.SphereGeometry(.028, 5, 4), shadow: new THREE.CircleGeometry(.36, 14),
};
G.limb.translate(0, -.2, 0); G.leg.translate(0, -.22, 0);
const eyeM = new THREE.MeshBasicMaterial({color: 0x120c08});
const shadowM = new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .28, depthWrite: false});

export function makeKid(look) {
  const L = LOOKS[look % LOOKS.length];
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const sh = new THREE.Mesh(G.shadow, shadowM); sh.rotation.x = -Math.PI / 2; sh.position.y = .02; root.add(sh);
  const skin = lm(L.skin), shirt = lm(L.shirt), pants = lm(L.pants), hairM = lm(0x15100c);
  const hips = new THREE.Group(); hips.position.y = .62; body.add(hips);
  const torso = new THREE.Mesh(G.torso, shirt); torso.position.y = .3; hips.add(torso);
  const legs = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .1, 0, 0); const m = new THREE.Mesh(G.leg, L.mundu || L.frock ? skin : pants); g.add(m);
    const sho = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .12, 2, 6), L.mundu || L.frock ? skin : pants); sho.position.y = -.08; if (!L.mundu && !L.frock) g.add(sho); hips.add(g); return g; });
  if (L.frock) { const s = new THREE.Mesh(G.skirt, shirt); s.position.y = .02; hips.add(s); }
  if (L.mundu) { const s = new THREE.Mesh(G.mundu, pants); s.position.y = -.05; hips.add(s); }
  else if (!L.frock) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.2, .21, .16, 9), pants); s.position.y = .04; hips.add(s); }
  const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .25, .5, 0); const m = new THREE.Mesh(G.limb, skin); g.add(m);
    const sl = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .08, 2, 6), shirt); sl.position.y = -.05; g.add(sl); hips.add(g); return g; });
  const head = new THREE.Group(); head.position.y = .78; hips.add(head);
  head.add(new THREE.Mesh(G.head, skin));
  const hair = new THREE.Mesh(L.hair === 'curly' ? G.curl : G.hair, hairM); hair.position.set(0, .03, -.02); if (L.hair === 'curly') hair.scale.set(1, .85, 1); head.add(hair);
  if (L.hair === 'braid') for (const s of [-1, 1]) { const b = new THREE.Mesh(G.braid, hairM); b.position.set(s * .15, -.18, -.1); b.rotation.z = s * .15; head.add(b); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(G.eye, eyeM); e.position.set(s * .075, .02, .18); head.add(e); }
  // a little bindi/chandanam mark
  const mark = new THREE.Mesh(new THREE.SphereGeometry(.018, 4, 3), lm(look % 2 ? 0xb8201e : 0xf0d9a8)); mark.position.set(0, .09, .195); head.add(mark);
  root.traverse(o => { if (o.isMesh && o !== sh) o.castShadow = true; });
  root.userData = {body, hips, torso, legs, arms, head, ph: Math.random() * 6, sit: 0, cr: 0, look};
  return root;
}

// speed: horizontal speed; cr 0..1 crouch; mode: 'idle'|'count'|'sit'|'cheer'
export function animKid(k, dt, speed, cr, mode, t) {
  const u = k.userData;
  u.cr += ((mode === 'sit' ? 0 : cr) - u.cr) * Math.min(1, dt * 10);
  u.sit += ((mode === 'sit' ? 1 : 0) - u.sit) * Math.min(1, dt * 8);
  const run = Math.min(1, speed / 6);
  u.ph += dt * (speed > .2 ? 4 + speed * 1.6 : 0);
  const sw = Math.sin(u.ph) * (speed > .2 ? .35 + run * .55 : 0);
  const bob = speed > .2 ? Math.abs(Math.cos(u.ph)) * .06 * (.4 + run) : Math.sin(t * 2 + u.ph) * .008;
  const c = u.cr, s = u.sit;
  u.hips.position.y = .62 - c * .26 - s * .2 + bob * (1 - c * .5);
  u.hips.rotation.x = c * .5 + run * .12 * (1 - c);
  u.legs[0].rotation.x = sw * (1 - s) - c * 1.0 - s * 1.45; u.legs[1].rotation.x = -sw * (1 - s) - c * 1.0 - s * 1.45;
  u.arms[0].rotation.x = -sw * .9 + c * .4; u.arms[1].rotation.x = sw * .9 + c * .4;
  u.arms[0].rotation.z = -.08; u.arms[1].rotation.z = .08;
  u.head.rotation.x = -c * .35; u.head.rotation.y = 0;
  if (mode === 'count') { // face hidden in arms against the tree
    u.arms[0].rotation.x = u.arms[1].rotation.x = -2.5; u.arms[0].rotation.z = .35; u.arms[1].rotation.z = -.35; u.head.rotation.x = .35; u.hips.rotation.x = .18;
  } else if (mode === 'cheer') {
    const w = Math.sin(t * 9 + u.ph) * .3; u.arms[0].rotation.x = u.arms[1].rotation.x = -2.9 + w; u.hips.position.y += Math.abs(Math.sin(t * 7 + u.ph)) * .12;
  } else if (mode === 'sit') { u.arms[0].rotation.x = u.arms[1].rotation.x = -.5; u.head.rotation.y = Math.sin(t * .7 + u.ph) * .5; }
}
