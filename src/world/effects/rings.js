// Rings of light that grow out of a singer, a gate or a world that wakes up.
import * as THREE from 'three';
import { clamp, lerp, pow, v3 } from '../../core/math.js';
import { createPool } from './pool.js';

const MOST = 48; // rings at the same time

export function createRings() {
  const pool = createPool(MOST, ['aPlace', 'aAxis', 'aColour'], {
    side: THREE.DoubleSide,
    vs: `attribute vec4 aPlace,aAxis,aColour;varying vec2 vQ;varying vec4 vC;
      void main(){vec3 d=normalize(aAxis.xyz+1e-5),a=normalize(cross(d,abs(d.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),b=cross(d,a);vQ=position.xy*1.3;
      vC=vec4(aColour.rgb*aAxis.w,aColour.a);
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(aPlace.xyz-cameraPosition+(a*vQ.x+b*vQ.y)*max(aPlace.w,0.)),1.);}`,
    fs: `varying vec2 vQ;varying vec4 vC;
      void main(){float r=length(vQ),n=VOL(vec3(vQ*.35,uT*.05)).g,k=exp(-pow((r-1.)/vC.a,2.))+.30*exp(-pow((r-.90)/(vC.a*1.6),2.));
      gl_FragColor=vec4(vC.rgb*k*(.55+.9*n),1.);}`,
  });
  const { aPlace, aAxis, aColour } = pool.slots;
  const rings = Array.from({ length: MOST }, () => ({
    age: 1,
    seconds: 0,
    position: v3(),
    direction: v3(0, 1, 0),
    from: 0,
    to: 0,
    speed: 0,
    power: 1,
  }));
  return {
    mesh: pool.mesh,
    /**
     * @param {THREE.Vector3} position  its middle
     * @param {THREE.Vector3} direction  its axis, and where it flies
     * @param {[from: number, to: number, seconds: number, colour: THREE.Vector3, more?: { width?: number, speed?: number, power?: number }]} growth
     *   the radius at the beginning and in the end, how long it takes, its light. width: of the line, as a share of the radius. speed: units a second.
     *   power: how bright it begins
     */
    add(position, direction, ...growth) {
      const [from, to, seconds, colour, { width = 0.05, speed = 0, power = 1 } = {}] = growth;
      const i = pool.next();
      const ring = rings[i];
      ring.position.copy(position);
      ring.direction.copy(direction);
      Object.assign(ring, { from, to, seconds, speed, power, age: 0 });
      aColour.setXYZW(i, colour.x, colour.y, colour.z, width);
      aColour.needsUpdate = true;
    },
    update(dt) {
      rings.forEach((ring, i) => {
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
  };
}
