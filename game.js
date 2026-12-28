import {createView} from './view.js';
import {createAudio} from './audio.js';
import {track,L} from './track.js';
import {race,step,standings,limit,clamp} from './race.js';

const $=id=>document.getElementById(id);
const fmt=s=>Math.floor(s/60)+':'+(Math.floor(1000*s)%60000/1000).toFixed(3).padStart(6,'0');
const fmtGap=s=>(s>0?'+':'')+s.toFixed(2);
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const audio=createAudio(),mouse={x:0,y:0},keys=new Set(),taps=new Map();
let world,r=race(),state='loading',trial=false,cam=0,muted=false,last=0,modeTime=0,lights=0;
let priorTime=0;
let paint=r.p.color,prior='grid',lastTable=0,gridFrame=0,needsFrame=false,auto=false;
const touch=matchMedia('(pointer:coarse),(max-width:740px)');
const palette=[['Scarlet',0xff2613],['Papaya',0xff9700],['Lagoon',0x02e2c0],['Cobalt',0x225bff],['Pearl',0xf7f7fd]];
for(const [name,value] of palette){
 const b=document.createElement('button');
 b.style.setProperty('--paint',hex(value));b.title=name;b.setAttribute('aria-label',name);
 b.setAttribute('aria-pressed',String(value===paint));
 b.onclick=()=>{paint=r.p.color=value;for(const el of $('paints').children)el.setAttribute('aria-pressed',String(b===el))};
 $('paints').append(b);
}
const revs=Array.from({length:15},(_,i)=>{
 const el=document.createElement('i');el.style.setProperty('--bar',i<6?'#c4ff4d':i<11?'#ff4834':'#8777ff');
 $('revs').append(el);return el;
});
const ctx=$('map').getContext('2d'),route=new Path2D();
function dot(s){const p=track(s);return [29+p.x*.465,211+p.z*.425]}
for(let s=0;s<L;s+=6)route.lineTo(...dot(s));
route.closePath();
function map(){
 ctx.clearRect(0,0,430,440);ctx.lineJoin='round';
 ctx.lineWidth=23;ctx.strokeStyle='#0a101abf';ctx.stroke(route);
 ctx.lineWidth=9;ctx.strokeStyle='#f6f8ffdd';ctx.stroke(route);
 ctx.fillStyle='white';ctx.fillRect(11,207,36,8);
 for(const car of r.cars){
   const me=car===r.p;
   ctx.beginPath();ctx.arc(...dot(car.s),me?17:10,0,7);
   ctx.fillStyle=hex(car.color);ctx.fill();ctx.strokeStyle=me?'white':'#030711';ctx.lineWidth=me?6:3;ctx.stroke();
 }
}
function table(){
 if(trial){
   const delta=world.ghost.delta(r.p.s,r.elapsed);
   $('place').textContent='TT';
   $('order').innerHTML=delta===null?'':'<div class="row">Best <span>'+fmt(world.ghost.best)+'</span></div><div class="row" style="color:'+(delta<=0?'#cbff42':'#ff765f')+'">Δ '+fmtGap(delta)+'</div>';
   return;
 }
 const order=standings(r),pos=order.indexOf(r.p),index=clamp(pos-1,0,5);
 $('place').innerHTML=(pos+1)+'<small>/8</small>';
 $('order').innerHTML=order.slice(index,index+3).map((c,i)=>{
   const gap=c===r.p?'#27':c.finish?'FIN':Math.round(Math.abs(c.s-r.p.s))+' m';
   return '<div class="row '+(c===r.p?'me':'')+'"><strong>'+(i+index+1)+'</strong><i style="background:'+hex(c.color)+'"></i>'+c.name+'<span>'+gap+'</span></div>';
 }).join('');
}
function hud(now){
 if(state==='grid')return;
 const p=r.p;
 if(now-lastTable>90||lastTable===0){table();map();lastTable=now}
 $('time').textContent=fmt(r.elapsed);$('lap').textContent=trial?'Time trial':'Lap '+r.lap+' / 2';
 $('gear').textContent=r.gear;$('speed').textContent=Math.round(p.v*3.6);
 $('percent').textContent=Math.round(r.energy*100)+'%';$('energy').style.width=r.energy*100+'%';
 revs.forEach((el,i)=>el.classList.toggle('lit',i<(state==='lights'?6:Math.floor(15*r.rpm))));
 $('flash').style.opacity=r.impact*.56;
 [...$('lights').children].forEach((el,i)=>el.classList.toggle('lit',i<lights));
 $('instructions').textContent=state==='lights'||(state==='race'&&p.v<1)?'Hold W to accelerate':'';
 $('callout').textContent=state!=='race'?'':r.elapsed<1.15?'GO!':r.ttl>0?r.notice:r.draft?'Slipstream':'';
 const bend=limit(p.s+Math.max(14,p.v*.44));
 const warning=p.v>bend+3&&p.v>36;
 $('pulse').textContent=warning?'Brake  ·  '+Math.round(bend*3.6)+' km/h':p.boost?'Overtake':'';
 $('pulse').classList.toggle('boost',!warning&&p.boost);
}
function clear(){
 keys.clear();taps.clear();
 for(const b of document.querySelectorAll('[data-key]'))b.classList.remove('active');
}
function mode(next){
 state=next;document.body.dataset.mode=state;modeTime=0;last=performance.now();lastTable=0;
 $('overlay').hidden=!['paused','finish','help'].includes(state);
 if(state==='grid'||!$('overlay').hidden)clear();
 audio.update(r,state,lights,0);needsFrame=true;
}
function start(tt){
 if(!world)return;
 audio.unlock();trial=tt;r=race();r.p.color=paint;
 if(trial)r.cars=[r.p];
 world.ghost.reset();auto=touch.matches;lights=0;
 clear();mode('lights');
}
function show(title,body,resume,tag='Apex Riviera'){
 $('modeName').textContent=tag;$('title').textContent=title;$('detail').textContent=body;
 $('continue').textContent=resume;$('restart').hidden=state!=='paused';$('home').hidden=state==='help';
}
function stop(){
 if(!['race','lights'].includes(state))return;
 prior=state;priorTime=modeTime;mode('paused');
 show('Paused',fmt(r.elapsed)+'  ·  '+(trial?'Time trial':'Position '+(standings(r).indexOf(r.p)+1)+' of 8')+'\n'+controls(),'Resume');
}
function resume(){
 if(state==='help')mode('grid');
 else if(state==='finish')start(trial);
 else if(state==='paused'){audio.unlock();mode(prior);modeTime=priorTime}
}
function complete(){
 const pos=standings(r).indexOf(r.p)+1;
 const time=trial?r.elapsed:r.p.finish;
 const record=trial?world.ghost.save(time):false;
 mode('finish');
 const lines=trial?'Time   '+fmt(time)+'\nGhost best   '+fmt(world.ghost.best):
    'Race time   '+fmt(time)+'\n'+r.splits.map((v,i)=>'Lap '+(i+1)+'   '+fmt(v)).join('\n');
 show(trial?(record?'New best':'Finish'):(pos===1?'Victory':'P'+pos+' / 8'),lines,'Race again',trial?'Time trial':'Riviera Grand Prix');
}
function controls(){
 return (touch.matches?'Auto throttle is on. Use the arrows to steer, ▤ to brake and ϟ to boost.':'W / ↑   Accelerate     S / ↓   Brake\nA / D   Steer     Space   Boost\nC   Camera     Esc   Pause     M   Sound')+
   '\n\nBrake before tight turns to recover energy. Follow another car closely to catch its slipstream.\n\nTime trial saves your fastest run as a ghost on this device.';
}
function sound(){
 muted=!muted;audio.mute(muted);if(!muted)audio.unlock();
 $('sound').classList.toggle('muted',muted);$('sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound');
}
function camera(){cam=1-cam;needsFrame=true}
$('start').onclick=()=>start(false);$('trial').onclick=()=>start(true);
$('continue').onclick=resume;$('restart').onclick=()=>start(trial);
$('home').onclick=()=>{trial=false;cam=0;lights=0;r=race();r.p.color=paint;$('flash').style.opacity=0;mode('grid')};
$('pause').onclick=stop;$('sound').onclick=sound;$('camera').onclick=camera;
$('help').onclick=()=>{mode('help');show('Controls',controls(),'Back')};
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mouse.x=e.clientX/innerWidth-.5;mouse.y=e.clientY/innerHeight-.5}});
addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey||!world)return;
 const k=e.code;
 if(k.startsWith('Arrow')||k==='Space')e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyM')sound();
 if(k==='KeyC'&&['lights','race'].includes(state))camera();
 if(k==='Escape'||k==='KeyP'){if(state==='paused'||state==='help')resume();else stop();return}
 if(state==='grid'&&['KeyW','ArrowUp','Enter'].includes(k)){
   if(k==='Enter'&&document.activeElement.tagName==='BUTTON')return;
   e.preventDefault();start(false);
 }
 if(['lights','race'].includes(state)){
   keys.add(k);if(!touch.matches&&(k==='KeyW'||k==='ArrowUp'))auto=false;
 }
});
addEventListener('keyup',e=>keys.delete(e.code));
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{
   b.setPointerCapture(e.pointerId);taps.set(b.dataset.key,e.pointerId);b.classList.add('active');
   if(b.dataset.key==='KeyW')auto=false;
 };
 b.onpointercancel=b.onpointerup=b.onlostpointercapture=e=>{
   if(taps.get(b.dataset.key)===e.pointerId){taps.delete(b.dataset.key);b.classList.remove('active')}
 };
 b.oncontextmenu=e=>e.preventDefault();
}
addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
addEventListener('resize',()=>{world?.resize();needsFrame=true});
const down=k=>keys.has(k)||taps.has(k);
function frame(now){
 const dt=clamp((now-last)/1000,0,.1);last=now;modeTime+=dt;
 if(state==='lights'){
   lights=clamp(Math.floor((modeTime-.95)/.48),0,5);
   if(modeTime>=4.02){lights=-1;mode('race')}
 }else if(state==='race'){
   const input={gas:auto||down('KeyW')||down('ArrowUp'),brake:down('KeyS')||down('ArrowDown'),boost:down('Space')||down('ShiftLeft'),
     turn:Number(down('KeyD')||down('ArrowRight'))-Number(down('KeyA')||down('ArrowLeft'))};
   if(r.elapsed>1.6)lights=0;
   const n=Math.ceil(dt*120);
   for(let i=0;i<n;i++){
     step(r,input,dt/n);
     if((trial&&r.p.s>=L)||r.p.finish){complete();break}
   }
   if(trial&&state==='race')world.ghost.record(r.p,r.elapsed);
 }
 if(state==='grid'&&now-gridFrame>32||state==='race'||state==='lights'||needsFrame){
   gridFrame=now;needsFrame=false;
   world.render(r,state,dt,modeTime,lights,trial,cam,mouse);
   hud(now);audio.update(r,state,lights,dt);
 }
 requestAnimationFrame(frame);
}
try{
 world=await createView($('scene'));mode('grid');frame(performance.now());
}catch(error){console.error(error);$('status').textContent='Check your connection and WebGL 2 support, then reload.'}
