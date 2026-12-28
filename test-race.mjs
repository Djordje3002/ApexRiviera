import assert from 'node:assert/strict';
import {race,step,limit,lineAt} from './race.js';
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
