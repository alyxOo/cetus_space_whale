import { setup } from './sim.mjs';
import { updateGroup, begin, settle } from '../src/life/groups.js';
const {scene,player,g}=setup('orca');
const show=(t)=>console.log(t,g.centre.toArray().map(x=>+x.toFixed(2)),g.members[0].body.position.toArray(),g.members[0].place.toArray(),g.members[0].velocity.toArray(),g.gap,g.girth,g.heading.toArray());
show('made');
for(let i=0;i<3;i++){scene.eye.copy(g.centre);scene.follow(1/60,player,null);updateGroup(g,1/60,scene);show(i)}
console.log(g.velocity, g.speed, g.motion, g.cruise, g.dash, scene.carrier, g.members[0].pace);
