export class Match{
 constructor(code,practice=false,random=Math.random){
  this.code=code;this.practice=practice;this.rand=random;this.players=[];this.phase='lobby';this.seq=0;this.end=0;this.round=0;this.ball=0;this.line=0
 }
 add(name,id,bot=false){
  if(this.phase!=='lobby'||this.players.length>=6||this.players.some(p=>p.id===id))return false
  this.players.push({id,name,bot,online:true,runs:0,steps:0})
  return true
 }
 get host(){return this.players.find(p=>p.online&&!p.bot)?.id}
 get bat(){return this.players[this.round]}
 get bowl(){return this.players[(this.round+1+this.ball%(this.players.length-1))%this.players.length]}
 get field(){return this.players[(this.round+1+(this.ball+1)%(this.players.length-1))%this.players.length]}
 auto(p){return p.bot||!p.online}
 enter(phase,t,ms){
  this.phase=phase;this.start=t;this.end=ms?t+ms:0;this.seq++;this.aiAt=Infinity
 }
 startGame(t){
  this.round=this.ball=0;this.replay=null
  for(const p of this.players){p.runs=p.steps=p.escapes=p.windows=p.catches=0}
  this.ready(t)
 }
 ready(t){
  this.shot=null;this.result='';this.runs=0;this.line=0;this.enter('ready',t,6500);this.aiAt=t+1650
 }
 delivery(t,line){
  this.line=line;this.enter('delivery',t,line===0?1970:2280)
  this.contact=this.end-330;this.aiAt=this.contact+Math.floor((this.rand()-.46)*555)
 }
 swing(t,aim,lag=0){
  const err=t-this.contact-Math.max(0,Math.min(140,lag))
  const miss=Math.abs(err)
  if(miss>280){this.finish(t,err<0?'Too early!':'Too late!',0);return}
  const power=1-miss/360
  const window=aim===-1&&miss<180
  const well=aim===1&&miss>110&&miss<230
  const runs=window||well?0:miss<68?6:miss<144?4:miss<218?2:1
  const pos=window?[-9.6,2.65,-8]:well?[8,.74,-5.7]:[aim*(4+power*7)+this.line*1.2,0.1,-3-power*18]
  const catchable=!window&&!well&&runs!==6
  this.shot={aim,pos,power,window,well,runs,catchable,caught:false,target:[.22+.56*this.rand(),.28+.22*this.rand()]}
  this.enter('flight',t,window?1310:well?1450:2100)
  this.aiAt=t+1420
 }
 catchBall(t){
  if(!this.shot.catchable||t-this.start<730||this.shot.caught)return
  this.shot.caught=true;this.field.catches++;this.end=t+360
 }
 chase(t){
  this.bat.windows++
  for(const p of this.players){p.steps=0;p.last=0}
  this.enter('chase',t,5300);this.aiAt=t+550
 }
 step(p,t){
  if(t-this.start<430||t-(p.last||0)<115||p.steps>=18)return false
  p.last=t;p.steps++;return true
 }
 finish(t,title,runs){
  this.runs=runs;this.bat.runs+=runs;this.result=title
  if(this.shot&&(this.shot.window||!this.replay||this.shot.runs===6&&!this.replay.shot.window))
   this.replay={shot:this.shot,bat:this.bat.id,bowl:this.bowl.id,field:this.field.id,title}
  this.enter('result',t,2450)
 }
 act(id,a,t,lag=0){
  const p=this.players.find(o=>o.id===id)
  if(!p||p.bot||!p.online||a.seq!==this.seq||this.end&&t>this.end)return false
  const aim=[-1,0,1].includes(a.aim)
  if(a.type==='start'&&(this.phase==='lobby'||this.phase==='over')&&id===this.host&&this.players.filter(x=>x.online).length>=2)this.startGame(t)
  else if(a.type==='bowl'&&this.phase==='ready'&&p===this.bowl&&aim&&t-this.start>540)this.delivery(t,a.aim)
  else if(a.type==='swing'&&this.phase==='delivery'&&p===this.bat&&aim)this.swing(t,a.aim,lag)
  else if(a.type==='catch'&&this.phase==='flight'&&p===this.field&&this.shot.catchable&&!this.shot.caught&&t-this.start>=730)this.catchBall(t)
  else if(a.type==='run'&&this.phase==='chase')return this.step(p,t)
  else return false
  return true
 }
 tick(t){
  const phase=this.phase
  if(!this.end)return false
  if(t>=this.end){
   if(phase==='ready')this.delivery(t,Math.floor(this.rand()*3)-1)
   if(phase==='delivery')this.finish(t,'Bowled!',0)
   if(phase==='flight'){
    const s=this.shot
    if(s.window)this.chase(t)
    else if(s.caught)this.finish(t,'Caught by '+this.field.name,0)
    else if(s.well)this.finish(t,'Into the well!',0)
    else this.finish(t,['','Single!','Two runs','','Four!','','Six!'][s.runs],s.runs)
   }
   if(phase==='chase'){
    for(const p of this.players)if(p.steps>=14)p.escapes++
    const escaped=this.bat.steps>=14
    this.finish(t,escaped?'Got away!':'Caught by Chechi!',escaped?4:0)
   }
   if(phase==='result'){
    if(++this.ball===6){this.ball=0;this.round++}
    if(this.round===this.players.length){this.round--;this.enter('over',t,0)}
    else this.ready(t)
   }
   return true
  }
  if(t>=this.aiAt){
   if(phase==='ready'&&this.auto(this.bowl)){this.delivery(t,Math.floor(this.rand()*3)-1);return true}
   if(phase==='delivery'&&this.auto(this.bat)){this.swing(t,Math.floor(this.rand()*3)-1);return true}
   if(phase==='flight'&&this.auto(this.field)&&this.shot.catchable){
    this.aiAt=Infinity;if(this.rand()<.31){this.catchBall(t);return true}
   }
   if(phase==='chase'){
    this.aiAt=t+260;let changed=false
    for(const p of this.players)if(this.auto(p)&&this.rand()<.82)changed=this.step(p,t)||changed
    return changed
   }
  }
  return false
 }
 view(){
  const {code,practice,phase,start,end,seq,round,ball,players,contact,line,shot,runs,result,host,replay}=this
  return {code,practice,phase,start,end,seq,round,ball,players,contact,line,shot,runs,result,host,replay,bat:this.bat?.id,bowl:this.bowl?.id,field:this.field?.id}
 }
}
