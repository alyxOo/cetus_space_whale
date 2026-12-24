import { setup } from './sim.mjs';
import { updateGroup, begin, settle } from '/home/claude/game/src/life/groups.js';
import { closeness } from '/home/claude/game/src/life/steering.js';
import { SOCIAL } from '/home/claude/game/src/life/social.js';
import { Vector3 } from 'three';
const dt=1/60;
for (const sp of process.argv[2]?.split(',')??Object.keys(SOCIAL)) {
  const {w,log,ev,scene,player,g}=setup(sp);
  player.position.set(0,1400,0); g.centre.set(120,1340,60); g.goal.copy(g.centre); settle(g);
  for (const mood of Object.keys(SOCIAL[sp].shape)) {
    begin(g,mood,1e9); let minGap=9,meanGap=0,cn=0,turn=0,jerk=0,off=0,spd=0,lowest=1e9,gape=0,minFrame=0; const prev=g.members.map(m=>({p:m.body.position.clone(),v:new Vector3(),f:m.body.forward.clone(),w:0,init:0}));
    const N=60*60; const acc=[]; const wacc=[];
    for(let i=0;i<N;i++){ player.position.copy(g.centre).add({x:0,y:0,z:0}); player.position.y+=150; scene.eye.copy(player.position); scene.follow(dt,player,null); g.restless=50; updateGroup(g,dt,scene);
      g.members.forEach((m,k)=>{const q=prev[k],b=m.body; const v=b.position.clone().sub(q.p).divideScalar(dt); const wv=b.forward.angleTo(q.f)/dt; if(i>600){acc.push(v.distanceTo(q.v)/dt/b.length); wacc.push(Math.abs(wv-q.w)/dt); turn=Math.max(turn,wv); spd=Math.max(spd,v.length()/b.length); off+=0; gape=Math.max(gape,b.gape); lowest=Math.min(lowest,w.altitude(b.position,w.body));} q.v.copy(v);q.p.copy(b.position);q.f.copy(b.forward);q.w=wv;});
      if(i>600&&i%6===0)for(let a=0;a<g.members.length;a++){let near=9;for(let b=0;b<g.members.length;b++)if(a!==b){const c=closeness(g.members[a].body,g.members[b].body);near=Math.min(near,c.gap/g.L);}if(near<9){if(near<minGap){minGap=near;minFrame=i}meanGap+=near;cn++}}
    }
    acc.sort((a,b)=>a-b);wacc.sort((a,b)=>a-b);
    console.log(sp.padEnd(10),mood.padEnd(7),g.shape.padEnd(10),'gap min',minGap.toFixed(3),'mean',(meanGap/cn).toFixed(2),'| turn',turn.toFixed(2),'speed',spd.toFixed(2),'L/s | acc p50',acc[acc.length>>1].toFixed(2),'p99',acc[acc.length*.99|0].toFixed(1),'max',acc.at(-1).toFixed(1),'| low',lowest.toFixed(0),'gape',gape.toFixed(1));
  }
}
