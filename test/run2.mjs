import { setup } from './sim.mjs';
import { updateGroup, begin, settle, hear, isBound } from '../src/life/groups.js';
import { closeness, spinBody, createGhost } from '../src/life/steering.js';
import { createCalf } from '../src/life/calf.js';
import { SOCIAL, feeling } from '../src/life/social.js';
import { Vector3 } from 'three';
const dt=1/60, me=process.argv[3]??'humpback';
for (const sp of process.argv[2]?.split(',')??Object.keys(SOCIAL)) {
  const {w,log,ev,scene,player,g}=setup(sp,me);
  const calf=SOCIAL[me].calf?createCalf(player,createGhost(me,{age:'calf'}),{seed:3}):null;
  player.position.set(0,1500,0); g.centre.set(180,1440,160); g.goal.set(300,1440,300); settle(g); calf?.reset();
  const prev=g.members.map(m=>({p:m.body.position.clone().sub(player.position),v:new Vector3(),f:m.body.forward.clone()}));
  let t=0,minGap=9,sum=0,cnt=0,calfGap=9,far=0; const acc=[],turn=[]; let line=[]; let moods=[]; let last='';
  const N=60*150; let mx=0;
  for(let i=0;i<N;i++){ t=i*dt;
    let yaw=.35*Math.sin(t*.23),lift=.2*Math.sin(t*.31); if(t>60&&t<66)yaw=1.28; if(t>70&&t<75)lift=1.2;
    let sp2=42; if(t>80&&t<95)sp2=104; if(t>100&&t<115)sp2=1500; player.speed+= (sp2-player.speed)*.03;
    spinBody(player,yaw*dt,lift*dt,0); player.lean=-yaw*.5; player.swim(dt); player.position.addScaledVector(player.forward,player.speed*dt); if(player.position.length()<1290)player.position.setLength(1290);
    calf?.update(dt,{});
    scene.eye.copy(player.position); scene.follow(dt,player,calf?.animal??null);
    if([3,14,25,120,131].some(s=>Math.abs(t-s)<dt/2)) hear(g,{from:player.position,species:me,kind:'call',at:t+.3});
    updateGroup(g,dt,scene);
    if(g.mood!==last){moods.push(t.toFixed(0)+':'+g.mood);last=g.mood}
    g.members.forEach((m,k)=>{const q=prev[k],b=m.body,p=b.position.clone().sub(player.position),v=p.clone().sub(q.p).divideScalar(dt);
      if(isBound(g)&&g.since>1){const a=v.distanceTo(q.v)/dt/b.length;acc.push(a); turn.push(b.forward.angleTo(q.f)/dt); const c=closeness(player,b).gap/b.length; if(g.mood==='follow'&&g.since>8){minGap=Math.min(minGap,c);sum+=c;cnt++;far=Math.max(far,c); if(calf)calfGap=Math.min(calfGap,closeness(calf.animal,b).gap/b.length);} }
      q.p.copy(p);q.v.copy(v);q.f.copy(b.forward)});
  }
  acc.sort((a,b)=>a-b);turn.sort((a,b)=>a-b);
  console.log(sp.padEnd(10),feeling(sp,me).padEnd(7),moods.join(' '),'|',log.filter(l=>!/chat|breathe/.test(l)).join(', '),'| gap to you min',minGap.toFixed(2),'mean',(sum/cnt).toFixed(2),'max',far.toFixed(1),'calf',calfGap.toFixed(2),'| acc p50',(acc[acc.length>>1]??0).toFixed(1),'p99',(acc[acc.length*.99|0]??0).toFixed(1),'max',(acc.at(-1)??0).toFixed(1),'turn p99',(turn[turn.length*.99|0]??0).toFixed(1),'max',(turn.at(-1)??0).toFixed(1));
}
