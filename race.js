import {track,L} from './track.js';
export const laps=2, finish=L*laps;
export const grid=[
 ['Vega',0xff8900,0x132645,18], ['Ito',0x0839c9,0x00effe,9],
 ['Cruz',0x078766,0xbaff14,22], ['Morel',0xf7f2e5,0xff4433,36],
 ['Keller',0x8c39cb,0xff8bd5,72], ['Silva',0xffc215,0x242430,15],
 ['Novak',0x0a2030,0x07efdc,5], ['You',0xff2613,0xfffbeb,27]
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(x,y,k,dt)=>x+(y-x)*(1-Math.exp(-k*dt));
const mod=x=>((x%L)+L)%L;
export const gap=(a,b)=>mod(a.s-b.s+L/2)-L/2;
const limits=Float32Array.from({length:L},(_,i)=>Math.min(88,Math.sqrt(31/(.0005+Math.abs(track.curve(i))))));
// Work backward from each turn to determine where a driver must brake.
for(let n=2*L-1;n>=0;n--){
 const j=n%L;
 limits[j]=Math.min(limits[j],Math.sqrt(limits[(j+1)%L]**2+43));
}
export const limit=s=>limits[Math.floor(mod(s))];
// Blend the before/after apex curvature to form an outside-inside-out line.
const line=Float32Array.from({length:L},(_,i)=>{
 let value=0;
 for(let n=-34;n<=34;n+=2){
   const at=i+n;
   value+=Math.tanh(100*(track.curve(at)-.55*(track.curve(at-74)+track.curve(at+74))))*(1+Math.cos(n*Math.PI/36));
 }
 return 4.75*value/36;
});
export function lineAt(s){
 const u=mod(s),i=Math.floor(u);
 return line[i]+(line[(i+1)%L]-line[i])*(u-i);
}
export function race(mode='gp',difficulty=1){
 const cars=grid.map(([name,color,accent,number],i)=>({
   name,color,accent,number,id:i,x:i%2?3.1:-3.1,s:-8-i*8,v:0,side:0,steer:0,
   brake:false,boost:false,gas:false,finish:0,contact:0,lane:0,commit:0
 }));
 const p=cars[7];
 return {mode,difficulty,cars:mode==='trial'?[p]:cars,p,elapsed:0,lap:1,lapStart:0,
  splits:[],energy:1,impact:0,notice:'',ttl:0,draft:false,gear:1,rpm:0,shake:0,skid:0,
  nextCut:22,position:mode==='trial'?1:8,ended:false,top:0,passes:0,combo:0,lastPass:-10,
  sector:0,sectorStart:0,sectors:[],boostLock:false,bump:0,boostTime:0,turnAge:0,
  passed:new Set(),rear:false,guide:true,sensitivity:1,throttle:0,pressure:0,lineScore:0,clean:0};
}
export const standings=r=>r.cars.slice().sort((a,b)=>{
 if(a.finish||b.finish)return (a.finish||Infinity)-(b.finish||Infinity);
 return b.s-a.s;
});
const gears=[0,84,119,155,192,231,265,298,349];
export function message(r,text,time=1.2){r.notice=text;r.ttl=time}
function rival(r,c,dt){
 const i=c.id,level=r.difficulty;
 if(r.elapsed<.12+i*.029)return;
 const start=clamp((c.s-8)/140,0,1);
 const offset=Math.sin(.008*c.s+2*i)*1.16+.7*Math.cos(.021*c.s+i);
 const natural=.75*lineAt(c.s+24)+offset;
 let goal=(1-start)*(i%2?3.1:-3.1)+start*natural;
 const pace=[.873,.964,1.027][level]-i*.011+.009*Math.cos(i*4+c.s*.017);
 let target=limit(c.s+6)*pace;
 const lead=c.s-r.p.s;
 if(!level&&lead>95)target*=.95;
 let nearest=50,front=null,min=-5.85,max=5.85;
 for(const other of r.cars){
   if(other===c||other.finish)continue;
   const d=gap(other,c),dx=other.x-c.x;
   if(d>0&&d<nearest&&Math.abs(dx)<2.7){front=other;nearest=d}
   // Leave room for cars already alongside, even when exiting a corner.
   if(d> -7&&d<6.6){
     if(dx>0)max=Math.min(max,other.x-2.46);
     else min=Math.max(min,other.x+2.46);
   }
 }
 c.commit-=dt;
 if(front&&nearest<34&&c.commit<=0&&c.v>front.v-1){
   const preferred=front.x>0?-1:1;
   for(const side of [preferred,-preferred]){
     const lane=front.x+side*3.25;
     if(Math.abs(lane)>5.8)continue;
     const safe=r.cars.every(o=>o===c||Math.abs(o.x-lane)>2.5||gap(o,c)>23||gap(o,c)<-9);
     if(safe){c.lane=lane;c.commit=1.15+i*.055;break}
   }
 }
 if(c.commit>0)goal=c.lane;
 if(front&&nearest<12&&Math.abs(front.x-c.x)<2.12){
   target=Math.min(target,Math.max(1,front.v+(nearest-9)*2.5));
 }
 c.boost=!c.finish&&target>73&&c.v>40&&(c.commit>0||(lead<0&&lead>-26));
 if(c.finish)target=36;
 c.brake=c.v>target+1;c.gas=c.v<target;
 c.v=clamp(target,Math.max(0,c.v-31*dt),c.v+dt*(14.2+level*.73-i*.31-.092*c.v+(c.boost?3:0)));
 const lane=clamp(min>max?c.x:clamp(goal,min,max),-6,6);
 const lateral=clamp((lane-c.x)*2.6,-6,6);
 c.side=approach(c.side,lateral,8,dt);
 c.steer=clamp(c.side/10,-1,1);
}
function driver(r,u,dt){
 const p=r.p,v=p.v,edge=Math.abs(p.x),off=edge>7.18;
 const turn=clamp(u.turn||0,-1,1);
 const curve=track.curve(p.s+2);
 const corner=v*v*curve,load=Math.abs(corner),sign=Math.sign(corner);
 const grip=off?.73:1;
 r.shake=off?Math.min(1,v/40):edge>6.5?.34:0;
 r.draft=r.cars.some(c=>c!==p&&!c.finish&&gap(c,p)>5&&gap(c,p)<40&&Math.abs(c.x-p.x)<2.25&&v>32);
 // A keystroke begins with a precise correction, then builds to a sustained turn.
 // Release and reversal are faster than initial steering lock.
 const reversing=turn*p.steer<0;
 r.turnAge=turn===0||reversing?0:r.turnAge+dt;
 const ramp=u.analog?1:.66+.34*clamp((r.turnAge-.075)/.24,0,1);
 const lock=clamp(turn*ramp*r.sensitivity,-1,1);
 p.steer=approach(p.steer,lock,!turn?31:reversing?29:18,dt);
 const response=clamp(v*.53,0,12.8-4.3*clamp((v-24)/70,0,1));
 const understeer=Math.max(0,load-34*grip);
 // The chassis rotates with the car's path. Tyre load pushes it toward the
 // outside. Trail braking restores grip and gives a tighter entry.
 const brake=clamp(+u.brake||0,0,1);
 r.pressure=approach(r.pressure,brake,brake?18:25,dt);
 const slip=clamp(understeer/40,0,1)*(1-.29*r.pressure);
 const outside=clamp(corner*.069+sign*understeer*.14,-16,16);
 const desired=clamp(response*p.steer*grip*(1-.27*slip)-outside*(1-.26*r.pressure),-v*.54,v*.54);
 const snap=(!turn||p.side*desired<0)?24:17;
 const rate=grip*snap*(1-.44*slip);
 const prev=p.side;
 p.side=approach(p.side,desired,rate,dt);
 if(v<.1)p.side=0;
 r.bump=approach(r.bump,clamp((p.side-prev)/Math.max(dt,1e-5)/120,-1,1),16,dt);
 r.skid=clamp(slip+.16*Math.abs(r.bump)+.25*r.shake,0,1);
 const throttle=brake>.025?0:clamp(+u.gas||0,0,1);
 r.throttle=approach(r.throttle,throttle,throttle?16:29,dt);
 p.gas=throttle>0;p.brake=brake>.055;
 if(r.energy<.003)r.boostLock=true;
 if(r.energy>.125)r.boostLock=false;
 p.boost=!!(p.gas&&u.boost&&!r.boostLock&&v>8&&!off);
 r.boostTime+=p.boost?dt:0;
 const regen=p.brake&&v>5?.18*r.pressure:!p.gas?.039:r.draft?.03:.005;
 r.energy=clamp(r.energy+dt*(p.boost?-.157:regen),0,1);
 const nearLine=Math.abs(p.x-lineAt(p.s))<1.95&&load>14&&!off;
 r.lineScore=approach(r.lineScore,nearLine?1:0,5,dt);
 r.scrub=clamp((r.scrub||0)+dt*(Math.max(0,load-36-2*r.lineScore)*.152-.7),0,1);
 const resistance=1.05*Math.max(0,load-35)+19*r.scrub+1.1+v*v*(r.draft?.00043:.00071)
  +(off?.18*v:0)+Math.abs(p.side)*.074+Math.max(0,v-91)*1.8*(p.boost?0:1);
 const drive=r.throttle*Math.max(4,16.8-.114*v);
 p.v=clamp(v+dt*(drive+(p.boost?8:0)+(r.draft?2:0)-resistance-r.pressure*(29+v*.1)),0,96);
 const k=p.v*3.6;
 if(k>gears[r.gear]&&r.gear<8)r.gear++;
 if(k<gears[r.gear-1]-9&&r.gear>1)r.gear--;
 r.rpm=clamp(k/gears[r.gear],p.gas?.48:.19,1);
}
function raceControl(r,old,dt){
 const p=r.p;
 const target=(r.lap-1)*L+[1040,2120,L][r.sector];
 if(p.s>=target){
   const crossing=r.elapsed-dt*clamp((p.s-target)/(p.s-old||1),0,1);
   const time=crossing-r.sectorStart;
   const previous=r.sectors[r.sectors.length-3];
   r.sectors.push(time);r.sectorStart=crossing;
   if(r.sector<2){
     const split=previous?'  '+(time>previous?'+':'')+(time-previous).toFixed(2):'  '+time.toFixed(2)+'s';
     message(r,'Sector '+(r.sector+1)+split,1.8);r.sector++;
   }else{
     r.splits.push(crossing-r.lapStart);r.lapStart=crossing;r.sector=0;
     if(!p.finish){r.lap++;if(r.mode==='gp')message(r,'Final lap',2)}
   }
 }
 const order=standings(r),rank=order.indexOf(p)+1;
 if(rank<r.position&&r.elapsed>1&&!p.finish){
   // Each opponent can award energy once per lap, even in a close duel.
   let fresh=0;
   for(const c of order.slice(rank,r.position)){
     const key=r.lap*10+c.id;
     if(!r.passed.has(key)){r.passed.add(key);fresh++}
   }
   if(fresh&&!p.contact&&r.clean>.75){
     r.passes+=fresh;
     r.combo=r.elapsed-r.lastPass<3.6?r.combo+fresh:fresh;r.lastPass=r.elapsed;
     const bonus=Math.min(.065*r.combo,1-r.energy);
     r.energy+=bonus;
     message(r,(r.combo>1?'Pass ×'+r.combo:'Clean pass')+(bonus>.01?'   +'+Math.round(bonus*100)+'% ERS':''),1.15);
   }
 }
 r.position=rank;
 if(r.mode==='ko'&&r.elapsed>=r.nextCut){
   const out=order[order.length-1];
   if(out===p||order.length===2){
     r.ended=true;r.position=out===p?order.length:1;
   }else{
     r.cars.splice(r.cars.indexOf(out),1);r.nextCut+=14;
     message(r,out.name+' out  ·  '+r.cars.length+' left',1.6);
   }
 }
 if(p.finish)r.ended=true;
}
export function step(r,u,dt){
 const p=r.p;
 if(r.ended||p.finish)return;
 const oldPlayer=p.s;
 r.elapsed+=dt;r.ttl-=dt;r.clean+=dt;r.impact=Math.max(0,r.impact-dt*3.3);
 driver(r,u,dt);
 r.top=Math.max(r.top,p.v);
 for(const c of r.cars){
   if(c!==p)rival(r,c,dt);
   c.contact=Math.max(0,c.contact-dt);
   c.x+=c.side*dt;
   if(Math.abs(c.x)>8.52){
     const sign=Math.sign(c.x);c.x=8.49*sign;
     if(c===p&&!p.contact){
       r.impact=Math.min(1,.38+Math.abs(c.side)*.07);p.contact=.62;
       p.v*=clamp(.91-.026*Math.abs(c.side),.58,.91);
     }
     c.v*=Math.exp(-dt*1.1);c.side=-sign*Math.min(5,c.v*.3);
   }
   const old=c.s;
   c.s+=Math.sqrt(Math.max(0,c.v*c.v-c.side*c.side))*dt/clamp(1-track.curve(c.s)*c.x,.86,1.14);
   const end=r.mode==='gp'?finish:r.mode==='trial'?L:Infinity;
   if(old<end&&c.s>=end)c.finish=r.elapsed-dt*(c.s-end)/(c.s-old);
 }
 for(let i=0;i<r.cars.length;i++){
   for(let j=i+1;j<r.cars.length;j++){
     const a=r.cars[i],b=r.cars[j];
     if(a.finish||b.finish)continue;
     const d=gap(a,b),dx=a.x-b.x;
     if(Math.abs(d)>=5.22||Math.abs(dx)>=1.98)continue;
     const front=d>0?a:b,back=d>0?b:a;
     const closing=back.v-front.v;
     if(Math.abs(d)>3.55&&Math.abs(dx)<1.72){
       back.s-=5.225-Math.abs(d);
       back.v=Math.min(back.v,Math.max(0,front.v-.5));
       if(front===p&&closing>0)p.v+=Math.min(2,closing*.12);
     }else{
       const shift=(1.99-Math.abs(dx))*.5*Math.sign(dx||1);
       a.x=clamp(a.x+shift,-8.52,8.52);b.x=clamp(b.x-shift,-8.52,8.52);
       a.side=clamp(a.side+Math.sign(shift)*.72,-10,10);
       b.side=clamp(b.side-Math.sign(shift)*.72,-10,10);
     }
     if((a===p||b===p)&&!p.contact){
       r.impact=Math.min(.87,.36+Math.abs(closing)*.02);p.contact=.5;
     }
   }
 }
 if(p.contact)r.clean=0;
 raceControl(r,oldPlayer,dt);
}
