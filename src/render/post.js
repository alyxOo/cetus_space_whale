// The picture is drawn in several passes: the solid world with distances in alpha, the gas clouds marched through it,
// a soft glow in seven sizes, shafts of light from the sun, colours, and smooth edges at the end.
import * as THREE from 'three';
import { max, min, round, smoothstep, v3 } from '../core/math.js';
import { drawPass, FLAT } from './bake.js';
import { enterFog, FOG, FOG_FROM, isShut } from './fog.js';
import { GAS, HIDDEN, MAX_CLOUDS } from './gas.js';
import { COMMON } from './glsl.js';
import { PLUMES, plumeUniforms, showPlumes } from './plumes.js';
import { camera, renderer, scene, shared } from './stage.js';
import { BEAMS, BEAMS_FROM, dive, SEA } from './water.js';

const pass = (fs, uniforms, o = {}) =>
    new THREE.ShaderMaterial({
      vertexShader: FLAT,
      fragmentShader: 'varying vec2 vU;' + fs,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      ...o,
    }),
  tx = () => ({ value: null }),
  px = () => ({ value: new THREE.Vector2() });
/** what the player can choose without a new size: see dressPicture() */
const style = { uGlowing: { value: 1 }, uFilm: { value: 1 }, uBright: { value: 1 }, uSmooth: { value: 1 } };
let hasShafts = true;
const N = MAX_CLOUDS,
  vecs = () => ({ value: Array.from({ length: N }, () => v3()) });
/** where the eye is and what it sees: the picture so far, the axes of the camera, and how wide it looks */
const view = {
  uMain: tx(),
  uCam: { value: v3() },
  uRt: { value: v3() },
  uUp: { value: v3() },
  uFw: { value: v3() },
  uTan: px(),
  uSteps: { value: 18 },
};
// march through the clouds, nearest first, and stop at whatever stands in the way. Behind a black hole they fade away as its own picture takes over
const gas = pass(
  COMMON +
    GAS +
    HIDDEN +
    'uniform vec3 uCam;' +
    PLUMES +
    `uniform sampler2D uMain;uniform vec4 uHole;uniform int uCount;uniform float uKind[${N}];uniform vec3 uRt,uUp,uFw;uniform vec2 uTan;uniform vec4 uN[${N}];uniform vec3 uNs[${N}],uNa[${N}],uNb[${N}];uniform float uSteps;
        void main(){vec3 rd=normalize(uFw+uRt*(vU.x*2.-1.)*uTan.x+uUp*(vU.y*2.-1.)*uTan.y),C=vec3(0.);float T=1.,far=texture2D(uMain,vU).a*1000.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 h=uHole.xyz-uCam;float R=uHole.w,hole=dot(h,rd),left=R>0.?1.-hidden(length(h-rd*hole)/R,hole/R,length(h)/R):1.;
      plumes(rd,far,j,C,T);
      for(int c=0;c<uCount;c++){if(T<.03)break;vec3 k=uNs[c]/uN[c].w,o=(uCam-uN[c].xyz)*k,d=rd*k;float A=dot(d,d),B=dot(o,d),D=B*B-A*(dot(o,o)-1.);if(D<=0.)continue;D=sqrt(D);float t0=max((-B-D)/A,0.),t1=min((-B+D)/A,far);if(t1<=t0)continue;
        vec3 L=normalize(uSunP-uN[c].xyz),s1=L*uN[c].w*.12,s2=L*uN[c].w*.34;float dt=(t1-t0)/uSteps,t=t0+dt*j,fw=pow(max(dot(rd,L),0.),6.);
        for(float i=0.;i<uSteps;i++){float seen=t>hole?left:1.;if(seen<.004)break;vec3 p=uCam+rd*t,q=o+d*t;float g=gas(p,q,uKind[c])*smoothstep(12.,uN[c].w*.16,t);
          if(g>.004){float sh=exp(-thinGas(p+s1,q+s1*k,uKind[c])*2.3-thinGas(p+s2,q+s2*k,uKind[c])*2.1),al=seen*(1.-exp(-g*dt*4.1/uN[c].w));
            vec3 e=uNb[c]*(.60+.9*(1.-sh))+uNa[c]*SUNLIGHT*sh*(.13+.34*fw)+uNa[c].zxy*.09*g;e+=uNa[c]*pow(g,3.)*.16;C+=T*al*e;T*=1.-al;if(T<.03)break;}
          t+=dt;}}
      gl_FragColor=vec4(C,T);}`,
  {
    ...view,
    uN: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
    uNs: vecs(),
    uNa: vecs(),
    uNb: vecs(),
    uCount: { value: 0 },
    uKind: { value: new Array(N).fill(0) },
    uHole: { value: new THREE.Vector4() },
    uPlumeSteps: { value: 16 },
    ...plumeUniforms,
    ...shared,
    ...SEA,
  },
);
// under water light comes down in shafts instead
const beams = pass(COMMON + BEAMS, { ...view, ...shared, ...SEA, ...BEAMS_FROM });
// the clouds of a giant lie before everything else, so they cover what is in the picture of the gas already
const fog = pass(
  COMMON + FOG,
  { ...view, ...shared, ...SEA, ...FOG_FROM },
  {
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.SrcAlphaFactor,
  },
);
const soft = pass(
  `uniform sampler2D uMain,uGas;uniform vec2 uGp;void main(){vec4 s=vec4(0.);float w=0.,z=texture2D(uMain,vU).a;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 o=vec2(x,y),u=vU+uGp*o;float d=texture2D(uMain,u).a,k=exp(-dot(o,o)*.55)*exp(-abs(log((d+.001)/(z+.001)))*6.)+1e-5;s+=texture2D(uGas,u)*k;w+=k;}gl_FragColor=s/w;}`,
  { uMain: tx(), uGas: tx(), uGp: px() },
);
const mixin = `uniform sampler2D uTex,uGas;uniform vec2 uGp;vec4 fog(vec2 u){vec2 q=u/uGp-.5,i=floor(q),f=q-i;float z=texture2D(uTex,u).a,w=0.;vec4 s=vec4(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++){vec2 o=vec2(x,y),v=(i+o+.5)*uGp;float d=texture2D(uTex,v).a,k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*exp(-abs(log((d+.001)/(z+.001)))*9.)+1e-5;s+=texture2D(uGas,v)*k;w+=k;}return s/w;}`;
const first = pass(
  `uniform sampler2D uTex,uGas;uniform vec2 uPx;vec3 s(float x,float y){return min(texture2D(uTex,vU+uPx*vec2(x,y)).rgb,vec3(14.));}void main(){vec4 f=texture2D(uGas,vU);vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.25*f.a+f.rgb;float m=max(c.r,max(c.g,c.b));if(!(m<1e4))c=vec3(0.);gl_FragColor=vec4(c*smoothstep(.10,1.5,m),1.);}`,
  { uTex: tx(), uGas: tx(), uPx: px() },
);
const down = pass(
  `uniform sampler2D uTex;uniform vec2 uPx;vec3 s(float x,float y){return texture2D(uTex,vU+uPx*vec2(x,y)).rgb;}void main(){gl_FragColor=vec4(s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625,1.);}`,
  { uTex: tx(), uPx: px() },
);
const rise = pass(
  `uniform sampler2D uTex;uniform vec2 uPx;vec3 s(float x,float y){return texture2D(uTex,vU+uPx*vec2(x,y)).rgb;}void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.,.80);}`,
  { uTex: tx(), uPx: px() },
  { transparent: true, blending: THREE.AdditiveBlending },
);
const last = pass(
  mixin +
    `uniform sampler2D uGlow,uRay;uniform vec3 uSunV;uniform vec2 uPx;uniform float uT,uFast,uCrisp,uGlowing,uFilm,uBright;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec2 u=vU,d=u-.5;float r=dot(d,d),k=r*(.0016+.010*uFast)*uFilm,n=h(gl_FragCoord.xy+fract(uT)*61.);vec3 c;c.r=texture2D(uTex,u+d*k).r;c.g=texture2D(uTex,u).g;c.b=texture2D(uTex,u-d*k).b;
      if(uCrisp>0.){vec3 e=(texture2D(uTex,u+uPx*vec2(1.,0.)).rgb+texture2D(uTex,u-uPx*vec2(1.,0.)).rgb+texture2D(uTex,u+uPx*vec2(0.,1.)).rgb+texture2D(uTex,u-uPx*vec2(0.,1.)).rgb)*.25;c+=clamp(c-e,-.12,.12)*uCrisp;c=max(c,0.);}
      vec4 f=fog(u);c=c*f.a+f.rgb;c+=texture2D(uGlow,u).rgb*.085*uGlowing;
      if(uSunV.z>0.){vec2 e=(uSunV.xy-u)*.060,p=u+e*(n-.5);vec3 y=vec3(0.);float g=1.;for(int i=0;i<13;i++){p+=e;y+=texture2D(uRay,p).rgb*g;g*=.88;}c+=y*vec3(1.,.55,.60)*uSunV.z*.0085;}
      c*=(1.02-r*.58*uFilm)*uBright;float l=dot(c,vec3(.25,.60,.15));c=max(mix(vec3(l),c,1.10),0.)*1.06;
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,
  {
    uTex: tx(),
    uGas: tx(),
    uGp: px(),
    uGlow: tx(),
    uRay: tx(),
    uSunV: { value: v3() },
    uPx: px(),
    uT: shared.uT,
    uFast: { value: 0 },
    uCrisp: { value: 0 },
    ...style,
  },
);
// last step: smooth the stairs that are left on high-contrast edges (after Timothy Lottes' FXAA), then a breath of grain
const smooth = pass(
  `uniform sampler2D uTex;uniform vec2 uPx;uniform float uT,uSmooth,uFilm;float l(vec2 o){return texture2D(uTex,vU+uPx*o).a;}
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){float m=l(vec2(0.)),n=l(vec2(0.,1.)),s=l(vec2(0.,-1.)),e=l(vec2(1.,0.)),w=l(vec2(-1.,0.)),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),r=hi-lo;vec2 u=vU;
      if(uSmooth>0.&&r>max(.028,hi*.10)){float ne=l(vec2(1.,1.)),nw=l(vec2(-1.,1.)),se=l(vec2(1.,-1.)),sw=l(vec2(-1.,-1.));
        float H=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),V=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);bool hz=H>=V;
        float a=hz?s:w,b=hz?n:e,ga=abs(a-m),gb=abs(b-m);vec2 sd=hz?vec2(0.,uPx.y):vec2(uPx.x,0.),al=hz?vec2(uPx.x,0.):vec2(0.,uPx.y);float av=.5*(b+m),g=max(ga,gb)*.25;if(ga>=gb){sd=-sd;av=.5*(a+m);}
        vec2 p=vU+sd*.5,p1=p-al,p2=p+al;float e1=texture2D(uTex,p1).a-av,e2=texture2D(uTex,p2).a-av;bool d1=abs(e1)>=g,d2=abs(e2)>=g;
        for(int i=0;i<9;i++){float k=i<3?1.:i<6?1.6:3.2;if(!d1){p1-=al*k;e1=texture2D(uTex,p1).a-av;d1=abs(e1)>=g;}if(!d2){p2+=al*k;e2=texture2D(uTex,p2).a-av;d2=abs(e2)>=g;}if(d1&&d2)break;}
        float q1=hz?vU.x-p1.x:vU.y-p1.y,q2=hz?p2.x-vU.x:p2.y-vU.y;bool c1=q1<q2;float o=.5-min(q1,q2)/(q1+q2);if(((c1?e1:e2)<0.)==(m-av<0.))o=0.;
        float f=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/r,0.,1.);f=f*f*(3.-2.*f);u+=sd*max(o,f*f*.55);}
      gl_FragColor=vec4(texture2D(uTex,u).rgb+(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.011*uFilm,1.);}`,
  { uTex: tx(), uPx: px(), uT: shared.uT, ...style },
);

const options = {
  type: THREE.HalfFloatType,
  format: THREE.RGBAFormat,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: false,
  stencilBuffer: false,
};
const scratch = v3();
const toSun = v3();
const forward = v3();
let main = null,
  corner = null, // a tiny copy of the main picture, for rehearse()
  gasRaw = null,
  gasSmooth = null,
  finished = null,
  glow = [];

/** everything drawPicture() uses, to compile it early */
export const pictureMaterials = [gas, beams, fog, soft, first, down, rise, last, smooth];

/** width, height: size of the 3D picture. outWidth, outHeight: size of the canvas. gasScale: resolution of the gas compared with the picture */
export function resizePictures({ width, height, samples, gasScale, outWidth, outHeight, steps }) {
  for (const t of [main, gasRaw, gasSmooth, finished, ...glow]) t?.dispose();
  main = new THREE.WebGLRenderTarget(width, height, { ...options, depthBuffer: true, samples, resolveDepthBuffer: false });
  gasRaw = new THREE.WebGLRenderTarget(max(2, round(width * gasScale)), max(2, round(height * gasScale)), options);
  gasSmooth = gasRaw.clone();
  finished = new THREE.WebGLRenderTarget(outWidth, outHeight, { ...options, type: THREE.UnsignedByteType });
  glow = [];
  // half as large each time, down to a few pixels. The first one is always there, however small the window is
  for (let i = 0, w = width, h = height; i < 7 && (!i || min(w, h) > 10); i++) {
    w = max(2, w >> 1);
    h = max(2, h >> 1);
    glow.push(new THREE.WebGLRenderTarget(w, h, options));
  }
  view.uSteps.value = steps;
  gas.uniforms.uPlumeSteps.value = max(10, steps);
}

/** smooth: soften edges. glow: 0..1. shafts: light that falls past things. film: grain, coloured fringes and dark corners. brightness: times the light */
export function dressPicture({ smooth: isSmooth, glow: glowing, shafts, film, brightness }) {
  style.uSmooth.value = isSmooth ? 1 : 0;
  style.uGlowing.value = glowing;
  style.uFilm.value = film ? 1 : 0;
  style.uBright.value = brightness;
  hasShafts = shafts;
}

/**
 * Draws an object once where nobody sees it, also what is hidden in it. Shapes and pictures move to the graphics card then,
 * and some drivers finish their shaders only now, so that nothing stutters when it really appears
 */
export function rehearse(object) {
  const samples = main?.samples ?? 4;
  if (corner?.samples !== samples) {
    corner?.dispose();
    corner = new THREE.WebGLRenderTarget(8, 8, { ...options, depthBuffer: true, samples, resolveDepthBuffer: false });
  }
  const shy = [];
  const empty = [];
  object.traverse((o) => {
    if (!o.visible) shy.push(o);
    if (o.geometry?.instanceCount === 0) empty.push(o.geometry);
  });
  for (const o of shy) o.visible = true;
  for (const geometry of empty) geometry.instanceCount = 1;
  renderer.setRenderTarget(corner);
  renderer.clear();
  renderer.render(object, camera);
  for (const o of shy) o.visible = false;
  for (const geometry of empty) geometry.instanceCount = 0;
}

const sunlight = v3();
/** the solid world. In a sea everything sinks into the water, and there as well as in the clouds of a giant the light of the sun is weaker */
function drawWorld(water, mist) {
  shared.uUnder.value = water ? 1 : 0;
  sunlight.copy(shared.uSunlight.value);
  if (water) dive(water, camera.position, shared.uSunlight.value);
  if (mist) enterFog(mist, camera.position, shared.uSunlight.value);
  renderer.setRenderTarget(main);
  renderer.clear();
  renderer.render(scene, camera);
  shared.uSunlight.value.copy(sunlight);
}

/**
 * clouds: the gas clouds of the world. plumes: steam and ash close by, see plumes.js. water: the sea that the eye swims in, see water.js, or null. mist: the
 * clouds of a giant around the eye or right below it, see fog.js, or null.
 * blackHole: { position, radius } of the picture around it, if there is one. rush: 0..1, how fast it feels. crisp: sharpen a picture that is drawn smaller than the screen
 */
export function drawPicture({ clouds: all, plumes = [], water = null, mist = null, blackHole = null, rush, crisp }) {
  drawWorld(water, mist);
  const isAlone = !!water || (!!mist && isShut(mist.height)); // nothing out there can be seen from in here
  const clouds = isAlone ? [] : all;
  const g = gas.uniforms,
    e = camera.matrixWorld.elements,
    p = camera.projectionMatrix.elements;
  view.uMain.value = main.texture;
  view.uCam.value.copy(camera.position);
  view.uRt.value.set(e[0], e[1], e[2]);
  view.uUp.value.set(e[4], e[5], e[6]);
  view.uTan.value.set(1 / p[0], 1 / p[5]);
  // through the middle of the picture. That is straight ahead, unless a menu has moved the picture aside
  forward.set(-e[8], -e[9], -e[10]);
  view.uFw.value
    .copy(forward)
    .addScaledVector(view.uRt.value, p[8] / p[0])
    .addScaledVector(view.uUp.value, p[9] / p[5]);
  // nearest cloud first
  const near = clouds
    .map((cloud) => ({ cloud, far: cloud.position.distanceTo(camera.position) - cloud.radius }))
    .sort((a, b) => a.far - b.far)
    .slice(0, MAX_CLOUDS);
  g.uCount.value = near.length;
  near.forEach(({ cloud: c }, i) => {
    g.uN.value[i].set(c.position.x, c.position.y, c.position.z, c.radius);
    g.uNs.value[i].copy(c.stretch);
    g.uNa.value[i].copy(c.light);
    g.uNb.value[i].copy(c.shade);
    g.uKind.value[i] = c.kind;
  });
  g.uHole.value.w = 0;
  if (blackHole) g.uHole.value.set(...blackHole.position.toArray(), blackHole.radius);
  showPlumes(isAlone ? [] : plumes, camera.position);
  drawPass(water ? beams : gas, gasRaw);
  if (mist) drawPass(fog, gasRaw);
  let u = soft.uniforms;
  u.uMain.value = main.texture;
  u.uGas.value = gasRaw.texture;
  u.uGp.value.set(1 / gasRaw.width, 1 / gasRaw.height);
  drawPass(soft, gasSmooth);
  // the shafts of light are made from the third size of the glow, so it is drawn that far even without any glow
  const isGlowing = style.uGlowing.value > 0;
  const sizes = isGlowing ? glow : hasShafts ? glow.slice(0, 3) : [];
  let source = main;
  sizes.forEach((target, i) => {
    const m = i ? down : first;
    u = m.uniforms;
    u.uTex.value = source.texture;
    u.uPx.value.set((i ? 1 : 0.5) / source.width, (i ? 1 : 0.5) / source.height);
    if (!i) u.uGas.value = gasSmooth.texture;
    drawPass(m, target);
    source = target;
  });
  for (let i = isGlowing ? glow.length - 2 : -1; i >= 0; i--) {
    u = rise.uniforms;
    u.uTex.value = glow[i + 1].texture;
    u.uPx.value.set(1 / glow[i + 1].width, 1 / glow[i + 1].height);
    drawPass(rise, glow[i]);
  }
  u = last.uniforms;
  u.uTex.value = main.texture;
  u.uGas.value = gasSmooth.texture;
  u.uGp.value.set(1 / gasRaw.width, 1 / gasRaw.height);
  u.uGlow.value = glow[0].texture;
  u.uRay.value = glow[min(2, glow.length - 1)].texture;
  u.uPx.value.set(1 / main.width, 1 / main.height);
  u.uCrisp.value = crisp;
  u.uFast.value = rush;
  const { x, y, z } = SEA.uSeaSun.value; // from under water the sun stands somewhere else
  const sun = water ? scratch.set(x, y, z).multiplyScalar(1e4).add(camera.position) : scratch.copy(shared.uSunP.value),
    ahead = toSun.copy(sun).sub(camera.position).normalize().dot(forward);
  sun.project(camera);
  const seen = water ? SEA.uSeaSun.value.w : 1;
  u.uSunV.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, hasShafts ? smoothstep(0.35, 0.85, ahead) * seen : 0);
  drawPass(last, finished);
  u = smooth.uniforms;
  u.uTex.value = finished.texture;
  u.uPx.value.set(1 / finished.width, 1 / finished.height);
  drawPass(smooth, null);
}
