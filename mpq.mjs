import {chromium} from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url='file://'+process.cwd()+'/dist/index.html?ps=127.0.0.1:9000';
const errs=[];
const mk=async(n)=>{const p=await b.newPage({viewport:{width:900,height:520}});p.on('pageerror',e=>errs.push(n+' '+e.message));await p.route(/fonts\./,r=>r.abort());await p.goto(url);await p.waitForTimeout(2500);await p.click('#bEnter');await p.fill('#nm',n);return p;};
const st = async (p) => p.evaluate(()=>{const o=window.__ok;return [o.ROLE,o.CODE,o.V&&o.V.ph,document.querySelector('#lMsg').textContent.slice(0,60),document.querySelector('#msg').textContent.slice(0,50)]});
const a=await mk('Aswin'); await a.click('#bQuick'); await a.waitForTimeout(4000); console.log('A', await st(a));
const c=await mk('Ravi'); await c.click('#bQuick'); await c.waitForTimeout(4000); console.log('A', await st(a)); console.log('C', await st(c));
const d=await mk('Meera'); await d.click('#bQuick'); await d.waitForTimeout(3000); console.log('D', await st(d));
await a.bringToFront(); await a.waitForTimeout(15000);
console.log('after countdown A', await st(a), 'C', await st(c), 'D', await st(d));
console.log('host players', await a.evaluate(()=>window.__ok.G && window.__ok.G.pl.map(p=>p.name+':'+(p.hk?'H':'bot')).join(' ')));
// host leaves -> clients requeue
await c.waitForTimeout(1);await a.evaluate(()=>{const q=document.querySelector('#bQuit'); const l=document.querySelector('#bLeave'); (q.offsetParent?q:l).click();}); await a.waitForTimeout(9000);
await d.waitForTimeout(12000); console.log('after host left C', await st(c), 'D', await st(d));
await c.screenshot({path:'shots/qp_c.png'});
console.log(errs.join('\n')||'no errors'); await b.close();
