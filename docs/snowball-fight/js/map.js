// Snowball Fight 3D: the four maps. Where everything stands, what stops you, what you can climb and where you can hide. No drawing in this file.
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, r2 = v => Math.round(v * 100) / 100;
export const STEP = .46, LOW = 1.05, TALL = 2.05; // STEP: how high you can walk up without jumping
export const PALM_H = 6.1, DUMP_R = 2.7; // trees carry a load of snow. Hit one and it falls on whoever is underneath
export const LANE = {r: 1.2, every: 21, warn: 2.6, run: 7.4}; // Tea Hills: the giant snowball that comes down the slope

// Each thing: [kind, x, z, quarter turns, options]. Everything is drawn facing +z, a quarter turn makes it face +x, two make it face -z
export const MAPS = [
  {id: 'village', name: 'Snow Village', tag: 'Hide in the haystacks', b: [-25, 25, -20, 20], hero: [1.6, 12, 0], seed: 11,
    props: [['house', -12.5, -17.6], ['shop', 22, -5.6, 3, {s: 'TEA SHOP'}], ['bus', -20.4, 2.4], ['well', -7.2, -4.8], ['crib', 1.2, -18.5], ['cart', 13.2, 16.6], ['stage', 20.2, 10.8, 3], ['auto', 8.4, -3.6, 1], ['auto', -13.4, 9.6], ['fire', 0, 1], ['igloo', 4.4, 14.6],
      ['low', -4.6, -1.6], ['low', 4.8, 1.2, 1], ['low', -6.4, 6.6], ['low', 2, 7.6], ['low', -15.4, 1.8, 1], ['low', 14.2, -1.4, 1], ['low', 13.6, -12.4], ['low', -15.6, -5.2], ['low', 15.2, 3.8], ['low', -9.6, 18.2, 1, {w: 2.4}],
      ['tall', -1.4, -6.6], ['tall', 9.8, 1.8, 1], ['tall', -10.2, -9.4], ['tall', 8.2, 11], ['tall', -8.8, 11.6, 1], ['tall', 18.6, -10.6, 1],
      ['crate', -20.2, 8.1, 0, {s: 1.15, n: 2}], ['crate', -18.9, 9], ['crate', 17.2, -.6], ['crate', 18.3, .4, 0, {s: 1}], ['crate', 5.8, -15.6], ['crate', -23.4, -15.4, 0, {s: 1.2}], ['crate', 0, 17.4], ['barrels', 16.4, -17.8], ['barrels', -23.6, 11.8],
      ['hay', -8.4, 14.6], ['hay', 9.6, -16.6], ['hay', -20.4, 16.6], ['xtree', 3.8, -11.6], ['bush', -23, -5.4], ['bush', 23, 2.4], ['bush', 17.6, 17.4], ['bush', -13.8, 17.9], ['bush', 22.8, -17.6], ['bush', -5.2, -17.8]],
    trees: [[-4.8, -10.8], [10.6, -8], [-10.4, 1.6], [11, 6.4], [-3.2, 12], [8.6, 18], [-19.4, -9.6], [18.4, -15.2], [-17.4, 13.4]], tk: 'palm',
    men: [[-2.4, -14.4, .4, 0, 1], [7.4, -7.2, -.6, 3, 4], [-12.6, 5, 1.2, 1, 0], [12.6, .4, -1.4, 5, 6], [-1.4, 9.8, .1, 2, 3], [-22.8, 14, 1.1, 4, 7], [15.4, 13.6, -1.2, 0, 2], [-8, -12.4, .3, 8, 5], [16.6, -8.4, -1, 1, 8], [-18.2, -3, .9, 5, 1], [6.8, 5, -.5, 6, 0], [-12.6, 13.8, .8, 3, 6]],
    pads: [[-12.5, -15.3, .4], [22.6, -5.2, .4], [20.8, 10.8, 1], [-20.4, 2.4, 3.3], [4.4, 14.6], [1.2, -15.6], [-7.2, -7.4], [8.4, -6], [-16.6, 10.4], [16.8, -3], [-5.4, 18], [5.6, 8.9], [-22.8, -1.4], [13.6, -15], [-10.6, 5], [23, 6]],
    spawn: [[-22.6, -12], [22.8, -13], [-15.6, 18.6], [21.6, 17], [-2, -17.2], [14.6, -17.8], [-2, 18.4], [-22.6, 8.2]],
    more: {props: [['hay', 19.6, 11.2], ['bush', -16.6, -5.6], ['tall', -6.4, 5.4], ['tall', 4.4, -10.4, 1], ['low', 14.6, -15], ['crate', 9.8, -18.6], ['low', -20.4, 16.2, 1], ['crate', 10.8, 18.8, 0, {s: 1.2}], ['barrels', -24.4, -11.4], ['low', -11, 5.4, 1]], men: [[25.2, 10.6, -1.2, 7, 5], [9.2, -14.2, .2, 4, 6]], pads: [[16.6, -7.6], [-21, -12.6], [-4.4, 8.4], [19.6, 15]]}},

  {id: 'backwater', name: 'Frozen Backwater', tag: 'Slide on the ice', b: [-26, 26, -19, 19], hero: [2.2, 3.7, 0], seed: 23, ice: [-26, 26, -12.6, 13.2],
    props: [['hboat', -9.5, -5], ['hboat', 11, 5.5, 1], ['chundan', -5, 8.6], ['jetty', 5, -15, 0, {w: 12, d: 3.2}], ['stairs', -1, -15, 3, {w: 2.4}], ['stairs', 11, -15, 1, {w: 2.4}], ['stairs', 5, -13.4, 0, {w: 2.6}], ['stage', 21.4, -11.5, 3], ['shop', -19.5, -15.4, 0, {s: 'FRESH FISH', c: 1}], ['net', -24, 5.5, 1], ['fire', 2.2, -.6, 0, {drum: 1}], ['igloo', -21.6, -.6],
      ['canoe', -17.2, 1.8, 1], ['canoe', 4.6, -8.6], ['canoe', 17.8, -2.4, 1], ['canoe', -19.2, 11.8], ['canoe', 4.4, 13.6], ['canoe', 20.6, 8.6, 1],
      ['low', -5.6, -.4], ['low', 6.8, -3.8, 1], ['low', -12.2, 3.6], ['low', 5.6, 4.4, 1], ['low', 15, -6.8], ['low', -21, -8.6, 1], ['low', -1.6, 4, 1], ['low', 19, 14], ['low', -10.6, -11.4],
      ['tall', .4, -6, 1], ['tall', -17.2, -10], ['tall', 6, 9.6, 1], ['tall', 16, 3.4, 1], ['tall', -8.6, 13], ['tall', 13.4, -10.8, 1],
      ['crate', -5.6, -2.1, 0, {s: 1.15, n: 2}], ['crate', -4.3, -2], ['crate', 9.6, -9.8], ['crate', 14.4, 11.6, 0, {s: 1.15}], ['crate', -14.6, -14.6], ['crate', 23.6, -4.8, 0, {s: 1.2}], ['barrels', 13.8, -3.6], ['barrels', -22.8, -12.4], ['barrels', -1.8, 15.2],
      ['reed', -23.4, 15.8], ['reed', 23.8, 3], ['reed', -13.4, 16], ['reed', 14.4, 16.6], ['pile', 1.2, 10.8], ['pile', -17.2, 6.2], ['pile', 16.8, -16.4], ['reed', -7.6, -16.6]],
    trees: [[-12.4, -16.6], [-3.6, -12.4], [14, -15.4], [-20.4, 14.8], [-9.4, 16.6], [9, 16.4], [23, 15.4], [-3.8, 3.2], [23.6, -1.4]], tk: 'palm',
    men: [[-14, -1, .6, 3, 0], [2.6, -11.2, -.4, 0, 5], [8, 1.4, 1.4, 5, 2], [-7.6, 5.6, .2, 8, 7], [14.6, 14.2, -.8, 2, 1], [-22.4, 8.8, 1.2, 1, 3], [18, -6.4, -1.2, 6, 4], [-1, 12, .1, 4, 8], [-24, -5.2, 1, 0, 6], [19, 5.2, -1, 3, 1], [7.4, -11.4, .3, 1, 0]],
    pads: [[-9.5, -5, .5], [11, 5.5, .5], [7.6, -15, 1], [21.4, -11.5, 1], [-12, -5, 3.7], [-24, 5.5, .5], [-19.6, -16.2, .4], [2.4, -3.4], [-9, 11], [17, 9], [-21.6, -.6], [22.4, -5.6], [-14.6, 9.2], [2.4, 7], [19.6, .6], [-16, -12.4]],
    spawn: [[-23.6, -16.4], [24, -17.2], [-23.6, 11.6], [23.4, 11.6], [-1.2, -10.8], [-15.6, 13.4], [9, 14], [17.4, -9.4]],
    more: {props: [['pile', -19.6, -11.4], ['low', -11.6, -12.8], ['tall', -12.6, 3.2, 1], ['crate', -15.8, -1.8], ['crate', 14.2, -8.6, 0, {s: 1.2}], ['low', -1.4, -3.2, 1], ['low', 7, .2], ['barrels', -24, 13.8], ['pile', 5.4, 10.6]], men: [[-19.2, -16.2, .5, 4, 7], [20.4, 9.6, -1, 2, 3]], pads: [[-16.8, -14.6], [16.6, -11.6], [-8.6, 3.6], [11.4, -2.6]]}},

  {id: 'hills', name: 'Tea Hills', tag: 'Watch out for the giant snowball', b: [-25, 25, -20, 20], hero: [-1.4, 7.6, 0], seed: 37, lane: {x: 4, z0: -19, z1: 19, e: -4.5}, // e: the edge of the terrace it jumps from
   
    ter: [[-6, -12.25, 38, 15.5, .9], [19, -14.5, 12, 11, .9], [-14, -16, 22, 8, 1.8], [-20, 14, 10, 12, .9]],
    props: [['stairs', -17, -4.5, 0, {w: 2.6, y: 0}], ['stairs', -3.4, -4.5, 0, {w: 2.6, y: 0}], ['stairs', 10.4, -4.5, 0, {w: 2.4, y: 0}], ['stairs', 20, -9, 0, {w: 2.6, y: 0}], ['stairs', -20, -12, 0, {w: 2.4, y: .9}], ['stairs', -8, -12, 0, {w: 2.4, y: .9}], ['stairs', -15, 13.6, 1, {w: 2.6, y: 0}], ['stairs', -20, 8, 2, {w: 2.4, y: 0}],
      ['factory', 16.6, -17.2], ['tower', 20.4, 2.6, 2], ['jeep', -.8, -1.4, 1], ['lorry', 13.6, 9.6], ['stage', 21.4, 14.6, 3], ['fire', -3.4, 5.2], ['tent', -22.2, 17.2, 1], ['tent', 8.8, 16.8, 2],
      ['tea', -21.4, -14.6], ['tea', -14.2, -14.6], ['tea', -17.6, -17.3], ['tea', -10.8, -17.3], ['tea', -21.6, -6.8, 0, {w: 5}], ['tea', -11.4, -6.8], ['tea', -14.8, -9.3], ['tea', -2.6, -8.4, 0, {w: 5}], ['tea', 9.6, -7.4, 0, {w: 5}], ['tea', 9.6, -10.2, 0, {w: 5}], ['tea', -.6, -11, 0, {w: 5}], ['tea', -.2, -15.4, 0, {w: 4.6}],
      ['tea', -11, .2], ['tea', -11, 2.9], ['tea', 11.4, .4, 0, {w: 5}], ['tea', 11.4, 3.1, 0, {w: 5}], ['tea', -5.4, 9.4], ['tea', -5.4, 12.1], ['tea', -20.6, 11], ['tea', -20.6, 14.4, 0, {w: 4.6}], ['tea', -18.6, 2.2, 1, {w: 5}],
      ['rock', -13.6, 6.6, 0, {s: 1.3}], ['rock', 7.8, -1.9, 0, {s: 1.1}], ['rock', .2, 3.4, 0, {s: .95}], ['rock', -23, -1.6, 0, {s: 1.4}], ['rock', 23, -5.6, 0, {s: 1.5}], ['rock', -10.4, 16.8, 0, {s: 1.4}], ['rock', 22.8, -10.8, 0, {s: 1}],
      ['low', 15.6, -5.8], ['low', 9, 6.8, 1], ['low', -.6, 14.6, 1], ['low', 16.8, -11.6], ['tall', -9.4, -2.3, 1], ['tall', 17, 5.8], ['tall', -11, 13.6, 1], ['tall', 7.4, -14.6, 1], ['tall', -23, 4.4],
      ['crate', 10.2, -13.2], ['crate', 9.4, -18.4, 0, {s: 1.2, n: 2}], ['crate', 18, 9.4, 0, {s: 1.15}], ['logs', -4.4, 16.6], ['logs', 22.8, 8.6, 1], ['barrels', 23.6, -13],
      ['teah', -23, -9.4], ['teah', -5, -17.8], ['teah', 22.8, -2.2], ['teah', 9.6, 12.6], ['teah', -14.6, 10.4], ['hay', .2, 18], ['pile', -7.2, -1.2], ['pile', 14.8, 17.4]],
    trees: [[-24, -12.6], [-11.4, -11.4], [.2, -6.2], [12.2, -11.8], [-15.4, -1.6], [15.8, -2], [-7, 6.6], [16.6, 15.4], [-16.6, 18.2]], tk: 'oak',
    men: [[-6.4, -14.6, .3, 0, 2], [-24, -17.6, .8, 3, 5], [1.4, -18, -.2, 1, 0], [7.4, 8.8, 1, 5, 7], [-8.4, 5.8, .6, 2, 1], [-24.2, 12.7, 1.3, 4, 4], [-1.2, 10.8, .1, 8, 8], [15, 1.6, -1, 0, 3], [18.8, -7.6, -.5, 6, 6], [-13.4, 18.4, .5, 1, 1], [7.6, 3.4, -.8, 3, 0], [23.6, 6.2, -1.3, 2, 5]],
    pads: [[-14.4, -16, 1.9], [-20, -9.4, 1], [-7, -9.4, 1], [10, -15.8, 1], [20.4, 2.6, 3], [21.4, 14.6, 1], [-20.6, 12.7, 1], [-11, 1.5], [11.4, 1.7], [-5.4, 10.8], [2, 7], [19.6, -4.2], [-19, 5.6], [12, 14.6], [17.4, -12.9, 1], [-22.8, 1.6]],
    spawn: [[-23, -15.8], [22.6, -8.2], [-22.4, 19], [18.6, 18.6], [-.6, -19], [-23.4, 6.6], [6.8, 14.4], [12.6, -5.6]],
    more: {props: [['tea', -13.6, -14.2, 0, {w: 4}], ['rock', 8.9, -12.4, 0, {s: .9}], ['low', -20.8, 5.6], ['tall', -8.6, 4.2, 1], ['crate', -4.4, 2.2], ['rock', 17.6, 7.6, 0, {s: 1}], ['low', 9.4, 16.2], ['low', 24.4, -.6], ['pile', 18.8, -4.8], ['hay', 22.4, 16.8]], men: [[19.8, -14.6, -.4, 7, 2], [-13.4, 15.6, .4, 0, 6]], pads: [[-10.4, -8.2, 1], [20.8, 11], [-12.8, 13.2], [8.7, -18.8, 1]]}},

  {id: 'fair', name: 'Christmas Fair', tag: 'Bounce on the drums', b: [-24, 24, -19, 19], hero: [1.2, 8.4, 0], seed: 53,
    props: [['carousel', -9, -3], ['xtree', 6.6, -7.4, 0, {big: 1}], ['stage', 17.4, -15.4], ['fire', 3.4, -.4, 0, {drum: 1}], ['globe', -17, 13],
      ['stall', -20.4, -16.6, 0, {c: 0, s: 'CAKES'}], ['stall', -14.6, -16.6, 0, {c: 1, s: 'BALLOONS'}], ['stall', -4, -16.6, 0, {c: 2, s: 'HOT TEA'}], ['stall', 2, -16.6, 0, {c: 3, s: 'POPCORN'}], ['stall', 21.8, -4.8, 3, {c: 1, s: 'TOYS'}], ['stall', 21.8, 1.2, 3, {c: 0, s: 'STARS'}], ['stall', -8.6, 16.8, 2, {c: 3, s: 'SNACKS'}], ['stall', -1.8, 16.8, 2, {c: 2, s: 'GAMES'}],
      ['gift', -.6, 4.4, 0, {s: 1.8, c: 0}], ['gift', .9, 5.3, 0, {s: 1.15, c: 1}], ['gift', -4.4, 10.6, 0, {s: 2.4, c: 2}], ['gift', 10, 3.4, 0, {s: 2.4, c: 3}], ['gift', 11.9, 3.8, 0, {s: 1.2, c: 0}], ['gift', -18, 3, 0, {s: 1.9, c: 1}], ['gift', -19.3, 4.4, 0, {s: 1.15, c: 3}], ['gift', 14.6, -8.6, 0, {s: 2.2, c: 2}], ['gift', 5.6, 11.4, 0, {s: 1.8, c: 1}], ['gift', -12.4, 9.6, 0, {s: 1.2, c: 0}], ['gift', 1.2, -11.6, 0, {s: 1.9, c: 0}],
      ['tramp', -3.4, -9.4], ['tramp', 15.4, -2.4], ['tramp', -20.4, -6.6], ['tramp', 9.4, 13.8], ['tramp', -8.4, 5.8],
      ['bumper', 13.4, 8.4], ['bumper', 16.6, 9.8, 1], ['bumper', 13.6, 12.2, 1], ['bumper', 17.4, 13.4], ['bumper', 20.4, 7.6, 1], ['booth', -22, 8.6, 1], ['sleigh', 19.8, 16.8, 1], ['arch', 4.4, 18.2],
      ['low', -2.6, -2.8, 1], ['low', 7.6, 7.2], ['low', -14.6, -9.6], ['low', -15.6, 7], ['low', 10.4, -12.4], ['low', 18, 4.8], ['low', -21, -1.4, 1], ['low', 1, 13.6],
      ['tall', -.8, -5.8], ['tall', 9.6, -1.6, 1], ['tall', -12.6, 14, 1], ['tall', 18.4, -7.4], ['tall', -7.4, -12], ['tall', 3.4, 8.6, 1],
      ['gifth', -21.6, 17.2, 0, {c: 1}], ['gifth', 22, 11.4, 0, {c: 2}], ['gifth', -9.6, -16.2, 0, {c: 0}], ['bush', 8.4, 17], ['bush', -22.4, -11.4], ['pile', 11.6, -17.2], ['cane', -1.2, 8, 0, {}], ['cane', 7.4, .8], ['cane', -15.2, -13.4], ['cane', 12.4, -5.4], ['cane', -16.6, -.4]],
    trees: [[-23, -17], [23, -10.6], [-15, 3.6], [6, 3.4], [-6.6, 13.6], [15.6, 17.2], [-23, 13], [9.6, -9.8]], tk: 'pine',
    men: [[-2, -12.2, .3, 0, 0], [4.4, -4, -.6, 5, 3], [12.6, 6.2, -.9, 1, 5], [-11.4, 4, .5, 2, 7], [-19.8, 10.6, 1.2, 6, 1], [17.8, .4, -1.3, 4, 4], [7.6, 9.6, -.3, 3, 8], [-17.6, -12.6, .6, 8, 2], [-14.4, 17.2, .3, 0, 6], [22.4, -8, -1.2, 1, 1], [.6, 1.6, .2, 5, 0]],
    pads: [[-9, 2.4], [17.4, -15.4, 1], [-17.3, -15.4], [-1, -15.2], [20.2, -1.8], [-5.2, 15], [-17, 13], [15, 10.6], [10, 3.4, 2.2], [2, -8.8], [-20.8, 5.8], [3.4, 2.6], [5.4, 15.2], [22, 14.6], [-12.4, -11.4], [12.6, -6.6]],
    spawn: [[-22, -14], [21.8, -13], [-19, 18], [22.4, 18], [6.6, -17.6], [-21.8, 1.4], [3.4, 16.4], [12.4, -14.6]],
    more: {props: [['gift', -16.4, -11.4, 0, {s: 1.9, c: 3}], ['low', 2.6, -7.6, 1], ['gift', -6.6, 3.2, 0, {s: 1.6, c: 2}], ['low', -20.2, 1.6], ['gift', 8.4, -17.4, 0, {s: 2.1, c: 1}], ['low', 19.8, 2.2], ['tall', -13, 14.2], ['tramp', 24.2, 3.9], ['bush', -20.6, -5.6], ['gifth', 15.8, .6, 0, {c: 3}]], men: [[-25.2, -4.8, 1, 3, 3], [-2.8, 3.6, .3, 7, 5]], pads: [[-15.8, 9.4], [22.2, -7.4], [-5.8, -5.2], [6.4, 8.6]]}},
];

// The maps were drawn on a smaller field. This moves everything apart, so there is room to run between things.
// What stands by the edge stays by the edge, and what belongs together stays together. 'more' is already in the new places
const WIDER = [7, 6], EDGE = 6, SMALL = {crate: 1, gift: 1}, DECKS = {house: 1, shop: 1, stage: 1, hboat: 1, net: 1, bus: 1, jetty: 1, tower: 1, gift: 1};
for (const m of MAPS) {
  const f = [1, 3].map((k, i) => { const q = m.b[k] - EDGE; return v => r2(Math.abs(v) <= q ? v * (q + WIDER[i]) / q : v + Math.sign(v) * WIDER[i]); }), [X, Z] = f, done = [], by = (a, x, z) => [r2(a.nx + x - a.x), r2(a.nz + z - a.z)];
  m.props = m.props.map(([k, x, z, ...o]) => { const a = done.find(a => (k === 'stairs' && a.k === 'jetty') || (SMALL[k] && SMALL[a.k] && hyp(a.x - x, a.z - z) < 2.4)), [nx, nz] = a ? by(a, x, z) : [X(x), Z(z)]; done.push({k, x, z, nx, nz}); return [k, nx, nz, ...o]; });
  m.pads = m.pads.map(([x, z, y]) => { const a = y ? done.filter(a => DECKS[a.k] && hyp(a.x - x, a.z - z) < 3).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z))[0] : null; return [...(a ? by(a, x, z) : [X(x), Z(z)]), y]; });
  for (const k of ['trees', 'men', 'spawn']) m[k] = m[k].map(([x, z, ...o]) => [X(x), Z(z), ...o]); m.hero = [X(m.hero[0]), Z(m.hero[1]), m.hero[2]]; if (m.ice) m.ice = [X(m.ice[0]), X(m.ice[1]), Z(m.ice[2]), Z(m.ice[3])];
  if (m.lane) m.lane = {x: X(m.lane.x), z0: Z(m.lane.z0), z1: Z(m.lane.z1), e: Z(m.lane.e)}; if (m.ter) m.ter = m.ter.map(([x, z, w, d, h]) => { const x0 = X(x - w / 2), x1 = X(x + w / 2), z0 = Z(z - d / 2), z1 = Z(z + d / 2); return [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h]; });
  for (const k in m.more || {}) m[k] = m[k].concat(m.more[k]); m.b = [m.b[0] - WIDER[0], m.b[1] + WIDER[0], m.b[2] - WIDER[1], m.b[3] + WIDER[1]];
}

// ---------------- what each thing is made of, for bumping, climbing and stopping snowballs ----------------
// b(x, z, width, depth, top, bottom, extra) and c(x, z, radius, top, bottom, extra), measured from the thing itself
const F = {floor: 1};
const SHAPE = {
  low: (b, c, o) => b(0, 0, o.w || 3.2, .8, LOW), tall: (b, c, o) => b(0, 0, o.w || 3.2, .8, TALL),
  crate: (b, c, o) => { const s = o.s || 1.1; b(0, 0, s, s, s * .86 * (o.n || 1)); }, barrels: (b, c) => { c(-.43, 0, .42, 1); c(.45, .08, .42, 1); c(.05, -.74, .42, 1); },
  stairs: (b, c, o) => { for (let i = 0; i < 2; i++) b(0, .9 - i * .6, o.w, .6, .3 * (i + 1), 0, F); },
  jetty: (b, c, o) => b(0, 0, o.w, o.d, .9, 0, F),
  fire: (b, c, o) => c(0, 0, o.drum ? .55 : .95, o.drum ? 1 : .6), well: (b, c) => c(0, 0, 1.2, .95), cart: b => b(0, 0, 2.7, 1.6, 1.2), auto: b => b(0, 0, 1.7, 2.9, 1.85), bus: b => b(0, 0, 2.6, 8.7, 3.25), crib: b => b(0, 0, 3, 2, 2.9),
  stage: b => { b(0, 0, 6.6, 5, .9, 0, F); b(0, 2.8, 2.4, .6, .45, 0, F); b(0, -2.38, 6.6, .3, 4.7); for (const k of [-1, 1]) b(k * 2.8, 1.9, .8, .8, 2.3, .9); },
  house: (b, c) => { b(0, -.7, 10.6, 4.4, 5.4); b(0, .3, 12.2, 7, .42, 0, F); for (const s of [-1, 1]) b(s * 3.6, 3.1, 3.7, .36, 1.12); b(0, .3, 13.2, 8.2, 4.3, 3.02); for (let i = 0; i < 7; i++) if (i !== 3) c(-5.4 + i * 1.8, 3.1, .16, 3.1); },
  shop: (b, c) => { b(0, 0, 5.8, 3.8, .32, 0, F); b(0, -1.6, 5.4, .2, 3); for (const k of [-1, 1]) { b(k * 2.6, -.6, .2, 2, 3); c(k * 2.6, 1.6, .1, 3); } b(-.7, .9, 3.2, .8, 1.45); b(0, .2, 6.4, 4.6, 3.6, 2.92); },
  hboat: (b, c) => { b(0, 0, 12.4, 3.9, .45, 0, F); for (const s of [-1, 1]) { b(s * 6.3, 0, .8, 1.5, 1.6); for (const k of [-1, 1]) { b(s * 2.85, k * 1.85, 3.5, .16, 1.5); b(s * 4.6, k * 1.28, .16, 1.34, 2.8); } } b(0, 0, 10.2, 4.3, 3.6, 2.8); },
  chundan: b => { b(0, 0, 14, 1.2, 1); b(-6.5, 0, 1, .8, 3); b(6.7, 0, .7, .7, 1.5); }, canoe: b => b(0, 0, 4.6, 1, 1.02), net: (b, c) => { b(0, 0, 4.6, 2.4, .45, 0, F); for (const k of [-1, 1]) c(k * 1.5, .7, .17, 4.6); },
  tea: (b, c, o) => b(0, 0, o.w || 5.6, 1.05, .98), rock: (b, c, o) => c(0, 0, o.s, o.s * 1.02), logs: b => b(0, 0, 2.9, 1.2, 1.12), factory: b => { b(0, 0, 11, 5, 6.5); b(0, 3.1, 7.6, 1.2, .45, 0, F); },
  tower: (b, c) => { b(0, 0, 3.2, 3.2, 2.9, 2.6); for (const k of [-1, 1]) { b(0, k * 1.54, 3.2, .12, 3.8, 2.9); for (const j of [-1, 1]) c(j * 1.45, k * 1.45, .14, 5.2); } b(-1.54, 0, .12, 3.2, 3.8, 2.9); for (let i = 0; i < 6; i++) b(1.88 + (5 - i) * .56, 0, .56, 1.3, .45 * (i + 1)); b(0, 0, 3.8, 3.8, 5.6, 5.2); },
  jeep: b => { b(0, 0, 1.8, 3.7, 1.2); b(0, -.5, 1.7, 2, 2); }, lorry: b => { b(0, -.75, 2.2, 4.4, 2.9); b(0, 2.3, 2.1, 1.7, 2.4); },
  carousel: (b, c) => { c(0, 0, 4.2, .42, 0, F); c(0, 0, .9, 4); c(0, 0, 4.6, 4.4, 3.6); for (let i = 0; i < 5; i++) c(Math.sin(i / 5 * 2 * PI) * 3, Math.cos(i / 5 * 2 * PI) * 3, .5, 1.75, .42, {spin: i / 5 * 2 * PI}); },
  tramp: (b, c) => c(0, 0, 1.1, .44, 0, {floor: 1, tramp: 1}), gift: (b, c, o) => b(0, 0, o.s, o.s, o.s * .9), bumper: b => b(0, 0, 1.35, 2, 1), booth: b => b(0, 0, 1.7, 1.7, 2.8), sleigh: b => b(0, 0, 1.5, 3, 1.15), cane: (b, c) => c(0, 0, .13, 3), arch: (b, c) => { for (const k of [-1, 1]) c(k * 3.2, 0, .3, 4.6); },
  stall: (b, c) => { b(0, .95, 2.9, .5, 1.1); b(0, -1.1, 3, .14, 2.7); for (const k of [-1, 1]) { b(k * 1.45, -.7, .14, .8, 2.7); c(k * 1.45, 1.2, .08, 2.6); } b(0, 0, 3.5, 3, 3.05, 2.55); },
  igloo: (b, c) => { for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI; if (Math.abs(Math.cos(a)) < .86) c(Math.sin(a) * 2, Math.cos(a) * 2, .33, 1.7, 0, {thin: 1}); } c(0, 0, 1.75, 2.3, 1.75, {thin: 1}); }, xtree: (b, c) => c(0, 0, .3, 6),
};
SHAPE.globe = SHAPE.igloo;
// places you can walk into and not be seen: how wide, and what it is called
const HIDE = {hay: [1.55, 'haystack'], bush: [1.25, 'bush'], pile: [1.3, 'snow pile'], reed: [1.4, 'reeds'], teah: [1.5, 'tea bushes'], xtree: [1.9, 'Christmas tree'], igloo: [1.75, 'igloo'], globe: [1.75, 'snow globe'], tent: [1.45, 'tent'], gifth: [1.2, 'gift box']};

// ---------------- the map being played (filled in by useMap) ----------------
export const B = {x0: -25, x1: 25, z0: -20, z1: 20}, BOX = [], CYL = [], PROPS = [], HIDES = [], PALMS = [], MEN = [], PADS = [], SPAWN = [], TRAMPS = [], SPIN = [];
export const FIRE = {x: 0, z: 0, warm: 3.3}, HERO = {x: 0, y: 0, z: 0, yaw: 0}, cur = {i: -1, m: MAPS[0]};
// the winners stand on the stage. at(right, forward) gives a place in front of it; yaw is where they look
export const PODIUM = {x: 0, z: 0, y: .9, yaw: 0, at: (r, f) => { const c = Math.cos(PODIUM.yaw), s = Math.sin(PODIUM.yaw); return {x: PODIUM.x + r * c + f * s, z: PODIUM.z - r * s + f * c}; }, steps: [[0, .72], [-1.7, .46], [1.7, .28]], losers: [[-3.6, 4.6], [3.6, 4.7], [-5, 5.4], [5, 5.5], [-6.2, 4.4]]};

export function useMap(i) {
  i = clamp(i | 0, 0, MAPS.length - 1); if (cur.i === i) return cur.m; const m = MAPS[i]; cur.i = i; cur.m = m; [B.x0, B.x1, B.z0, B.z1] = m.b; for (const a of [BOX, CYL, PROPS, HIDES, PALMS, MEN, PADS, SPAWN, TRAMPS, SPIN]) a.length = 0; grid = null;
  for (const [x, z, w, d, h] of m.ter || []) BOX.push({x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 0, y1: h, floor: 1, ground: 1});
  const high = (x, z) => { let h = 0; for (const b of BOX) if (b.ground && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = Math.max(h, b.y1); return h; };
  for (const [k, x, z, r = 0, o = {}] of m.props) {
    const y = o.y ?? high(x, z), cs = [1, 0, -1, 0][r], sn = [0, 1, 0, -1][r], W = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs]; PROPS.push({k, x, y, z, r, o}); if (HIDE[k]) HIDES.push({i: HIDES.length, k, x, y, z, r: HIDE[k][0] * (o.big ? 1.25 : 1), name: HIDE[k][1]});
    if (SHAPE[k]) SHAPE[k]((a, b, w, d, y1, y0 = 0, e) => { const [px, pz] = W(a, b); if (r & 1) [w, d] = [d, w]; BOX.push({x0: px - w / 2, x1: px + w / 2, z0: pz - d / 2, z1: pz + d / 2, y0: y0 + y, y1: y1 + y, ...e}); }, (a, b, rad, y1, y0 = 0, e) => { const [px, pz] = W(a, b), q = {x: px, z: pz, r: rad, y0: y0 + y, y1: y1 + y, ...e}; CYL.push(q); if (q.tramp) TRAMPS.push(q); if (q.spin !== undefined) SPIN.push({c: q, x, z, a: q.spin, R: 3, w: .32, pr: 4.2}); }, o);
    if (k === 'fire') { FIRE.x = x; FIRE.z = z; FIRE.y = y; FIRE.drum = !!o.drum; } if (k === 'stage') { PODIUM.x = x; PODIUM.z = z; PODIUM.y = y + .9; PODIUM.yaw = r * PI / 2; }
  }
  m.trees.forEach(([x, z], n) => { const y = high(x, z); PALMS.push({i: n, x, y, z, r: .3, yaw: n * 1.9, k: m.tk}); CYL.push({x, z, r: .3, y0: y, y1: y + PALM_H + .5, palm: n}); });
  for (const [x, z, a, h, c] of m.men) { const y = high(x, z); MEN.push({x, y, z, a, h, c}); CYL.push({x, z, r: .5, y0: y, y1: y + 1.5, man: 1}); }
  for (const [x, z, y] of m.pads) PADS.push([x, z, floorAt(x, z, y || high(x, z), .1)]); for (const [x, z] of m.spawn) SPAWN.push(roomy(x, z, high)); const [hx, hz, hr] = m.hero; HERO.x = hx; HERO.z = hz; HERO.y = high(hx, hz); HERO.yaw = hr; return m;
}
// things that move by themselves are worked out from the clock, so everyone sees the same
export function moveMap(t) { for (const s of SPIN) { const a = s.a + t * s.w; s.c.x = s.x + Math.sin(a) * s.R; s.c.z = s.z + Math.cos(a) * s.R; } }
export function carousel(p, dt) { if (!SPIN.length || p.y > 1.2) return 0; const s = SPIN[0], dx = p.x - s.x, dz = p.z - s.z; if (p.y < .3 || dx * dx + dz * dz > s.pr * s.pr) return 0; const a = s.w * dt, c = Math.cos(a), n = Math.sin(a); p.x = s.x + dx * c + dz * n; p.z = s.z - dx * n + dz * c; return a; } // standing on it turns you with it
export const onIce = (x, z) => { const i = cur.m.ice; return !!i && x > i[0] && x < i[1] && z > i[2] && z < i[3]; };
// the giant snowball of Tea Hills. null while it is not rolling; warn: seconds until it comes
export function laneBall(t) { const L = cur.m.lane; if (!L || t < 0) return null; const u = t % LANE.every, k = u - LANE.warn; if (t < LANE.every - 6 || k < 0) return t >= LANE.every - 6 ? {warn: -k, x: L.x} : null; if (k > LANE.run) return null; const z = L.z0 + (L.z1 - L.z0 + 4) * Math.pow(k / LANE.run, 1.35), h = floorRaw(L.x, z), hop = z > L.e && z < L.e + 4.3 ? Math.max(0, .9 - (z - L.e) * (z - L.e) * .1) : 0; return {x: L.x, z, y: Math.max(h, hop) + LANE.r, r: LANE.r, n: Math.floor(t / LANE.every)}; }
const floorRaw = (x, z) => { let h = 0; for (const b of BOX) if (b.ground && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = Math.max(h, b.y1); return h; };

// ---------------- bumping into things ----------------
// W: snow walls that players put up themselves: {x, z, c, s, hw, hd, y0, y1}, c and s are cos and sin of their direction
const into = (w, x, z) => { const dx = x - w.x, dz = z - w.z; return [dx * w.c - dz * w.s, dx * w.s + dz * w.c]; };
// push a body (circle r, feet at y, height h) out of everything solid
export function collide(p, r, y, h, W) {
  const lo = y + STEP, hi = y + h;
  for (let it = 0; it < 2; it++) {
    for (const b of BOX) {
      if (b.y1 <= lo || b.y0 >= hi || p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue; const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; } else { const l = p.x - b.x0, q = b.x1 - p.x, u = p.z - b.z0, w = b.z1 - p.z, m = Math.min(l, q, u, w); if (m === l) p.x = b.x0 - r; else if (m === q) p.x = b.x1 + r; else if (m === u) p.z = b.z0 - r; else p.z = b.z1 + r; }
    }
    for (const c of CYL) { if (c.y1 <= lo || c.y0 >= hi) continue; const dx = p.x - c.x, dz = p.z - c.z, m = c.r + r, d2 = dx * dx + dz * dz; if (d2 < m * m) { const d = Math.sqrt(d2); if (d < 1e-6) p.x = c.x + m; else { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } } }
    if (W) for (const w of W) { if (w.y1 <= lo || w.y0 >= hi) continue; let [lx, lz] = into(w, p.x, p.z); if (Math.abs(lx) > w.hw + r || Math.abs(lz) > w.hd + r) continue; const cx = clamp(lx, -w.hw, w.hw), cz = clamp(lz, -w.hd, w.hd), ex = lx - cx, ez = lz - cz, d = hyp(ex, ez); if (d >= r) continue; if (d > 1e-5) { lx = cx + ex / d * r; lz = cz + ez / d * r; } else lz = lz >= 0 ? w.hd + r : -w.hd - r; p.x = w.x + lx * w.c + lz * w.s; p.z = w.z - lx * w.s + lz * w.c; }
  }
  p.x = clamp(p.x, B.x0 + r, B.x1 - r); p.z = clamp(p.z, B.z0 + r, B.z1 - r);
}
// the highest thing you could stand on here
export function floorAt(x, z, y, r = .2, W) {
  let f = 0; const hi = y + STEP; for (const b of BOX) if (b.y1 <= hi && b.y1 > f && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) f = b.y1;
  for (const c of CYL) if (c.y1 <= hi && c.y1 > f && hyp(x - c.x, z - c.z) < c.r + r) f = c.y1; if (W) for (const w of W) if (w.y1 <= hi && w.y1 > f) { const [lx, lz] = into(w, x, z); if (Math.abs(lx) < w.hw + r && Math.abs(lz) < w.hd + r) f = w.y1; } return f;
}
// a roof just above the head? gives the height of its underside, or 0
export function roofAt(x, z, y, h) { for (const b of BOX) if (b.y0 > y + .6 && b.y0 < y + h && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b.y0; for (const c of CYL) if (c.y0 > y + .6 && c.y0 < y + h && hyp(x - c.x, z - c.z) < c.r) return c.y0; return 0; }
export function hideAt(x, z, y = 0) { for (const h of HIDES) { const dx = x - h.x, dz = z - h.z, r = h.r * .84; if (dx * dx + dz * dz < r * r && y < h.y + .5) return h.i; } return -1; }
export function isFree(x, z, r = .5) { // room to stand on the ground, a terrace or a deck
  if (x < B.x0 + r || x > B.x1 - r || z < B.z0 + r || z > B.z1 - r) return false; const y = ground(x, z); for (const b of BOX) if (b.y1 > y + STEP && b.y0 < y + 1.5 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false; for (const c of CYL) if (c.y1 > y + STEP && c.y0 < y + 1.5 && hyp(x - c.x, z - c.z) < c.r + r) return false; return true;
}
export function ground(x, z) { let h = 0; for (const b of BOX) if (b.floor && b.y1 > h && b.y0 < h + 1 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = b.y1; for (const c of CYL) if (c.floor && c.y1 > h && hyp(x - c.x, z - c.z) < c.r) h = c.y1; return h; } // height of the walkable floor
export function freeSpot(cx, cz, rad, r = .6) { for (let k = 0; k < 60; k++) { const a = Math.random() * 2 * PI, d = Math.sqrt(Math.random()) * rad, x = clamp(cx + Math.cos(a) * d, B.x0 + 1, B.x1 - 1), z = clamp(cz + Math.sin(a) * d, B.z0 + 1, B.z1 - 1); if (isFree(x, z, r)) return {x, z}; } return {x: SPAWN[0].x, z: SPAWN[0].z}; }

// a place near x, z to start a round: free, with room for the camera behind you and an open view to the middle
function roomy(x0, z0, high) {
  let best = null, bs = 1e9; for (let r = 0; r <= 6; r += .5) for (let k = 0; k < (r ? 16 : 1); k++) {
    const x = x0 + Math.cos(k * PI / 8) * r, z = z0 + Math.sin(k * PI / 8) * r; if (x < B.x0 + 1 || x > B.x1 - 1 || z < B.z0 + 1 || z > B.z1 - 1 || !isFree(x, z, .6)) continue; if (SPAWN.some(s => hyp(s.x - x, s.z - z) < 5)) continue;
    const y = high(x, z), l = hyp(x, z) || 1, dx = -x / l, dz = -z / l, side = Math.min(.76, Math.max(0, ray(x, y + 1.6, z, dz, 0, -dx, 1, null, true) - .25)), qx = x + dz * side, qz = z - dx * side;
    const edge = Math.min(dx > 0 ? (qx - B.x0) / dx : dx < 0 ? (B.x1 - qx) / -dx : 99, dz > 0 ? (qz - B.z0) / dz : dz < 0 ? (B.z1 - qz) / -dz : 99), back = Math.min(edge, ray(qx, y + 1.6, qz, -dx, .08, -dz, 3.9, null, true)), front = Math.min(ray(qx, y + 1.5, qz, dx, 0, dz, 6, null, true), ray(x, y + .7, z, dx, 0, dz, 4, null, true) * 1.5);
    const s = (3.9 - back) * 4 + (6 - front) + (.76 - side) * 3 + r * .5; if (s < bs) { bs = s; best = {x, z, y}; }
  } return best || {x: x0, z: z0, y: high(x0, z0)};
}

// how far a ray gets before it meets something solid. eye: looks past thin things like trunks and posts (for the camera)
export function ray(ox, oy, oz, dx, dy, dz, max, W, eye) {
  let best = max; if (dy < -1e-6) { const t = -oy / dy; if (t > 0 && t < best) best = t; }
  const slab = (px, py, pz, vx, vy, vz, x0, x1, y0, y1, z0, z1) => {
    let a = 0, b = best, t0, t1; if (vx > 1e-9 || vx < -1e-9) { t0 = (x0 - px) / vx; t1 = (x1 - px) / vx; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; } if (t0 > a) a = t0; if (t1 < b) b = t1; if (a > b) return; } else if (px < x0 || px > x1) return;
    if (vz > 1e-9 || vz < -1e-9) { t0 = (z0 - pz) / vz; t1 = (z1 - pz) / vz; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; } if (t0 > a) a = t0; if (t1 < b) b = t1; if (a > b) return; } else if (pz < z0 || pz > z1) return;
    if (vy > 1e-9 || vy < -1e-9) { t0 = (y0 - py) / vy; t1 = (y1 - py) / vy; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; } if (t0 > a) a = t0; if (t1 < b) b = t1; if (a > b) return; } else if (py < y0 || py > y1) return; if (a < best) best = a;
  };
  for (const b of BOX) slab(ox, oy, oz, dx, dy, dz, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1);
  const a = dx * dx + dz * dz; if (a > 1e-9) for (const c of CYL) { if (eye && c.r < .2) continue; const x = ox - c.x, z = oz - c.z, q = x * dx + z * dz, k = x * x + z * z - c.r * c.r, D = q * q - a * k; if (D <= 0) continue; const s = Math.sqrt(D); let t0 = (-q - s) / a; const t1 = (-q + s) / a; if (t1 < 0) continue; if (t0 < 0) t0 = 0; if (t0 >= best) continue; const y = oy + dy * t0; if (y >= c.y0 && y <= c.y1) best = t0; else if (y > c.y1 && dy < 0) { const t = (c.y1 - oy) / dy; if (t < t1 && t < best) best = t; } else if (y < c.y0 && dy > 0) { const t = (c.y0 - oy) / dy; if (t < t1 && t < best) best = t; } }
  if (W) for (const w of W) { const [lx, lz] = into(w, ox, oz); slab(lx, oy, lz, dx * w.c - dz * w.s, dy, dx * w.s + dz * w.c, -w.hw, w.hw, w.y0, w.y1, -w.hd, w.hd); } return best;
}
export function clear(ax, ay, az, bx, by, bz, W) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = hyp(dx, dy, dz) || 1; return ray(ax, ay, az, dx / d, dy / d, dz / d, d, W) > d - .25; }

// what a flying ball {x,y,z,r} touches: '' nothing, 'g' ground, 'o' something solid, 'p' a tree (b.hitPalm), 'w' a player's snow wall (b.hitWall)
export function ballWorld(b, W) {
  if (b.y < b.r * .5) return 'g'; const r = b.r * .8;
  for (const c of CYL) if (b.y < c.y1 + r * .4 && b.y > c.y0 - r && hyp(b.x - c.x, b.z - c.z) < c.r + r) { if (c.palm !== undefined) { b.hitPalm = c.palm; return 'p'; } return c.floor && b.y > c.y1 - .1 ? 'g' : 'o'; }
  for (const p of PALMS) { const y = b.y - p.y; if (y > PALM_H - .5 && y < PALM_H + 1.1 && hyp(b.x - p.x, b.z - p.z) < 1.1) { b.hitPalm = p.i; return 'p'; } }
  for (const o of BOX) if (b.y < o.y1 + r * .4 && b.y > o.y0 - r && b.x > o.x0 - r && b.x < o.x1 + r && b.z > o.z0 - r && b.z < o.z1 + r) return o.floor && b.y > o.y1 - .12 ? 'g' : 'o';
  if (W) for (const w of W) if (b.y < w.y1 + r * .4 && b.y > w.y0 - r) { const [lx, lz] = into(w, b.x, b.z); if (Math.abs(lx) < w.hw + r && Math.abs(lz) < w.hd + r) { b.hitWall = w; return 'w'; } }
  if (b.x < B.x0 - 8 || b.x > B.x1 + 8 || b.z < B.z0 - 8 || b.z > B.z1 + 8 || b.y > 30) return 'o'; return '';
}

// ---------------- path finding for computer players: grid + A* ----------------
const CS = .55; let GW = 0, GH = 0, GX = 0, GZ = 0, grid = null, gy = null, g = null, came = null, stamp = null, sn = 0;
function build() {
  GX = B.x0 + .4; GZ = B.z0 + .4; GW = Math.ceil((B.x1 - .4 - GX) / CS) + 1; GH = Math.ceil((B.z1 - .4 - GZ) / CS) + 1; const n = GW * GH; grid = new Uint8Array(n); gy = new Float32Array(n); g = new Float32Array(n); came = new Int32Array(n); stamp = new Uint32Array(n); sn = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = GX + i * CS, z = GZ + j * CS; grid[j * GW + i] = isFree(x, z, .43) && !SPIN.some(s => hyp(x - s.x, z - s.z) < s.pr + .3) ? 0 : 1; gy[j * GW + i] = ground(x, z); }
}
const cell = (x, z) => [clamp(Math.round((x - GX) / CS), 0, GW - 1), clamp(Math.round((z - GZ) / CS), 0, GH - 1)], stepOk = (a, b) => Math.abs(gy[a] - gy[b]) <= STEP;
function near(i, j) { if (!grid[j * GW + i]) return [i, j]; for (let r = 1; r < 9; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < GW && y < GH && !grid[y * GW + x]) return [x, y]; } return [i, j]; }
function line(i0, j0, i1, j1) { const n = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0)) * 2 + 1; let p = j0 * GW + i0; for (let k = 0; k <= n; k++) { const q = Math.round(j0 + (j1 - j0) * k / n) * GW + Math.round(i0 + (i1 - i0) * k / n); if (grid[q] || !stepOk(p, q)) return false; p = q; } return true; }
export function findPath(x0, z0, x1, z1) {
  if (!grid) build(); const [si, sj] = near(...cell(x0, z0)), [ti, tj] = near(...cell(x1, z1)), S = sj * GW + si, T = tj * GW + ti, end = grid[cell(x1, z1)[1] * GW + cell(x1, z1)[0]] ? {x: GX + ti * CS, z: GZ + tj * CS} : {x: x1, z: z1}; if (line(si, sj, ti, tj)) return [end];
  sn++; const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const H = k => { const dx = Math.abs(k % GW - ti), dy = Math.abs((k / GW | 0) - tj); return (Math.max(dx, dy) + .414 * Math.min(dx, dy)) * 1.02; }; stamp[S] = sn; g[S] = 0; came[S] = -1; push(S, H(S)); let ok = false, n = 0;
  while (heap.length && n++ < 90000) {
    const [f, k] = pop(); if (k === T) { ok = true; break; } if (f > g[k] + H(k) + 1e-4) continue; const i = k % GW, j = k / GW | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; const q = y * GW + x; if (grid[q] || !stepOk(k, q) || (a && b && (grid[j * GW + x] || grid[y * GW + i] || !stepOk(k, j * GW + x) || !stepOk(k, y * GW + i)))) continue; const c = g[k] + (a && b ? 1.414 : 1); if (stamp[q] !== sn || c < g[q]) { stamp[q] = sn; g[q] = c; came[q] = k; push(q, c + H(q)); } }
  }
  if (!ok) return null; const raw = []; for (let k = T; k !== -1; k = came[k]) raw.push(k); raw.reverse(); const out = []; let a = 0;
  while (a < raw.length - 1) { let b = raw.length - 1; while (b > a + 1 && !line(raw[a] % GW, raw[a] / GW | 0, raw[b] % GW, raw[b] / GW | 0)) b--; out.push({x: GX + raw[b] % GW * CS, z: GZ + (raw[b] / GW | 0) * CS}); a = b; } if (out.length) out[out.length - 1] = end; return out;
}
