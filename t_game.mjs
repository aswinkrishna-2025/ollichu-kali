const S = (p, n) => process.env.OUT ? p.screenshot({path: `${process.env.OUT}_${n}.png`}) : 0;
export default async p => {
  const M = +(process.env.MAP||0), PH = process.env.PH||'hide', HI = +(process.env.HI||0);
  await p.waitForTimeout(800); await p.click('#bEnter').catch(()=>{}); await p.waitForTimeout(400); await p.click('#bPrac'); await p.waitForTimeout(300);
  await p.click(`#lMaps button:nth-child(${M+1})`); await p.waitForTimeout(300);
  await p.click('#bStart'); await p.waitForTimeout(300);
  await p.evaluate(PH => { const o = window.__ok, G = o.G; G.first = PH === 'seek' ? 0 : 1; G.round = 0; o.startRound(G); }, PH);
  await p.waitForTimeout(1500); await S(p, '1intro');
  if (PH === 'seek') { await p.evaluate(() => window.__ok.ff(window.__ok.G, 8)); await p.waitForTimeout(600); await S(p, '2count'); }
  // go to a hide
  const h = await p.evaluate(HI => { const o = window.__ok, h = o.HIDES[HI % o.HIDES.length]; o.tpMe(h.ex + (h.ex-h.x)*.3, h.ez + (h.ez-h.z)*.3, Math.atan2(h.x - h.ex, h.z - h.ez)); return {n: o.HIDES.length, h}; }, HI);
  await p.waitForTimeout(700); await S(p, '3near');
  if (PH === 'hide') {
    await p.keyboard.press('KeyE'); await p.waitForTimeout(900); await S(p, '4in');
    await p.evaluate(() => { const o = window.__ok; o.ff(o.G, 21); }); await p.waitForTimeout(400);
    await p.keyboard.press('KeyQ'); await p.waitForTimeout(500); await S(p, '5whistle');
    const st = await p.evaluate(() => { const o = window.__ok, me = o.G.pl[0]; return {hid: me.hid, x: me.x, z: me.z, ph: o.G.ph, ev: o.G.ev.slice(-4)}; });
    console.log(JSON.stringify({h, st}));
  } else {
    await p.evaluate(() => { const o = window.__ok; o.ff(o.G, 13); }); await p.waitForTimeout(500);
    await p.keyboard.press('KeyE'); await p.waitForTimeout(600); await S(p, '4search');
    const st = await p.evaluate(() => { const o = window.__ok; return {ph: o.G.ph, ev: o.G.ev.slice(-4), hidden: o.G.pl.filter(p=>p.hid>=0).map(p=>[p.name,o.HIDES[p.hid].name])}; });
    console.log(JSON.stringify({h, st}));
  }
};
