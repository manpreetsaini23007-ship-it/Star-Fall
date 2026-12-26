const $=id=>document.getElementById(id), canvas=$('sea'),c=canvas.getContext('2d'),panel=$('panel')
const img=n=>{let a=new Image;a.src=n+'.webp';return a},bg=img('west'),drone=img('drone'),art=Array.from({length:8},(_,i)=>img(i))
const fleet=['Minnow','Manta','Titan'],prices=[0,150,350],zones=['Coral Reach','Moonlit Shoals','Azure Drift','Starlight Bay','Twilight Reef','Nebula Deep']
let s={l:0,pts:0,ship:0,owned:[0],done:[],audio:true}
try{Object.assign(s,JSON.parse(localStorage.starfall1||'{}'))}catch{}
if(!s.campaign){
 s.campaign=1
 if(s.done.length)s.legacy=s.l
}
let hp=100,ammo=18,reloadAt=0,nextFire=0,shots=[],sparks=[],hurt=0,gate=null,active=null,combat=false,surface=0,pressed=false
function save(){try{localStorage.starfall1=JSON.stringify(s)}catch{}}
let w,h,size,x,y,dir=1,time=0,last=0,keys={},target=null,mode,n,items,ring=null,ctx,timer,state=''
const clamp=(a,b,d)=>Math.max(b,Math.min(a,d)),dist=(a,b)=>Math.hypot(a-x,b-y)
function resize(){
 w=innerWidth;h=innerHeight;size=Math.min(w*.235,h*.32,305)
 let r=Math.min(devicePixelRatio,2);canvas.width=w*r;canvas.height=h*r;c.setTransform(r,0,0,r,0,0);size=Math.min(w*.38,h*.345,375)
}
resize();window.onresize=resize
function hud(){
 $('level').textContent=(combat?'Danger · ':'')+'Level '+String(s.l+1).padStart(2,'0')
 $('level').style.color=combat?'#ff9a7d':'#71f7f5'
 $('place').textContent=zones[s.l%6]
 $('goal').textContent=gate?'Pass gate '+(1+Math.floor(s.done.length/2)):['Collect pearls','Scan fish','Recover crystals','Destroy drones'][mode]
 $('count').textContent=s.done.length+' / '+n
 $('fire').hidden=$('combat').hidden=!combat
 $('hint').textContent=combat?'Fire':'Sonar'
 $('actionKey').textContent=combat?'F':'Space'
 document.querySelector('.orb').style.filter=gate?'hue-rotate(-55deg)':combat?'hue-rotate(130deg)':''
 $('bar').style.width=100*s.done.length/n+'%'
 $('score').textContent=s.pts
 $('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3zM'+(s.audio?'16 8q4 4 0 8M19 5q7 7 0 14':'16 9l6 6M22 9l-6 6')+'"/></svg>'
 save()
}
function tone(f){
 if(!s.audio||!window.AudioContext)return
 ctx??=new AudioContext()
 if(ctx.state==='suspended')ctx.resume()
 let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
 o.frequency.value=f;g.gain.setValueAtTime(.085,t);g.gain.exponentialRampToValueAtTime(.0001,t+.64);o.connect(g).connect(ctx.destination);o.start();o.stop(t+.65)
}
$('sound').onclick=()=>{s.audio=!s.audio;tone(650);hud()}
function tell(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').style.opacity=1;timer=setTimeout(()=>$('toast').style.opacity=0,2200)}
const tasks=['Collect pearls','Scan fish','Recover crystals','Destroy drones']
const landscapes=['reef','night','oceanDepth','east','water','west']
function plan(l){
 const type=s.legacy===l?l%3:[0,3,1,3,2,3][l%6]
 const oldCount=Math.min(8,[5,4,6,4][type]+Math.floor(l/3))
 const carry=s.finishedOld===l
 const enemies=carry?(type===3?oldCount:0):(l===0?1:l+3)
 let route=[]
 if(type!==3){
  for(let i=0;i<oldCount;i++)route.push({i,type})
 }
 for(let j=0;j<enemies;j++){
  let index=type===3?j:l===0?2:Math.floor(j*oldCount/enemies)+j
  route.splice(index,0,{i:type===3?j:8+j,type:3})
 }
 return {route,enemies,type,oldCount,armor:2+Math.floor(l/2),pace:2.5+7*l/(l+8),delay:.95+1.95/(1+l*.16)}
}
if(!s.mapped){
 if(s.done.length===plan(s.l).oldCount)s.finishedOld=s.l
 s.mapped=true
}
let course
function nextDive(){
 closePanel();s.origin=[x,z,y,angle];s.l++;s.done=[];s.checkpoint=null;s.gateAt=null;start()
}
function levels(page=Math.floor((s.l+Number(s.done.length===n))/6)){
 const cleared=s.l+Number(s.done.length===n),finished=cleared>s.l
 const offset=page*6,here=plan(cleared)
 let cards=''
 for(let i=offset;i<offset+6;i++){
  const p=plan(i),past=i<cleared,now=i===cleared
  const label=past?'Completed':now?'Current':'Locked'
  const task=p.type===3?'Drone patrol':tasks[p.type]
  cards+='<article class="'+(past?'cleared':now?'live':'locked')+'" style="--scene:url('+landscapes[i%6]+'.webp)"><div class="status">'+String(i+1).padStart(2,'0')+'<span>'+label+'</span></div><div><strong>'+zones[i%6]+'</strong><small>'+task+'<br>'+p.enemies+(p.enemies===1?' drone':' drones')+' · '+p.armor+' hits each</small></div></article>'
 }
 let progress=(finished?0:s.done.length)+' / '+here.route.length+' objectives'
 let resume=finished?'Start level '+(cleared+1):'Resume dive'
 show('map','Levels','',[])
 panel.innerHTML='<div class="top"><div><div class="label">Campaign · '+cleared+' completed</div><h2>Levels</h2></div><button id="exitMap" aria-label="Close levels">×</button></div><div class="current"><div><b>Level '+(cleared+1)+' · '+zones[cleared%6]+'</b><small>'+progress+' · '+(here.route.length*20+50)+' pts total</small></div><button class="primary" id="resumeMap">'+resume+'</button></div><section>'+cards+'</section><nav><button id="prevMap" '+(page===0?'disabled':'')+'>Previous</button><span>Levels '+(offset+1)+'–'+(offset+6)+'</span><button id="nextMap">Next six</button></nav>'
 $('exitMap').onclick=back
 $('resumeMap').onclick=finished?nextDive:closePanel
 $('prevMap').onclick=()=>levels(page-1)
 $('nextMap').onclick=()=>levels(page+1)
 panel.scrollTop=0
}
$('levels').onclick=()=>levels()
function start(){
 course=plan(s.l)
 n=course.route.length
 ;[x,z,y,angle]=s.origin||[0,0,10,0]
 items=course.route.map(({i,type},k)=>{
 let u=[0,9,-8,-16,6,23,12,-8][k%8],v=36+k*26
 return {x:x+u*cos(angle)+v*sin(angle),z:z+v*cos(angle)-u*sin(angle),y:[10,8,12,9,6,9,12,5][k%8],i,k,type,hp:course.armor,attack:0}
 })
 if(s.checkpoint)[x,z,y,angle]=s.checkpoint
 speed=bank=vert=throttle=0;ring=target=null;shots=[];sparks=[];hp=100;ammo=18;reloadAt=nextFire=hurt=0
 objective()
 if(s.done.length>=n)complete()
 else if(combat&&gate)tell('Pass the gate to engage drones')
}
function objective(){
 active=items.find(o=>!s.done.includes(o.i))
 mode=active?.type??course.type;combat=mode===3
 gate=null
 if(active&&s.done.length%2===0&&s.gateAt!==s.done.length){
 gate={x:(x+active.x)/2,z:(z+active.z)/2,y:active.y,gate:true}
 }
 target=null;shots=[];ring=null;hud()
 if(combat&&!gate&&active){
  // Keep reinforcements in front of the player, even after loading an older checkpoint.
  let dx=active.x-x,dz=active.z-z
  if(dx*sin(angle)+dz*cos(angle)<10||hypot(dx,dz)>38){
   active.x=x+32*sin(angle);active.z=z+32*cos(angle)
  }
  tell('Incoming drone · Hold F to fire')
 }
}
function retry(){closePanel();start()}
function show(type,title,body,actions){
 panel.className=type==='map'?'map':''
 state=type;pressed=false;drag=null;target=null;keys={};$('toast').style.opacity=0
 panel.innerHTML='<div class="label">Level '+(s.l+1)+' · '+zones[s.l%6]+'</div><h2>'+title+'</h2>'+body
 actions.forEach(([name,fn],i)=>{let b=document.createElement('button');b.textContent=name;if(!i)b.className='primary';b.onclick=fn;panel.append(b)})
 if(!panel.open)panel.showModal()
}
function closePanel(){panel.close();panel.className='';state=''}
function complete(){show('clear','Dive complete','<p class="gold">+'+(n*20+50)+' points earned</p><p>Balance · '+s.pts+' points</p>',[['Next level',nextDive],['Levels',()=>levels()],['Hangar',hangar]])}
function pause(){show('pause','Dive paused','<p>W / S drive forward and reverse. A / D turn. Q rises and E dives. Hold Shift to boost.<br><br>On touch, hold and steer across the water. Use the side buttons for depth. At the surface, hold Ahead or Reverse to move.</p><p>Tap the mission name to navigate to the nearest target. Steer manually to cancel. Rise to the surface to see the stars. Press Space or tap sonar to locate targets and scan nearby marked fish.</p><p>Pass through cyan gates to save your position and repair your hull. In danger levels, face the drone within 45 m and hold F or the fire button. The cannon reloads automatically.</p>',[['Resume',closePanel],['Levels',()=>levels()],['Return to checkpoint',retry],['Hangar',hangar]])}
function back(){if(state==='lost')retry();else if(s.done.length===n)complete();else closePanel()}
function hangar(){
 show('hangar','Hangar','<p class="gold">'+s.pts+' points available</p>'+fleet.map((a,i)=>'<div class="ship"><img src="'+['sub','manta','titan'][i]+'.webp"><div>'+a+'<small>'+[100,130,165][i]+'% speed<br>'+[100,125,150][i]+'% sonar</small></div><button '+(s.ship===i||(!s.owned.includes(i)&&s.pts<prices[i])?'disabled':'')+'>'+(s.ship===i?'Active':s.owned.includes(i)?'Equip':prices[i]+' pts')+'</button></div>').join(''),[['Back',back]])
 panel.querySelectorAll('.ship button').forEach((b,i)=>b.onclick=()=>{if(!s.owned.includes(i)){if(s.pts<prices[i])return;s.pts-=prices[i];s.owned.push(i)}s.ship=i;hud();tone(800);hangar()})
}
panel.oncancel=e=>{e.preventDefault();back()}
$('shop').onclick=hangar;$('pause').onclick=pause
function circle(a,b,r,col,line=0){c.beginPath();c.arc(a,b,r,0,Math.PI*2);if(line){c.strokeStyle=col;c.lineWidth=line;c.stroke()}else{c.fillStyle=col;c.fill()}}
const PI=Math.PI,TAU=PI*2,{sin,cos,abs,hypot}=Math
let z=0,angle=0,speed=0,bank=0,vert=0,F,H,C,S,drag=null,marks=[],distance=0,throttle=0
const ships=['sub','manta','titan'].map(img),reef=[img('tower'),img('garden')],wreck=img('wreck'),sand=img('sand')
const wrap=a=>Math.atan2(sin(a),cos(a))
function sonar(){if(panel.open||ring)return;ring={t:time,x,z,y,r:32+8*s.ship,hits:0};tone(1140)}
$('ping').onclick=sonar
onkeydown=e=>{
 if(panel.open)return
 let k=e.key.toLowerCase()
 if(k==='l'){levels();return}
 if(k==='escape'||k==='p'){pause();return}
 if(k===' '){e.preventDefault();if(!e.repeat)sonar();return}
 if('wasdqe'.includes(k)||k.startsWith('arrow'))target=null
 if(k==='f'&&combat)fire();keys[k]=1
}
onkeyup=e=>delete keys[e.key.toLowerCase()]
onblur=()=>{pressed=false;keys={};drag=null;target=null}
for(let [id,k] of [['up','q'],['down','e'],['ahead','w'],['astern','s']]){
 let b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[k]=1;target=null}
 b.onlostpointercapture=()=>keys[k]=0
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 let m=marks.find(m=>hypot(m.a-e.clientX,m.b-e.clientY)<(m.r||32))
 target=m?.o||null
 if(!target)drag=e
}
canvas.onpointermove=e=>{if(drag&&e.pointerId===drag.pointerId)drag=e}
canvas.onlostpointercapture=()=>drag=null
function drive(dt){
 let go=(keys.w||keys.arrowup||0)-(keys.s||keys.arrowdown||0),turn=(keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||0),rise=(keys.q||0)-(keys.e||0)
 if(drag){turn=clamp((drag.clientX/w-.5)*2.6,-1,1);go=drag.clientY>h*.82?-.65:1}
 if(target){
 let a=target.x-x,b=target.z-z,d=hypot(a,b),diff=wrap(Math.atan2(a,b)-angle)
 turn=clamp(diff*3,-1,1);go=d<1?0:Math.max(0,cos(diff))*clamp(d*.22,0,1);rise=clamp((target.y-y)*1.2,-1,1)
 if(!target.gate&&mode===1&&d<16){target=null;sonar()}
 if(!target?.gate&&combat&&d<21)go=0
 }
 let k=1-Math.exp(-7*dt)
 speed+=(go*[10,13,16.5][s.ship]*(keys.shift?1.8:1)-speed)*k
 bank+=(turn-bank)*k;vert+=(rise-vert)*k
 angle=wrap(angle+turn*dt*1.65);S=sin(angle);C=cos(angle)
 x+=speed*S*dt;z+=speed*C*dt;let climb=vert
 if(y>17.65&&!rise&&!target)climb=y>18.72?1:-1
 y=clamp(y+climb*dt*(y>17.6?2.3:6),1.6,20)
 distance+=speed*dt
 throttle+=(clamp(speed/11,-1,1)-throttle)*(1-Math.exp(-3.5*dt))
 let previous=surface
 surface=smooth((y-17.7)/2.25)
 if(surface>.82&&previous<=.82)emerged=time
 F=Math.min(w*.83,h*.91);H=h*.405+vert*h*.055
 let bearing=Math.round((angle*180/PI+360)%360)%360
 $('heading').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8]+'  '+String(bearing).padStart(3,'0')+'°'
 $('thrust').hidden=surface<.8
 $('stats').textContent=(surface>.9?(speed<-.4?'Reverse':speed>.4?'Ahead':'Surface'):Math.max(1,Math.round(20-y))+' m deep')+'   ·   '+Math.round(abs(speed)*3.6)+' km/h'
}
const floor=document.createElement('canvas'),fc=floor.getContext('2d')
floor.width=560;floor.height=190
let pixels=fc.createImageData(560,190),tex
sand.onload=()=>{let a=document.createElement('canvas');a.width=a.height=512;let b=a.getContext('2d');b.drawImage(sand,0,0,512,512);tex=b.getImageData(0,0,512,512).data}
if(sand.complete&&sand.naturalWidth)sand.onload()
function seabed(){
 if(!tex)return
 let dst=pixels.data
 for(let j=0;j<190;j++){
 let d=F*(y+2.4)/((h-H)*(j+1)/190),step=w*d/F/560,fade=clamp((75-d)/57,0,1),u=(x+(d-8)*S-step*280*C)*22,v=(z+(d-8)*C+step*280*S)*22
 let du=step*C*22,dv=-step*S*22
 for(let i=0;i<560;i++,u+=du,v+=dv){
 let p=4*((u&511)+512*(v&511)),q=(j*560+i)*4
 dst[q]=tex[p]*.44;dst[q+1]=tex[p+1]*.83;dst[q+2]=tex[p+2]*.95;dst[q+3]=fade*220
 }
 }
 fc.putImageData(pixels,0,0);c.drawImage(floor,0,H,w,h-H)
}
function project(a,b,d){
 let dx=a-x,dz=d-z,depth=dx*S+dz*C+8
 if(depth<1)return null
 let f=F/depth
 return {a:w/2+(dx*C-dz*S)*f,b:H+(y+2.4-b)*f,f,depth}
}
function rand(i){let v=sin(i*78.233+12.31)*43758.54;return v-Math.floor(v)}
let objects=[]
const mist=new Map()
function tinted(im,depth){
 let band=Math.min(7,Math.max(0,Math.floor((depth-14)/9)))
 if(!band)return im
 let key=im.src+band
 if(!mist.has(key)){
 let tile=document.createElement('canvas')
 tile.width=Math.min(im.width,Math.floor(1650/(band+1)));tile.height=tile.width*im.height/im.width
 let g=tile.getContext('2d')
 g.drawImage(im,0,0,tile.width,tile.height)
 g.globalCompositeOperation='source-atop'
 g.fillStyle='rgba(2,88,139,'+band*.108+')'
 g.fillRect(0,0,tile.width,tile.height)
 mist.set(key,tile)
 }
 return mist.get(key)
}
function add(im,a,b,d,width,ground=false,flip=1,opacity=1){
 let p=project(a,b,d)
 if(!p||p.depth>105||!im.naturalWidth)return
 let W=p.f*width,B=W*im.height/im.width
 if(p.a+W/2<0||p.a-W/2>w||p.b+B<0||p.b-B>h)return
 objects.push({...p,im,W,B,ground,flip,opacity})
}
function populate(){
 objects=[]
 let X=Math.floor(x/16),Z=Math.floor(z/16)
 for(let i=X-7;i<=X+7;i++)for(let j=Z-7;j<=Z+7;j++){
 let seed=i*143+j*17+4,a=i*16+rand(seed)*10,b=j*16+rand(seed+1)*10
 if(hypot(a-x,b-z)>111)continue
 if((abs(a)>10||b>62||b<0)&&rand(seed+22)>.46){
 if(hypot(a-17,b-35)<17)continue
 if(rand(seed+9)<.055)add(wreck,a,0,b,23,true)
 else add(reef[+(rand(seed+5)>.45)],a,-.55,b,4+rand(seed+3)*7,true)
 }
 if(rand(seed+23)<.63)continue
 let id=3+Math.floor(rand(seed+13)*5),d=rand(seed+7)>.5?1:-1
 for(let k=0;k<(id>5?1:3);k++){
 let xx=a+sin(time*.22+seed)*7+k*1.25,zz=b+rand(seed+k+18)*5,yy=4+rand(seed+14)*13+sin(k*3+seed+time*.8)*.75
 add(art[id],xx,yy,zz,[.85,.75,.95,2.5,5.5][id-3]*(1+.04*sin(time*6+k)),false,Math.sign(cos(time*.22+seed)*C)||d)
 }
 }
 add(reef[0],-13,0,14,13,true);add(reef[1],12,0,10,13,true)
 add(wreck,17,0,35,25,true)
 add(art[7],-12+sin(time*.14)*9,14,26,7,false,Math.sign(cos(time*.14)*C))
 add(art[6],9+cos(time*.19)*4,10.5+sin(time*.6),19,3.1,false,-1)
 for(let k=0;k<3;k++)add(art[3+k%3],-10+k*.9+sin(time*.4)*3,9+sin(time+k*5),10+k%3,1.15,false,Math.sign(cos(time*.4)*C))
 objects.sort((a,b)=>b.depth-a.depth)
 for(let o of objects){
 let {a,b,W,B,im,ground,depth,flip}=o
 let fade=clamp((101-depth)/86,0,1)**1.8*clamp((depth-3)/6,0,1)
 if(ground){fade=clamp((78-depth)/36,0,1)*clamp((depth-4)/7,0,1);im=tinted(im,depth)}
 if(ground&&depth<17)fade*=clamp((abs(a-w/2)/w-.07)*3+(depth-8)*.1,0,1)
 let deep=clamp((10-y)/7,0,1)
 if(ground){
 let margin=abs(a-w/2)-W*.47
 let clearance=clamp((margin+w*.12)/(w*.34),0,1)
 fade*=1-deep*(1-clearance)*clamp((75-depth)/24,0,1)
 fade*=clamp((depth-7-deep*7)/9,0,1)
 }else{
 fade*=clamp((depth-6)/8,0,1)*(1-.5*deep)
 }
 if(fade<=.025)continue
 c.save();c.globalAlpha=fade;c.translate(a,b);c.scale(flip,1)
 if(ground){c.save();c.scale(1,.15);let shade=c.createRadialGradient(0,0,0,0,0,W*.58);shade.addColorStop(0,'#001425cb');shade.addColorStop(1,'#00142500');c.fillStyle=shade;c.fillRect(-W,-W,2*W,2*W);c.restore()}
 c.drawImage(im,-W/2,ground?-B:-B/2,W,B);c.restore()
 }
}
// Blend the two hemispheres at their edges and align their horizons once.
// Give the water the same teal midtones from either side of the waterline.
// Leave stars, land, sun glints, foam, and the deep shadow range intact.
function oceanTint(ctx,above){
 const start=above?438:0
 const frame=ctx.getImageData(0,start,ctx.canvas.width,ctx.canvas.height-start)
 const p=frame.data
 for(let j=0;j<frame.height;j++){
  const fade=above?smooth(j/18):1
  for(let i=j*frame.width*4;i<(j+1)*frame.width*4;i+=4){
   const r=p[i],g=p[i+1],b=p[i+2],v=.21*r+.67*g+.12*b
   let mix=fade*(above?.71:.55)*smooth((v-4)/38)*(1-smooth((v-135)/90))
   if(r>g)mix*=.1
   p[i]+=mix*(Math.max(3,(v-90)*1.19)-r)
   p[i+1]+=mix*(v*1.19-g)
   p[i+2]+=mix*(v*1.20+13-b)
  }
 }
 ctx.putImageData(frame,0,start)
}
function panorama(first,second,h1,h2,above=false){
 let strip
 return ()=>{
  if(strip)return strip
  if(!first.naturalWidth||!second.naturalWidth)return null
  const span=1940,overlap=220,H=768
  strip=document.createElement('canvas');strip.width=span*2;strip.height=H
  let out=strip.getContext('2d')
  function half(image,at,edge,fade){
   let layer=document.createElement('canvas');layer.width=span+overlap;layer.height=H
   let g=layer.getContext('2d'),cut=image.height*edge
   g.drawImage(image,0,0,image.width,cut,0,0,layer.width,438)
   g.drawImage(image,0,cut,image.width,image.height-cut,0,438,layer.width,H-438)
   if(fade){
    let blend=g.createLinearGradient(0,0,layer.width,0)
    blend.addColorStop(0,'transparent');blend.addColorStop(overlap/layer.width,'black')
    blend.addColorStop(1-overlap/layer.width,'black');blend.addColorStop(1,'transparent')
    g.globalCompositeOperation='destination-in';g.fillStyle=blend;g.fillRect(0,0,layer.width,H)
   }
   out.drawImage(layer,at,0)
   if(at)out.drawImage(layer,at-strip.width,0)
  }
  half(first,0,h1,false);half(second,span,h2,true)
  oceanTint(out,above)
  return strip
 }
}
const dusk=panorama(bg,img('east'),.644,.625,true),undersea=panorama(img('oceanDepth'),img('water'),.57,.57)
function look(pano,bob){
 let length=Math.max(3.7*w,5.4*h)
 let center=(.245+angle/TAU+1)%1
 let left=w/2-length*center
 if(left>0)left-=length
 c.drawImage(pano,left,bob-6,length,h+12)
 if(left+length<w)c.drawImage(pano,left+length-.5,bob-6,length,h+12)
}
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
const darkness=document.createElement('canvas')
darkness.width=448;darkness.height=252
const gc=darkness.getContext('2d')
let cachedBank=NaN,emerged=-10
function illuminate(){
 let shade=smooth((18.6-y)/16.7)
 if(shade<.001)return
 // Attenuation along each beam and smooth scattering across the beam.
 let steer=Math.round(bank*10)/10
 let key=[steer,w,h,size,s.ship].join('/')
 if(cachedBank!==key){
  cachedBank=key
  let pixels=gc.createImageData(448,252),data=pixels.data
  let base=size/w*(s.ship===1?.125:.18)
  let origin=.69-size/h*[.165,.108,.182][s.ship]
  for(let j=0;j<252;j++){
   let t=(origin-j/252)/.39
   let reach=smooth((1-t)/.66)*smooth((t+.075)/.13)
   let radius=.016+.155*Math.max(0,t)
   for(let i=0;i<448;i++){
    let u=i/448-.5-steer*(.1*size/w+.075*t)
    let spread=base+.038*t
    let side=(abs(u)-spread)/radius
    let beam=reach*Math.exp(-side*side)
    let center=(t-.31)/.37
    let pool=Math.exp(-u*u*29-center*center)
    let v=4*(j*448+i)
    data[v]=0;data[v+1]=6+beam*64;data[v+2]=15+beam*74
    data[v+3]=255*(1-Math.min(.89,beam*.62+pool*.37))
   }
  }
  gc.putImageData(pixels,0,0)
 }
 c.save()
 c.globalAlpha=.985*shade
 c.drawImage(darkness,0,0,w,h)
 c.globalCompositeOperation='screen'
 for(let side of [-1,1]){
  let px=w*.5+size*(side*(s.ship===1?.125:.18)+bank*.11),py=h*.69-size*[.165,.108,.182][s.ship]
  let light=c.createRadialGradient(px,py,0,px,py,size*.14)
  light.addColorStop(0,'#ffffff');light.addColorStop(.23,'#87dbe6');light.addColorStop(1,'#000000')
  c.globalAlpha=.9*shade;c.fillStyle=light;c.fillRect(px-size*.15,py-size*.15,size*.3,size*.3)
 }
 c.restore()
}
function environment(){
 c.clearRect(0,0,w,h)
 if(surface>=1&&dusk()){sky();return}
 const sea=undersea()
 if(sea)look(sea,2*sin(time*.6))
 seabed();populate()
 for(let j=0;j<180;j++){
  let u=((rand(j)*110-x%110+165)%110)-55,v=((rand(j+200)*110-z%110+165)%110)-55
  let p=project(x+u,(rand(j+117)*21+time*.23)%21,z+v)
  if(p&&p.depth>3&&p.depth<50)circle(p.a,p.b,clamp(p.f*.022,.45,2.2),'#ceffff88')
 }
 let g=c.createLinearGradient(0,h*.35,0,h)
 g.addColorStop(0,'#007db200');g.addColorStop(1,'#001d3866')
 c.fillStyle=g;c.fillRect(0,0,w,h)
 illuminate()
 if(surface>0&&dusk())sky()
}
// Project surface details from ocean coordinates so reversing retraces the same path.
function waterDetails(horizon){
 const zoom=Math.min(w*.82,h*.92),eye=h*1.62,offset=11+throttle*2
 const cx=Math.floor(x/9),cz=Math.floor(z/9),buoys=[]
 for(let i=cx-10;i<=cx+10;i++)for(let j=cz-10;j<=cz+10;j++){
  let seed=i*113+j*357
  let ax=i*9+4.5-x,az=j*9+4.5-z
  let depth=ax*S+az*C+offset,side=ax*C-az*S
  if(depth< -3||depth>88||abs(side)*zoom>(depth+7)*w*.55+zoom*5)continue
  if((i+1)%5===0&&(j-1)%4===0&&depth>4){
   let scale=zoom/depth
   buoys.push({a:w/2+side*scale,b:horizon+eye/depth,f:scale,depth,seed})
  }
  for(let k=0;k<13;k++){
   let u=seed+k*31,d=depth+(rand(u)-.5)*9
   if(d<3.5||d>55)continue
   let scale=zoom/d,a=w/2+(side+(rand(u+1)-.5)*9)*scale
   if(a< -40||a>w+40)continue
   let b=horizon+eye/d+sin(time*2+u)*scale*.037
   let width=(.06+.57*rand(u+2))*scale
   c.globalAlpha=surface*(.13+.35*rand(u+3))*(1-d/55)*(.73+.27*sin(time*2.1+u))
   c.fillStyle=k%3?'#a6e2e7':'#efffff'
   c.beginPath();c.ellipse(a,b,width*.43,Math.max(.55,scale*.012),.034*sin(u+time),0,TAU);c.fill()

  }
 }
 for(let {a,b,f,depth,seed} of buoys.sort((a,b)=>b.depth-a.depth)){
  if(a< -f||a>w+f||b>h+f)continue
  c.save();c.translate(a,b+sin(seed+time*2)*f*.07);c.scale(f,f)
  c.globalAlpha=surface*clamp((88-depth)/40,0,.94)*clamp((depth-4)/3,0,1)
  c.fillStyle='#06142b';c.beginPath();c.ellipse(0,0,.65,.12,0,0,TAU);c.fill()
  c.rotate(.065*sin(time*1.6+seed))
  c.fillStyle='#ee6335';c.fillRect(-.13,-1.45,.26,1.24)
  c.fillStyle='#ffedc6';c.fillRect(-.13,-1.02,.26,.29)
  c.fillStyle='#722421';c.fillRect(-.4,-.23,.8,.18)
  c.fillStyle='#ff8646';c.fillRect(-.38,-.28,.76,.1)
  c.shadowColor='#ffc054';c.shadowBlur=15;circle(0,-1.47,.13,sin(time*3+seed)>.2?'#fffbd7':'#e87930')
  c.restore()
 }
}
function sky(){
 let pano=dusk(),bob=sin(time*1.55)*3
 let horizon=h*.57+bob
 c.save()
 let split=surface<1
 if(split){
  let path=new Path2D();path.moveTo(-2,-4)
  for(let i=0;i<=96;i++){
   let u=i/96
   let wave=sin(u*10+time*2.4)*.022+sin(u*31-time*3)*.007+sin(u*80+time*4)*.002
   path.lineTo(u*w,h*(surface*1.13-.065+wave+bank*(u-.5)*.09))
  }
  path.lineTo(w+2,-4);path.closePath();c.clip(path);split=path
 }
 look(pano,bob)
 let length=Math.max(3.7*w,5.4*h),center=(.245+angle/TAU+1)%1
 let left=w/2-length*center
 if(left>0)left-=length
 for(let i=0;i<84;i++){
  let v=(i+1)/84,sy=horizon+(h-horizon)*i/84
  let phase=3.8/v+distance+.45*time
  let sample=clamp((sy-bob+6)/(h+12)+.009*v*sin(phase),.57,.993)
  let dx=v*(sin(phase*.5)*6+bank*12)
  for(let j=-1;j<=1;j++){
   let start=left+j*length+dx
   if(start<w&&start+length>0)c.drawImage(pano,0,pano.height*sample,pano.width,pano.height*.006,start,sy,length+.5,(h-horizon)/84+1)
  }
 }
 waterDetails(horizon)
 c.restore()
 if(time-emerged<1.65&&surface>.8){
  let age=(time-emerged)/1.65
  c.save()
  for(let i=0;i<42;i++){
   let px=w*rand(i+4),py=h*(rand(i+91)*.75+age*age*(.3+rand(i+12)))
   let r=(1.8+rand(i+53)*5)*(1-age*.65)
   c.globalAlpha=(1-age)*.45
   circle(px,py,r,'#18100f66')
   c.strokeStyle='#ffefd4';c.lineWidth=1;c.beginPath();c.arc(px,py,r,.52,2.3);c.stroke()
   circle(px-r*.3,py-r*.4,.2*r,'#fff9e9')
  }
  c.restore()
 }
 if(split){
  c.save();c.strokeStyle='#074a5280';c.lineWidth=8;c.stroke(split)
  c.strokeStyle='#d6ffffad';c.lineWidth=2;c.shadowColor='#f1ffff';c.shadowBlur=7;c.stroke(split);c.restore()
 }
}
function wake(b,width){
 let power=clamp(abs(speed)/10,0,1)
 if(power<.02)return
 c.save()
 let reverse=speed<0
 for(let i=0;i<380;i++){
  let t=((reverse?-distance:distance)*.072+rand(i+81))%1
  if(t<0)t++
  let side=i%2?1:-1
  let spread=reverse?.32+.22*t:.29+.92*t
  let px=w/2+side*width*(spread+(.22+t*.23)*(rand(i)-.5))+bank*t*t*w*.22
  let py=b+(reverse?-.105:.35)*h*t+width*(rand(i+11)-.5)*.054
  c.globalAlpha=surface*power*(1-t)*.81
  c.fillStyle=i%3?'#d9ffff':'#82ccd1'
  c.beginPath();c.ellipse(px,py,1+rand(i+15)*width*.025,.6+rand(i+3),side*.34,0,TAU);c.fill()
 }
 c.restore()
}
function pilot(){
 let im=ships[s.ship],width=size*(s.ship===2?.85:1)*(1-.14*throttle*surface),b=h*(.69-.048*throttle*surface)+sin(time*1.55)*3
 if(!im.naturalWidth)return
 let ht=width*im.height/im.width
 let line=ht*(.51-(s.ship===1?.32:.43)*surface)+sin(time*2)*surface*ht*.036
 if(surface>.1){
 wake(b+line,width)
 c.save();c.translate(w/2,b+line);c.globalAlpha=.33*surface;c.scale(1,-.52)
 c.drawImage(im,-width/2,-ht/2-line,width,ht);c.restore()
 }
 c.save();c.translate(w/2,b);c.rotate(bank*.19+surface*sin(time*1.6)*.04);c.translate(bank*size*.13,0)
 if(surface>0){
 c.beginPath();c.moveTo(-width,-ht);c.lineTo(width,-ht)
 for(let j=50;j>=-50;j--)c.lineTo(width*j/50,line+sin(j*.75+time*3)*2)
 c.closePath();c.clip()
 }
 c.save()
 let shade=smooth((18.6-y)/16.7)
 if(shade>.01)c.filter='brightness('+(1-.61*shade)+')'
 else if(surface>.15)c.filter='brightness('+(1-.13*surface)+')'
 c.drawImage(im,-width/2,-ht/2,width,ht)
 c.restore()
 for(let side of [-1,1]){
 let ax=width*[.318,.086,.255][s.ship]*side,ay=ht*[.19,.31,.265][s.ship]
 let power=Math.min(1,abs(speed)/10)
 let glow=c.createRadialGradient(ax,ay,0,ax,ay,width*.18)
 glow.addColorStop(0,'rgba(103,255,255,'+(.24+.6*power)+')');glow.addColorStop(1,'#00cfff00')
 c.fillStyle=glow;c.fillRect(ax-width*.18,ay-width*.18,width*.36,width*.36)
 for(let i=0;i<28;i++){
 let t=(time*(.56+power)+rand(i))%1
 c.globalAlpha=(1-t)*(.35+.6*power)
 circle(ax*(1+t*.56)+(rand(i+7)-.5)*width*.25*t,ay+t*width*(.34+.45*power),.6+rand(i+55)*2.7,'#96faff',1)
 }
 c.globalAlpha=1
 }
 c.restore()
 if(surface>0){
 c.save();c.translate(w/2,b+line);c.globalAlpha=surface
 for(let j=0;j<115;j++){
 let k=(rand(j)*2-1),l=(time*.55+rand(j+45))%1
 let px=(k*.53+Math.sign(k)*l*.29)*width,py=sin(k*20+time*3)*2+l*l*(14+abs(speed)*4)
 c.globalAlpha=surface*(1-l)*.85;c.fillStyle=j%2?'#f2ffff':'#a1d4d5'
 c.beginPath();c.ellipse(px,py,1+rand(j)*6,.55+rand(j+7),k*.2,0,TAU);c.fill()
 }
 c.restore()
 }
}
function mission(){
 let pulse=ring?(time-ring.t)/1.1:0
 if(ring){c.globalAlpha=clamp(1-pulse,0,1);circle(w/2,h*.65,pulse*w*.65,'#7fffff',3);c.globalAlpha=1}
 marks=[]
 let small=w<850||h<540,R=small?34:60,A=w-R-w*.035,B=h*.95-R-(small?70:100)
 if(small){A=R+16;B=h*.19+R}
 c.save();c.translate(A,B)
 circle(0,0,R,'#03192eaa');circle(0,0,R,'#91ffff88',1.5);circle(0,0,R*.55,'#78e8ff55',1)
 c.fillStyle='#50fffb20';c.beginPath();c.moveTo(0,0);c.arc(0,0,R,-2.25,-.89);c.fill()
 c.fillStyle='#73ffff';c.beginPath();c.moveTo(0,-7);c.lineTo(5,5);c.lineTo(0,3);c.lineTo(-5,5);c.fill()
 c.restore()
 for(let o of [gate||active]){
 if(!o)break
 let dx=o.x-x,dz=o.z-z,d=hypot(dx,dz),D=hypot(d,y-o.y),scale=R/Math.max(75,d*1.08)
 let hit=gate?D<3.4:combat?o.hp<=0:mode===1?ring&&hypot(o.x-ring.x,o.y-ring.y,o.z-ring.z)<=ring.r*pulse:D<4.5
 if(hit){
 if(gate){
 s.gateAt=s.done.length;s.checkpoint=[x,z,y,angle];hp=100;ammo=18;reloadAt=0
 tone(980);tell('Checkpoint saved · Hull repaired')
 }else{
 if(ring)ring.hits++
 s.done.push(o.i);s.pts+=20;tone(700+o.i*60);tell('+20 points')
 if(s.done.length===n){s.pts+=50;complete()}
 }
 objective();break
 }
 circle(A+(dx*C-dz*S)*scale,B-(dx*S+dz*C)*scale,small?3:4,gate?'#5fffff':combat?'#ff674d':'#ffda68')
 if(surface>.6)break
 let p=project(o.x,o.y,o.z)
 if(p&&p.b>0&&p.b<h*.16&&abs(p.a-w/2)<112)p.b=h*.16+22
 if(!p||p.depth<6||p.a<8||p.a>w-8||p.b<35||p.b>h*.86||D>110){
 let sign=dx*C-dz*S>=0?1:-1
 let a=w/2+sign*w*.41,b=h*.47
 marks.push({a,b,o});c.save();c.translate(a,b);c.textAlign='center';c.fillStyle='white';c.font='bold 16px Arial'
 c.fillText((sign<0?'‹ ':'')+Math.round(D)+' m'+(sign>0?' ›':''),0,0);c.restore();break
 }
 if(gate||combat){drawObjective(o,p,D);break}
 let r=clamp(p.f*.63,6,32)
 if(marks.some(m=>hypot(p.a-m.a,p.b-m.b)<52))continue
 marks.push({...p,o})
 c.save();c.translate(p.a,p.b);c.shadowColor='#001932';c.shadowBlur=6
 c.fillStyle='white';c.font='bold 14px Arial';c.textAlign='center'
 let delta=o.y-y
 c.fillText((abs(delta)>3?(delta>0?'↑ ':'↓ '):'')+Math.round(D)+' m',0,-r-15)
 c.shadowBlur=0
 if(mode===1){let im=art[3+o.i%3];if(im.naturalWidth)c.drawImage(im,-r*1.4,-r,r*2.8,r*2)}
 else if(mode===2){c.fillStyle='#ffdc72';c.beginPath();c.moveTo(0,-r*1.4);c.lineTo(r,0);c.lineTo(0,r*1.4);c.lineTo(-r,0);c.fill()}
 else{
 let g=c.createRadialGradient(-r*.35,-r*.4,0,0,0,r)
 ;['white','#ccfdff','#95dcff','#a484f8','#ffe6ff'].forEach((color,i)=>g.addColorStop(i/4,color))
 c.shadowBlur=22;c.shadowColor='#ffd7ff';circle(0,0,r,g);circle(-r*.3,-r*.45,r*.18,'white')
 }
 c.strokeStyle=target===o?'#ffda68':'#ddffff';c.lineWidth=1.7
 for(let i=0;i<4;i++){c.rotate(PI/2);c.beginPath();c.arc(0,0,r+7+sin(time*2),.3,1.26);c.stroke()}
 c.restore()
 }
 if(pulse>=1){if(mode===1&&!ring.hits)tell('Move closer to a marked fish');ring=null}
}
function frame(now){
 let dt=Math.min((now-last)/1000,.14);last=now
 if(!panel.open){time+=dt;drive(dt);environment();battle(dt);if(!panel.open)mission();pilot();effects()}else if(state==='clear'&&!C){C=cos(angle);S=sin(angle);F=Math.min(w*.83,h*.91);H=h*.405;environment();pilot()}
 requestAnimationFrame(frame)
}
$('info').style.pointerEvents='auto'
$('info').style.cursor='pointer'
$('info').title='Navigate to nearest target'
$('info').onclick=()=>{
 target=gate||active
 if(target)tell('Navigating · '+Math.round(hypot(x-target.x,z-target.z))+' m')
}

const trigger=$('fire')
trigger.onpointerdown=e=>{trigger.setPointerCapture(e.pointerId);pressed=true;fire()}
trigger.onlostpointercapture=()=>pressed=false
trigger.onclick=e=>{if(!e.detail)fire()}
function drawObjective(o,p,D){
 let r=gate?clamp(p.f*3.2,25,h*.29):clamp(p.f*2.9,24,w*.25)
 marks.push({...p,o,r})
 c.save();c.translate(p.a,p.b);c.textAlign='center';c.font='bold 14px Arial';c.shadowColor='#00192a';c.shadowBlur=6
 c.fillStyle='white';c.fillText((gate?'GATE '+(1+Math.floor(s.done.length/2)):'DRONE')+'   ·   '+Math.round(D)+' m',0,-r*(gate?1:.6)-14)
 if(gate){
 c.shadowColor='#00edff';c.shadowBlur=16
 circle(0,0,r,'#031e32',Math.max(6,r*.08))
 circle(0,0,r,'#56fffd',Math.max(2,r*.035))
 c.rotate(time*.25)
 for(let j=0;j<8;j++){
 c.rotate(PI/4);c.lineWidth=3;c.strokeStyle='#dcffff';c.beginPath();c.arc(0,0,r*.91,0,.42);c.stroke()
 }
 }else{
 if(drone.naturalWidth)c.drawImage(drone,-r,-r*.5,r*2,r)
 c.fillStyle='#361128';c.fillRect(-30,-r*.6-6,60,4)
 c.fillStyle='#ff6e51';c.fillRect(-30,-r*.6-6,60*o.hp/course.armor,4)
 if(lock()){c.strokeStyle='#ffdf86';c.lineWidth=2;for(let j=0;j<4;j++){c.rotate(PI/2);c.beginPath();c.arc(0,0,17,.25,1.32);c.stroke()}}
 }
 c.restore()
}
function lock(){
 if(!combat||gate||!active||surface>.2)return false
 let dx=active.x-x,dz=active.z-z
 return hypot(dx,dz,y-active.y)<45&&((dx*S+dz*C)>.83*hypot(dx,dz)||hypot(dx,dz)<5)
}
function fire(){
 if(!combat||panel.open||time<nextFire||reloadAt||!ammo)return
 if(surface>.2||gate){nextFire=time+.5;tell(gate?'Pass through the cyan gate':'Dive to engage');return}
 let o=lock()?active:{x:x+S*50,y,z:z+C*50}
 shots.push({a:x+1.15*C*(ammo%2?1:-1),b:y,d:z-1.15*S*(ammo%2?1:-1),x:o.x,y:o.y,z:o.z,t:time,duration:Math.max(.18,hypot(o.x-x,o.y-y,o.z-z)/59),victim:o})
 ammo--;nextFire=time+.21;tone(165)
 if(!ammo)reloadAt=time+1.65
}
function battle(dt){
 if(!combat)return
 if(reloadAt&&time>=reloadAt){ammo=18;reloadAt=0}
 if(keys.f||pressed)fire()
 if(active&&!gate&&surface<.1){
 let o=active,d=hypot(o.x-x,o.y-y,o.z-z)
 if(d>11){
 let step=Math.min(d-11,course.pace*dt)/d
 o.x+=(x-o.x)*step;o.y+=(y-o.y)*step;o.z+=(z-o.z)*step
 }
 if(d<39){
 if(!o.attack)o.attack=time+course.delay*.85
 if(time>=o.attack){
 shots.push({a:o.x,b:o.y,d:o.z,x,y,z,t:time,duration:Math.max(.65,d/18),enemy:true})
 o.attack=time+course.delay
 }
 }else o.attack=0
 }
 shots=shots.filter(q=>{
 if(time<q.t+q.duration)return true
 if(q.enemy&&hypot(q.x-x,q.y-y,q.z-z)<4&&surface<.1){hp=Math.max(0,hp-Math.min(45,16+2*s.l));hurt=time+.32;tone(80)}
 if(!q.enemy&&q.victim===active&&active?.hp>0){
 active.hp--;tone(285);sparks.push({...q,t:time,large:active.hp===0})
 }
 return false
 })
 $('combat').textContent='Hull '+hp+'%   ·   '+(reloadAt?'Reloading…':ammo+' / 18 rounds')
 if(!hp)show('lost','Hull breached','<p>Return to your last checkpoint with full health and ammunition. Your points are safe.</p>',[['Respawn',retry]])
}
function effects(){
 if(hurt>time){c.fillStyle='rgba(255,52,20,'+(hurt-time)*.62+')';c.fillRect(0,0,w,h)}
 for(let q of shots){
 let k=(time-q.t)/q.duration,p=project(q.a+(q.x-q.a)*k,q.b+(q.y-q.b)*k,q.d+(q.z-q.d)*k)
 if(!p)continue
 let col=q.enemy?'#ff4923':'#ffde62'
 c.save();c.shadowBlur=15;c.shadowColor=col;circle(p.a,p.b,q.enemy?8:5,col);circle(p.a,p.b,3,'white');c.restore()
 }
 sparks=sparks.filter(q=>time-q.t<.58)
 for(let q of sparks){
 let p=project(q.x,q.y,q.z),k=(time-q.t)/.58
 if(!p)continue
 c.save();c.globalAlpha=1-k
 for(let i=0;i<28;i++){
 let r=k*(q.large?120:42)*rand(i)
 circle(p.a+cos(i*54)*r,p.b+sin(i*54)*r,2+rand(i+3)*5,i%2?'#ff8827':'#ffec9c')
 }
 c.restore()
 }
}
start();requestAnimationFrame(frame)
