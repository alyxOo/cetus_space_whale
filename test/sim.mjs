import { Vector3, Quaternion } from 'three';
import { createGroup, createScene, updateGroup, hear, arrival, begin, isBound, settle } from '/home/claude/game/src/life/groups.js';
import { createGhost, spinBody, closeness } from '/home/claude/game/src/life/steering.js';
import { SOCIAL } from '/home/claude/game/src/life/social.js';
export function world(R=1200){const body={id:'p',position:new Vector3(0,0,0),radius:R};return{body,altitude:(p,b)=>p.distanceTo(b.position)-b.radius}}
export function setup(species,playerSpecies='humpback',opt={}){
  const w=world(); const log=[]; const ev={answer:(m,g)=>log.push('answer '+scene.time.toFixed(1)),join:g=>log.push('join '+scene.time.toFixed(1)),leave:(m,g)=>log.push('leave '+scene.time.toFixed(1)),chat:(m,g,k)=>log.push('chat:'+k),breathe:()=>log.push('breathe'),sign:(m,g,s)=>{ev.signs[s]=(ev.signs[s]||0)+1},signs:{}};
  const scene=createScene(w,ev); const player=createGhost(playerSpecies); player.position.set(0,1200+90,0); player.speed=42;
  const g=createGroup({species,count:opt.count??SOCIAL[species].cast[1],young:opt.young??(SOCIAL[species].calf?1:0),home:{position:w.body.position,radius:1200,body:w.body},seed:opt.seed??5});
  return{w,log,ev,scene,player,g};
}
