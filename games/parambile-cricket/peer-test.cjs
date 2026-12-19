const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const errors=[]
 try{
  const base='http://127.0.0.1:4427/parambile-cricket/'
  async function page(url){
   const p=await browser.newPage({viewport:{width:390,height:844}})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('requestfailed',r=>r.url().startsWith(base)&&console.log('Failed',new URL(r.url()).hostname,r.failure()))
   p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('ERR_INTERNET_DISCONNECTED'))console.log(e.text().slice(0,120))})
   p.setDefaultTimeout(23000)
   // Exercise the real UI, rooms and network without software GPU latency.
   if(!process.env.FULL_GRAPHICS)await p.route('**/scene.js',r=>r.fulfill({contentType:'text/javascript',body:'export const makeScene=()=>()=>{},colors=Array(6).fill("red")'}))
   await p.addInitScript(()=>window.addEventListener('load',()=>new MutationObserver(()=>console.log(document.querySelector('#notice').textContent)).observe(document.querySelector('#notice'),{childList:true})))
   p.on('console',m=>{if(m.type()==='log'&&m.text())console.log(m.text())})
   await p.goto(url);await p.waitForSelector('.online')
   return p
  }
  const a=await page(base)
  await a.fill('#name','Manu')
  await a.click('#create');await a.waitForSelector('.code')
  console.log('Created a PeerJS room')
  const b=await page(a.url())
  await b.fill('#name','Anu');await b.click('#enter')
  await a.waitForSelector('#start:enabled')
  await b.waitForSelector('.code')
  await b.reload();await b.waitForSelector('.code')
  console.log('Guest rejoined after reload')
  await a.click('#start');await b.click('#dir1:enabled')
  await a.waitForFunction(()=>parseFloat(document.querySelector('.marker')?.style.left)>81)
  await a.keyboard.press('ArrowLeft')
  await Promise.all([a,b].map(async p=>{
   await p.waitForSelector('#run:enabled')
   for(let i=0;i<15;i++){await p.keyboard.press('Space');await p.waitForTimeout(180)}
   await p.waitForSelector('.banner span:text("+4 runs")')
  }))
  console.log('Both players escaped and scored four')
  await a.click('#leave');await a.click('#exit');await b.waitForSelector('#create')
  await b.context().setOffline(true);await b.click('#practice');await b.waitForSelector('.score')
  assert.deepEqual(errors,[])
  console.log('Host exit and offline practice passed')
 }finally{await browser.close()}
})()
