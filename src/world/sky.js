// The deep sky: gas and dust painted once into a cube map, and thousands of stars.
import * as THREE from 'three';
import { linear, pow, round, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { direction } from '../data/voyages/solar/moons.js';
import { paintCube, prepareCube } from '../render/bake.js';
import { add, attribute, createMaterial, GLOW } from '../render/material.js';
import { byTier, shared } from '../render/stage.js';

/** The plane in which gas and stars crowd: band is its axis, core the brightest place in it, which is moved into the plane */
const planeOf = (axis, brightest) => {
  const band = axis.normalize();
  return { band, core: brightest.addScaledVector(band, -brightest.dot(band)).normalize() };
};
const INVENTED = planeOf(v3(0.3, 0.8, -0.52), v3(-0.86, 0.02, -0.5));
/** The Milky Way lies where it lies in the sky of Earth. These are its north pole and its middle, right ascension and declination */
const REAL = planeOf(direction(192.86, 27.13), direction(266.42, -29.01));
/** natural: see createSky() */
const planeFor = (natural) => (natural ? REAL : INVENTED);

// two styles in one: clouds of coloured gas (outrun), or the Milky Way as it is seen from here. uNatural mixes them
const PAINTED = `
uniform vec3 uCool[2],uWarm[2];uniform float uNatural;uniform vec3 uBand,uCore;
vec4 paint(vec3 d){
  vec3 p=d*1.55+vec3(4.,1.,7.),s=normalize(uSunP+1e-4); // our own Sun stands right in the middle, and nothing has no direction
  vec3 q=vec3(fb(p+1.7,5),fb(p+9.2,5),fb(p+17.3,5)),r=vec3(fb(p*1.3+1.9*q+3.1,5),fb(p*1.3+1.9*q+8.4,5),fb(p*1.3+1.9*q+15.,5));
  float n=.5+.62*fb(p*1.15+2.3*r,7),f=pow(max(0.,1.-abs(fb(p*2.1+1.6*r+5.,6))),9.),sd=.5+.5*dot(d,s);
  float off=dot(d,uBand),band=exp(-pow(abs(off*2.3+.35*q.x),2.)),gas=smoothstep(.50,.98,n*(.70+.62*band));
  vec3 cool=mix(uCool[0],uCool[1],smoothstep(-.25,.35,r.y)),warm=mix(uWarm[0],uWarm[1],smoothstep(-.05,.45,r.z));
  vec3 c=mix(cool,warm,smoothstep(.30,.80,sd*.55+n*.55))*gas*(.55+.9*band);
  c+=warm*f*gas*.55;c+=vec3(.10,.07,.17)*band*(.20+.8*smoothstep(.35,.7,n))*.55;
  c*=1.-.86*smoothstep(.10,.46,fb(p*2.7+1.2*q+21.,6)+.10*band)*band; // dust lanes
  if(uNatural>0.){
    float core=max(dot(d,uCore),0.),bulge=pow(core,5.),wide=.16+.20*bulge,x=off+.05*q.x;
    float light=exp(-x*x/(wide*wide))*(.30+.55*pow(abs(.5+.5*dot(d,uCore)),2.)+1.1*bulge),grains=.75+.5*fb(d*21.+3.,5)+.35*n;
    float lane=smoothstep(-.02,.30,fb(d*vec3(3.1,3.1,3.1)+1.4*q+9.,8)+.30*exp(-pow(abs((off+.012*r.x)/.055),2.))-.06)*exp(-pow(abs(x/(wide*1.15)),2.));
    vec3 milk=mix(vec3(.30,.34,.46),vec3(.62,.50,.36),bulge*.9+.15)*light*grains*.40;
    milk=mix(milk,milk*vec3(.16,.10,.07),lane*.92);
    milk+=vec3(.55,.10,.13)*smoothstep(.30,.52,fb(d*6.3+30.,5))*light*.22;
    c=mix(c,milk,uNatural);
  }
  return vec4(sqrt(clamp(c*.80,0.,1.)),1.);
}`;

const DOME = {
  vs: 'varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww;}',
  fs: `varying vec3 vD;uniform samplerCube uSky;uniform float uNatural;void main(){
  vec3 d=normalize(vD),s=normalize(uSunP-cameraPosition),t=textureCube(uSky,d).rgb;
  float n=VOL(d*.62+.2).r*.7+VOL(d*1.9).g*.3;
  gl_FragColor=vec4(glow(d,s)*mix(mix(.45,1.55,smoothstep(.34,.68,n)),.35,uNatural)+t*t*(.72+.45*uLife*(1.-uNatural)),500.);
}`,
};
// aK: how bright, phase of its twinkling, colour. uPx: how large the picture is compared with one of 1080 lines
// They stand as far away as a depth can say, z = w. Even a hair closer they would shine through far worlds, above all when you are small and see everything
// through a close near plane
const STARS = {
  vs: `attribute vec3 aK;uniform float uPx;varying vec4 vC;void main(){
  gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position.z=gl_Position.w;
  float tw=.82+.18*sin(uT*(.7+aK.z*2.)+aK.y);gl_PointSize=(2.6+aK.x*15.)*uPx;
  vec3 c=aK.z<.30?vec3(.62,.78,1.):aK.z<.62?vec3(1.):aK.z<.84?vec3(1.,.82,.62):vec3(1.,.58,.52);vC=vec4(c*(.20+aK.x*3.2)*tw,aK.x);
}`,
  fs: `varying vec4 vC;void main(){
  vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q),f=exp(-d*mix(5.5,34.,vC.a))+vC.a*.32*(exp(-abs(q.x)*60.)*exp(-abs(q.y)*5.)+exp(-abs(q.y)*60.)*exp(-abs(q.x)*5.));
  gl_FragColor=vec4(vC.rgb*f*(1.-smoothstep(.7,1.,d)),1.);
}`,
};

/** builds the shader that paints the sky */
export const prepareSky = () => prepareCube(PAINTED);

/** the painted gas */
const paintGas = ({ seed, cool, warm, natural }) =>
  paintCube(byTier(512, 1024, 1024), PAINTED, {
    uniforms: {
      uSeed: { value: v3(seed * 13, seed * 7, 0) },
      uCool: { value: cool.map(linear) },
      uWarm: { value: warm.map(linear) },
      uNatural: { value: natural },
      uBand: { value: planeFor(natural).band },
      uCore: { value: planeFor(natural).core },
    },
  });

function createDome(natural) {
  const material = createMaterial({
    uniforms: { uNatural: { value: natural } },
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    ...DOME,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), material);
}

function scatterStars({ seed, stars, natural }, size) {
  const random = createRandom(77 + seed);
  const { band } = planeFor(natural);
  const count = round(byTier(3200, 6500, 9000) * stars);
  const places = [];
  const kinds = [];
  const d = v3();
  for (let i = 0; i < count; i++) {
    random.ball(d).normalize();
    // more of them along the band
    if (random() < 0.45) d.addScaledVector(band, -d.dot(band) * random.span(0.4, 0.95)).normalize();
    places.push(d.x, d.y, d.z);
    kinds.push(pow(random(), 9), random() * TAU, random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute('aK', attribute(kinds, 3));
  return new THREE.Points(geometry, createMaterial({ ...GLOW, uniforms: { uPx: size }, ...STARS }));
}

/** cool, warm: two colours each for the gas. natural: 0 clouds of coloured gas, 1 the Milky Way as it is seen from here. stars: how many, 1 is normal */
export function createSky({ cool = ['#2a1f62', '#1c6581'], warm = ['#ac2d7a', '#e77249'], natural = 0, stars = 1, seed = 0 }, parent) {
  const gas = paintGas({ seed, cool, warm, natural });
  shared.uSky.value = gas.texture;
  const size = { value: 1 };
  const parts = [add(createDome(natural), -100, parent), add(scatterStars({ seed, stars, natural }, size), -90, parent)];
  return {
    /** the height of the picture / 1080. Whoever resizes it has to set this, so that stars stay as large as they are */
    size,
    dispose() {
      gas.dispose();
      for (const part of parts) {
        part.geometry.dispose();
        part.material.dispose();
        parent.remove(part);
      }
    },
  };
}
