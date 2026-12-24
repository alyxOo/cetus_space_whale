// What belongs to our own solar system: the wind of the Sun and its edge, the asteroid belt, Io's ring of plasma, Saturn's hexagon.
import * as THREE from 'three';
import { atan2, cos, floor, hypot, log, max, min, PI, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import { add, attribute, createMaterial, GLOW, instanced, VEIL } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { createGrains, createGroup, createStars, createStream, disposeGroup } from './kit.js';
import { createStone, STONE, TURN } from './stones.js';

const findBody = (world, id, fallback) => world?.bodies.find((b) => b.id === id) ?? fallback;
const sunOf = (world) => world?.sun ?? { position: v3(), radius: 5000 };

/* streams of the solar wind, wound up by the turning Sun */
export function solarWind(entry, { random, world }) {
  const sun = sunOf(world);
  const group = createGroup();
  const STREAMS = 4;
  const START = sun.radius * 1.15;
  const END = 46000;
  const WIND = 1.15; // how strongly the spiral is wound
  const SPIN = 0.0022;
  const FLOW = 480;
  const uniforms = { uSun: { value: sun.position } };
  const spiral = `uniform vec3 uSun;float bearing(float r,float k){return k*${(TAU / STREAMS).toFixed(5)}-${WIND.toFixed(3)}*log(r/${START.toFixed(1)})+uT*${SPIN};}
    float lift(float r,float k){return sin(k*2.4+r*.00016)*r*.075;}float girth(float r){return 260.+r*.022;}`;
  createStream(byTier(1800, 3800, 6400), random, {
    parent: group,
    uniforms,
    speed: FLOW / (END - START),
    small: 4.4,
    big: 640,
    share: 0.03,
    path: `${spiral}vec3 path(float t,float a,float s){float r=mix(${START.toFixed(1)},${END.toFixed(1)},t),k=floor(fract(a*7.31)*${STREAMS.toFixed(1)}),b=bearing(r,k),g=girth(r)*s;
      return uSun+vec3(cos(b)*r-sin(b)*cos(a)*g,lift(r,k)+sin(a)*g,sin(b)*r+cos(b)*cos(a)*g);}`,
    colour:
      'vec4 tone(float t,float s){return vec4(mix(vec3(1.,.62,.24),mix(vec3(1.,.16,.42),vec3(.28,.30,1.),smoothstep(.3,.9,t)),smoothstep(0.,.35,t)),(1.-.6*s)*smoothstep(0.,.04,t)*(1.-smoothstep(.8,1.,t)));}',
  });
  // from far away: broad ribbons, wound up like the water of a lawn sprinkler
  {
    const steps = 120;
    const corners = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
      corners.push(-1, i / steps, 0, 1, i / steps, 0);
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const strip = new THREE.InstancedBufferGeometry();
    strip.setAttribute('position', attribute(corners, 3));
    strip.setAttribute(
      'aStream',
      instanced(
        Array.from({ length: STREAMS }, (_, i) => i),
        1,
      ),
    );
    strip.setIndex(index);
    strip.instanceCount = STREAMS;
    add(
      new THREE.Mesh(
        strip,
        createMaterial({
          ...GLOW,
          side: THREE.DoubleSide,
          uniforms,
          vs: `attribute float aStream;varying vec4 vK;varying float vS;${spiral}vec3 mid(float r,float k){float b=bearing(r,k);return uSun+vec3(cos(b)*r,lift(r,k),sin(b)*r);}
            void main(){float r=mix(${START.toFixed(1)},${END.toFixed(1)},position.y);vec3 p=mid(r,aStream),e=p-cameraPosition,g=mid(r*1.004,aStream)-p,s=cross(g,e);float l=length(e);p+=normalize(s+1e-4)*position.x*girth(r)*1.3;
              vK=vec4(position.x,r*.00022,position.y,smoothstep(2.,5.5,l/girth(r))*smoothstep(.12,.55,length(s)/(length(g)*l)));vS=aStream;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
          fs: `varying vec4 vK;varying float vS;void main(){float t=vK.z,x=vK.x,f=vK.y-uT*${(FLOW * 0.00022).toFixed(4)},n=VOL(vec3(x*.4+vS*.3,f*.7,.3)).r*.6+VOL(vec3(x*1.2,f*2.,vS*.2)).g*.4,w=max(0.,1.-x*x);
            vec3 c=mix(vec3(1.,.55,.20),mix(vec3(1.,.14,.40),vec3(.26,.28,1.),smoothstep(.3,.9,t)),smoothstep(0.,.35,t));gl_FragColor=vec4(c*w*w*(smoothstep(.36,.72,n)*.42+.03),vK.w*smoothstep(0.,.05,t)*(1.-smoothstep(.6,1.,t)));}`,
        }),
      ),
      5,
      group,
    );
  }
  const drift = v3();
  createGrains(byTier(180, 340, 560), random, {
    parent: group,
    uniforms,
    box: 640,
    size: 0.8,
    drift: { value: drift },
    inside: `${spiral}float inside(vec3 p){vec3 q=p-uSun;float r=length(q.xz),b=atan(q.z,q.x),best=1e9;for(float k=0.;k<${STREAMS.toFixed(1)};k++){float d=mod(b-bearing(r,k)+3.14159,6.28318)-3.14159;best=min(best,length(vec2(d*r,q.y-lift(r,k))));}
      return (1.-smoothstep(.4,1.1,best/girth(r)))*smoothstep(${START.toFixed(1)},${(START * 1.2).toFixed(1)},r);}`,
    colour: 'vec3 grain(float h){return h<.5?vec3(1.,.5,.2):h<.8?vec3(1.,.2,.45):vec3(.5,.6,1.);}',
  });
  const position = v3();
  const q = v3();
  /** the stream next to p */
  const spot = (p) => {
    q.subVectors(p, sun.position);
    const r = min(END, max(START, hypot(q.x, q.z)));
    const b = atan2(q.z, q.x);
    const turn = -WIND * log(r / START) + shared.uT.value * SPIN;
    const k = Math.round(((b - turn) / TAU) * STREAMS);
    const at = (k * TAU) / STREAMS + turn;
    const number = ((k % STREAMS) + STREAMS) % STREAMS;
    const y = sin(number * 2.4 + r * 0.00016) * r * 0.075;
    const off = b - at - TAU * floor((b - at + PI) / TAU);
    return { r, at, y, distance: hypot(off * r, q.y - y), wide: 260 + r * 0.022 };
  };
  return {
    group,
    position,
    sight: Infinity,
    update(dt, eye) {
      const s = spot(eye);
      position.set(cos(s.at) * s.r, s.y, sin(s.at) * s.r).add(sun.position);
      drift
        .subVectors(eye, sun.position)
        .setY(0)
        .normalize()
        .multiplyScalar(FLOW * 0.5);
    },
    current(p, out) {
      const s = spot(p);
      const depth = 1 - smoothstep(0.4, 1.1, s.distance / s.wide);
      return depth > 0 ? out.addScaledVector(q.subVectors(p, sun.position).normalize(), 210 * depth) : out;
    },
    dispose: () => disposeGroup(group),
  };
}

/* the skin of the bubble that the solar wind blows around everything */
export function heliopause(entry, { world }) {
  const sun = sunOf(world);
  const RADIUS = 58500;
  const group = createGroup(sun.position);
  const eyeAt = { value: v3() };
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 128, 80),
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        uniforms: { uEye: eyeAt },
        vs: 'varying vec3 vW,vN;void main(){vN=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        // it shows only near you, like a soap film that catches the light where you touch it
        fs: `uniform vec3 uEye;varying vec3 vW,vN;void main(){vec3 e=vW-cameraPosition;float l=length(e),k=exp(-l/4200.),g=1.-abs(dot(normalize(vN),e/l));vec3 q=vW*.000105;float a=VOL(q+uT*.0016).r,b=VOL(q*2.9+a*.8-uT*.0022).r,film=a*2.2+b*1.1+g*.9,line=pow(clamp(1.-abs(b-.5)*9.,0.,1.),3.);
          vec3 c=.5+.5*cos(6.2832*(film+vec3(.0,.33,.62)));c=mix(vec3(.10,.55,1.),vec3(1.,.12,.55),c.r)*(.35+.9*c.g);gl_FragColor=vec4(c*(.035+.16*line+.30*g*g*b),k*smoothstep(20.,400.,l));}`,
      }),
    ),
    5,
    group,
  );
  const position = v3(0, 0, -RADIUS);
  const q = v3();
  return {
    group,
    position,
    sight: Infinity,
    update(dt, eye) {
      q.subVectors(eye, sun.position);
      const d = q.length();
      if (d > 1)
        position
          .copy(q)
          .multiplyScalar(RADIUS / d)
          .add(sun.position);
      group.visible = d > RADIUS - 16000;
      eyeAt.value.copy(eye);
    },
    /** the wind from between the stars holds against you, softly */
    current(p, out) {
      q.subVectors(p, sun.position);
      const d = q.length();
      const near = 1 - smoothstep(0, 1500, Math.abs(d - RADIUS));
      return near > 0 ? out.addScaledVector(q.divideScalar(max(d, 1)), -55 * near) : out;
    },
    room: (p) => 420 + Math.abs(q.subVectors(p, sun.position).length() - RADIUS),
    dispose: () => disposeGroup(group),
  };
}

/* rocks between Mars and Jupiter. Only those near the eye are drawn as stones, the rest is a band of faint points */
export function belt({ from, to }, { random, world }) {
  const sun = sunOf(world);
  const flat = (body) => hypot(body.position.x - sun.position.x, body.position.z - sun.position.z);
  const inner = findBody(world, from);
  const outer = findBody(world, to);
  const a = inner ? flat(inner) + inner.radius * 2.6 : 33000;
  const b = outer ? flat(outer) - outer.radius * 2.6 : 40000;
  const MIDDLE = (a + b) / 2;
  const WIDE = max(1400, (b - a) / 2);
  const HIGH = 900;
  const group = createGroup();
  const uniforms = { uSun: { value: sun.position }, uSwimmer: { value: v3(0, 1e9, 0) } };
  const inside = `uniform vec3 uSun;float inside(vec3 p){vec3 q=p-uSun;float r=length(q.xz)-${MIDDLE.toFixed(1)};return (1.-smoothstep(.55,1.,abs(r)/${WIDE.toFixed(1)}))*(1.-smoothstep(.35,1.,abs(q.y)/${HIGH.toFixed(1)}));}`;
  const BOX = 2100;
  const each = byTier(90, 170, 260);
  for (let kind = 0; kind < 3; kind++) {
    const stone = createStone(byTier(3, 4, 5), kind * 3 + 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(stone.index);
    geometry.setAttribute('position', stone.attributes.position);
    geometry.setAttribute('normal', stone.attributes.normal);
    const seeds = [];
    const turns = [];
    for (let i = 0; i < each; i++) {
      seeds.push(random(), random(), random(), 3 + 62 * random() ** 5);
      turns.push(random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.03, 0.3));
    }
    geometry.setAttribute('aSeed', instanced(seeds, 4));
    geometry.setAttribute('aTurn', instanced(turns, 4));
    geometry.instanceCount = each;
    const rocks = add(
      new THREE.Mesh(
        geometry,
        createMaterial({
          defines: { ICE: 0 },
          uniforms,
          vs: `attribute vec4 aSeed,aTurn;uniform vec3 uSwimmer;centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;${TURN}${inside}
            void main(){const float B=${BOX.toFixed(1)};vec3 o=mod(aSeed.xyz*B-cameraPosition+B*.5,B)-B*.5;float d=length(o),size=aSeed.w;o+=cameraPosition;float k=step(fract(aSeed.x*91.7),inside(o))*(1.-smoothstep(.36*B,.49*B,d));
              // they make way for whoever swims through
              vec3 w=o-uSwimmer;float l=max(length(w),.01),need=size*1.35+15.;o+=w/l*max(0.,need-l)*smoothstep(0.,1.,k);
              vR=turn(normalize(aTurn.xyz+.01),uT*aTurn.w+aTurn.x*9.);vP=position*(1.+size*.05);vN=vR*normal;vC=aTurn.xyz;vW=vR*position*size*k+o;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vW-cameraPosition),1.);}`,
          fs: STONE,
        }),
      ),
      0,
      group,
    );
    (group.userData.onlyNear ??= []).push(rocks);
  }
  createGrains(byTier(140, 260, 420), random, {
    parent: group,
    uniforms,
    box: 760,
    size: 0.35,
    inside,
    colour: 'vec3 grain(float h){return mix(vec3(1.,.72,.5),vec3(.6,.7,1.),h)*.7;}',
  });
  const count = byTier(2600, 5200, 9000);
  const places = [];
  const looks = [];
  for (let i = 0; i < count; i++) {
    const t = random() * TAU;
    const r = MIDDLE + (random() + random() + random() - 1.5) * 0.62 * WIDE;
    places.push(cos(t) * r + sun.position.x, (random() + random() - 1) * HIGH * 0.8 + sun.position.y, sin(t) * r + sun.position.z);
    const light = random.span(0.3, 1.1);
    looks.push(light, light * 0.74, light * 0.62, random.span(7, 26));
  }
  createStars(places, looks, { parent: group, near: 14000 });
  const position = v3(MIDDLE, 0, 0);
  const q = v3();
  return {
    group,
    position,
    sight: Infinity,
    update(dt, eye, player) {
      q.subVectors(eye, sun.position).setY(0);
      const r = q.length();
      if (r > 1)
        position
          .copy(q)
          .multiplyScalar(MIDDLE / r)
          .add(sun.position);
      uniforms.uSwimmer.value.copy(player?.position ?? eye);
    },
    room(p) {
      q.subVectors(p, sun.position);
      return 460 + max(0, Math.abs(hypot(q.x, q.z) - MIDDLE) - WIDE * 0.7, Math.abs(q.y) - HIGH * 0.7);
    },
    dispose: () => disposeGroup(group),
  };
}

/* Io's volcanoes feed a glowing ring that runs around Jupiter together with it */
export function ioTorus({ near, moon }, { random, world }) {
  const planet = findBody(world, near, { position: v3(-24939, -9500, -8483), radius: 2400 });
  const io = findBody(world, moon);
  const axis = (planet.axis ?? planet.ring?.axis ?? v3(0, 1, 0)).clone().normalize();
  const out3 = io ? io.position.clone().sub(planet.position) : v3(planet.radius * 2.1, 0, 0);
  // the ring lies in the plane that holds Io and is as close to the equator as can be
  const normal = axis
    .clone()
    .addScaledVector(out3, -axis.dot(out3) / out3.lengthSq())
    .normalize();
  const RADIUS = out3.length();
  const TUBE = RADIUS * 0.115;
  const group = createGroup(planet.position);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), normal);
  group.updateMatrixWorld();
  add(
    new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS, TUBE, 24, 180).rotateX(PI / 2),
      createMaterial({
        ...GLOW,
        side: THREE.FrontSide,
        vs: 'varying vec3 vP,vW,vN;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
        fs: `varying vec3 vP,vW,vN;void main(){vec3 e=vW-cameraPosition;float l=length(e),k=abs(dot(normalize(vN),e/l)),n=VOL(vP*.00026+vec3(0.,uT*.003,0.)).r*.7+VOL(vP*.0009-uT*.004).r*.3;
          gl_FragColor=vec4(mix(vec3(1.,.34,.14),vec3(1.,.13,.38),smoothstep(.2,.8,n))*k*k*(.14+.42*smoothstep(.15,.85,n)),smoothstep(60.,700.,l)*.55);}`,
      }),
    ),
    5,
    group,
  );
  createGrains(byTier(160, 300, 480), random, {
    parent: group,
    uniforms: { uAt: { value: planet.position }, uInto: { value: new THREE.Matrix3().setFromMatrix4(group.matrixWorld).transpose() } },
    box: 560,
    size: 0.7,
    inside: `uniform vec3 uAt;uniform mat3 uInto;float inside(vec3 p){vec3 q=uInto*(p-uAt);return 1.-smoothstep(.35,1.,length(vec2(length(q.xz)-${RADIUS.toFixed(1)},q.y))/${TUBE.toFixed(1)});}`,
    colour: 'vec3 grain(float h){return h<.6?vec3(1.,.66,.2):vec3(1.,.2,.5);}',
  });
  const position = planet.position.clone().add(out3);
  const into = group.quaternion.clone().invert();
  const q = v3();
  const local = (p) => q.subVectors(p, planet.position).applyQuaternion(into);
  const depth = () => 1 - smoothstep(0.4, 1.05, hypot(hypot(q.x, q.z) - RADIUS, q.y) / TUBE);
  return {
    group,
    position,
    sight: planet.radius * 26,
    update(dt, eye) {
      local(eye).setY(0);
      const r = q.length();
      if (r > 1)
        position.copy(
          q
            .multiplyScalar(RADIUS / r)
            .applyQuaternion(group.quaternion)
            .add(planet.position),
        );
    },
    current(p, out) {
      local(p);
      const k = depth();
      if (k <= 0) return out;
      const r = max(1, hypot(q.x, q.z));
      return out.add(
        q
          .set(-q.z / r, 0, q.x / r)
          .multiplyScalar(-150 * k)
          .applyQuaternion(group.quaternion),
      );
    },
    room(p) {
      local(p);
      return 420 + max(0, hypot(hypot(q.x, q.z) - RADIUS, q.y) - TUBE);
    },
    dispose: () => disposeGroup(group),
  };
}

/* the six-sided jet stream around Saturn's north pole, a soft band laid over the clouds */
export function hexagon({ near, pole = 1 }, { world }) {
  const planet = findBody(world, near, { position: v3(-24939, -9500, -8483), radius: 2200 });
  const axis = (planet.axis ?? planet.ring?.axis ?? v3(0, 1, 0)).clone().normalize().multiplyScalar(pole);
  const group = createGroup(planet.position);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const R = planet.radius;
  const cap = new THREE.SphereGeometry(R * 1.004, 96, 24, 0, TAU, 0, 0.36);
  add(
    new THREE.Mesh(
      cap,
      createMaterial({
        ...VEIL,
        vs: 'varying vec3 vP,vW,vN;void main(){vP=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normalize(position);gl_Position=projectionMatrix*viewMatrix*w;}',
        fs: `varying vec3 vP,vW,vN;void main(){float th=acos(clamp(vP.y,-1.,1.)),a=atan(vP.z,vP.x)+uT*.012,k=mod(a,1.047198)-.523599,r=th*cos(k)/.866; // distance measured to the sides of a hexagon
          vec2 p=vec2(cos(a),sin(a))*th;float n=VOL(vec3(p*7.,.3)).r*.5+VOL(vec3(p*24.,.6)).g*.5,s=r+.010*(n-.5),line=exp(-pow((s-.235)/.010,2.)),in1=exp(-pow((s-.205)/.012,2.)),eye=exp(-pow(th/.05,2.)),bands=.5+.5*sin(s*150.);
          vec3 L=normalize(uSunP-vW);float lit=smoothstep(-.1,.5,dot(normalize(vN),L));vec3 c=mix(vec3(.62,.44,.26),vec3(.34,.22,.20),in1+eye*.7);c=mix(c,vec3(.92,.74,.48),line*.9);
          float show=(1.-smoothstep(.27,.33,s))*(.32+.45*line+.40*in1+.55*eye+.10*bands);gl_FragColor=vec4(c*(uSunlight*lit*.8+.03),clamp(show,0.,.85));}`,
      }),
    ),
    4,
    group,
  );
  const position = planet.position.clone().addScaledVector(axis, R * 1.05);
  return { group, position, sight: R * 22, update() {}, dispose: () => disposeGroup(group) };
}
