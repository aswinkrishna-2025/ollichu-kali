import {chromium} from 'playwright-core'; import WebSocket from 'ws';
const E=Math.floor(Date.now()/120000); if (Date.now()%120000>80000) { console.log('too close to epoch edge, wait'); await new Promise(r=>setTimeout(r,120000-Date.now()%120000+1000)); }
const E2=Math.floor(Date.now()/120000);
const ws=new WebSocket(`ws://127.0.0.1:9000/peerjs?key=peerjs&id=ollichukali-online-v2-${E2}-0&token=t1&version=1.5.4`); ws.on('message',m=>{}); setInterval(()=>ws.readyState===1&&ws.send(JSON.stringify({type:'HEARTBEAT'})),5000);
await new Promise(r=>ws.on('open',r));
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url='file://'+process.cwd()+'/dist/index.html?ps=127.0.0.1:9000';
const mk=async()=>{const p=await b.newPage({viewport:{width:900,height:520}});await p.route(/fonts\./,r=>r.abort());await p.goto(url);return p;};
const cnt=ps=>Promise.all(ps.map(p=>p.evaluate(()=>document.querySelector('.onlN').textContent)));
const c=await mk(); await c.waitForTimeout(3000); const d=await mk(); await c.waitForTimeout(20000); console.log('ghost hub at slot0; B C', await cnt([c,d]));
await b.close(); ws.close(); process.exit(0);
