// The single animals on the screen: how each kind moves its body, and the light on its skin. The closest ones are drawn with a finer shape than the others.
import * as THREE from 'three';
import { PLACE, show, STRIDE } from '../../../core/crowd.js';
import { clamp, TAU, v3 } from '../../../core/math.js';
import { add, createMaterial } from '../../../render/material.js';
import { byTier } from '../../../render/stage.js';
import { TINT } from '../colours.js';

const FINEST = 60; // body lengths. Nobody farther away than this needs the finer shape

/**
 * How a body moves, in the vertex shader. It changes the corner p of a body that looks along +z and is one unit long. aE: which part of the body it belongs
 * to, see prey.js, k: the phase of its beat, b: 0 at the head, 1 at the tail
 */
const MOVES = {
  // the body sways up and down, and the legs row
  krill: 'p.y+=sin(k-p.z*3.6)*.035;if(aE>.58&&aE<.70)p.z+=sin(k*2.+position.z*11.)*.08*smoothstep(.60,.69,aE);',
  // it hangs still, and with every jump the long feelers fold back along the body
  copepod: 'if(aE>.70&&aE<.82){float row=pow(.5+.5*sin(k),6.);p.z-=abs(p.x)*row*.9;p.x*=1.-.6*row;}',
  fish: 'p.x+=sin(k-b*5.)*.085*smoothstep(.1,1.,b)*aM.w;',
  // the same wave, but it runs up and down
  flatfish: 'p.y+=sin(k-b*5.5)*.085*(.25+.75*b)*aM.w;',
  // the mantle fills and empties, and the arms open and close with it
  squid: 'float puff=.5+.5*sin(k);p.xy*=1.+.16*puff*step(p.z,.2);if(aE>.58)p.xy*=1.+.6*puff*smoothstep(.2,.65,p.z);',
};
/** the code of the one entry in a table that a number stands for */
const pick = (number, table) =>
  Object.values(table)
    .map((code, i) => `if(${number}<${i}.5){${code}}`)
    .join('else ');
const VERTEX = `${PLACE}attribute float aE;uniform float uMove,uLong,uBack,uBeats;centroid varying vec3 vW,vN;varying vec4 vK;
void main(){vec3 X,Y,F;float turn;vec3 r=place(0.,X,Y,F,turn);
  float seed=fract(aP.w)/.99,k=aH.w+uLate*uBeats*(.3+.8*aM.w),b=.5-position.z;if(uBack>.5){F=-F;X=-X;}
  vec3 p=position,n=normal;
  ${pick('uMove', MOVES)}
  p.x+=clamp(turn*.04,-.2,.2)*b*b*(uBack>.5?-1.:1.);
  float far=length(r);r+=(X*p.x+Y*p.y+F*p.z)*uLong*(.8+.4*seed)*aT.w;vW=cameraPosition+r;vN=X*n.x+Y*n.y+F*n.z;
  // the smaller they are in the picture, the more they are only a light
  vK=vec4(aE,seed,position.y,1.-smoothstep(.006,.034,uLong/far));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);}`;

/** light on the skin of a fish */
const LIT = 'c=skin*(ambient(n,L)*1.2+SUNLIGHT*nl*.4)+SUNLIGHT*shine(n,V,L,.22)*.9+t*(rim*.35+.5*exp(-pow(abs(vK.z)/.014,2.)));';
/**
 * What a body looks like, in the fragment shader. It sets the colour c. t: its own colour, n: normal, V: to the eye, L: to the sun, nv, nl: how much the skin
 * faces them, rim: 1 at the outline, vK.x: aE, vK.z: 0 in the middle, the back is up
 */
const SKINS = {
  // clear as glass, with dark rings and a gut that shines through
  krill: `float gut=exp(-pow(abs(vK.x-.13)/.075,2.)),ring=vK.x<.17?1.:mix(.42,1.,smoothstep(.0,.35,fract(vK.x*26.)));t*=ring;
    c=t*(.07+.62*rim)+mix(t,vec3(1.,.42,.22),.45)*gut*.34*nv+ambient(n,L)*.35*(.4+t)+SUNLIGHT*(nl*.06+shine(n,V,L,.28)*.5);`,
  // glass as well, with a red drop of oil inside
  copepod: `float oil=exp(-pow(abs(vK.x-.20)/.10,2.));
    c=t*(.05+.55*rim)+mix(t,vec3(1.,.16,.05),.75)*oil*.62*nv+ambient(n,L)*.3*(.4+t)+SUNLIGHT*(nl*.06+shine(n,V,L,.24)*.6);`,
  // silver with a dark back, and a line of light along the flank
  silver: `vec3 skin=mix(vec3(.62,.70,.80),vec3(.03,.07,.12),smoothstep(-.015,.07,vK.z));${LIT}`,
  // the same with a row of dark spots
  spotted: `float speck=smoothstep(.30,.16,length(vec2(fract(vK.x*17.)-.5,(vK.z-.030)*17.)))*step(.09,vK.x);
    vec3 skin=mix(vec3(.66,.72,.78),vec3(.03,.10,.16),smoothstep(.0,.075,vK.z))*(1.-.85*speck);${LIT}`,
  // as in the sea: silver with a blue-green back and black spots on it. Only a shimmer of pink on the flank, they turn red in the rivers
  salmon: `vec3 skin=mix(vec3(.74,.74,.74),vec3(.76,.62,.62),smoothstep(-.06,.0,vK.z));skin=mix(skin,vec3(.03,.09,.11),smoothstep(.015,.075,vK.z));
    skin*=1.-.7*step(.03,vK.z)*step(.93,h21(floor(vec2(vK.x*70.,vK.z*110.))));${LIT}`,
  // a brown and mottled back over silver, with a pale line along the flank
  cod: `
    float spots=h21(floor(vec2(vK.x*46.,vK.z*64.)+floor(vK.y*9.)));
    vec3 skin=mix(vec3(.66,.67,.68),mix(vec3(.17,.13,.06),vec3(.36,.29,.15),spots),smoothstep(.0,.05,vK.z));
    skin=mix(skin,vec3(.75,.72,.62),.8*exp(-pow(abs(vK.z-.012)/.006,2.)));${LIT}`,
  // dark above and only a little paler below
  halibut: `
    float spots=h21(floor(vec2(vK.x*34.,vK.y*7.+vK.z*30.)));
    vec3 skin=mix(vec3(.30,.27,.26),mix(vec3(.09,.075,.07),vec3(.17,.14,.12),spots),smoothstep(-.008,.012,vK.z));
    ${LIT}`,
  // red, with bands that light up and go out
  squid: `c=mix(vec3(.5,.10,.12),t,.4)*(.16+.55*rim)+t*pow(max(0.,sin(vK.x*90.+uT*4.)),12.)*.5+SUNLIGHT*(nl*.05+shine(n,V,L,.3)*.5);`,
};
// black, only that of a copepod is red
const EYE = 'c=(vK.x<.935?vec3(.55,.02,.01):vec3(.004))+vec3(.9)*pow(clamp(dot(reflect(-V,n),normalize(vec3(.2,.9,.3))),0.,1.),40.);';
const FIN = 'c=t*.55+SUNLIGHT*.03;';
const FRAGMENT = `${TINT}uniform float uSkin,uClear;centroid varying vec3 vW,vN;varying vec4 vK;
void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW);if(dot(n,V)<0.)n=-n;
  float nv=clamp(dot(n,V),0.,1.),rim=pow(1.-nv,2.2),nl=clamp(dot(n,L),0.,1.);vec3 t=tint(vK.y),c;
  if(vK.x>.9)${EYE}
  else if(vK.x>.5)${FIN}
  else ${pick('uSkin', SKINS)}
  SOLID(c+tint(vK.y)*vK.w*mix(.22,.62,uClear));}`;

/** animals that are drawn with the same shape */
function createList(material, room, parent) {
  const geometry = new THREE.InstancedBufferGeometry();
  const data = new Float32Array(room * STRIDE);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE).setUsage(THREE.DynamicDrawUsage);
  ['aP', 'aM', 'aH', 'aT'].forEach((name, i) => geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const mesh = add(new THREE.Mesh(geometry, material), 0, parent);
  return {
    mesh,
    room,
    /** show() in core/crowd.js writes the animals in here */
    data,
    get isEmpty() {
      return geometry.instanceCount === 0;
    },
    wear(shape) {
      geometry.setIndex(shape.index);
      for (const [name, points] of Object.entries(shape.attributes)) geometry.setAttribute(name, points);
      geometry.instanceCount = 0;
    },
    /** hands the first `count` over to the graphics card */
    send(count) {
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * STRIDE);
      buffer.needsUpdate = count > 0;
    },
  };
}

/**
 * Draws one group. most: how many it can be. standAt(uniforms, lens): writes from where and along which axes their places are counted, seen from the
 * camera, to uFrom and uAxes. Places of small animals never go to the graphics card any other way, or they would tremble far out in space
 */
export function createPicture(crowd, most, parent, standAt) {
  const uniforms = {
    uFrom: { value: v3() },
    uAxes: { value: new THREE.Matrix3() },
    uUp: { value: v3(0, 1, 0) },
    uLean: { value: 0.12 },
    uLate: { value: 0 },
    uMove: { value: 0 }, // the number of an entry in MOVES
    uSkin: { value: 0 }, // and of one in SKINS
    uClear: { value: 0 }, // 1: clear as glass, so from afar more of it is light
    uLong: { value: 0.26 },
    uBack: { value: 0 },
    uBeats: { value: 1 },
  };
  const material = createMaterial({ side: THREE.DoubleSide, uniforms, vs: VERTEX, fs: FRAGMENT });
  const close = createList(material, byTier(40, 90, 160), parent);
  const others = createList(material, most, parent);
  const lens = v3();
  for (const { mesh } of [close, others])
    mesh.onBeforeRender = (renderer, scene, camera) => standAt(uniforms, lens.setFromMatrixPosition(camera.matrixWorld));
  let reach = 9; // units. Whoever is closer to the eye is drawn with the finer shape

  return {
    /** Another kind of food. shapes: the fine one and the other. isBackward: they swim with their back first */
    wear(shapes, { move, skin, size, beat, hops }, isBackward) {
      uniforms.uMove.value = Object.keys(MOVES).indexOf(move);
      uniforms.uSkin.value = Object.keys(SKINS).indexOf(skin);
      uniforms.uClear.value = hops ? 1 : 0;
      uniforms.uLong.value = size;
      uniforms.uBeats.value = beat * TAU;
      uniforms.uBack.value = isBackward ? 1 : 0;
      close.wear(shapes[0]);
      others.wear(shapes[1]);
    },
    clear() {
      for (const list of [close, others]) list.send(0);
    },
    /** in between two steps of the crowd every body glides on. seconds: since the next one was due, never above 0 */
    glide(seconds) {
      uniforms.uLate.value = seconds;
    },
    /** the animals have moved. eye: seen from where their places are counted */
    send(eye, { size }) {
      if (!crowd.n && others.isEmpty && close.isEmpty) return;
      const near = show(crowd, eye, reach, close.data, others.data);
      // as many as there is room for
      reach = clamp(reach * (near === close.room ? 0.88 : 1.05), 0.5, size * FINEST);
      close.send(near);
      others.send(crowd.n - near);
    },
    dispose() {
      for (const { mesh } of [close, others]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      material.dispose();
    },
  };
}
