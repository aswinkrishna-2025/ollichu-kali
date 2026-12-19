import {Match} from './match.js'

const prefix='fd-parambile-v1-',alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>alphabet[x%32]).join('')
const clean=value=>typeof value==='string'?value.trim().replace(/[^\p{L}\p{M}\p{N} ._-]/gu,'').slice(0,16):''
const valid=code=>typeof code==='string'&&/^[A-HJ-NP-Z2-9]{5}$/.test(code)
const transmit=(channel,a)=>{if(channel?.open)channel.send({...a,now:Date.now()})}

export function rooms(receive,status,notify){
 let active
 function close(message){
  const r=active
  active=null
  if(r){
   clearInterval(r.timer);clearTimeout(r.timeout)
   if(r.host)for(const c of r.links.values())transmit(c,{type:'end'})
   else transmit(r.channel,{type:'leave'})
   if(r.peer)setTimeout(()=>r.peer.destroy(),150)
  }
  status('Ready')
  receive({type:'left'})
  if(message)notify(message)
 }
 function host(r,name,practice){
  const game=new Match(r.code,practice)
  game.add(name,'host')
  if(practice){game.add('Appu','bot',true);game.startGame(Date.now())}
  receive({type:'welcome',id:'host',code:r.code,practice})
  function broadcast(){
   const packet={type:'state',state:game.view()}
   for(const channel of r.links.values())transmit(channel,packet)
   receive(structuredClone(packet))
  }
  r.action=a=>{if(game.act('host',a,Date.now()))broadcast()}
  r.timer=setInterval(()=>{if(game.tick(Date.now()))broadcast()},25)
  broadcast()
  if(practice)return
  r.peer.on('connection',c=>{
   if(active!==r){c.close();return}
   let id,lag=0,budget=0,epoch=Date.now()
   const reject=message=>{transmit(c,{type:'error',message});setTimeout(()=>c.close(),200)}
   const limit=setTimeout(()=>{if(!id)c.close()},10000)
   function gone(explicit=false){
    clearTimeout(limit)
    if(active!==r||!id||r.links.get(id)!==c)return
    r.links.delete(id)
    const p=game.players.find(p=>p.id===id)
    p.online=false
    if(explicit)r.keys.delete(id)
    const expire=()=>{
     if(active===r&&!p.online&&game.phase==='lobby'){
      game.players=game.players.filter(x=>x!==p);r.keys.delete(id);broadcast()
     }
    }
    if(explicit)expire()
    else setTimeout(expire,30000)
    broadcast()
   }
   c.on('close',()=>gone());c.on('error',()=>gone())
   c.on('data',a=>{
    if(active!==r||!a||typeof a.type!=='string')return
    const t=Date.now()
    if(t-epoch>1000){epoch=t;budget=0}
    if(++budget>40)return
    if(!id){
     if(a.type==='resume'){
      if(!r.keys.has(a.id)||r.keys.get(a.id)!==a.token)return reject('Your seat expired. Join again.')
      id=a.id
      const old=r.links.get(id)
      r.links.set(id,c)
      old?.close()
      game.players.find(p=>p.id===id).online=true
     }else{
      const player=clean(a.name)
      if(a.type!=='join'||!player)return reject('Enter a valid name.')
      const key=random(12)
      if(!game.add(player,key))return reject('Match full or already started.')
      id=key;r.keys.set(id,random(32));r.links.set(id,c)
     }
     clearTimeout(limit)
     transmit(c,{type:'welcome',id,token:r.keys.get(id),code:r.code})
     transmit(c,{type:'ping',sent:t})
     broadcast()
     return
    }
    if(r.links.get(id)!==c)return
    if(a.type==='leave'){gone(true);c.close();return}
    if(a.type==='pong'&&Number.isFinite(a.sent)){lag=Math.max(0,Math.min(140,(t-a.sent)/2));return}
    if(a.type==='sync'&&Number.isFinite(a.sent)){
     transmit(c,{type:'sync',sent:a.sent});transmit(c,{type:'ping',sent:t});return
    }
    if(game.act(id,a,t,lag))broadcast()
   })
  })
 }
 function open(a){
  const name=clean(a.name),creator=a.type==='create'||a.type==='practice'
  if(!name&&a.type!=='resume')return notify('Enter your name first.')
  if(!creator&&!valid(a.code))return notify('Enter a five-character room code.')
  const r=active={host:creator,code:creator?random(5):a.code,links:new Map(),keys:new Map()}
  if(a.type==='practice'){status('Solo');host(r,name,true);return}
  status(creator?'Creating…':'Joining…')
  r.timeout=setTimeout(()=>{if(active===r)close('Could not connect. Try another network or play solo.')},18000)
  const fail=msg=>{if(active===r)close(msg)}
  if(!window.Peer)return fail('Online play unavailable. Try solo practice.')
  const peer=r.peer=new window.Peer(creator?prefix+r.code:undefined,{debug:0})
  peer.on('error',e=>{
   if(active!==r)return
   if(r.ready&&creator){if(peer.destroyed)fail('Room closed. Create another room.');return}
   if(!r.ready||!r.channel?.open)fail(e.type==='peer-unavailable'?'Room not found. Check the code.':'Connection failed. Try again or play solo.')
  })
  peer.on('disconnected',()=>{
   if(active===r&&r.ready&&!peer.destroyed)setTimeout(()=>{
    if(active===r&&peer.disconnected&&!peer.destroyed)peer.reconnect()
   },1000)
  })
  peer.on('open',()=>{
   if(active!==r||r.started)return
   r.started=true
   if(creator){
    clearTimeout(r.timeout);r.ready=true;status('Online');host(r,name,false);return
   }
   const c=r.channel=peer.connect(prefix+r.code,{serialization:'json',reliable:true})
   c.on('open',()=>transmit(c,a))
   c.on('close',()=>fail('Room closed or connection lost.'))
   c.on('error',()=>fail('Could not connect to the host.'))
   c.on('data',packet=>{
    if(active!==r||!packet)return
    if(packet.type==='end')return fail('The host ended the room.')
    if(packet.type==='error')return fail(String(packet.message).slice(0,100))
    if(packet.type==='ping')return transmit(c,{type:'pong',sent:packet.sent})
    if(packet.type==='welcome'&&packet.code===r.code&&typeof packet.token==='string'){
     clearTimeout(r.timeout);r.ready=true;status('Online')
     receive(packet);transmit(c,{type:'sync',sent:Date.now()});return
    }
    if(!r.ready)return
    if(packet.type==='sync'&&Number.isFinite(packet.sent)&&Number.isFinite(packet.now))receive(packet)
    if(packet.type==='state'){
     const s=packet.state
     if(!safeState(s,r.code))return fail('Invalid match data.')
     receive(packet)
    }
   })
  })
 }
 return a=>{
  if(a.type==='leave')return close()
  if(!active){
   if(['create','join','practice','resume'].includes(a.type))open(a)
   return
  }
  if(a.type==='practice'&&!active.ready&&!active.action){close();open(a);return}
  if(active.host)active.action?.(a)
  else if(active.ready)transmit(active.channel,a)
 }
}

// Treat host data as untrusted before rendering names, results and target positions.
function safeState(s,code){
 if(!s||s.code!==code||!Array.isArray(s.players)||s.players.length>6||!s.players[s.round])return false
 if(!['lobby','ready','delivery','flight','chase','result','over'].includes(s.phase))return false
 if(!s.players.every(p=>p&&typeof p.name==='string'&&clean(p.name)===p.name&&Number.isFinite(p.runs)&&Number.isFinite(p.steps)))return false
 if(!Number.isInteger(s.ball)||!Number.isInteger(s.round)||!Number.isInteger(s.seq))return false
 if(s.phase==='delivery'&&![s.start,s.end,s.contact].every(Number.isFinite))return false
 if(s.phase==='flight'&&(!Array.isArray(s.shot?.target)||s.shot.target.length!==2||!s.shot.target.every(Number.isFinite)))return false
 return [s.result,s.replay?.title].every(v=>v==null||typeof v==='string'&&!/[<>&]/.test(v))&&Number.isFinite(s.runs??0)
}
