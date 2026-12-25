// The clouds of a giant, for whoever comes close to them or dives in: billows of glowing fog in the colours of its bands, light from above, a glow from the
// deep, and lightning. The pass marches through them as the one in gas.js does through the clouds between the stars. From far away one sees painted clouds,
// see world/surfaces/gas.js. The closer the eye comes, the more of them turns into fog, and right above them nothing painted is left.
import { Matrix3, Vector4 } from 'three';
import { clamp, exp, min, smoothstep, v3 } from '../core/math.js';

const TOP = 34; // units. So high above the painted clouds the first wisps are met
const SIGHT = 460; // units, farther than anybody sees in there
const TILE = 380; // units after which the largest billows come again
const WIND = 5.5; // units a second at which they drift
const NEAR = 0.35; // of WISPS: from here on down they are as thick as they get
const SHUT = 30; // units below the painted clouds. From here on down nothing of the sky is left
const FADES = [3.2, 1.15]; // times the height at which nothing painted is left: where it begins to go, and where it is gone

/**
 * @typedef {import('three').Vector3} Vector3
 *
 * What fills the clouds of a giant, see world/bodies/medium.js
 * @typedef {object} Clouds
 * @property {Vector3[]} ink six colours, from the darkest band to the lightest, that of the great storms and that of the high veils
 * @property {Vector3} glow the light that comes from below
 * @property {number} shines how strong that is
 * @property {Vector4} flash where lightning strikes, seen from the eye, and how bright it is
 * @property {number} grown 0..1, how much of the fog is there. It comes when the world wakes
 *
 * Where the eye is in there. height: units above the painted clouds, below 0 it is in them. opens: how high it is when nothing painted is left. up: away from
 * the middle. turn: from space into the space of the world, tones: its painted bands, air: the colour of the air above it
 * @typedef {{ clouds: Clouds, height: number, opens: number, deep: number, radius: number, up: Vector3, middle: Vector3, turn: Matrix3,
 *   tones: import('three').Texture, air: Vector3, sun: Vector3 }} Fog
 */

export const FOG_FROM = {
  uFogTone: { value: null },
  uFogInk: { value: Array.from({ length: 6 }, () => v3()) },
  uFogGlow: { value: v3() },
  uFogAir: { value: v3() },
  uFogTurn: { value: new Matrix3() },
  uFogUp: { value: v3(0, 1, 0) },
  uFogSun: { value: new Vector4(0, 1, 0, 1) }, // toward the sun, and how much day it is
  uFogAt: { value: v3() }, // where the eye is within a tile of the billows, in the space of the world
  uFogSize: { value: new Vector4(0, 100, 1000, 0) }, // height of the eye, depth of the clouds, radius of the world, and how thick they are for this eye
  uFogOpen: { value: 0 }, // how much of the painted clouds has turned into fog. From 1 on they are not drawn any more
  uFogFlash: { value: new Vector4() },
};

/** The whole pass. It writes the light of the fog, and how much of what lies behind it still arrives. In there that is nothing at all in the end.
 * deck: where a ray meets the painted clouds. As long as they are drawn, the fog below them shows through more and more */
export const FOG = `uniform sampler2D uMain;uniform vec3 uCam,uRt,uUp,uFw;uniform vec2 uTan;uniform float uSteps;
uniform samplerCube uFogTone;uniform vec3 uFogInk[6],uFogGlow,uFogAir,uFogUp,uFogAt;uniform mat3 uFogTurn;
uniform vec4 uFogSun,uFogSize,uFogFlash;uniform float uFogOpen;
const float TOP=${TOP.toFixed(1)},SIGHT=${SIGHT.toFixed(1)};
vec3 inkAt(vec4 m,float off){
  float v=mix(.46,m.r,.72)+off;
  vec3 c=mix(mix(mix(uFogInk[0],uFogInk[1],smoothstep(.16,.46,v)),uFogInk[2],smoothstep(.42,.68,v)),uFogInk[3],smoothstep(.66,.92,v));
  return mix(c,mix(uFogInk[4],uFogInk[5],smoothstep(.3,.7,v)),m.a*.36);
}
// how much of the billows is there: x is where they are at all, and with a crease between two puffs the fog gets thin
float puffs(float x,vec3 p,float h,float fine){
  float y=VOL(p*3.1+x*.4).g,z=VOL(p*8.7+y*.3).g;
  return clamp((x-.5)*4.2+abs(y-.5)*2.6+(abs(z-.5)-.1)*1.5*fine-.60+.52*smoothstep(TOP,-16.,h),0.,1.)*smoothstep(TOP,TOP*.3,h);
}
void main(){
  vec3 rd=normalize(uFw+uRt*(vU.x*2.-1.)*uTan.x+uUp*(vU.y*2.-1.)*uTan.y),C=vec3(0.);
  float high=uFogSize.x,deep=uFogSize.y,u=dot(rd,uFogUp),bend=(1.-u*u)/(2.*uFogSize.z),seen=texture2D(uMain,vU).a*1000.,T=1.,deck=1e9;
  if(high>0.&&u<0.&&u*u>4.*bend*high)deck=2.*high/(-u+sqrt(u*u-4.*bend*high));
  bool painted=uFogOpen<1.&&abs(seen-deck)<deck*.03+3.;
  if(painted)seen=1e6;
  // where the ray comes in and where it goes out again. The clouds bend with the world
  float t0=0.,c=high-TOP,q=u*u-4.*bend*c;
  if(c>0.){if(q<=0.||u>=0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}t0=2.*c/(-u+sqrt(q));}
  float far=min(seen,t0+SIGHT),out1=c>0.?(-u+sqrt(q))/(2.*max(bend,1e-7)):-2.*c/(u+sqrt(max(q,0.))),t1=min(far,out1),way=(t1-t0)/SIGHT;
  bool leaves=out1<far;
  if(t1<=t0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 d=uFogTurn*rd,L=uFogSun.xyz,up=uFogTurn*uFogUp,l=uFogTurn*L,e=vec3(0.);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),toSun=max(dot(rd,L),0.),day=uFogSun.w;
  vec3 sunny=uSunlight*day*(.40+.55*toSun*toSun+1.3*pow(toSun,14.));
  // the steps get longer with the distance, so that the billows right before the eye are drawn finely
  float n=uSteps,span=t1-t0;
  for(float i=0.;i<n;i++){
    float a=(i+j)/n,t=t0+span*a*(.14+.86*a),dt=span*(.14+1.72*a)/n,h=high+u*t+bend*t*t,down=clamp(-h/deep,0.,1.2);
    vec3 p=(uFogAt+d*t)/${TILE.toFixed(1)}+vec3(uT*${(WIND / TILE).toFixed(5)},0.,uT*${((WIND * 0.4) / TILE).toFixed(5)});
    float x=VOL(p).r,fine=1.-smoothstep(40.,210.,t),g=puffs(x,p,h,fine);
    // clear around the eye and whoever it follows, and never quite empty
    float thick=(g*.052+.0016*smoothstep(TOP,-16.,h))*(.10+.90*smoothstep(8.*uSize,46.*uSize+36.,t))*uFogSize.w*(t>deck?min(uFogOpen,1.):1.),
      al=1.-exp(-thick*dt);
    if(al>.0008){
      vec3 q=p+l*.045;
      float shadow=clamp(.30+(g-puffs(VOL(q).r,q,h+15.,fine))*1.5,0.,1.)*exp(-down*1.5);
      vec3 P=normalize(up*(uFogSize.z+high)+d*t),ink=inkAt(textureLod(uFogTone,P,0.),(x-.5)*1.2);
      // light that has been through more of the fog has more of its colour
      ink=mix(ink*ink*1.2,ink,.2+.8*shadow);
      e=ink*(sunny*shadow*.66+ambient(L*(2.*shadow-1.),L)*(.25+.75*day)*.85*(.3+.7*exp(-down*2.2)));
      e+=mix(uFogGlow,ink*dot(uFogGlow,vec3(.7)),.35)*(.05+.08*(1.-day)+down*down*1.2)*(1.25-g);
      // what is far away gets lost in the haze of the air
      e=mix(e,uFogAir*dot(sunny,vec3(.24))*exp(-down*2.6),.8*smoothstep(70.,430.,t-t0));
      vec3 o=uFogFlash.xyz-rd*t;e+=(vec3(.34,.42,.95)+ink*vec3(.8,.8,1.2))*uFogFlash.w*(.2+.8*g)*3400./(800.+dot(o,o));
      C+=T*al*e;T*=1.-al;if(T<.015)break;
    }
  }
  if(seen>t0+SIGHT*.95){
    // what is left shines in from above, or it gets lost in the haze. Right below the painted clouds one still sees the sky
    float lost=leaves?smoothstep(.15,.85,way):1.,shut=painted?uFogOpen:leaves?max(smoothstep(.45,1.,way),smoothstep(0.,-${SHUT.toFixed(1)},high)):1.;
    vec3 open=mix(uFogInk[3],uFogInk[5],.5)*(sunny*.8+vec3(.05,.07,.12)*(.3+.7*day))+uSunlight*day*pow(toSun,40.)*2.;
    C+=T*shut*mix(open,e*.8,lost);
    T*=1.-shut;
  }
  gl_FragColor=vec4(C,T);
}`;

const within = (x) => x - Math.floor(x / TILE) * TILE;
const from = v3();
/**
 * Sets the numbers for an eye that is in the clouds or right above them, and makes the light of the sun as weak as it is in there
 * @param {Fog} fog @param {Vector3} eye @param {Vector3} light the light of the sun, which is changed
 */
export function enterFog({ clouds, height, opens, deep, radius, up, middle, turn, tones, air, sun }, eye, light) {
  const day = smoothstep(-0.14, 0.3, from.subVectors(sun, eye).normalize().dot(up));
  FOG_FROM.uFogSun.value.set(from.x, from.y, from.z, day);
  FOG_FROM.uFogTone.value = tones;
  FOG_FROM.uFogInk.value = clouds.ink;
  FOG_FROM.uFogGlow.value.copy(clouds.glow).multiplyScalar(clouds.shines);
  FOG_FROM.uFogAir.value.copy(air);
  FOG_FROM.uFogTurn.value.copy(turn);
  FOG_FROM.uFogUp.value.copy(up);
  from.subVectors(eye, middle).applyMatrix3(turn);
  FOG_FROM.uFogAt.value.set(within(from.x), within(from.y), within(from.z));
  FOG_FROM.uFogSize.value.set(height, deep, radius, smoothstep(WISPS, WISPS * NEAR, height) * clouds.grown);
  FOG_FROM.uFogOpen.value = height < opens ? 1 : 0.99 * smoothstep(opens * FADES[0], opens * FADES[1], height);
  FOG_FROM.uFogFlash.value.copy(clouds.flash);
  if (height < 0) light.multiplyScalar((0.12 + 0.88 * min(1, exp((height / deep) * 2.2))) * clamp(day + 0.1));
}
/** so many units above the clouds the first wisps are seen */
export const WISPS = TOP * 8;
/** So high above them nothing painted is left, for an animal of this size: before it gets to them itself, the eye behind it is there */
export const opensFor = (size) => 40 * size + 10;
/** whether nothing of the sky is left for an eye in there */
export const isShut = (height) => height < -SHUT;
