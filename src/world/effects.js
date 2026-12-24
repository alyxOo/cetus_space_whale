// Light that comes and goes: rings of sound, sparks, mist, bubbles, ribbons behind the fins, and dust that shows how fast you are.
// Everything is kept in fixed pools, so nothing is created while you play.
import * as THREE from 'three';
import { FLIGHT } from '../config.js';
import { clamp, cos, lerp, max, min, pow, sin, smoothstep, TAU, v3 } from '../core/math.js';
import { chance, random } from '../core/random.js';
import { SPECIES } from '../data/species.js';
import { add, attribute, createMaterial, GLOW, instanced, quad } from '../render/material.js';
import { byTier, shared } from '../render/stage.js';

/** The last sonar click. Any shader can add PING to its code and light up where the click passes: colour += ping(worldPosition) * something */
export const pingUniforms = { uPing: { value: new THREE.Vector4(0, 0, 0, 0) }, uPingPower: { value: 0 } };
export const PING =
  'uniform vec4 uPing;uniform float uPingPower;float ping(vec3 w){float d=distance(w,uPing.xyz)-uPing.w,k=d<0.?.012:.08;return uPingPower*exp(-abs(d)*k);}\n';

/** An instanced pool of squares. names: attribute names with four numbers each. next() gives the number of the slot to fill */
function createPool(size, names, { vs, fs, uniforms, order = 7, side = THREE.FrontSide, geometry = quad() }) {
  const slots = Object.fromEntries(names.map((name) => [name, instanced(new Float32Array(size * 4).fill(name === names[0] ? -99 : 0), 4)]));
  for (const [name, slot] of Object.entries(slots)) {
    slot.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, slot);
  }
  geometry.instanceCount = size;
  const mesh = add(new THREE.Mesh(geometry, createMaterial({ ...GLOW, side, uniforms, vs, fs })), order);
  let last = 0;
  return {
    mesh,
    slots,
    next: () => (last = (last + 1) % size),
    changed: () => names.forEach((name) => (slots[name].needsUpdate = true)),
  };
}

/* rings that grow out of a singer or a gate */
function createRings() {
  const size = 48;
  const pool = createPool(size, ['aPlace', 'aAxis', 'aColour'], {
    side: THREE.DoubleSide,
    vs: `attribute vec4 aPlace,aAxis,aColour;varying vec2 vQ;varying vec4 vC;void main(){
      vec3 d=normalize(aAxis.xyz+1e-5),a=normalize(cross(d,abs(d.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),b=cross(d,a);vQ=position.xy*1.3;
      vC=vec4(aColour.rgb*aAxis.w,aColour.a);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(aPlace.xyz-cameraPosition+(a*vQ.x+b*vQ.y)*max(aPlace.w,0.)),1.);}`,
    fs: `varying vec2 vQ;varying vec4 vC;void main(){float r=length(vQ),n=VOL(vec3(vQ*.35,uT*.05)).g,k=exp(-pow((r-1.)/vC.a,2.))+.30*exp(-pow((r-.90)/(vC.a*1.6),2.));
      gl_FragColor=vec4(vC.rgb*k*(.55+.9*n),1.);}`,
  });
  const { aPlace, aAxis, aColour } = pool.slots;
  const list = Array.from({ length: size }, () => ({ age: 1, seconds: 0, position: v3(), direction: v3(0, 1, 0) }));
  return {
    add(position, direction, from, to, seconds, colour, { width = 0.05, speed = 0, power = 1 } = {}) {
      const i = pool.next();
      const ring = list[i];
      ring.position.copy(position);
      ring.direction.copy(direction);
      Object.assign(ring, { from, to, seconds, speed, power, age: 0 });
      aColour.setXYZW(i, colour.x, colour.y, colour.z, width);
      aColour.needsUpdate = true;
    },
    update(dt) {
      list.forEach((ring, i) => {
        if (ring.age >= ring.seconds) return aPlace.setW(i, 0);
        ring.age += dt;
        const t = clamp(ring.age / ring.seconds);
        const { position: p, direction: d } = ring;
        p.addScaledVector(d, ring.speed * dt);
        aPlace.setXYZW(i, p.x, p.y, p.z, lerp(ring.from, ring.to, 1 - (1 - t) * (1 - t)));
        aAxis.setXYZW(i, d.x, d.y, d.z, pow(1 - t, 1.4) * ring.power);
      });
      aPlace.needsUpdate = aAxis.needsUpdate = true;
    },
    mesh: pool.mesh,
  };
}

/* sparks, and soft puffs when size is above 1 */
function createSparks() {
  const pool = createPool(byTier(700, 1200, 1800), ['aPlace', 'aSpeed', 'aColour'], {
    vs: `attribute vec4 aPlace,aSpeed,aColour;varying vec2 vQ;varying vec4 vC;varying float vS;void main(){
      float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),a=step(0.,t)*(1.-k);vec4 m=vec4(mat3(viewMatrix)*(aPlace.xyz-cameraPosition+aSpeed.xyz*t/(1.+t*.8)),1.);
      vQ=position.xy;float r=aColour.w*(aColour.w>1.?.5+1.8*k:1.-k*.6);m.xy+=vQ*r*step(.001,a);gl_Position=projectionMatrix*m;vS=aColour.w;vC=vec4(aColour.rgb,a*a*smoothstep(uSize,6.*uSize,-m.z));}`,
    fs: `varying vec2 vQ;varying vec4 vC;varying float vS;void main(){float r=dot(vQ,vQ);
      float f=vS>1.?exp(-r*3.2)*.10*(.4+1.2*VOL(vec3(vQ*.12+vC.rg,uT*.05)).g):exp(-r*7.)+2.*exp(-r*50.);gl_FragColor=vec4(vC.rgb*f*(1.-smoothstep(.7,1.,r)),vC.a);}`,
  });
  const { aPlace, aSpeed, aColour } = pool.slots;
  return {
    /** make(i) returns [position, velocity, seconds, colour, size] */
    burst(count, make) {
      for (let n = 0; n < count; n++) {
        const [p, v, seconds, c, size] = make(n);
        const i = pool.next();
        aPlace.setXYZW(i, p.x, p.y, p.z, shared.uT.value);
        aSpeed.setXYZW(i, v.x, v.y, v.z, seconds);
        aColour.setXYZW(i, c.x, c.y, c.z, size);
      }
      pool.changed();
    },
    mesh: pool.mesh,
  };
}

/* the breath of a whale: warm air that turns to glowing mist, slows down, spreads and hangs for a moment */
function createMist() {
  const pool = createPool(byTier(180, 300, 420), ['aPlace', 'aSpeed', 'aShape'], {
    order: 6,
    vs: `attribute vec4 aPlace,aSpeed,aShape;varying vec2 vQ;varying vec3 vK;varying float vA;void main(){
      float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),on=step(0.,t)*step(k,.999);
      // the push is spent after a moment, then the mist only drifts and swells
      vec3 p=aPlace.xyz+aSpeed.xyz*(1.-exp(-t*3.4))/3.4;p+=(vec3(VOL(p*.03+aShape.z).r,VOL(p*.03+.4).r,VOL(p*.03+.7+aShape.z).r)-.5)*k*aShape.y*1.6;
      vec4 m=vec4(mat3(viewMatrix)*(p-cameraPosition),1.);float r=mix(aShape.x,aShape.y,1.-exp(-t*2.2))*on,c=cos(aShape.z*6.+t*.3),s=sin(aShape.z*6.+t*.3);vQ=position.xy;m.xy+=mat2(c,s,-s,c)*vQ*r;
      gl_Position=projectionMatrix*m;vec3 L=normalize(uSunP-p),V=normalize(p-cameraPosition);
      vK=vec3(aShape.z,k,pow(clamp(dot(V,L),0.,1.),4.));vA=aShape.w*on*smoothstep(0.,.05,t)*pow(1.-k,1.6)*smoothstep(uSize,8.*uSize,-m.z);}`,
    fs: `varying vec2 vQ;varying vec3 vK;varying float vA;void main(){float r=dot(vQ,vQ);if(r>1.)discard;
      float n=VOL(vec3(vQ*.22,vK.x*3.+uT*.03)).r*.6+VOL(vec3(vQ*.7,vK.x*5.)).g*.4,d=smoothstep(.30,.72,n*(1.15-r*.55));
      vec3 c=mix(vec3(.42,.66,1.),vec3(1.,.62,.55),.35+.65*vK.z)*(.55+1.6*vK.z);gl_FragColor=vec4(c*d*(1.-r)*(1.-r),vA);}`,
  });
  const { aPlace, aSpeed, aShape } = pool.slots;
  return {
    puff(p, v, seconds, small, large, power) {
      const i = pool.next();
      aPlace.setXYZW(i, p.x, p.y, p.z, shared.uT.value + chance() * 0.25);
      aSpeed.setXYZW(i, v.x, v.y, v.z, seconds);
      aShape.setXYZW(i, small, large, chance(), power);
    },
    changed: pool.changed,
    mesh: pool.mesh,
  };
}

// How each species blows. height: in body depths. spread: how wide it opens. lean: forward, left: to its left. puffs: how many
// The blue whale has the tallest column, the humpback a bushy one, the sperm whale's single hole sits front left, so it blows low, forward and to the left.
const BREATH = {
  humpback: { height: 2.6, spread: 0.34, lean: 0.12, left: 0, puffs: 16, size: 0.9, seconds: 3.2 },
  bluewhale: { height: 6, spread: 0.13, lean: 0.06, left: 0, puffs: 26, size: 0.8, seconds: 4.2 },
  spermwhale: { height: 2.1, spread: 0.36, lean: 1.0, left: 0.75, puffs: 16, size: 0.75, seconds: 3 },
  orca: { height: 2.2, spread: 0.36, lean: 0.1, left: 0, puffs: 11, size: 0.65, seconds: 2.2 },
  dolphin: { height: 1.7, spread: 0.3, lean: 0.1, left: 0, puffs: 6, size: 0.5, seconds: 1.1 },
  narwhal: { height: 1.4, spread: 0.45, lean: 0.05, left: 0, puffs: 7, size: 0.55, seconds: 1.6 },
};

/* bubbles for nets: glassy spheres that wobble upward, away from the belly side they were blown from */
function createBubbles() {
  const pool = createPool(byTier(260, 420, 640), ['aPlace', 'aShape'], {
    order: 6,
    vs: `attribute vec4 aPlace,aShape;varying vec2 vQ;varying float vA;varying vec3 vR,vU2,vF;void main(){float t=uT-aPlace.w,k=clamp(t/max(aShape.y,.01),0.,1.),on=step(0.,t)*step(k,.999);
      vec3 p=aPlace.xyz+vec3(sin(t*2.6+aShape.z*40.)*.5,t*(2.2+aShape.x*2.6),cos(t*2.1+aShape.z*70.)*.5);vec4 m=vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
      vQ=position.xy*vec2(1.+.12*sin(t*9.+aShape.z*9.),1.-.12*sin(t*9.+aShape.z*9.));m.xy+=vQ*aShape.x*on*(1.+k*.6);vQ=position.xy;gl_Position=projectionMatrix*m;
      vR=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);vU2=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);vF=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      vA=on*smoothstep(0.,.08,t)*(1.-smoothstep(.75,1.,k))*smoothstep(.8*uSize,5.*uSize,-m.z);}`,
    fs: `varying vec2 vQ;varying float vA;varying vec3 vR,vU2,vF;void main(){float r=dot(vQ,vQ);if(r>1.)discard;vec3 n=normalize(vR*vQ.x+vU2*vQ.y+vF*sqrt(1.-r)),L=normalize(uSunP-cameraPosition);
      float rim=pow(r,3.);vec3 c=mix(vec3(.12,.62,1.),vec3(1.,.20,.52),.5+.5*n.y)*(rim*.9+.05)+uSunlight*.5*pow(max(dot(n,normalize(L+vF)),0.),60.)+vec3(.5,.8,1.)*pow(max(dot(-n,L),0.),14.)*.35;gl_FragColor=vec4(c,vA*(1.-smoothstep(.93,1.,r)));}`,
  });
  const { aPlace, aShape } = pool.slots;
  return {
    add(position, count) {
      for (let n = 0; n < count; n++) {
        const i = pool.next();
        const p = chance.ball(v3()).multiplyScalar(2.2).add(position);
        aPlace.setXYZW(i, p.x, p.y, p.z, shared.uT.value + chance() * 0.12);
        aShape.setXYZW(i, 0.12 + pow(chance(), 3) * 0.75, chance.span(4, 8), chance(), 0);
      }
      pool.changed();
    },
    mesh: pool.mesh,
  };
}

/* the sonar click of a toothed whale: a cap of a sphere that races ahead at the speed of sound */
function createSonar() {
  const wave = { position: v3(), direction: v3(0, 0, 1), radius: 0, range: 0 };
  const uniforms = { uAxis: { value: wave.direction }, uShare: { value: 0 }, ...pingUniforms };
  const cap = new THREE.SphereGeometry(1, 72, 40, 0, TAU, 0, 0.95).rotateX(Math.PI / 2); // around +z
  const mesh = add(
    new THREE.Mesh(
      cap,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        uniforms,
        vs: `varying vec3 vP,vW;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fs: `uniform vec4 uPing;uniform float uPingPower,uShare;varying vec3 vP,vW;void main(){vec3 n=normalize(vW-uPing.xyz),V=normalize(cameraPosition-vW);float a=acos(clamp(vP.z,-1.,1.))/.95,g=1.-abs(dot(n,V));
          // finer rings inside the wave front, like the clicks inside a click
          float rings=pow(.5+.5*cos(a*52.-uT*30.),6.);vec3 c=mix(vec3(.05,.85,1.),vec3(1.,.10,.55),a);
          gl_FragColor=vec4(c*(pow(g,3.)*1.3+.018+rings*.07)*(1.-smoothstep(.55,1.,a)),uPingPower*smoothstep(4.,40.,distance(vW,cameraPosition)));}`,
      }),
    ),
    7,
  );
  mesh.visible = false;
  return {
    mesh,
    send(position, direction, range = 1600) {
      wave.position.copy(position);
      wave.direction.copy(direction).normalize();
      wave.radius = 2;
      wave.range = range;
      mesh.quaternion.setFromUnitVectors(v3(0, 0, 1), wave.direction);
    },
    update(dt) {
      if (wave.radius < wave.range) wave.radius += FLIGHT.soundSpeed * dt;
      const share = wave.range ? clamp(wave.radius / wave.range) : 1;
      mesh.visible = share < 1;
      pingUniforms.uPingPower.value = share < 1 ? pow(1 - share, 1.3) : 0;
      pingUniforms.uPing.value.set(wave.position.x, wave.position.y, wave.position.z, wave.radius);
      uniforms.uShare.value = share;
      mesh.position.copy(wave.position);
      mesh.scale.setScalar(max(wave.radius, 0.01));
    },
  };
}

/* ribbons of light behind the tips of the fins */
function createTrails(count) {
  const SAMPLES = 64;
  const past = Array.from({ length: count }, () => Array.from({ length: SAMPLES }, () => v3(0, -9e5, 0)));
  const width = new Float32Array(count);
  const corners = count * SAMPLES * 2;
  const place = attribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const along = attribute(new Float32Array(corners * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const tone = attribute(new Float32Array(corners * 4), 4);
  const edge = new Float32Array(corners * 2);
  const index = [];
  for (let r = 0; r < count; r++)
    for (let i = 0; i < SAMPLES; i++) {
      const o = (r * SAMPLES + i) * 2;
      edge.set([-1, i / (SAMPLES - 1), 1, i / (SAMPLES - 1)], o * 2);
      if (i < SAMPLES - 1) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', place);
  geometry.setAttribute('aAlong', along);
  geometry.setAttribute('aEdge', attribute(edge, 2));
  geometry.setAttribute('aTone', tone);
  geometry.setIndex(index);
  const mesh = add(
    new THREE.Mesh(
      geometry,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        vs: `attribute vec4 aAlong,aTone;attribute vec2 aEdge;varying vec2 vK;varying vec4 vC;void main(){vec3 p=(modelViewMatrix*vec4(position,1.)).xyz,s=normalize(cross(mat3(modelViewMatrix)*aAlong.xyz+1e-5,normalize(p)));
          vK=aEdge;vC=vec4(aTone.rgb,pow(1.-aEdge.y,1.8)*aAlong.w);gl_Position=projectionMatrix*vec4(p+s*aEdge.x*aTone.w*(1.-aEdge.y*.6),1.);}`,
        fs: `varying vec2 vK;varying vec4 vC;void main(){float x=abs(vK.x);gl_FragColor=vec4(vC.rgb*(exp(-x*x*6.)*.55+1.3*exp(-x*x*70.)),vC.a*(1.-x));}`,
      }),
    ),
    6,
  );
  const step = v3();
  let wait = 0;
  return {
    mesh,
    set(i, colour, w) {
      width[i] = w;
      for (let k = 0; k < SAMPLES * 2; k++) tone.setXYZW(i * SAMPLES * 2 + k, colour.x, colour.y, colour.z, w);
      tone.needsUpdate = true;
    },
    /** forgets the ribbon and starts it anew at a point */
    fill(i, position) {
      past[i].forEach((p) => p.copy(position));
    },
    /** moves everything along, for jumps through a wormhole */
    shift(offset) {
      past.forEach((list) => list.forEach((p) => p.add(offset)));
    },
    step(dt, tips) {
      wait += dt;
      const push = wait > 1 / 36;
      if (push) wait %= 1 / 36;
      // counted from the first fin, or the thin ribbons of a small animal would tremble far out in space
      mesh.position.copy(tips[0]);
      for (let r = 0; r < count; r++) {
        if (!width[r] || !tips[r]) continue;
        const list = past[r];
        if (push) list.unshift(list.pop());
        list[0].copy(tips[r]);
        const soft = width[r] * 16; // this far behind the fin it shines in full
        let way = 0;
        for (let i = 0; i < SAMPLES; i++) {
          const o = (r * SAMPLES + i) * 2;
          const pace = i ? list[i].distanceTo(list[i - 1]) : 0;
          way += pace;
          step.copy(list[i]);
          // at full speed the second point already lies far behind the eye. It moves up, so that you see the ribbon begin
          if (i === 1 && pace > soft) step.lerpVectors(list[0], list[1], soft / pace);
          step.sub(tips[0]);
          place.setXYZ(o, step.x, step.y, step.z).setXYZ(o + 1, step.x, step.y, step.z);
          step.subVectors(list[max(0, i - 1)], list[min(SAMPLES - 1, i + 1)]);
          const light = smoothstep(0, soft, way);
          along.setXYZW(o, step.x, step.y, step.z, light).setXYZW(o + 1, step.x, step.y, step.z, light);
        }
      }
      place.needsUpdate = along.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}

/* specks that stream past. Three boxes around the eye, the larger ones take over when you race through open space */
function createDust() {
  const uniforms = { uVelocity: { value: v3() } };
  const BOXES = [
    [200, 0, 60, 260, 700],
    [1100, 150, 420, 1300, 2400],
    [5200, 700, 1500, 1e8, 1e9],
  ];
  const each = byTier(260, 420, 560);
  const place = [];
  const kind = [];
  BOXES.forEach(([box], b) => {
    for (let i = 0; i < each; i++) {
      const p = [random() * box, random() * box, random() * box];
      const hue = random();
      place.push(...p, ...p);
      kind.push(0, hue, b, 1, hue, b);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(place, 3));
  geometry.setAttribute('aKind', attribute(kind, 3));
  const mesh = add(
    new THREE.LineSegments(
      geometry,
      createMaterial({
        ...GLOW,
        uniforms,
        vs: `attribute vec3 aKind;uniform vec3 uVelocity;varying vec4 vC;void main(){float b=aKind.z,S=b<.5?200.:b<1.5?1100.:5200.,v=length(uVelocity),k=S/200.;
          float on=b<.5?(1.-smoothstep(260.,700.,v)):b<1.5?smoothstep(150.,420.,v)*(1.-smoothstep(1300.,2400.,v)):smoothstep(700.,1500.,v);
          vec3 p=mod(position-cameraPosition+S*.5,S)-S*.5;vec3 q=p-uVelocity*aKind.x*(b<.5?.006+.00015*min(v,400.):.034);float d=length(p);
          vC=vec4(aKind.y<.5?vec3(.35,.70,1.):aKind.y<.8?vec3(1.,.40,.60):vec3(1.,.75,.45),on*(1.-smoothstep(.27*S,.49*S,d))*smoothstep(4.*k,16.*k,d)*(.16+.42*smoothstep(50.,160.,v))*(1.-aKind.x*.8));
          vec3 o=aKind.x>.5?q:p+normalize(uVelocity+1e-4)*.25*k;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*o,1.);}`,
        fs: 'varying vec4 vC;void main(){gl_FragColor=vC;}',
      }),
    ),
    6,
  );
  return { mesh, velocity: uniforms.uVelocity.value };
}

export function createEffects() {
  const rings = createRings();
  const sparks = createSparks();
  const mist = createMist();
  const bubbles = createBubbles();
  const sonar = createSonar();
  const dust = createDust();
  const ribbons = [];
  const out = v3();
  const aside = v3();

  return {
    /** everything there is to draw */
    get meshes() {
      return [rings, sparks, mist, bubbles, sonar, dust, ...ribbons].map(({ mesh }) => mesh);
    },
    ring: rings.add,
    sparks: sparks.burst,
    bubbles: bubbles.add,
    sonar: sonar.send,
    /** The breath out of the real blowholes, for animals that have any. strength 0..1 */
    blow(animal, strength = 1) {
      const breath = BREATH[animal.species];
      const holes = animal.blowholes;
      if (!breath || !holes?.length) return;
      const depth = animal.depth ?? SPECIES[animal.species].length * 0.1;
      const speed = breath.height * depth * 3.4 * (0.7 + 0.3 * strength); // the push fades with 3.4 a second, so this is how high it rises
      for (let n = 0; n < breath.puffs; n++) {
        const up = (n + 0.5) / breath.puffs;
        const wide = breath.spread * (0.4 + up);
        const angle = chance() * TAU;
        out
          .copy(animal.up)
          .addScaledVector(animal.forward, breath.lean + cos(angle) * wide * chance())
          .addScaledVector(animal.right, -breath.left + sin(angle) * wide * chance())
          .normalize()
          .multiplyScalar(speed * (0.25 + 0.75 * up))
          .addScaledVector(animal.forward, (animal.speed ?? 0) * 0.55);
        aside.copy(holes[n % holes.length]);
        mist.puff(
          aside,
          out,
          breath.seconds * chance.span(0.75, 1.15),
          depth * 0.12,
          depth * breath.size * (0.5 + 0.8 * up),
          0.5 + 0.5 * strength,
        );
      }
      mist.changed();
    },
    trails(count) {
      const trail = createTrails(count);
      ribbons.push(trail);
      return trail;
    },
    /** eye: where the camera is, velocity: how fast the eye moves, in units a second */
    update(dt, { velocity } = {}) {
      rings.update(dt);
      sonar.update(dt);
      if (velocity) dust.velocity.copy(velocity);
    },
    dispose() {
      ribbons.forEach((trail) => trail.dispose());
      for (const { mesh } of [rings, sparks, mist, bubbles, sonar, dust]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
