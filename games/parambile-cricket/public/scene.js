import * as T from './three.module.min.js'
const PI=Math.PI,sin=Math.sin,cos=Math.cos,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
let seed=938
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)]
export const colors=['#ffc928','#1aa0bf','#e75945','#62ba76','#9773e3','#ff9261']
export function makeScene(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const world=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.07,155)
 world.fog=new T.FogExp2(0xffe0a1,.026)
 const sky=new T.Mesh(new T.SphereGeometry(120,36,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;void main(){
 vec3 n=normalize(d);float h=smoothstep(.01,.73,n.y);vec3 col=mix(vec3(1.,.77,.43),vec3(.085,.55,.89),pow(h,.51));float a=distance(n,normalize(vec3(.33,.29,-1.)));col+=vec3(1.,.65,.21)*(.42*exp(-5.*a)+.95*(1.-smoothstep(.057,.06,a)));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`}))
 world.add(sky)
 const sun=new T.DirectionalLight(0xffdf9e,2.18)
 sun.position.set(10,13,-5);sun.target.position.set(0,0,-3)
 Object.assign(sun.shadow.camera,{left:-18,right:18,bottom:-17,top:17,near:1,far:49})
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00032;sun.shadow.normalBias=.025
 world.add(sun,sun.target,new T.HemisphereLight(0xfff4da,0xffc59d,1.64))
 const field=new T.Group();world.add(field)
 const cube=new T.BoxGeometry(),orb=new T.IcosahedronGeometry(1,0),round=new T.SphereGeometry(1,12,8),forms=new Map(),mats=new Map()
 function obj(parent,geo,color,x,y,z,sx=1,sy=1,sz=1){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,flatShading:true,roughness:.94,side:T.DoubleSide}))
  const o=new T.Mesh(geo,mats.get(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o
 }
 const box=(p,c,x,y,z,a,b,d)=>obj(p,cube,c,x,y,z,a,b,d)
 const ball=(p,c,x,y,z,a,b=a,d=a,g=orb)=>obj(p,g,c,x,y,z,a,b,d)
 function cyl(p,c,x,y,z,r,h,r2=r,n=9){
  const key=[r2/r,n].join(',')
  if(!forms.has(key))forms.set(key,new T.CylinderGeometry(r2/r,1,1,n))
  return obj(p,forms.get(key),c,x,y,z,r,h,r)
 }
 function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
 function stick(p,c,a,b,r,r2=r){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),m=A.clone().lerp(B,.5)
  const o=cyl(p,c,m.x,m.y,m.z,r,A.distanceTo(B),r2,7)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o
 }
 function mesh(p,c,points,faces){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex(faces.flat());g.computeVertexNormals()
  return obj(p,g,c,0,0,0)
 }
 // Bake the still scenery once, preserving the face colours.
 function bake(p){
  p.updateMatrixWorld(true)
  const vs=[],cs=[],ns=[],v=new T.Vector3(),normal=new T.Matrix3()
  p.traverse(o=>{
   if(!o.isMesh)return
   const g=o.geometry,b=g.attributes.position,n=g.attributes.normal,col=o.material.color
   normal.getNormalMatrix(o.matrixWorld)
   for(let i=0;i<(g.index?.count||b.count);i++){
    const j=g.index?g.index.getX(i):i
    v.fromBufferAttribute(b,j).applyMatrix4(o.matrixWorld);vs.push(v.x,v.y,v.z)
    v.fromBufferAttribute(n,j).applyNormalMatrix(normal);ns.push(v.x,v.y,v.z)
    cs.push(col.r,col.g,col.b)
   }
  })
  const g=new T.BufferGeometry()
  for(const [k,a] of [['position',vs],['normal',ns],['color',cs]])g.setAttribute(k,new T.Float32BufferAttribute(a,3))
  p.clear()
  const o=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}))
  o.castShadow=o.receiveShadow=true;p.add(o)
 }
 // Ochre soil, worn pitch, grass verge and the chalk crease.
 box(field,0xabba52,0,-.22,-5,100,.33,100)
 box(field,0xd1894f,0,-.103,-6,18,.19,40)
 for(let i=0;i<240;i++){
  let x=rand()*20-10,z=rand()*32-21
  ball(field,pick([0xe19b61,0xd99056,0xc97d49,0xe4a062]),x,-.016,z,rand()*.96+.18,.024,rand()*.68+.14)
 }
 for(let i=0;i<90;i++)ball(field,pick([0xe9ae6a,0xedb575,0xe7a76b]),rand()*2.6-1.3,-.008,rand()*13-9,rand()*.88+.28,.026,1.16)
 for(let i=0;i<660;i++){
  const x=rand()*19-9.5,z=rand()*25-16,r=.012+rand()*.055
  box(field,pick([0xb56842,0xf6c383,0x9d6540,0xde9c5d]),x,.022,z,r*2,.012,r).rotation.y=rand()*PI
 }
 for(const z of [2.45,-8.4]){
  box(field,0xffebba,0,.028,z,4.35,.018,.055)
  for(const s of [-1,1])box(field,0xffeaba,1.34*s,.029,z+(z>0?.74:-.74),.052,.021,1.5)
 }
 const green=[0x244e36,0x34652c,0x487c2a,0x639532,0x84a62e,0x96ae34],bark=0x74472b
 for(let i=0;i<52;i++){
  const x=rand()*120-60,z=-45-rand()*25
  ball(field,0x48826d,x,-2,z,16,rand()*10+7,15)
 }
 for(let i=0;i<23;i++){
  const x=rand()*116-58,z=-61-rand()*14,y=rand()*21+9
  for(let j=0;j<6;j++)ball(field,0xfff8df,x+j*1.4,y+rand(),z,3+rand()*4,rand()*1.8+.55,3)
 }
 function bush(x,z,size){
  for(let j=0;j<6;j++)ball(field,pick(green),x+(rand()-.5)*size*1.7,rand()*size*.65,z+(rand()-.5)*size,size*.68,size*(rand()*.55+.42),size*.59)
 }
 function palm(x,z,h,lean){
  let last=[x,0,z]
  for(let j=1;j<=11;j++){
   let t=j/11,n=[x+lean*(1-(1-t)**2),h*t,z+.32*sin(t*PI)]
   stick(field,j%2?0x846148:0x966d49,last,n,h*(.027-.014*t),h*(.025-.014*t));last=n
  }
  const top=group(field,...last)
  for(let j=0;j<14;j++){
   const a=j*2.4,L=h*(.27+rand()*.16),up=j<4?.64:j<9?.38:.15,fall=.39+rand()*.26
   const pos=(t,w=0)=>[cos(a)*L*t-sin(a)*w,L*(up*sin(t*2.45)-fall*t*t)-Math.abs(w)*.59,sin(a)*L*t+cos(a)*w]
   let col=pick(green.slice(j<6?2:0,j<6?6:4))
   for(let k=0;k<10;k++){
    const t=k/10,wd=(.045+.085*sin(t*PI))*L*(1-.45*t)
    for(let s of [-1,1]){
     const pts=[pos(t),pos(t+.105),pos(t+.154,s*wd*.88),pos(t+.062,s*wd)]
     mesh(top,k%3?col:pick([col,0x57842e]),pts,[0,1,2,0,2,3])
    }
   }
  }
  for(let i=0;i<5;i++)ball(top,0x8c7626,rand()*.52-.26,-.23-rand()*.35,rand()*.5-.25,.15,.2,.15)
 }
 for(let i=0;i<33;i++){
  const x=rand()*56-28,z=-22-rand()*14
  bush(x,z,3+rand()*3)
  if(i%2)palm(x,z,rand()*9+8,rand()*4-2)
 }
 for(const [x,z,h,l] of [[-8,-3,9,1.4],[9,-1,9.3,-1.3],[7,-15,11,-2],[-4,-17,9,-1],[-11,-13,12,2],[12,-9,10,1],[-7,6,10,1],[9,8,10,-2]])palm(x,z,h,l)
 for(let s of [-1,1]){
  for(let i=0;i<42;i++)bush(s*(10+rand()*5),rand()*37-23,rand()*2+1)
  for(let i=0;i<110;i++){
   let x=s*(6.5+rand()*3.5),z=rand()*32-20
   ball(field,pick(green.slice(2)),x,-.12,z,rand()*.93+.15,.17,rand()*1.5)
   for(let j=0;j<6;j++)mesh(field,pick(green.slice(2)),[[x-.04,0,z],[x+.04,0,z],[x+rand()*.58-.29,rand()*.53+.13,z+.08]],[0,1,2])
  }
 }
 function house(x,z,rot,paint){
  const p=group(field,x,0,z);p.rotation.y=rot
  box(p,paint,0,1.77,-2.2,8,3.54,4.4)
  box(p,0x8b5137,0,.33,-2,8.16,.66,4.1)
  box(p,0xb98665,0,.15,.51,8.5,.3,1.48)
  for(let i of [-3.7,0,3.7]){
   box(p,bark,i,1.84,1.1,.17,3.18,.17)
   box(p,paint,i,.58,1.1,.32,.64,.32)
  }
  for(let i of [-2,1.95]){
   box(p,0x522f22,i,1.98,.04,1.57,1.68,.13)
   box(p,0x233940,i,1.98,.115,1.3,1.46,.04)
   for(let d of [-.32,0,.32])box(p,bark,i+d,1.98,.14,.044,1.43,.05)
   for(let d of [-.32,.32])box(p,bark,i,1.98+d,.14,1.36,.05,.06)
   box(p,0x78422a,i,1.14,.17,1.79,.12,.36)
  }
  for(let s of [-1,1]){
   const roof=group(p,0,4.13,-1.79+s*1.79);roof.rotation.x=s*.39
   box(roof,0x8f3521,0,0,0,9.38,.19,3.97)
   for(let i=0;i<57;i++)box(roof,pick([0xc34f24,0xd16a34,0xb8421e,0xdf6f3d]),-4.62+i*.165,.108,0,.112,.092,3.98)
   for(let i=-4;i<=4;i++)box(roof,0x9c3921,0,.143,i*.414,9.4,.038,.048)
  }
  box(p,0x74311d,0,4.94,-1.79,9.6,.23,.25)
 }
 house(-9.8,-6,PI/2,0xffd28a);house(8.6,-14.3,-.45,0x9ec8b6);house(-5.8,-19,.1,0xffecad)
 for(let s of [-1,1]){
  for(let i=0;i<15;i++){
   let z=5-i*1.83
   if(s===-1&&z<-2&&z>-11)continue
   box(field,0x954329,s*9,.54,z,.36,1.12,1.85)
   box(field,0xc7794c,s*9,1.16,z,.49,.15,1.88)
   if(i%2===0)box(field,0xd69765,s*9+.12, .65,z,.5,1.45,.43)
  }
 }
 for(let i=-9;i<10;i++){
  box(field,0xa55735,i, .56,-20.2,1,1.12,.4);box(field,0xde9261,i,1.16,-20.2,1,.12,.53)
  bush(i,-21.3,1.4)
 }
 // A washing line, a masonry well and hand-wound rope.
 for(let x of [-4.2,3.7])stick(field,bark,[x,0,-16],[x,3,-16],.052)
 stick(field,0x392b23,[-4.2,2.63,-16],[3.7,2.63,-16],.018)
 for(let i=0;i<7;i++)box(field,[0xef6244,0xffedc9,0x346d88,0xebaf34,0xc54739,0xede7c8,0x36a4a4][i],-3.65+i*1.04,2.13,-16,.77,1,.035).rotation.z=(rand()-.5)*.2
 cyl(field,0x82735b,8,.42,-5.7,1,.88,1,18);cyl(field,0xa49276,8,.89,-5.7,1.08,.19,1.08,18);cyl(field,0x203f3f,8,1,-5.7,.83,.04,.83,18)
 for(let x of [7,9])stick(field,bark,[x,.8,-5.7],[x,2.85,-5.7],.073)
 stick(field,bark,[6.85,2.81,-5.7],[9.15,2.81,-5.7],.097)
 stick(field,0x543724,[8,2.8,-5.7],[8,1,-5.7],.023)
 for(let i=0;i<2;i++){
  const x=i===0?-6.7:7.3,z=i===0?-12:3
  cyl(field,0x696050,x,3.1,z,.105,6.2,.066)
  box(field,0x49392a,x,6,z,1.13,.12,.15)
  for(let j=0;j<2;j++){
   const path=new T.CatmullRomCurve3([new T.Vector3(x+j*.37,6,z),new T.Vector3(x+j*.37+.36,5.2,z-9),new T.Vector3(x+j*.37,6,z-20)])
   obj(field,new T.TubeGeometry(path,18,.015,4),0x28242a,0,0,0)
  }
 }
 for(const z of [3.55,-9.5]){
  for(let i=-1;i<=1;i++){
   cyl(field,0xeeb875,i*.13,.44,z,.039,.88)
   cyl(field,0xab4228,i*.13,.57,z,.042,.1)
  }
  for(let x of [-.065,.065])stick(field,0xe9b875,[x-.067,.89,z],[x+.067,.89,z],.025)
 }
 bake(field)
 function kid(i,adult=false){
  const root=group(world),body=group(root,0,.89),skin=[0x995132,0xba6d45,0x783b22,0xa05032][i%4],hair=0x23191c
  const shirt=adult?0xa34044:colors[i],jeans=adult?0xf7e9b6:0x263952
  cyl(body,shirt,0,.33,0,.267,.68,.31)
  cyl(body,0xfff0c8,0,.53,0,.303,.052)
  cyl(body,skin,0,.72,0,.115,.18)
  ball(body,skin,0,.965,0,.292,.327,.28,round)
  ball(body,hair,0,1.13,-.044,.315,.237,.31,round)
  for(let k=-2;k<=2;k++)ball(body,hair,k*.115,1.19+.03*sin(i+k),.145,.124,.121,.123)
  if(adult){
   ball(body,hair,0,1.21,-.282,.21)
   cyl(body,jeans,0,-.32,0,.423,.9,.27)
   box(body,0xb34234,.08,.35,.24,.24,.8,.08).rotation.z=-.41
  }
  const legs=[],arms=[]
  for(let s of [-1,1]){
   ball(body,skin,.278*s,.97,0,.058,.086,.066)
   ball(body,hair,s*.112,.965,.26,.024,.04,.024,round)
   const leg=group(root,s*.145,.9,0)
   cyl(leg,jeans,0,-.39,0,.095,.814,.141)
   box(leg,0xfff3cb,0,-.796,.045,.23,.163,.372)
   box(leg,0x4f3732,0,-.866,.042,.236,.048,.382)
   const arm=group(body,s*.304,.57,0)
   cyl(arm,skin,0,-.405,0,.069,.54,.095)
   cyl(arm,shirt,0,-.13,0,.11,.26,.125)
   ball(arm,skin,0,-.684,0,.093,.112,.095,round)
   arms.push(arm);legs.push(leg)
  }
  const bat=group(arms[1],0,-.678,0)
  cyl(bat,0x235458,0,-.09,0,.046,.44)
  box(bat,0xebbc72,0,-.767,0,.209,.887,.089)
  box(bat,0xb66e35,.084,-.77,0,.045,.862,.098)
  for(let side of [-1,1]){
   box(bat,0x105361,0,-.58,side*.05,.161,.338,.009)
   box(bat,0xffe584,0,-.531,side*.059,.17,.06,.009).rotation.z=.45
  }
  return {root,bat,arms,legs,body}
 }
 const cast=Array.from({length:6},(_,i)=>kid(i)),chechi=kid(3,true)
 const rubber=ball(world,0xd52b25,0,0,0,.119,.119,.119,round)
 const seam=new T.Mesh(new T.TorusGeometry(.12,.007,5,24),new T.MeshBasicMaterial({color:0xffedc9}))
 rubber.add(seam)
 const shards=[]
 for(let i=0;i<28;i++)shards.push(ball(world,0xd7fbff,0,0,0,.035,.14,.08))
 const shadow=new T.Mesh(new T.CircleGeometry(.142,18),new T.MeshBasicMaterial({color:0x371d15,transparent:true,opacity:.43}))
 shadow.rotation.x=-PI/2;world.add(shadow)
 function resize(){
  const w=innerWidth,h=innerHeight
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 const toward=new T.Vector3(),look=new T.Vector3(),desired=new T.Vector3()
 let last='',prev=0
 function draw(state,me,time){
  const now=performance.now()/1000,dt=Math.min(.1,now-prev);prev=now
  const phase=state?.phase||'home',home=['home','lobby','over'].includes(phase)
  const players=state?.players||[],n=players.length||4
  const get=id=>Math.max(0,players.findIndex(p=>p.id===id))
  const b=get(state?.bat),o=players.length?get(state.bowl):1
  const chase=phase==='chase',flight=phase==='flight',delivery=phase==='delivery'
  const elapsed=(time-(state?.start||0))/1000
  const t=clamp(elapsed/((state?.end-state?.start)/1000||1))
  const d=delivery?clamp((time-state.contact+1300)/1300):0
  const s=state?.shot,hit=flight?clamp(elapsed/.32):0
  rubber.visible=flight||delivery||phase==='ready'||phase==='home'||phase==='lobby'
  shadow.visible=rubber.visible
  if(flight){
   const u=clamp(elapsed/(s.window?1.31:s.well?1.45:2.1))
   const [x,y,z]=s.pos
   rubber.position.set(x*u,.99+(y-.99)*u+sin(PI*u)*(s.window?1.97:2+s.power*3),2.67+(z-2.67)*u)
   if(s.caught)rubber.visible=shadow.visible=false
  }else if(delivery){
   rubber.position.set(.29+state.line*sin(PI*d)*1.16,d<.68?1.99-1.85*(d/.68)**2:.14+sin((d-.68)*4.7)*.9,-8.16+10.85*d)
  }else rubber.position.set(home?1.23:.6,home?.158:1.15,home?4.12:-8.05)
  rubber.rotation.z=now*4;shadow.position.set(rubber.position.x,.04,rubber.position.z)
  cast.forEach(({root,body,legs,arms,bat},i)=>{
   root.visible=i<n;if(!root.visible)return
   const isBat=i===b,isBowl=i===o
   const stride=sin(13*now+i)
   let x=isBat?-.4:isBowl?.24:i%2?-4.7:4.7,z=isBat?3:isBowl?-8.6:-4-i*1.45
   let yaw=isBat?2.46:isBowl?0:x>0?-.67:.67
   if(home&&isBat){x=.25;z=3.14;yaw=1.82}
   if(home&&isBowl){x=-.42;z=-6}
   if(flight&&players[i]?.id===state.field&&s.catchable){
    const k=clamp(elapsed*.54);x+=(s.pos[0]-x)*k;z+=(s.pos[2]-z)*k
   }
   if(chase){
    x=(i-(n-1)*.5)*1.15;z=-3+players[i].steps*.51;yaw=0
   }
   root.position.set(x,chase?Math.abs(stride)*.11:0,z);root.rotation.y=yaw
   body.rotation.x=.037*sin(now*2.2+i)+(isBat?.07:0)
   body.rotation.y=isBat?-hit*1.73:0
   for(let j=0;j<2;j++){
    const sign=j?1:-1
    legs[j].rotation.z=sign*(isBat?.23:.13)
    legs[j].rotation.x=chase?stride*sign*.87:isBat?sign*.2:0
    arms[j].rotation.x=chase?-stride*sign*.92:isBat?.28:0
    arms[j].rotation.z=sign*(.16+.04*sin(now*2))
    if(isBat&&!chase){arms[j].rotation.x=-.75-hit*1.68;arms[j].rotation.z=sign*-.34}
    if(isBowl&&delivery&&j===1)arms[j].rotation.x=-(1-clamp(d*3))*PI
    if(flight&&s.caught&&i===get(state.field))arms[j].rotation.x=-2.47
   }
   bat.visible=isBat&&!chase
   bat.rotation.y=1.13;bat.rotation.x=.97-hit*1.06;bat.rotation.z=.35-hit*.44
  })
  chechi.root.visible=chase
  if(chase){
   chechi.root.position.set(0,Math.abs(sin(now*11))*.09,-8+12*t)
   chechi.root.scale.setScalar(1.23)
   chechi.arms[0].rotation.x=-2.45;chechi.arms[1].rotation.x=sin(now*11)
   chechi.legs.forEach((l,i)=>l.rotation.x=(i?1:-1)*sin(now*11))
  }
  shards.forEach((sh,i)=>{
   sh.visible=chase&&elapsed<1.6||flight&&s.window&&t>.89
   if(sh.visible){
    const k=chase?elapsed+.15:(t-.89)*1.35
    sh.position.set(-9.5+k*(i%7+.4),2.3+k*3-4*k*k+sin(i),-8+k*cos(i)*4);sh.rotation.x=i+now*8
   }
  })
  const portrait=cam.aspect<.89
  let fov=portrait?62:43
  if(home){
   if(portrait){desired.set(3.9,2.42,7.67);toward.set(-.24,1.46,1.6)}
   else {desired.set(3.85+sin(now*.19)*.22,2.19,7.4);toward.set(-3.95,1.06,1.59)}
  }else if(chase){
   desired.set(2.15,4.35,12.2);toward.set(0,1,1.25);fov=portrait?72:51
  }else if(flight){
   const u=clamp(elapsed/(s.window?1.31:2.1))
   desired.set(1.6+s.pos[0]*u*.43,3.55+u*2.33,8.15+(s.pos[2]-2)*u*.51)
   toward.copy(rubber.position);toward.y=Math.max(1.12,toward.y-.4)
  }else{
   desired.set(portrait?.91:2,portrait?3.14:3.46,portrait?8.6:8.55)
   toward.set(0,1,-3.9)
  }
  const speed=!last||chase&&last!=='chase'?1:1-Math.exp(-dt*(home?3.4:8))
  cam.position.lerp(desired,speed);look.lerp(toward,speed);cam.fov+=(fov-cam.fov)*speed;cam.updateProjectionMatrix()
  cam.lookAt(look);sky.position.copy(cam.position);last=phase
  renderer.render(world,cam)
 }
 return draw
}

