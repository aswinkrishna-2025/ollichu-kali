export default async p => { await p.screenshot({path: (process.env.OUT||'shots/h')+'_load.png'}); await p.click('#bEnter'); await p.waitForTimeout(1500);
 if (process.env.MAPI) { await p.click(`#hMaps button:nth-child(${+process.env.MAPI+1})`); await p.waitForTimeout(2500); }
 const a = await p.evaluate(()=>{ const A=window.__ok.A; return typeof A.ambient; }); console.log('amb', a); };
