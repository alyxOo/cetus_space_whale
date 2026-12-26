// Where every plant stands right now: in every frame a small picture is drawn in which each of them has one pixel, or rather one in each of four pictures.
// They say how high its ground is, exactly as that is drawn, how it leans, what light and what air there is, and which song has just passed it. So all of this
// is worked out once for each plant and not for each of its corners.
import * as THREE from 'three';
import { ceil, max, min, TAU, v3 } from '../../core/math.js';
import { compilePasses, drawPass, FLAT } from '../../render/bake.js';
import { AIR } from '../../render/glsl.js';
import { createMaterial } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { airSteps } from '../bodies/air.js';
import { HOLES } from '../bodies/ice/outline.js';
import { RELIEF } from '../bodies/relief.js';
import { WAVES } from '../bodies/waves.js';
import { CHART } from '../surfaces/photographed.js';
import { NUMBERS, PLACES } from './beds.js';

/** so many kinds of plants can grow on one world */
export const CROPS = 8;
const WIDE = 128; // plants in one row of the pictures
const PATH = 14; // places on the way of the animal that the plants remember
const STEP = 0.13; // seconds from one of them to the next
const REMEMBER = PATH * STEP;
const BOW = 3.6; // units. So wide is the way that a humpback pushes free
const NOSE = 5.5; // units from its middle to its nose
const BOW_WAVE = 0.08; // seconds. So long before the nose arrives the water does

const MOUTHS = 12; // places on a world where nothing grows, the mouths of geysers and volcanoes,
const BARE = MOUTHS + HOLES; // and the holes in its ice
const OPENS = 9; // units a second. When a world wakes up its mouths open, and what stood there makes room
const TORN = 1.4; // radii of a hole. Its corners reach out to 1.16 of them, and it takes with it what stands beside it

/** For the vertex shader of the plants. plantAt(id) is their pixel, uPlants holds what beds.js knows about them */
export const ROOTS = `uniform highp sampler2D uPlants,uStand,uLean,uAirs,uSong;
ivec2 plantAt(float id){int i=int(id+.5);return ivec2(i%${WIDE},i/${WIDE});}`;

const SOW = `
  layout(location=0)out vec4 oStand;
  layout(location=1)out vec4 oLean;
  layout(location=2)out vec4 oAir;
  layout(location=3)out vec4 oSong;
  uniform highp sampler2D uPlants;uniform mat4 uSpace;uniform vec3 uHere,uSunHere;uniform mat3 uPole,uDrift;
  uniform float uPow,uGap,uSectors,uR,uFine,uHasSea,uWeatherOf,uCover,uCloud,uWake,uHum,uAirH;
  uniform vec3 uAirK,uDir;uniform vec4 uKind;uniform samplerCube uWeather;uniform sampler2D uExtra;
  uniform sampler2D uMap;uniform float uDim;
  uniform vec4 uPlace[${CROPS}],uMask[${CROPS}],uNorth[${CROPS}],uHabit[${CROPS}],uSway[${CROPS}];
  uniform vec4 uPath[${PATH}],uWay[${PATH}],uBare[${BARE}];uniform float uPaths;
  ${RELIEF}${CHART}${AIR}${WAVES}
  const float HALF=3.14159265,BOW=${BOW.toFixed(2)};
  /** how high the ground is there, as a share of the radius. wet: that of the floor of a sea, else open water is flat */
  float heightAt(vec3 d,float gap,bool wet){
    float red=ground(d,gap).r;
    return wet?solid(red):max(lifted(red),uHasSea>.5?0.:-1.);
  }
  /** what the photograph of a real world shows. x: woods, y: any green at all */
  vec2 seen(vec3 d){
    vec3 c=textureLod(uMap,onMap(d),0.).rgb;
    float light=dot(c,vec3(.3,.6,.1));
    return vec2(smoothstep(.95,1.2,c.g/max(c.r,.004))*(1.-smoothstep(.13,.24,light)),1.-smoothstep(.17,.30,light));
  }
  /** the height of one corner of the mesh of the ground, as in bodies/dome.js. i: its ring, j: its sector */
  float corner(float i,float j,bool wet){
    float t=i*uGap,a=j/uSectors*2.*HALF,th=HALF*pow(t,uPow);
    return heightAt(uPole*vec3(sin(th)*cos(a),sin(th)*sin(a),cos(th)),
      max(HALF*uPow*pow(max(t,.002),uPow-1.)*uGap,1e-5),wet);
  }
  /** and the height between three of them, in the triangle that is drawn there. So the plant stands on the ground that you see, also where that is coarse */
  float drawn(vec3 d,bool wet){
    vec3 q=d*uPole;
    float th=atan(length(q.xy),q.z),i=floor(pow(th/HALF,1./uPow)/uGap),y=fract(atan(q.y,q.x)/(2.*HALF))*uSectors,
      j=floor(y);
    float from=HALF*pow(i*uGap,uPow),to=HALF*pow((i+1.)*uGap,uPow),f=clamp((th-from)/max(to-from,1e-9),0.,1.),g=y-j;
    float a=corner(i,j,wet),c=corner(i+1.,j+1.,wet),b=f>g?corner(i+1.,j,wet):corner(i,j+1.,wet);
    return a+(b-a)*abs(f-g)+(c-a)*min(f,g);
  }
  /** mountains in front of the sun, as in bodies/ground.js. h: from which height it looks */
  float shadowed(vec3 P,float h,bool wet){
    float up=dot(P,uSunHere),dark=0.;
    vec3 side=uSunHere-P*up;
    for(int i=1;i<=SHADOW_STEPS;i++){
      float d=float(i*i)*.0042,ray=h+up*d+.5*d*d,hill=heightAt(normalize(P+side*d),d*.22,wet);
      dark=max(dark,clamp((hill-ray)/(d*.10+.0006)+.25,0.,1.));
    }
    return 1.-dark;
  }
  /** how much of the sky is covered, as in bodies/clouds.js */
  float covered(vec3 p){
    if(uWeatherOf<.5)return 0.;
    if(uWeatherOf<1.5)return smoothstep(.66-uCover*.6,1.02-uCover*.6,dot(textureCube(uWeather,uDrift*p),uKind));
    return uWeatherOf<2.5?ground(p,0.).a:smoothstep(.06,.88,textureLod(uExtra,onMap(p),0.).b);
  }
  /**
 * Who comes through: the places on the way of the animal, and at last the eye behind it, or leaves would hang before it. Gives the place, and how many seconds ago.
 * wide: how wide a way it needs
 */
  vec4 passerBy(int i,out float wide){
    if(i<${PATH}){wide=uWay[i].w;return uPath[i];}
    wide=uPaths*BOW;
    return vec4(uHere,0.);
  }
  /** They push the plants aside, which swing back later. size: of the plant, foot: how far it reaches to the side, both in units */
  vec2 pushed(vec3 root,vec3 P,vec3 T,vec3 B,float size,float foot){
    vec2 sum=vec2(0.);
    float weight=0.,slow=sqrt(max(size,.5)*.1);
    if(uPaths<=0.)return sum;
    for(int i=0;i<=${PATH};i++){
      float wide;
      vec4 one=passerBy(i,wide);
      vec3 v=one.xyz-root;
      float up=dot(v,P);
      if(up>size*1.1+wide)continue;
      vec2 aside=vec2(dot(v,T),dot(v,B));
      float far=length(aside),room=wide*1.25+foot*.6;
      float near=(1.-smoothstep(.25,1.,far/room))*(1.-smoothstep(size,size*1.1+wide,up));
      if(near<=0.)continue;
      vec3 along=uWay[i%${PATH}].xyz;
      vec2 way=vec2(dot(along,T),dot(along,B))*room*.4-aside;
      // the lower it is hit, the farther its top has to go
      float bend=min((room-far)/size/max(pow(clamp(up/size,.35,1.),1.7),.17),.95),
        swing=exp(-one.w*1.7/slow)*cos(one.w*5.2/slow);
      sum+=near*near*normalize(way+1e-4)*bend*swing;
      weight+=near*near;
    }
    return sum/max(weight,.06);
  }
  /** what is of stone cannot bend, so it sinks into the ground while somebody comes through, and rises again. 1: all of it */
  float ducked(vec3 root,vec3 P,float size,float foot){
    float most=0.;
    for(int i=0;i<=${PATH}&&uPaths>0.;i++){
      float wide;
      vec4 one=passerBy(i,wide);
      vec3 v=one.xyz-root;
      float up=dot(v,P);
      most=max(most,
        (1.-smoothstep(.75,1.35,length(v-P*up)/(wide*.8+foot)))*(1.-smoothstep(size*.85,size+wide,up))
          *(1.-smoothstep(.5,${REMEMBER.toFixed(2)},one.w)));
    }
    return most;
  }
  void main(){
    ivec2 at=ivec2(gl_FragCoord.xy);
    vec4 a=texelFetch(uPlants,ivec2(at.x*2,at.y),0),b=texelFetch(uPlants,ivec2(at.x*2+1,at.y),0);
    oStand=oLean=oAir=oSong=vec4(0.);
    if(a.w<=0.)return;
    int crop=int(b.z);
    float own=fract(b.z),size=a.w;
    bool wet=uHabit[crop].z>.5;
    vec3 P=a.xyz,T=normalize(cross(vec3(0.,1.,0.),P)+1e-6),B=cross(P,T);
    float height=drawn(P,wet)*uR;
    vec3 root=P*(uR+height);
    // it grows out of the ground at the edge of sight, everyone at its own distance, and when it has just been sown
    float far=distance(root,uHere),edge=uHabit[crop].x*(.70+.30*own),
      grown=(1.-smoothstep(edge*.78,edge,far))*smoothstep(0.,1.5,uT-b.w-own*.6);
    if(grown<=0.)return;
    // does it like this place? How high it is, what the mask says, and how steep it is
    float d=max(2.4/mix(uSizes.x,uSizes.y,uSharpen),size*.15/uR);
    vec4 m=ground(P,d),place=uPlace[crop],mask=uMask[crop];
    float h=heightAt(P,d,wet),e=high(m.r);
    vec2 slope=vec2(heightAt(normalize(P+T*d),d,wet)-h,heightAt(normalize(P+B*d),d,wet)-h)/d;
    float fits=smoothstep(place.x,place.x+place.w,e)*(1.-smoothstep(place.y-place.w,place.y,e))
      *(1.-smoothstep(place.z*.7,place.z,length(slope)));
    fits*=smoothstep(mask.x-mask.z,mask.x+mask.z,m.a)*(1.-smoothstep(mask.y-mask.z,mask.y+mask.z,m.a));
    vec4 north=uNorth[crop];
    fits*=smoothstep(north.x-.03,north.x+.03,abs(P.y)+.001)*(1.-smoothstep(north.y-.04,north.y,abs(P.y)));
    if(north.z>.5){vec2 green=seen(P);fits*=north.z<1.5?green.x:green.y;}
    for(int i=0;i<${BARE};i++)if(uBare[i].w>0.)fits*=smoothstep(.75,1.25,distance(P,uBare[i].xyz)*uR/uBare[i].w);
    if(fits<.1)return;
    size*=smoothstep(.1,.3,fits)*mix(.5,1.,smoothstep(.1,.8,fits));
    if(wet)size=min(size,-height*.9); // nothing stands out of the water
    // light and air, once for the whole plant
    vec3 w=(uSpace*vec4(root+P*size*.5,1.)).xyz;
    float gl=dot(P,uSunHere);
    float sun=smoothstep(-.06,.14,gl)
      *(1.-.62*covered(normalize(P+(uSunHere-P*gl)*uCloud*1.6))*smoothstep(-.05,.2,gl));
    if(gl>-.05&&!wet)sun*=shadowed(P,(height+size*.6)/uR,wet);
    if(wet)sun*=exp((height+size*.5)*uDim); // the deeper, the darker
    vec3 k=uAirK*mix(.12+.5*uHum,1.,uWake),through,eye=root+P*size*.5-uHere,
      haze=airLight(uHere,normalize(eye),length(eye),vec3(0.),uR,uAirH,k,uSunHere,through);
    float thick=k.r+k.g+k.b;
    // the wave of colour that wakes a world, as in bodies/ground.js. It lights everything up as it passes
    float ragged=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.25+VOL(P*uFine*17.).g*.10,
      turn=acos(clamp(dot(P,uDir),-1.,1.))/HALF+(ragged-.5)*.34,front=uWake*1.36-.18;
    float awake=1.-smoothstep(front-.030,front+.004,turn),
      passing=exp(-pow(abs(turn-front)/.03,2.))*step(.002,uWake)*(1.-step(.999,uWake));
    // wind: gusts that travel over the land
    vec4 sway=uSway[crop];
    float phase=dot(root,normalize(vec3(.6,.35,-.7))),t=uT*6.2832/sway.y;
    float gust=.35+.65*(.5+.5*sin(phase*.021-uT*.55+sin(phase*.0073+uT*.13)*2.));
    vec2 wind=vec2(.5+.5*sin(t+phase*.09+own*2.),.7*sin(t*.83+phase*.07+own*6.))*sway.x*gust;
    vec2 lean=wind*awake;
    if(sway.x>0.)lean=(lean+pushed(root,P,T,B,size,size*uHabit[crop].y))*mix(.25,1.,awake);
    else size*=1.-.94*ducked(root,P,size,size*uHabit[crop].y*.6);
    float after;
    vec2 song=songSince(w,after);
    oStand=vec4(floor(height),fract(height),grown*size/a.w,sun);
    oLean=vec4(lean,-slope*(1.-uHabit[crop].w));
    oAir=wet?vec4(0.):vec4(haze,thick>1e-4?-log(max(through.r*through.g*through.b,1e-9))/thick:0.);
    oSong=vec4(song.x,song.y,max(after,passing*1.2),awake);
  }`;

/** what the shader takes from the world that it draws. A world that has no clouds or no photographs leaves some of them out */
const OF_THE_WORLD = `uBase uSharp uSharpen uLift uDeep uSizes uPole uPow uGap uSectors uR uFine uAirH uAirK uWake uHum uDir uSunlight
  uWeather uDrift uCover uCloud uKind uExtra uPhoto uMap uRocks`.split(/\s+/);
const NONE = {
  uExtra: { value: null },
  uMap: { value: null },
  uPhoto: { value: new THREE.Vector2(1, 1) },
  uRocks: { value: new THREE.Vector2() },
};

/** @typedef {ReturnType<typeof createRoots>} Roots */

/** beds: see beds.js. most: so many of them there are. waves: the songs that run over the worlds */
export function createRoots(beds, most, waves) {
  const rows = ceil((most * PLACES) / WIDE);
  const plants = new THREE.DataTexture(beds.plants, WIDE * (NUMBERS / 4), rows, THREE.RGBAFormat, THREE.FloatType);
  plants.needsUpdate = true;
  const target = new THREE.WebGLRenderTarget(WIDE, rows, {
    count: 4,
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  const fours = (count) => Array.from({ length: count }, () => new THREE.Vector4());
  const uniforms = {
    ...Object.fromEntries(OF_THE_WORLD.map((name) => [name, NONE[name] ?? { value: null }])),
    ...waves.uniforms,
    uPlants: { value: plants },
    uSpace: { value: new THREE.Matrix4() },
    uHere: { value: v3() }, // the eye, seen from the middle of the world and in its space
    uSunHere: { value: v3(0, 1, 0) }, // the direction of the sun in that space
    uHasSea: { value: 0 }, // 1: open water
    uDim: { value: 0 }, // how much of the sun is lost with every unit down in it
    uWeatherOf: { value: 0 },
    uPlace: { value: fours(CROPS) }, // from which height to which, how steep, how soft the borders are
    uMask: { value: fours(CROPS) }, // from which value of the mask to which, how soft
    uNorth: { value: fours(CROPS) }, // how far from the equator, from and to. 1: only in the woods of a photograph, 2: only where that is green
    uHabit: { value: fours(CROPS) }, // reach, how wide, 1: on the floor of a sea, how upright
    uSway: { value: fours(CROPS) }, // how far and how slow it sways, and the same for its leaves
    uPath: { value: fours(PATH) }, // where the animal was, and how many seconds ago
    uWay: { value: fours(PATH) }, // which way it went there, and how wide a way it needs
    uPaths: { value: 0 }, // how large the animal is, or 0 while it is far away
    uBare: { value: fours(BARE) }, // the direction of each of them, and how wide it is in units
  };
  const program = (defines) =>
    createMaterial({
      glslVersion: THREE.GLSL3,
      uniforms,
      defines: { AIR_STEPS: airSteps(), SHADOW_STEPS: byTier(0, 5, 6), ...defines },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      vs: FLAT,
      fs: SOW,
    });
  const [open, shelled] = [program(), program({ SHELL: 1 })]; // the second one is for worlds whose sea lies under ice, see bodies/relief.js
  let material = open;
  let holes = []; // those in its ice, see bodies/ice.js
  let sinceStep = 0;

  /** The animal pushes the plants aside, a little before its nose gets there. at: where it is, way: where it swims, both in the space of the world */
  function follow(dt, { at, way, velocity, size }) {
    const { value: path } = uniforms.uPath;
    const { value: ways } = uniforms.uWay;
    for (const place of path) place.w += dt;
    sinceStep += dt;
    if (sinceStep > STEP) {
      sinceStep = 0;
      path.unshift(path.pop());
      ways.unshift(ways.pop());
    }
    const ahead = NOSE * size + BOW_WAVE * velocity.length();
    path[0].set(at.x + way.x * ahead, at.y + way.y * ahead, at.z + way.z * ahead, 0);
    ways[0].set(way.x, way.y, way.z, BOW * size);
  }

  /** nothing grows in the mouth of a geyser, and what stands where ice breaks is gone with it. vents: those of this world, see world/vents.js */
  function clear(dt, vents) {
    uniforms.uBare.value.forEach((place, i) => {
      const hole = holes[i - MOUTHS];
      if (hole) return void place.set(hole.at.x, hole.at.y, hole.at.z, hole.wide * TORN);
      const vent = vents[i];
      if (!vent || vent.kind === 'whirl') return void (place.w = 0);
      const { direction, wide } = vent;
      place.set(direction.x, direction.y, direction.z, min(wide * 1.5 + 4, place.w + dt * OPENS));
    });
  }

  return {
    /** resolves when it can be drawn without a hitch */
    ready: compilePasses([open, shelled]),
    /** what the vertex shader of the plants needs, see ROOTS */
    uniforms: {
      uPlants: uniforms.uPlants,
      uSway: uniforms.uSway,
      uSunHere: uniforms.uSunHere,
      ...Object.fromEntries(['uStand', 'uLean', 'uAirs', 'uSong'].map((name, i) => [name, { value: target.textures[i] }])),
    },
    target,
    /**
     * Another world
     * @param {import('../bodies/record.js').Body} body
     * @param {import('./grounds.js').Crop[]} crops
     */
    settle(body, crops) {
      for (const { uniforms: own } of [open, shelled]) for (const name of OF_THE_WORLD) own[name] = body.uniforms[name] ?? NONE[name];
      uniforms.uHasSea.value = body.deep > 0 && !body.ice ? 1 : 0;
      uniforms.uDim.value = body.ice ? 1 : 2.1 / max(1, body.deep);
      material = body.ice ? shelled : open;
      holes = body.ice?.holes ?? [];
      uniforms.uWeatherOf.value = body.weather;
      crops.forEach(({ kind, high: [low, top], mask: [thin, full] = [-1, 2], north = [0, 1.1], seen }, i) => {
        uniforms.uPlace.value[i].set(low, top, kind.steep, max(0.003, (top - low) * 0.12));
        uniforms.uMask.value[i].set(thin, full, max(0.01, (full - thin) * 0.1), 0);
        uniforms.uNorth.value[i].set(north[0] || -1, north[1], seen === 'woods' ? 1 : seen ? 2 : 0, 0);
        uniforms.uHabit.value[i].set(kind.reach, kind.wide, kind.wet ? 1 : 0, kind.upright);
        uniforms.uSway.value[i].set(kind.sway.far, kind.sway.slow, kind.nod.far, TAU / kind.nod.slow);
      });
      for (const place of uniforms.uPath.value) place.set(0, 0, 0, REMEMBER * 9);
      for (const place of uniforms.uBare.value) place.w = 0;
    },
    /**
     * Once in every frame, when the world has moved. here: the eye, sun: the direction of the sun, both in the space of the world. animal: { at, way, velocity,
     * size } in the same space, or null while it is far away. vents: those of this world
     */
    update(dt, { group, here, sun, animal, vents }) {
      for (const { first } of beds.fresh) plants.addUpdateRange(first * NUMBERS, PLACES * NUMBERS);
      if (beds.fresh.length) plants.needsUpdate = true;
      beds.fresh.length = 0;
      uniforms.uSpace.value.copy(group.matrixWorld);
      uniforms.uHere.value.copy(here);
      uniforms.uSunHere.value.copy(sun);
      uniforms.uPaths.value = animal ? animal.size : 0;
      if (animal) follow(dt, animal);
      clear(dt, vents);
      let last = 0;
      for (const { first } of beds.list) last = max(last, first);
      target.viewport.set(0, 0, WIDE, ceil((last + PLACES) / WIDE));
      drawPass(material, target);
    },
    dispose() {
      for (const part of [open, shelled, target, plants]) part.dispose();
    },
  };
}
