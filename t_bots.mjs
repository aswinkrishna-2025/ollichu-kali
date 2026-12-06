export default async p => {
  for (const M of [+(process.env.MAP||0)]) {
    await p.evaluate(()=>{}); 
    if (M>=0){ await p.waitForTimeout(800); await p.click('#bEnter').catch(()=>{}); await p.waitForTimeout(400); await p.click('#bPrac'); await p.waitForTimeout(300);} else { await p.click('#bQuit').catch(()=>{}); await p.waitForTimeout(300); await p.click('#bPrac'); await p.waitForTimeout(300);}
    await p.click(`#lMaps button:nth-child(${M+1})`); await p.click('[data-k="8"]'); await p.click('#bStart'); await p.waitForTimeout(300);
    const r = await p.evaluate(()=>{const o=window.__ok,G=o.G; const me=G.pl[0]; me.hk=''; const out=[];
      for(let k=0;k<3;k++){ o.startRound(G); const ev=[]; let n=0; while(G.ph!=='end'&&n<30*200){ for(let i=0;i<30;i++) o.ff(G,1/30); n+=30; for(const e of G.ev) if(!ev.find(x=>x[0]===e[0])) ev.push(e);} 
        const c=k=>ev.filter(e=>e[1]===k).length; out.push({sum:G.summary&&{why:G.summary.why,f:G.summary.found.length,s:G.summary.safe.length,h:G.summary.hid.length}, ins:c('in'), wh:c('wh'), empty:c('empty'), caught:c('caught')}); G.first=-1; }
      return {hides:o.HIDES.length, out};});
    console.log('map',M,JSON.stringify(r));
  }
};
