// What this device remembers (nothing leaves it), the hats you can win, and clean names.
import {CHARS, HATN} from './kid.js';
import {GOODS, COSTUMES, STYLES} from './goods.js';
const KEY = 'fd-manjeru-3d' /* the first name of the game. Keep it, or everybody loses what they have saved */, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const save = {name: '', k: 0, c: 0, cu: 0, h: -1, x: 0, s: 0, own: [], un: [0, 1, 2, 3], best: 0, rounds: 0, wins: 0, kos: 0, sk: .22, day: '', map: 0, mute: 0, sv: 1, mv: .8, mus: 1, gfx: 0, res: 0, sens: 1, inv: 0, tu: {}};
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {} if (!save.tu || typeof save.tu !== 'object') save.tu = {}; if (!Array.isArray(save.un)) save.un = [0, 1, 2, 3]; if (!Array.isArray(save.own)) save.own = []; save.x = clamp(save.x | 0, 0, COSTUMES); save.s = clamp(save.s | 0, 0, STYLES); save.k = clamp(save.k | 0, 0, 7); save.c = clamp(save.c | 0, 0, 9); save.map = clamp(save.map | 0, 0, 3); save.gfx = clamp(save.gfx | 0, 0, 3); if (![0, 50, 75, 100].includes(save.res)) save.res = 0;
export const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

// how each hat is won: [what to do, is it done]
const WIN = {4: ['Play 1 round', () => save.rounds >= 1], 5: ['Knock out 3 players', () => save.kos >= 3], 6: ['Play 3 rounds', () => save.rounds >= 3], 7: ['Win a round', () => save.wins >= 1], 8: ['Knock out 15 players', () => save.kos >= 15], 9: ['Follow us on Instagram 📸', () => false]};
export const has = h => h < 0 || save.un.includes(h), hatName = h => h < 0 ? 'Own look' : HATN[h], hatHow = h => WIN[h] ? WIN[h][0] : '';
export const unlocks = () => { const got = []; for (const h in WIN) if (!has(+h) && WIN[h][1]()) { save.un.push(+h); got.push(+h); } if (got.length) keep(); return got; };
export const dayGift = () => { const d = new Date().toDateString(); let g = -1; if (save.day && save.day !== d) { const l = [4, 5, 6, 7, 8].find(h => !has(h)); if (l) { save.un.push(l); g = l; } } save.day = d; keep(); return g; };

const NICK = ['Snowy', 'Blizzard', 'Frostbite', 'Icy', 'Flurry', 'Polar', 'Glacier', 'Avalanche'], BAD = /fuck|shit|bitch|dick|pussy|cunt|nigg|rape|porn|\bsex|asshole|myr[eu]|maire|kunna|poor[iu]|punda|thayol|thaayol|kundan|kooth|പൂറ|കുണ്ണ|മൈര|തായോള|പുണ്ട/i;
export const cleanName = n => { n = String(n || '').replace(/[\u0000-\u001f<>\u202a-\u202e\u2066-\u2069]/g, '').trim(); n = [...n].slice(0, 12).join(''); return !n || BAD.test(n) ? NICK[Math.random() * NICK.length | 0] : n; };
export const cleanLook = l => ({k: clamp(l.k | 0, 0, 7), c: clamp(l.c | 0, 0, 9), h: clamp(l.h | 0, -1, 9), x: clamp(l.x | 0, 0, COSTUMES), s: clamp(l.s | 0, 0, STYLES)});
// trial: something from the shop that you try in a solo round
export const trial = {x: 0, s: 0}, wearing = (key, v) => v && GOODS.some(g => g[key] === v && save.own.includes(g.id)) ? v : 0;
export const myLook = () => ({k: save.k, c: save.c, h: has(save.h) ? save.h : -1, x: trial.x || wearing('x', save.x), s: trial.s || wearing('s', save.s)});
export const setChar = k => { save.k = k; if (!save.cu) save.c = CHARS[k].c; keep(); };
