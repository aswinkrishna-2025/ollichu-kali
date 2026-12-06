// Ollichu Kali worlds: three Kerala maps built from shared pieces.
// Each map fills the shared collider / cover / spot lists and the MAP description.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const FLOOR_Y = 0.45;
export const BASE = {x: 0, z: 0, r: 2.1, tr: .6, name: 'the mango tree'};
export const COUNT_POS = {x: 0, z: 0, yaw: 0};
export const BOUNDS = {x0: -39.4, x1: 39.4, z0: -35.4, z1: 37.4};
export const MAP = {idx: 0, floors: [], indoor: [], paddyX: null, ff: [], lamps: [], dusk0: 0, noTree: [], snd: []};
export const BOX = [], CIRC = [], COVER = [], SPOTS = [], SEATS = [], GATHER = [], SAFE = [];
export const HIDES = []; // {x,z: where the kid tucks in, ex,ez: where they climb out, name}

export const MAPS = [
  {key: 'tharavadu', name: 'Tharavadu', ml: 'തറവാട്', base: 'mango tree', blurb: 'A big nalukettu house with eight dark rooms, a cowshed, haystacks, a well and the paddy beyond.', c1: '#ff9a4a', c2: '#6c3a5c'},
  {key: 'kayal', name: 'Kayal', ml: 'കായൽ', base: 'tamarind tree', blurb: 'A backwater village: a moored houseboat, Chinese fishing nets, upturned canoes and a tea shop.', c1: '#ffb36a', c2: '#2f5a6e'},
  {key: 'ulsavam', name: 'Ulsavam', ml: 'ഉത്സവം', base: 'banyan aalthara', blurb: 'Temple festival night: the lamp tower lit, elephants under their shed, stalls, and the long oottupura hall.', c1: '#ffcf5a', c2: '#3a1f4e'},
  {key: 'school', name: 'Pallikkoodam', ml: 'പള്ളിക്കൂടം', base: 'jackfruit tree', blurb: 'The village school after the bell: classrooms, the assembly stage, the kanji kitchen, the school bus and the playground.', c1: '#7fd0a0', c2: '#2c4a6a'},
];

export function heightAt(x, z) {
  let y = 0;
  for (const f of MAP.floors) {
    const inside = f.r ? Math.hypot(x - f.x, z - f.z) < f.r : (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1);
    if (inside && f.y > y) y = f.y;
  }
  return y;
}
export function ceilAt(x, z) { for (const r of MAP.indoor) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.y; return 0; }
export function inPaddy(x, z) { return MAP.paddyX !== null && x > MAP.paddyX; }
export function insideHouse(x, z) { return ceilAt(x, z) > 0; }
