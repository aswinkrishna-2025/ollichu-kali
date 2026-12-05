import {chromium} from 'playwright-core';
const [,, out='t.png', script=''] = process.argv;
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const mob=process.env.MOB; const p = await b.newPage(mob?{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (Linux; Android 13) Mobile'}:{viewport:{width:1280,height:720}});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.stack)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.route(/fonts\.(googleapis|gstatic)/, r=>r.abort());
await p.goto('file://'+process.cwd()+'/dist/index.html');
await p.waitForTimeout(3000);
if (script) { const fn = (await import('./'+script)).default; await fn(p); }
await p.screenshot({path:out});
console.log(errs.slice(0,10).join('\n')||'no errors');
await b.close();
