import {rooms} from './rooms.js'
const base=new URL('./',import.meta.url).pathname
import {makeScene,colors} from './scene.js'
const $=s=>document.querySelector(s),ui=$('#ui'),clock=()=>Date.now()+offset
const svg=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
let me,s,offset=0,toastTimer,audio,muted=false,highlight,draw
const room=new URLSearchParams(location.search).get('room')?.toUpperCase()
let joining=!!room
function toast(message){$('#notice').textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#notice').textContent='',2700)}
function tone(hz){
 if(!audio||muted)return
 const a=audio.createOscillator(),v=audio.createGain()
 a.frequency.value=hz;a.connect(v);v.connect(audio.destination);v.gain.value=.06
 v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);a.start();a.stop(audio.currentTime+.17)
}
function sound(){$('#sound').innerHTML=svg('M3 9h4l6-5v16l-6-5H3Z '+(muted?'M17 9l5 6m0-6-5 6':'M16 8q4 4 0 8m3-11q6 7 0 14'))}
sound()
function send(type,extra={}){dispatch({type,seq:s?.seq,...extra})}
function reset(){
 sessionStorage.removeItem('pc.player');history.replaceState(null,'',base);s=me=highlight=null;joining=false;render()
}
function receive(a){
  if(a.type==='sync')offset=a.now-(Date.now()+a.sent)/2
  if(a.type==='welcome'){
   me=a.id;offset=a.now?a.now-Date.now():0;if(a.token)sessionStorage.setItem('pc.player',JSON.stringify({id:me,token:a.token,code:a.code}))
   history.replaceState(null,'',base+(a.practice?'':'?room='+a.code))
  }
  if(a.type==='state'){
   const old=s;s=a.state
   if(old?.seq!==s.seq){
    highlight=null
    tone(({flight:270,chase:940,result:600,delivery:420})[s.phase]||180)
   }
   if(old?.seq!==s.seq||s.phase!=='chase')render()
  }
  if(a.type==='left')reset()
  if(a.type==='error'){if(a.message.startsWith('Room expired'))reset();toast(a.message)}
}
const dispatch=rooms(receive,label=>{
 $('#net').textContent=label
 $('.connection').classList.toggle('online',label==='Online'||label==='Ready')
},toast)
function connect(){
 $('#net').textContent='Ready';$('.connection').classList.add('online')
 const p=JSON.parse(sessionStorage.getItem('pc.player')||'null')
 if(p?.token&&room===p.code)send('resume',p)
}
const input='<label class="row entry">'+svg('M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2')+'<input id="name" aria-label="Your name" maxlength="16" autocomplete="nickname" placeholder="Your name"></label>'
const button=(id,label,c='primary',disabled=false)=>'<button id="'+id+'" class="'+c+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const name=id=>s.players.find(p=>p.id===id)?.name||''
function home(){
 ui.innerHTML=joining?'<section class="card"><div class="eyebrow">Online multiplayer</div><h2>Join a room</h2><div class="form">'+input+'<label class="row entry"><input id="code" placeholder="Room code" maxlength="5" aria-label="Room code" autocapitalize="characters"></label>'+button('enter','Join match')+button('back','← Back','plain')+'</div></section>':
 '<section class="home"><div class="eyebrow">Kerala backyard league</div><h1>Parambile<span>Cricket</span></h1><p class="lead">One over. Six friends. One angry neighbour.</p><div class="form">'+input+'<div class="action">'+button('create',svg('M5 12h14M12 5v14')+'Create room')+button('join','Join room '+svg('M4 12h16m-7-7 7 7-7 7'),'secondary')+'</div>'+button('practice',svg('M6 4v16l13-8Z')+'Practice solo','plain')+'</div></section><div class="foot">2–6 PLAYERS &nbsp; / &nbsp; 6 BALLS EACH<b lang="ml">പറമ്പിലെ ക്രിക്കറ്റ്</b></div>'
 $('#name').value=localStorage.getItem('pc.name')||''
 if(joining)$('#code').value=room||''
}
function lobby(){
 const over=s.phase==='over',players=[...s.players],host=s.host===me
 if(over)players.sort((a,b)=>b.runs-a.runs)
 const n=players.filter(p=>p.online).length
 const title=over?'<div class="eyebrow">Final scores</div><h2>'+(players[0].runs===players[1].runs?'Shared win!':players[0].name+' wins!')+'</h2>':
 '<div class="eyebrow">Room code</div><div class="bar"><strong class="code">'+s.code+'</strong>'+button('copy','Copy link','square')+'</div>'+button('share','Invite friends ↗','plain link')+'<p class="fine">'+(host?'You host this room. Keep this tab open and active.':'The room closes if the host leaves.')+'</p>'
 ui.innerHTML='<section class="card">'+title+'<div class="list">'+players.map(p=>'<div class="seat"><i style="background:'+colors[s.players.indexOf(p)]+'"></i><b>'+p.name+(p.id===me?' (you)':'')+'</b><span>'+(over?p.runs+' runs':!p.online?'Offline':p.id===s.host?'Host':'Ready')+'</span></div>').join('')+'</div>'+
 (over&&s.replay?button('replay','▶ Watch highlight','plain link'):'')+
 (host?button('start',n<2?'Waiting for a friend…':over?'Play again':'Start match', 'primary',n<2):'<p class="fine">Waiting for the host to start…</p>')+button('leave','Leave room','plain')+'</section>'
}
function render(){
 const play=highlight||s&&!['over','lobby'].includes(s.phase)
 document.body.classList.toggle('play',!!play)
 if(!s)return home()
 if(!play)return lobby()
 if(highlight){ui.innerHTML='<div class="banner">Replay<span>'+highlight.title+'</span></div>';return}
 const bat=me===s.bat,bowl=me===s.bowl,field=me===s.field
 const choices=labels=>'<div class="action">'+labels.map((label,i)=>button('dir'+i,label,i===1?'primary':'secondary')).join('')+'</div>'
 const timer='<span id="time"></span>'
 let panel='',extra=''
 if(s.phase==='ready'){
  panel='<b>'+(bowl?'Choose your delivery':name(s.bowl)+' is bowling')+' · '+timer+'</b>'+
   (bowl?choices(['↙ In-swing','Fast','Out-swing ↘']):'<small>'+(bat?'You bat next. Hit when the marker reaches yellow.':'Watch for the catch prompt.')+'</small>')
 }
 if(s.phase==='delivery'){
  const dt=s.end-s.start
  panel='<b>'+(bat?'Tap a shot on yellow':name(s.bat)+' is batting')+'</b><div class="meter"><div class="target" style="left:'+100*(s.contact-s.start-145)/dt+'%;width:'+29000/dt+'%"></div><div class="marker"></div></div>'+
   (bat?choices(['↖ Window','Straight ↑','Well ↗']):'<small>'+name(s.field)+' on catch duty</small>')
 }
 if(s.phase==='flight'){
  const a=s.shot
  panel='<b>'+(a.window?'Ayyo! The window!':a.well?'Heading for the well…':a.caught?'Caught!':a.catchable?field?'Tap the catch target!':name(s.field)+' can catch it!':'That’s going all the way!')+'</b>'
  if(field&&a.catchable&&!a.caught)extra='<button id="catch" style="left:'+a.target[0]*100+'%;top:'+a.target[1]*100+'%">CATCH</button>'
 }
 if(s.phase==='chase'){
  extra='<div class="banner">ഓടിക്കോ!<span>Chechi is coming!</span></div>'
  panel='<b>Tap fast to escape · '+timer+'</b><div class="meter"><div id="fill"></div></div>'+button('run','Run!')
 }
 if(s.phase==='result'){
  extra='<div class="banner">'+s.result+'<span>+'+s.runs+' runs</span></div>'
  panel='<b>'+s.players.map(p=>p.name+' '+p.runs).join(' · ')+'</b>'
 }
 ui.innerHTML='<div class="score"><div><small>Batting</small><b>'+name(s.bat)+(bat?' (you)':'')+'</b></div><strong>'+s.players[s.round].runs+'</strong><div><small>Ball</small>'+(s.ball+1)+'/6</div>'+button('leave','Exit','')+'</div>'+extra+'<div class="panel">'+panel+'</div>'
 update()
}
function update(){
 if(!s)return
 const t=clock(),elapsed=t-s.start
 if(highlight){if(t>highlight.end){highlight=null;render()}return}
 if($('#time'))$('#time').textContent=Math.max(0,(s.end-t)/1000).toFixed(1)+'s'
 if($('.marker'))$('.marker').style.left=Math.max(0,Math.min(100,100*elapsed/(s.end-s.start)))+'%'
 if($('#catch'))$('#catch').hidden=elapsed<730
 if(s.phase==='ready')for(const b of ui.querySelectorAll('.action button'))b.disabled=elapsed<550
 if($('#run')){
  const steps=Math.min(14,s.players.find(p=>p.id===me).steps)
  $('#run').disabled=elapsed<450||steps>=14
  $('#run').textContent=steps===14?'Escaped!':'Run!  '+steps+' / 14'
  $('#fill').style.width=steps/14*100+'%'
 }
}
function act(id){
 if(id.startsWith('dir'))send(s.phase==='ready'?'bowl':'swing',{aim:Number(id[3])-1})
 else send(id)
}
const gameButton=b=>b&&/^(dir[012]|run|catch)$/.test(b.id)
document.addEventListener('pointerdown',e=>{
 if(!audio&&window.AudioContext)audio=new AudioContext()
 if(audio?.state==='suspended')audio.resume()
 const b=e.target.closest('button')
 if(gameButton(b)&&!b.disabled&&e.button===0)act(b.id)
})
document.addEventListener('keydown',e=>{
 if(e.repeat||$('dialog[open]'))return
 if(!s&&e.key==='Enter')return $(joining?'#enter':'#create').click()
 const i=['ArrowLeft','ArrowUp','ArrowRight'].indexOf(e.key)
 const b=i>=0?$('#dir'+i):e.code==='Space'?$('#run')||$('#catch'):null
 if(b&&!b.disabled&&!b.hidden){e.preventDefault();act(b.id)}
})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return
 const id=b.id
 if(gameButton(b)){if(!e.detail)act(id);return}
 if(b.closest('dialog'))b.closest('dialog').close()
 if(id==='help')$('#guide').showModal()
 if(id==='sound'){muted=!muted;sound();tone(500)}
 if($('#name'))localStorage.setItem('pc.name',$('#name').value.trim())
 if(id==='join'){joining=true;home()}
 if(id==='back')send('leave')
 if(['create','practice','enter'].includes(id)){
  const name=$('#name').value.trim()||(id==='practice'?'You':'')
  if(!name){$('#name').focus();return toast('Enter your name to play.')}
  send(id==='enter'?'join':id,{name,code:$('#code')?.value.trim().toUpperCase()})
 }
 if(id==='copy'||id==='share'){
  const url=location.origin+base+'?room='+s.code
  try{
   if(id==='share'&&navigator.share)await navigator.share({title:'Parambile Cricket',text:'Oru kali? Join my room '+s.code,url})
   else{await navigator.clipboard.writeText(url);toast('Invite link copied!')}
  }catch(err){if(err.name!=='AbortError')window.prompt('Copy your invite link',url)}
 }
 if(id==='leave'&&(document.body.classList.contains('play')||me==='host'&&!s.practice&&s.players.length>1)){
  $('#confirm p').textContent=s.practice?'End this practice match?':me==='host'?'Leaving will close the room for everyone.':'A bot will finish your turn if the game is in progress.'
  $('#confirm').showModal()
 }
 else if(id==='exit'||id==='leave')send('leave')
 if(id==='start')send('start')
 if(id==='replay'){
  const start=clock()
  highlight={...s,...s.replay,phase:'flight',start,end:start+(s.replay.shot.window?1310:2100)}
  render()
 }
})
render();connect()
setInterval(()=>send('sync',{sent:Date.now()}),8000)
try{draw=makeScene($('#ground'))}catch(err){console.error(err);toast('3D view unavailable. Enable WebGL for the full scene.')}
function frame(){
 update()
 draw?.(highlight||s,me,clock())
 requestAnimationFrame(frame)
}
frame()
window.addEventListener('beforeunload',event=>{
 if(me==='host'&&s&&!s.practice&&s.players.length>1){
  event.preventDefault()
  event.returnValue=true
 }
})
