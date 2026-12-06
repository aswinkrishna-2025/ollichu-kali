import {chromium} from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const url='file://'+process.cwd()+'/dist/index.html?ps=127.0.0.1:9000';
const errs=[];
const mk=async(n)=>{const p=await b.newPage({viewport:{width:900,height:520}});p.on('pageerror',e=>errs.push(n+' '+e.message));await p.route(/fonts\./,r=>r.abort());await p.goto(url);await p.waitForTimeout(2500);await p.click('#bEnter');await p.fill('#nm',n);return p;};
const a=await mk('Aswin'); await a.click('#bQuick'); await a.waitForTimeout(3000);
const c=await mk('Ravi'); await c.click('#bQuick'); await c.waitForTimeout(22000);
console.log('host G', await a.evaluate(()=>window.__ok.G && [window.__ok.G.ph, window.__ok.G.pl.map(p=>p.name+(p.hk?'*':'')).join(' ')]));
console.log('client', await c.evaluate(()=>[window.__ok.ROLE, window.__ok.V && window.__ok.V.ph, document.querySelector('#phT').textContent]));
// late joiner mid-game
const d=await mk('Meera'); await d.click('#bQuick'); await d.waitForTimeout(8000);
console.log('late', await d.evaluate(()=>[window.__ok.ROLE, window.__ok.V && window.__ok.V.ph, window.__ok.V && window.__ok.V.pl && window.__ok.V.pl.filter(p=>p.hk).map(p=>p.name).join(',')]));
await d.screenshot({path:'shots/qp_late.png'});
console.log(errs.join('\n')||'no errors'); await b.close();
