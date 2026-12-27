// Costumes with a small power, and special snowballs. Only data, so the rules (sim.js) can read it too.
// id: the product id in the Microsoft Store. x: which costume. s: which snowballs. p: price in rupees, from the price list of the Microsoft Store
export const GOODS = [
  {id: 'costume_ninja', x: 1, n: 'NINJA', ic: '🥷', p: 149, t: 'Costume', d: 'Double jump: press jump again in the air'},
  {id: 'costume_robot', x: 2, n: 'ROBOT', ic: '🤖', p: 199, t: 'Costume', d: 'Starts every round with a shield that blocks 30 damage'},
  {id: 'costume_ice_queen', x: 3, n: 'ICE QUEEN', ic: '❄️', p: 299, t: 'Costume', d: 'Her hits slow you down for a moment. Ice snowballs included'},
  {id: 'costume_dragon', x: 4, n: 'DRAGON', ic: '🐉', p: 394, t: 'Costume', d: 'Breaks a snow wall with one throw and throws faster. Fire snowballs included'},
  {id: 'costume_golden_king', x: 5, n: 'GOLDEN KING', ic: '👑', p: 499, t: 'Costume', d: '10 more health, and every knockout gives back 15. Golden snowballs included'},
  {id: 'snowballs_golden', s: 1, n: 'GOLDEN SNOWBALLS', ic: '✨', p: 74, t: 'Snowballs', d: 'Every throw shines and leaves a golden trail. For the looks only'},
  {id: 'snowballs_rainbow', s: 2, n: 'RAINBOW SNOWBALLS', ic: '🌈', p: 79, t: 'Snowballs', d: 'Every throw draws a rainbow in the air. For the looks only'},
  {id: 'snowballs_fire', s: 3, n: 'FIRE SNOWBALLS', ic: '🔥', p: 94, t: 'Snowballs', d: 'Every throw burns like a comet. For the looks only'},
];
export const COSTUMES = 5, STYLES = 3;
// what a costume adds to the character inside it. Small on purpose: a good player without one still wins
export const POWER = [null, {dj: 1}, {sh0: 30}, {ice: 1.4}, {brk: 1, arm: 1.1}, {hp: 10, eat: 15}];
export const suitOf = l => GOODS.find(g => g.x && g.x === (l.x | 0));
export const styleOf = l => l.s || [0, 0, 0, 4, 3, 1][l.x | 0] || 0; // 0 plain, 1 gold, 2 rainbow, 3 fire, 4 ice
export const STYLE = [[0xffffff], [0xffd34a, 0xfff2a8, 0xffa81e], [0xff5a5a, 0xffa53a, 0xffe14a, 0x5ae07a, 0x4fb0ff, 0xb06bff], [0xff8a2a, 0xffc45a, 0xff4a1a], [0xbfeaff, 0xffffff, 0x6ac8ff]];
