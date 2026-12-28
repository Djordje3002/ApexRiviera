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
export function race(){
 const cars=grid.map(([name,color,accent,number],i)=>({
   name,color,accent,number,id:i,x:i%2?3.1:-3.1,s:-8-i*8,v:0,side:0,steer:0,
   brake:false,boost:false,gas:false,finish:0,contact:0
 }));
 return {cars,p:cars[7],elapsed:0,lap:1,lapStart:0,splits:[],energy:1,impact:0,
   notice:'',ttl:0,draft:false,gear:1,rpm:0,shake:0,skid:0};
}
export const standings=r=>r.cars.slice().sort((a,b)=>{
 if(a.finish||b.finish)return (a.finish||Infinity)-(b.finish||Infinity);
 return b.s-a.s;
});
const gears=[0,84,119,155,192,231,265,298,349];
export function message(r,text,time=1.2){r.notice=text;r.ttl=time}
function rival(r,c,dt){
 const i=c.id;
 if(r.elapsed<.14+i*.038)return;
 const line=clamp(track.curve(c.s+22)*219,-3.6,3.6);
 let goal=line+1.55*Math.sin(.009*c.s+2*i)+.72*Math.cos(.017*c.s+i);
 const start=clamp((c.s-12)/128,0,1);
 goal=(1-start)*(i%2?3.1:-3.1)+start*goal;
 const pace=.925-i*.013+.012*Math.sin(i+c.s*.018);
 let target=limit(c.s+9)*pace;
 if(c.s-r.p.s>145)target*=.90;
 if(c.finish)target=30;
 for(const other of r.cars){
   if(other===c||other.finish)continue;
   const d=gap(other,c),dx=other.x-c.x;
   if(d>0&&d<26&&Math.abs(dx)<2.65){
     const pass=other.x>1.8?-1:other.x< -1.8?1:dx>0?-1:1;
     goal=other.x+pass*3.25;
     if(d<10&&Math.abs(dx)<2.2)target=Math.min(target,Math.max(6,other.v-1));
   }else if(d<=0&&d> -6&&Math.abs(dx)<2.35)goal=other.x+(dx>0?-2.7:2.7);
 }
 c.brake=c.v>target+1;c.gas=c.v<target;
 c.v=clamp(target,c.v-27*dt,c.v+dt*(13.9-i*.36-.089*c.v));
 const lateral=clamp((clamp(goal,-5.6,5.6)-c.x)*1.9,-6,6);
 c.side=approach(c.side,lateral,6,dt);
 c.steer=clamp(c.side/9+track.curve(c.s)*26,-1,1);
}
function driver(r,u,dt){
 const p=r.p,v=p.v;
 const curve=track.curve(p.s+4);
 const corner=v*v*curve;
 const edge=Math.abs(p.x);
 const off=edge>7.05;
 r.skid=clamp((Math.abs(corner)-28)/30,0,1);
 r.shake=off?Math.min(1,v/40):edge>6.5?.34:0;
 r.draft=r.cars.some(c=>c!==p&&!c.finish&&gap(c,p)>5&&gap(c,p)<34&&Math.abs(c.x-p.x)<2.2&&v>33);
 p.gas=u.gas&&!u.brake;p.brake=u.brake;
 p.boost=!!(p.gas&&u.boost&&r.energy>(p.boost?.002:.12)&&v>8&&!off);
 r.energy=clamp(r.energy+dt*(p.boost?-.144:p.brake&&v>5?.136:!p.gas?.034:.006),0,1);
 const accel=p.gas?Math.max(4,17.2-.118*v):0;
 r.scrub=clamp((r.scrub||0)+dt*(Math.max(0,Math.abs(corner)-36)*.19-.49),0,1);
 const drag=1.2*Math.max(0,Math.abs(corner)-35)+21*r.scrub+1.1+v*v*(r.draft?.00045:.0007)+(off?.135*v:0);
 p.v=clamp(v+dt*(accel+(p.boost?8:0)+(r.draft?1.6:0)-drag-(p.brake?30+v*.085:0)),0,p.boost?96:91);
 p.steer=approach(p.steer,u.turn,u.turn?8.1:12,dt);
 // Assisted steering follows the tangent but excessive speed pushes the car wide.
 const push=-corner*.060-Math.sign(corner)*Math.max(0,Math.abs(corner)-33)*.141;
 const lateral=clamp(v*.41,0,12.5)*p.steer*(1-r.skid*.25)+clamp(push,-19,19);
 p.side=approach(p.side,lateral,off?5:8.5,dt);
 const k=p.v*3.6;
 if(k>gears[r.gear]&&r.gear<8)r.gear++;
 if(k<gears[r.gear-1]-9&&r.gear>1)r.gear--;
 r.rpm=clamp(k/gears[r.gear],p.gas?.48:.19,1);
}
export function step(r,u,dt){
 const p=r.p;
 if(p.finish)return;
 r.elapsed+=dt;r.ttl-=dt;r.impact=Math.max(0,r.impact-dt*3.3);
 const lapWas=r.lap;
 driver(r,u,dt);
 for(const c of r.cars){
   if(c!==p)rival(r,c,dt);
   c.contact=Math.max(0,c.contact-dt);
   c.x+=c.side*dt;
   if(Math.abs(c.x)>8.52){
     const sign=Math.sign(c.x);c.x=8.5*sign;
     if(c===p&&!p.contact){
       r.impact=1;p.contact=.72;p.v*=.63;
     }
     c.v*=Math.exp(-dt*1.35);c.side=-sign*Math.min(7,c.v*.31);
   }
   const old=c.s;
   c.s+=c.v*dt/clamp(1-track.curve(c.s)*c.x,.86,1.14);
   if(old<finish&&c.s>=finish)c.finish=r.elapsed-dt*(c.s-finish)/(c.s-old);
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
       back.v=Math.min(back.v,front.v*.975);
       if(front===p&&closing>0)p.v+=Math.min(2,closing*.12);
     }else{
       const shift=(1.99-Math.abs(dx))*.5*Math.sign(dx||1);
       a.x=clamp(a.x+shift,-8.52,8.52);b.x=clamp(b.x-shift,-8.52,8.52);
       a.side+=Math.sign(shift)*.8;b.side-=Math.sign(shift)*.8;
     }
     if((a===p||b===p)&&!p.contact){
       r.impact=Math.min(.87,.36+Math.abs(closing)*.02);p.contact=.5;
     }
   }
 }
 if(p.s>=lapWas*L){
   const time=(p.finish||r.elapsed)-r.lapStart;
   r.splits.push(time);r.lapStart=r.elapsed;
   if(!p.finish){r.lap++;message(r,'Final lap',2)}
 }
}
