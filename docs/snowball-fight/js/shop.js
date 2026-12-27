// Buying costumes and snowballs. Only the Windows version from the Microsoft Store can sell them, and the Microsoft Store
// takes the payment. In a browser you can look at everything and try it in a solo round, but nothing can be bought.
import {GOODS} from './goods.js';
import {save, keep} from './save.js';

const BILL = 'https://store.microsoft.com/billing', nap = ms => new Promise(r => setTimeout(r, ms));
let svc = null, app = document.referrer.startsWith('app-info://platform/microsoft-store'); const price = {};
export const PAGE = 'https://apps.microsoft.com/detail/9MXQLVZ2T972'; // the page of the game in the Microsoft Store
export const inApp = () => app; // this is the Windows version from the Microsoft Store
export const owns = id => save.own.includes(id);
export const canBuy = g => !!svc && !!price[g.id];
export const priceOf = g => price[g.id] || '₹' + g.p; // what the Microsoft Store charges, or our price list
const money = p => { try { return new Intl.NumberFormat(navigator.language || 'en-IN', {style: 'currency', currency: p.currency}).format(+p.value).replace(/[.,]00$/, ''); } catch { return p.currency + ' ' + p.value; } };

async function refresh() { // what this Microsoft account has bought
  const l = await svc.listPurchases(), ids = GOODS.map(g => g.id).filter(id => l.some(p => p.itemId === id)); save.own = ids; keep(); return ids;
}
export async function openStore(changed) {
  if (!('getDigitalGoodsService' in window) || !window.PaymentRequest) return false;
  try { svc = await window.getDigitalGoodsService(BILL); } catch { svc = null; } if (!svc) return false; app = true;
  try { for (const d of await svc.getDetails(GOODS.map(g => g.id))) if (d && d.itemId && d.price) price[d.itemId] = money(d.price); } catch (e) { console.warn('store prices', e); }
  try { await refresh(); } catch (e) { console.warn('store purchases', e); } changed && changed(); return true;
}
// 'ok' it is yours, 'no' you closed the window, 'shut' it closed at once by itself, 'wait' the store is still working on it, 'bad' something went wrong
export async function buy(g) {
  if (!canBuy(g)) return 'bad'; const t = performance.now(); let r;
  try { r = await new PaymentRequest([{supportedMethods: BILL, data: {sku: g.id}}], {total: {label: g.n, amount: {currency: 'INR', value: String(g.p)}}}).show(); } catch (e) { return !e || e.name !== 'AbortError' ? 'bad' : performance.now() - t < 1500 ? 'shut' : 'no'; }
  try { await r.complete('success'); } catch {} for (let i = 0; i < 5; i++) { try { if ((await refresh()).includes(g.id)) return 'ok'; } catch {} await nap(700); } return 'wait';
}
