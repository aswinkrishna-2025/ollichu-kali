import {chromium} from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const url='file://'+process.cwd()+'/dist/index.html?ps=127.0.0.1:9000';
const mk=async()=>{const p=await b.newPage({viewport:{width:900,height:520}});await p.route(/fonts\./,r=>r.abort());await p.goto(url);return p;};
const cnt=ps=>Promise.all(ps.map(p=>p.evaluate(()=>{const e=document.querySelector('.onl');return e.hidden?'hidden':document.querySelector('.onlN').textContent;})));
const a=await mk(); await a.waitForTimeout(6000); console.log('A alone', await cnt([a]));
const s=await a.context().newCDPSession(a); await s.send('Page.setWebLifecycleState',{state:'frozen'});
const c=await mk(), d=await mk(); await c.waitForTimeout(20000); console.log('A frozen, B C', await cnt([c,d]));
await b.close();
