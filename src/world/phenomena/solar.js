// What belongs to our own solar system: the wind of the Sun and its edge, the asteroid belt, Io's ring of plasma, Saturn's hexagon.
import * as THREE from 'three';
import { abs, atan2, cos, floor, hypot, lerp, log, max, min, PI, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import { GLOW, instanced, VEIL } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { addPart, createGrains, createGroup, createStars, createStream, createTube, disposeGroup } from './kit.js';
import { createStone, STONE, TURN } from './stones.js';

const findBody = (world, id) => world.bodies.find((b) => b.id === id);

/* streams of the solar wind, wound up by the turning Sun */
export function solarWind({ scale }, { random, world }) {
  const { sun } = world;
  const group = createGroup(sun.position, scale);
  const STREAMS = 4;
  const START = (sun.radius / scale) * 1.15;
  const END = 46000;
  const WIND = 1.15; // how strongly the spiral is wound
  const SPIN = 0.0022;
  const FLOW = 480;
  const spiral = `float bearing(float r,float k){return k*${(TAU / STREAMS).toFixed(5)}-${WIND.toFixed(3)}*log(r/${START.toFixed(1)})+uT*${SPIN};}
    float lift(float r,float k){return sin(k*2.4+r*.00016)*r*.075;}float girth(float r){return 420.+r*.045;}`;
  createStream(byTier(1800, 3800, 6400), random, {
    parent: group,
    speed: FLOW / (END - START),
    small: 4.4,
    share: 0,
    path: `${spiral}vec3 path(float t,float a,float s){float r=mix(${START.toFixed(1)},${END.toFixed(1)},t),k=floor(fract(a*7.31)*${STREAMS.toFixed(1)}),b=bearing(r,k),g=girth(r)*s;
      return vec3(cos(b)*r-sin(b)*cos(a)*g,lift(r,k)+sin(a)*g,sin(b)*r+cos(b)*cos(a)*g);}`,
    colour:
      'vec4 tone(float t,float s){return vec4(mix(vec3(1.,.62,.24),mix(vec3(1.,.16,.42),vec3(.28,.30,1.),smoothstep(.3,.9,t)),smoothstep(0.,.35,t)),(1.-.6*s)*smoothstep(0.,.04,t)*(1.-smoothstep(.8,1.,t)));}',
  });
  // from far away: soft arms, wound up like the water of a lawn sprinkler
  createTube({
    parent: group,
    number: STREAMS,
    whole: END - START,
    long: 34000,
    flow: FLOW,
    path: `${spiral}float far(float t){return mix(${START.toFixed(1)},${END.toFixed(1)},t);}float wide(float t){return girth(far(t));}
      vec3 middle(float t){float r=far(t),b=bearing(r,stream);return vec3(cos(b)*r,lift(r,stream),sin(b)*r);}`,
    colour:
      'vec4 tone(float t){return vec4(mix(vec3(1.,.55,.20),mix(vec3(1.,.14,.40),vec3(.26,.28,1.),smoothstep(.3,.9,t)),smoothstep(0.,.35,t)),.22*smoothstep(0.,.08,t)*pow(max(1.-t,1e-4),1.2));}',
  });
  const drift = v3();
  createGrains(byTier(200, 380, 620), random, {
    parent: group,
    box: 900,
    size: 0.7,
    drawn: 60,
    drift,
    inside: `${spiral}float inside(vec3 p){float r=length(p.xz),b=atan(p.z,p.x),best=1e9;for(float k=0.;k<${STREAMS.toFixed(1)};k++){float d=mod(b-bearing(r,k)+3.14159,6.28318)-3.14159;best=min(best,length(vec2(d*r,p.y-lift(r,k))));}
      return (1.-smoothstep(.4,1.1,best/girth(r)))*smoothstep(${START.toFixed(1)},${(START * 1.2).toFixed(1)},r);}`,
    colour: 'vec3 grain(float h){return h<.5?vec3(1.,.5,.2):h<.8?vec3(1.,.2,.45):vec3(.5,.6,1.);}',
  });
  const position = v3();
  /** the stream next to p */
  const spot = (p) => {
    const r = min(END, max(START, hypot(p.x, p.z)));
    const b = atan2(p.z, p.x);
    const turn = -WIND * log(r / START) + shared.uT.value * SPIN;
    const k = Math.round(((b - turn) / TAU) * STREAMS);
    const at = (k * TAU) / STREAMS + turn;
    const number = ((k % STREAMS) + STREAMS) % STREAMS;
    const y = sin(number * 2.4 + r * 0.00016) * r * 0.075;
    const off = b - at - TAU * floor((b - at + PI) / TAU);
    return { r, at, y, distance: hypot(off * r, p.y - y), wide: 420 + r * 0.045 };
  };
  return {
    group,
    position,
    update(dt, eye) {
      const { r, at, y } = spot(eye);
      group.localToWorld(position.set(cos(at) * r, y, sin(at) * r));
      drift
        .copy(eye)
        .setY(0)
        .normalize()
        .multiplyScalar(FLOW * 0.5);
    },
    current(p, out) {
      const s = spot(p);
      return out
        .copy(p)
        .normalize()
        .multiplyScalar(210 * (1 - smoothstep(0.4, 1.1, s.distance / s.wide)));
    },
    dispose: () => disposeGroup(group),
  };
}

/* the skin of the bubble that the solar wind blows around everything */
export function heliopause({ scale }, { world }) {
  const RADIUS = 58500;
  const group = createGroup(world.sun.position, scale);
  addPart(
    new THREE.SphereGeometry(RADIUS, 128, 80),
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: 'varying vec3 vP,vE;void main(){vP=position;vE=position-uEye;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // it shows only near you, like a soap film that catches the light where you touch it. Close by it has finer lines
      fs: `varying vec3 vP,vE;void main(){float l=length(vE),k=exp(-l/4200.),g=1.-abs(dot(normalize(vP),vE/l)),near=1.-smoothstep(200.,1500.,l);vec3 q=vP*.000105;float a=VOL(q+uT*.0016).r,b=VOL(q*2.9+a*.8-uT*.0022).r,film=a*2.2+b*1.1+g*.9,line=pow(clamp(1.-abs(b-.5)*9.,0.,1.),3.);
        line+=near*.8*pow(clamp(1.-abs(VOL(q*13.+a*.8+uT*.006).g-.5)*6.,0.,1.),4.);
        vec3 c=.5+.5*cos(6.2832*(film+vec3(.0,.33,.62)));c=mix(vec3(.10,.55,1.),vec3(1.,.12,.55),c.r)*(.35+.9*c.g);gl_FragColor=vec4(c*(.035+.16*line+.30*g*g*b),k*smoothstep(6.,130.,l));}`,
    },
    5,
    group,
  );
  const position = group.localToWorld(v3(0, 0, -RADIUS));
  return {
    group,
    position,
    update(dt, eye) {
      const d = eye.length();
      if (d > 1) group.localToWorld(position.copy(eye).multiplyScalar(RADIUS / d));
      group.visible = d > RADIUS - 16000;
    },
    /** the wind from between the stars holds against you, softly */
    current(p, out) {
      const d = p.length();
      return out.copy(p).multiplyScalar((-34 * (1 - smoothstep(0, 1500, abs(d - RADIUS)))) / max(d, 1));
    },
    room: (p) => 700 + abs(p.length() - RADIUS),
    dispose: () => disposeGroup(group),
  };
}

/* rocks between Mars and Jupiter. Only those near the eye are drawn as stones, the rest is a band of faint points */
export function belt({ from, to, scale }, { random, world }) {
  const { sun } = world;
  const group = createGroup(sun.position, scale);
  const orbit = (id) => {
    const { x, z } = v3().subVectors(findBody(world, id).position, sun.position);
    return hypot(x, z) / scale;
  };
  const MIDDLE = (orbit(from) + orbit(to)) / 2;
  const WIDE = 1400;
  const HIGH = 900;
  const inside = `float inside(vec3 p){float r=length(p.xz)-${MIDDLE.toFixed(1)};return (1.-smoothstep(.55,1.,abs(r)/${WIDE.toFixed(1)}))*(1.-smoothstep(.35,1.,abs(p.y)/${HIGH.toFixed(1)}));}`;

  // The stones are as large as they are for you, so they are counted in units of the world. They fill boxes that move with the eye, wrapped, so they stay
  // where they are. Many pebbles, some rocks, and boulders in a wider box, each cut as finely as they need it
  const player = v3(0, 1e9, 0);
  const SORTS = [
    { count: byTier(90, 160, 240), detail: byTier(2, 3, 3), size: [3, 15], box: 1900 },
    { count: byTier(90, 160, 240), detail: byTier(2, 3, 3), size: [3, 15], box: 1900 },
    { count: byTier(24, 44, 70), detail: byTier(5, 8, 9), size: [14, 75], box: 2700 },
    { count: byTier(26, 46, 76), detail: byTier(7, 10, 11), size: [40, 270], box: 8400 },
  ];
  for (const [shape, { count, detail, size, box }] of SORTS.entries()) {
    const stone = createStone(detail, shape * 3 + 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(stone.index);
    geometry.setAttribute('position', stone.attributes.position);
    geometry.setAttribute('normal', stone.attributes.normal);
    const seeds = [];
    const turns = [];
    for (let i = 0; i < count; i++) {
      const radius = lerp(...size, random() ** 3);
      seeds.push(random(), random(), random(), radius);
      turns.push(random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.03, 0.3) / (1 + radius / 60));
    }
    geometry.setAttribute('aSeed', instanced(seeds, 4));
    geometry.setAttribute('aTurn', instanced(turns, 4));
    geometry.instanceCount = count;
    const shift = v3();
    const swimmer = v3(); // you, seen from the eye
    const stones = addPart(
      geometry,
      {
        defines: { ICE: 0 },
        uniforms: { uShift: { value: shift }, uSwimmer: { value: swimmer } },
        before(eye) {
          shift.copy(eye).multiplyScalar(-scale);
          for (const axis of ['x', 'y', 'z']) shift[axis] -= floor(shift[axis] / box) * box;
          swimmer.subVectors(player, eye).multiplyScalar(scale);
        },
        vs: `attribute vec4 aSeed,aTurn;uniform vec3 uShift,uSwimmer;centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;${TURN}${inside}
          void main(){const float B=${box.toFixed(1)};vec3 o=mod(aSeed.xyz*B+uShift,B)-B*.5;float d=length(o),size=aSeed.w,k=step(fract(aSeed.x*91.7),inside(uEye+o/UNIT))*(1.-smoothstep(.36*B,.49*B,d));
            // they make way for whoever swims through
            vec3 w=o-uSwimmer;float l=max(length(w),.01),need=size*1.35+15.;o+=w/l*max(0.,need-l)*smoothstep(0.,1.,k);
            vR=turn(normalize(aTurn.xyz+.01),uT*aTurn.w+aTurn.x*9.);vP=position*(1.+size*.05);vN=vR*normal;vC=aTurn.xyz;o+=vR*position*size*k;vW=cameraPosition+o;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*o,1.);}`,
        fs: STONE,
      },
      0,
      group,
    );
    stones.userData.onlyNear = true;
  }
  createGrains(byTier(160, 300, 480), random, {
    parent: group,
    box: 760,
    size: 0.5,
    inside,
    colour: 'vec3 grain(float h){return mix(vec3(1.,.72,.5),vec3(.6,.7,1.),h)*.7;}',
  });
  const count = byTier(2600, 5200, 9000);
  const places = [];
  const looks = [];
  for (let i = 0; i < count; i++) {
    const t = random() * TAU;
    const r = MIDDLE + (random() + random() + random() - 1.5) * 0.62 * WIDE;
    places.push(cos(t) * r, (random() + random() - 1) * HIGH * 0.8, sin(t) * r);
    const light = random.span(0.3, 1.1);
    looks.push(light, light * 0.74, light * 0.62, random.span(7, 26));
  }
  createStars(places, looks, { parent: group, near: 1500, largest: 0.006 });
  const position = group.localToWorld(v3(MIDDLE, 0, 0));
  return {
    group,
    position,
    update(dt, eye, you) {
      const r = hypot(eye.x, eye.z);
      if (r > 1) group.localToWorld(position.set(eye.x, 0, eye.z).multiplyScalar(MIDDLE / r));
      player.copy(you?.position ?? eye);
    },
    room: (p) => 360 + max(0, abs(hypot(p.x, p.z) - MIDDLE) - WIDE * 0.7, abs(p.y) - HIGH * 0.7),
    dispose: () => disposeGroup(group),
  };
}

/* Io's volcanoes feed a glowing ring that runs around Jupiter together with it */
export function ioTorus({ near, moon, scale }, { random, world }) {
  const planet = findBody(world, near);
  const io = v3().subVectors(findBody(world, moon).position, planet.position);
  const axis = (planet.axis ?? planet.ring?.axis ?? v3(0, 1, 0)).clone().normalize();
  // the ring lies in the plane that holds Io and is as close to the equator as can be
  axis.addScaledVector(io, -axis.dot(io) / io.lengthSq()).normalize();
  const RADIUS = io.length() / scale;
  const TUBE = RADIUS * 0.115;
  const group = createGroup(planet.position, scale);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const FLOW = 150; // units a second
  const whole = RADIUS * TAU;
  createTube({
    parent: group,
    whole,
    long: whole / 4,
    flow: -FLOW,
    path: `vec3 middle(float t){return vec3(cos(t*6.283185),0.,sin(t*6.283185))*${RADIUS.toFixed(1)};}float wide(float t){return ${(TUBE * 1.25).toFixed(1)};}`,
    colour: 'vec4 tone(float t){return vec4(mix(vec3(1.,.36,.12),vec3(1.,.12,.36),.5+.5*sin(t*18.85+uT*.05)),.42);}',
  });
  const drift = v3();
  createGrains(byTier(200, 380, 600), random, {
    parent: group,
    box: 640,
    size: 0.9,
    drawn: 22,
    drift,
    inside: `float inside(vec3 p){return 1.-smoothstep(.35,1.,length(vec2(length(p.xz)-${RADIUS.toFixed(1)},p.y))/${TUBE.toFixed(1)});}`,
    colour: 'vec3 grain(float h){return h<.6?vec3(1.,.66,.2):vec3(1.,.2,.5);}',
  });
  const position = planet.position.clone().add(io);
  /** the plasma runs round the planet */
  const flow = (p, out) => out.set(p.z, 0, -p.x).divideScalar(max(1, hypot(p.x, p.z)));
  return {
    group,
    position,
    update(dt, eye) {
      flow(eye, drift).multiplyScalar(FLOW * 0.4);
      const r = hypot(eye.x, eye.z);
      if (r > 1)
        group.localToWorld(
          position
            .copy(eye)
            .setY(0)
            .multiplyScalar(RADIUS / r),
        );
    },
    current(p, out) {
      const depth = 1 - smoothstep(0.4, 1.05, hypot(hypot(p.x, p.z) - RADIUS, p.y) / TUBE);
      return flow(p, out).multiplyScalar(FLOW * depth);
    },
    room: (p) => 420 + max(0, hypot(hypot(p.x, p.z) - RADIUS, p.y) - TUBE),
    dispose: () => disposeGroup(group),
  };
}

/* the six-sided jet stream around Saturn's north pole, a soft band laid over the clouds */
export function hexagon({ near, scale, pole = 1 }, { world }) {
  const planet = findBody(world, near);
  const axis = (planet.axis ?? planet.ring?.axis ?? v3(0, 1, 0)).clone().normalize().multiplyScalar(pole);
  const group = createGroup(planet.position, scale);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const R = planet.radius / scale;
  addPart(
    new THREE.SphereGeometry(R * 1.004, 96, 24, 0, TAU, 0, 0.36),
    {
      ...VEIL,
      // from far away the depth of the picture is too coarse to tell the band from the clouds below it, so it is drawn as if it were a little closer
      vs: 'varying vec3 vP,vW,vN;void main(){vP=normalize(position);vW=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*vP;gl_Position=projectionMatrix*vec4((modelViewMatrix*vec4(position,1.)).xyz*.985,1.);}',
      fs: `varying vec3 vP,vW,vN;void main(){float th=acos(clamp(vP.y,-1.,1.)),a=atan(vP.z,vP.x)+uT*.012,k=mod(a,1.047198)-.523599,r=th*cos(k)/.866; // distance measured to the sides of a hexagon
        vec2 p=vec2(cos(a),sin(a))*th;float n=VOL(vec3(p*7.,.3)).r*.5+VOL(vec3(p*24.,.6)).g*.5,s=r+.010*(n-.5),line=exp(-pow((s-.235)/.010,2.)),in1=exp(-pow((s-.205)/.012,2.)),eye=exp(-pow(th/.05,2.)),bands=.5+.5*sin(s*150.);
        vec3 L=normalize(uSunP-vW);float lit=smoothstep(-.1,.5,dot(normalize(vN),L));vec3 c=mix(vec3(.62,.44,.26),vec3(.34,.22,.20),in1+eye*.7);c=mix(c,vec3(.92,.74,.48),line*.9);
        float show=(1.-smoothstep(.27,.33,s))*(.32+.45*line+.40*in1+.55*eye+.10*bands);
        // in the long polar night it glows, as the auroras there do
        vec3 night=(1.-lit)*(.12*line+.05*in1+.10*eye)*vec3(.25,.75,.65);gl_FragColor=vec4(c*(uSunlight*lit*.8+.03)+night,clamp(show,0.,.85));}`,
    },
    4,
    group,
  );
  return {
    group,
    position: planet.position.clone().addScaledVector(axis, planet.radius * 1.05),
    sight: R * 80,
    update() {},
    dispose: () => disposeGroup(group),
  };
}
