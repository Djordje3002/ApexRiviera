import assert from 'node:assert/strict';
import {race,step,limit,lineAt} from './race.js?v=4';
import {L} from './track.js';

const dt=1/120;
function run(mode,level,drive){
 const r=race(mode,level);
 let next=22,count=r.cars.length;
 for(let i=0;i<24000&&!r.ended;i++){
   const a=r.p;
   const opp=r.cars.find(c=>c!==a&&c.s>a.s&&c.s-a.s<26&&Math.abs(c.x-a.x)<2.6&&c.v<a.v);
   const goal=opp?opp.x+(opp.x>0?-3.6:3.6):lineAt(a.s+18);
   const turn=(goal-a.x)*.49;
   step(r,drive?{turn,analog:true,brake:a.v>limit(a.s+7)*1.025,gas:true,boost:limit(a.s+65)>78}:{},dt);
   assert.ok(r.energy>=0&&r.energy<=1);
   for(const c of r.cars)assert.ok(Math.abs(c.x)<=8.52&&Number.isFinite(c.s+c.v));
   if(count!==r.cars.length){
     assert.equal(mode,'ko');assert.equal(--count,r.cars.length);
     assert.ok(Math.abs(r.elapsed-next)<=dt);next+=14;
   }
 }
 assert.ok(r.ended);
 const time=r.elapsed;
 step(r,{gas:true},dt);assert.equal(time,r.elapsed);
 if(mode==='ko'){
   assert.ok(Math.abs(time-next)<=dt);
   assert.equal(r.position,drive?1:8);
 }else{
   assert.equal(r.sectors.length,mode==='gp'?6:3);
   assert.equal(r.splits.length,mode==='gp'?2:1);
   for(const times of [r.splits,r.sectors])assert.ok(Math.abs(times.reduce((a,b)=>a+b,0)-r.p.finish)<1e-6);
   if(mode==='trial')assert.equal(r.cars.length,1);
   else assert.ok(r.passes>0&&r.passes<=14);
 }
 console.log(mode,level,'P'+r.position,time.toFixed(2)+'s',r.passes,'clean passes');
 return r;
}
for(const level of [0,1,2])run('gp',level,true);
run('trial',1,true);
run('ko',0,true);
run('ko',2,false);

assert.equal(lineAt(-1),lineAt(L-1));
assert.equal(limit(0),limit(L));
const r=race('trial');
Object.assign(r.p,{v:62,x:0});
for(let i=0;i<30;i++)step(r,{gas:true,turn:1},dt);
const release=r.p.x;
for(let i=0;i<90;i++)step(r,{gas:true},dt);
assert.ok(release>.7&&release<1.3);
assert.ok(Math.abs(r.p.x-release)<.65);
console.log('Travel after release', (r.p.x-release).toFixed(2)+'m');
for(let i=0;i<120;i++)step(r,{gas:true,boost:true},dt);
const energy=r.energy,speed=r.p.v;
for(let i=0;i<60;i++)step(r,{gas:true,brake:true,boost:true},dt);
assert.ok(energy<.9&&r.energy>energy&&r.p.v<speed-10&&!r.p.boost);

// Track-relative acceleration limits keep unopposed cars from darting
// sideways. Park a player in the racing line and both adjacent lanes.
for(const x of [-3,0,3])for(const s of [132,231,461,841,1050,2050]){
 const test=race('gp',2);
 Object.assign(test.p,{s,x});
 let peak=0;
 const rivals=test.cars.slice(0,-1);
 for(let i=0;i<55/dt;i++){
   const before=rivals.map(c=>c.side);
   step(test,{},dt);
   for(const c of rivals)peak=Math.max(peak,Math.abs(c.side-before[c.id])/dt);
   assert.equal(test.p.contact,0,'Stopped player hit at '+s+' / '+x);
   if(rivals.every(c=>c.s>s+30))break;
 }
 assert.ok(rivals.every(c=>c.s>s+30),'Traffic stalled at '+s+' / '+x);
 assert.ok(peak<20,'Lateral acceleration spike at '+s+' / '+x);
}
console.log('Cleared 18 stopped-car scenarios');

// A shallow scrape should remove much less speed than a hard impact.
function scrape(side){
 const t=race('trial');
 Object.assign(t.p,{s:0,x:8.519,v:65,side});
 step(t,{gas:true},dt);
 assert.ok(t.p.side<=0&&t.p.contact>0);
 return t.p.v;
}
assert.ok(scrape(1)>scrape(10)+2);
// A rear impact transfers momentum without launching the car ahead.
const hit=race();
const lead=hit.cars[0];
hit.cars=[lead,hit.p];
Object.assign(lead,{s:10,x:0,v:20});
Object.assign(hit.p,{s:4.8,x:0,v:60});
step(hit,{gas:true},dt);
assert.ok(hit.p.contact>0&&hit.p.v<lead.v&&lead.v>20&&lead.v<28);
assert.ok(lead.s-hit.p.s>=5.11);
