// What one sees through a hole in the ice from above: the broken edge of the shell with its layers, blue where light gets in, and dark water that mirrors the
// sky and those walls.
import * as THREE from 'three';
import { min } from '../../../core/math.js';
import { add, attribute, createMaterial, instanced } from '../../../render/material.js';
import { RELIEF } from '../relief.js';
import { SWELL } from '../swell.js';
import { CORNERS, EACH, HOLES, OUTLINE } from './outline.js';

const LAYERS = 9; // strips of wall from the top to the bottom
const RINGS = 7; // of water, from the middle to the edge
const NOWHERE = 'vec4(9.,9.,9.,1.)';

/**
 * Both are strips along the outline. position: x: along it, counted in corners, y: 0 to 1 from one end of the strip to the other
 * onOutline(x, wide, turn, n)  the place there, in units from the middle of the hole, and the way from the edge to the inside
 * vQ: that place, vAt: see below, vWide: the radius of the hole, and how far along its edge this is, in units
 */
const vertex = `attribute float aHole;uniform float uR,uRoof;
${RELIEF}${OUTLINE}
uniform float uHoleOld[HOLES];
varying vec3 vP,vW,vIn;varying vec4 vAt;varying vec2 vQ,vWide;
vec2 onOutline(float x,float wide,float turn,out vec2 n){
  float k=floor(x),t=-turn*6.28318531;vec2 a=cornerOf(k,wide),e=cornerOf(k+1.,wide)-a;
  mat2 back=mat2(cos(t),sin(t),-sin(t),cos(t));
  n=back*normalize(vec2(-e.y,e.x));
  return back*(a+e*(x-k));
}`;

const fragment = `uniform mat4 modelMatrix;uniform vec3 uIceTone[4],uAirTone;uniform samplerCube uSky;uniform float uR,uRoof;
varying vec3 vP,vW,vIn;varying vec4 vAt;varying vec2 vQ,vWide;
${OUTLINE}`;

/** vAt: how high it is, how far that is below the edge, how high the water stands and the edge, in units */
const wall = {
  vs: `${vertex}
void main(){
  int i=int(aHole+.5);vec4 hole=uHoleAt[i],of=uHoleOf[i];
  vec3 side=holeSide(hole.xyz),over=cross(hole.xyz,side);vec2 n,q=onOutline(position.x,hole.w,of.y,n);
  vec3 P=normalize(hole.xyz*uR+side*q.x+over*q.y);
  // its upper end is hidden behind the edge of the ground
  float top=lifted(painted(P,0.).r)*uR,h=mix(top+.03*uSize,uRoof,position.y*position.y),down=max(top-h,0.)/uSize;
  // farther down it lies back a little, and every layer has broken in its own way
  float rough=VOL(P*uR*.045/uSize+vec3(0.,h*.05/uSize,0.)).r-.5,
    cut=VOL(vec3(h*.045/uSize,.21*cos(position.x*${EACH.toFixed(5)}),.21*sin(position.x*${EACH.toFixed(5)}))+aHole*.37).g
      -.5;
  q-=n*uSize*max(.32+smoothstep(0.,2.5,down)*(1.1+2.6*rough+1.5*cut),.2);
  vec4 at=vec4(normalize(hole.xyz*uR+side*q.x+over*q.y)*(uR+h),1.);
  vP=at.xyz;vW=(modelMatrix*at).xyz;vIn=side*n.x+over*n.y;vAt=vec4(h,down*uSize,of.w,top);vQ=q;vWide=vec2(hole.w,position.x*.35*of.x);
  gl_Position=hole.w>0.?projectionMatrix*modelViewMatrix*at:${NOWHERE};
}`,
  fs: `${fragment}
float crag(vec3 q){float n=VOL(q).g;return n*.45+.55-1.1*abs(n-.5);}
vec3 slope(vec3 q){float a=crag(q);return vec3(crag(q+vec3(.012,0.,0.)),crag(q+vec3(0.,.012,0.)),crag(q+vec3(0.,0.,.012)))-a;}
void main(){
  vec3 P=normalize(vP);
  if(openAt(P)>.6*uSize)discard; // another hole has opened here
  float h=vAt.x,down=vAt.y,water=(h-vAt.z)/uSize,thick=max(vAt.w-uRoof,1.);
  vec3 L=normalize(uSunP-vW),Lo=normalize(transpose(mat3(modelMatrix))*L),G=normalize(mat3(modelMatrix)*P),V=normalize(cameraPosition-vW),q=vP/uSize;
  // the years lie in it one above the other, some clear and some full of air
  float bent=h/uSize+(VOL(q*.012).r-.5)*7.,layer=VOL(vec3(bent*.021,.3,.7)).g,thin=VOL(vec3(bent*.083,.1,.2)).g,airy=smoothstep(.42,.62,layer*.62+thin*.38);
  vec3 N=normalize(mat3(modelMatrix)*(vIn-slope(q*.015)*3.2-slope(q*.052)*1.1-slope(q*.19)*.30-P*(thin-.5)*.5));
  float high=dot(L,G),day=smoothstep(-.10,.25,high);
  // the sun gets down only as far as the edge on the other side lets it
  float across=max(dot(vIn,normalize(Lo-P*dot(Lo,P)+1e-5)),0.)*2.*vWide.x,reach=across*max(high,0.)/max(sqrt(1.-high*high),.05);
  float sunny=smoothstep(-1.2,1.2,(reach-down)/uSize)*clamp(dot(N,L),0.,1.)*smoothstep(-.04,.08,high);
  // light that has gone through the ice: white at the top, then blue, then nearly nothing
  float inside=exp(-down/(.20*thick+1.2*uSize)),snow=1.-smoothstep(.35,1.3,down/uSize+(VOL(q*.055).g-.5)*2.2);
  vec3 blue=mix(uIceTone[2]*.35+vec3(.004,.020,.036),mix(vec3(.10,.42,.62),uIceTone[1],.35),pow(inside,.8));
  vec3 alb=mix(blue,mix(uIceTone[0],vec3(.86),.35),airy*(.25+.45*inside));
  alb=mix(alb,mix(uIceTone[0],vec3(.84,.89,.94),.6),snow);
  // it has split from top to bottom, here and there
  float splits=1.-abs(VOL(vec3(vWide.y/uSize*.013,h/uSize*.0035,.37)).g-.5)*2.,
    cracks=smoothstep(.965,.997,splits)*(1.-snow)*smoothstep(.40,.60,VOL(vec3(vWide.y/uSize*.02,.6,h/uSize*.02)).r);
  vec3 c=alb*(SUNLIGHT*sunny+ambient(N,L)*(1.1+.9*inside)*(.45+.55*inside));
  c+=blue*SUNLIGHT*day*inside*(.12+.22*crag(q*.015))*(1.-.5*airy)+vec3(.55,.75,.9)*cracks*(.10+.25*inside)*(SUNLIGHT*day*.3+.05);
  c+=SUNLIGHT*shine(N,V,L,.22)*.8*sunny*(1.-airy*.6);
  // wet where the water has been, and at night the sea below shines up
  c=mix(c*.45,c,smoothstep(.0,.9,water+(VOL(q*.07).g-.5)*.9));
  c+=uIceTone[3]*(1.-day*.8)*exp(-max(water,0.)/2.6)*(.3+.4*thin);
  SOLID(deep(c,vW));
}`,
};

/** vAt: how high the edge is above the water, seconds since the hole has broken, how its outline lies */
const water = {
  vs: `${vertex}
void main(){
  int i=int(aHole+.5);vec4 hole=uHoleAt[i],of=uHoleOf[i];
  // a little wider than the hole, for the walls lie back
  vec3 side=holeSide(hole.xyz),over=cross(hole.xyz,side);vec2 n,q=onOutline(position.x,hole.w+uSize*3.,of.y,n)*position.y;
  vec3 P=normalize(hole.xyz*uR+side*q.x+over*q.y);vec4 at=vec4(P*(uR+of.w),1.);
  vP=at.xyz;vW=(modelMatrix*at).xyz;vIn=hole.xyz;vQ=q;vWide=vec2(hole.w,0.);vAt=vec4(lifted(painted(P,.01).r)*uR-of.w,uHoleOld[i],of.y,0.);
  // whoever is below sees the surface of the sea instead, see bodies/underside.js
  gl_Position=hole.w>0.&&uUnder<.5?projectionMatrix*modelViewMatrix*at:${NOWHERE};
}`,
  fs: `${fragment}${SWELL}
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW,L=normalize(uSunP-vW);
  float far=length(E),high=max(vAt.x,.2*uSize),edge=insideOf(vQ,vWide.x,vAt.z)/uSize,stirred=exp(-vAt.y*.22);vec3 V=E/far,q=vP/uSize;
  // it heaves for a while after the ice has broken
  vec3 s=swell(vP/min(uSize*1.6,1.),far)*(.35+1.1*stirred),N=normalize(mat3(modelMatrix)*(P-s+P*dot(s,P))),R=reflect(-V,N);
  float rise=dot(R,G),day=smoothstep(-.10,.25,dot(G,L));
  // the mirror shows the sky, but where one looks along the water it meets the wall on the other side
  vec3 way=normalize(R-G*rise+1e-5),wl=transpose(mat3(modelMatrix))*way,side=holeSide(vIn);
  float along=dot(vQ,vec2(dot(wl,side),dot(wl,cross(vIn,side)))),across=-along+sqrt(max(vWide.x*vWide.x-dot(vQ,vQ)+along*along,0.));
  float meets=across*max(rise,0.)/max(sqrt(1.-rise*rise),.04),isWall=1.-smoothstep(high*.75,high*1.1,meets);
  vec3 e=textureLod(uSky,R,1.).rgb,sky=e*e*.9+glow(R,L)+uAirTone*(.02+.5*day)*pow(1.-max(rise,0.),2.);
  vec3 ice=mix(vec3(.10,.42,.62),uIceTone[1],.4)*(.10+.5*exp(-(high-meets)/(.6*high)))*(SUNLIGHT*day*.35+ambient(way,L)*1.2)+uIceTone[3]*(1.-day)*.10;
  // little light comes back from below: its own colour, and at night the glow of what lives down there
  float drift=VOL(q*.017+vec3(uT*.004,0.,uT*.003)).r,spark=smoothstep(.60,.80,VOL(q*.055+vec3(0.,uT*.011,0.)).r);
  vec3 c=(uIceTone[2]*.05+vec3(.004,.034,.050))*(SUNLIGHT*day*.22+ambient(G,L)*.7)*(.7+.6*drift)
    +uIceTone[3]*(1.-.85*day)*(.03+.26*spark)*smoothstep(0.,4.,edge);
  c=mix(c,mix(sky,ice,isWall),.03+.97*pow(1.-max(dot(N,V),0.),5.))+SUNLIGHT*shine(N,V,L,.09)*(1.-isWall)*day*1.3;
  // foam after the blow, slush at the edge, and needles of new ice before it closes
  float wide=VOL(q*.030+uT*.004).g,bits=VOL(q*.071-uT*.006).g,small=VOL(q*.19+uT*.004).g,tiny=VOL(q*.83).g;
  // the same net of bubbles as on an open sea, see marks.js
  float net=max(1.-abs(wide*2.-1.)*4.2,.95-abs(bits*2.-1.)*3.2)+(small-.5)*.8+stirred*.2;
  float foam=smoothstep(.04,.4,stirred)*max(smoothstep(1.-stirred*.8,1.3-stirred*.5,net),smoothstep(.86,1.2,stirred*1.05+(bits-.5)*1.7+(small-.5)*1.1));
  float rim=exp(-max(edge,0.)/1.3),slush=smoothstep(.42,.70,bits*.55+small*.45+.35*rim)*rim,young=smoothstep(76.,96.,vAt.y)*exp(-max(edge,0.)/2.6);
  vec3 white=vec3(.76,.85,.92)*(SUNLIGHT*clamp(dot(N,L),0.,1.)*day*.8+ambient(G,L)*1.3);
  c=mix(c,white*(.42+.62*tiny+.55*small),clamp(foam*.8+slush*.75,0.,.92));
  float milky=smoothstep(.42,.66,VOL(q*.035).r);
  c=mix(c,white*(.30+.4*milky),young*(.35+.45*milky));
  SOLID(deep(c,vW));
}`,
};

/** rows: from one end of the strip to the other, each: columns from one corner to the next. Instanced, one strip for each hole */
function createStrip(rows, each) {
  const columns = CORNERS * each;
  const places = [];
  const index = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= columns; j++) {
      places.push(j / each, i / rows, 0);
      if (i === rows || j === columns) continue;
      const k = i * (columns + 1) + j;
      index.push(k, k + 1, k + columns + 2, k, k + columns + 2, k + columns + 1);
    }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute(
    'aHole',
    instanced(
      Array.from({ length: HOLES }, (_, i) => i),
      1,
    ),
  );
  geometry.setIndex(index);
  geometry.instanceCount = HOLES;
  return geometry;
}

/**
 * The walls and the water of all holes of a world. tones: see look() in ../ice.js, roof: how high the underside of the ice is, in units above the radius
 * @param {any} look
 */
export function createShaft({ uniforms, defines, parent, tones, roof }) {
  const old = new Array(HOLES).fill(1e3);
  const own = {
    ...uniforms,
    uRoof: { value: roof },
    uIceTone: { value: [tones.crust, tones.clear, tones.dark, tones.lamp] },
    uAirTone: { value: tones.air },
    uHoleOld: { value: old }, // seconds since each of them broke
  };
  const draw = (code, geometry, side) =>
    add(new THREE.Mesh(geometry, createMaterial({ uniforms: own, defines, ...code, side })), 0, parent);
  // walls are seen from inside only, or their upper ends would stand around the hole like the frame of a picture
  const meshes = [draw(wall, createStrip(LAYERS, 4), THREE.FrontSide), draw(water, createStrip(RINGS, 2), THREE.BackSide)];
  for (const mesh of meshes) mesh.visible = false;
  return {
    update(dt, holes) {
      const isOpen = holes.some(({ wide }) => wide > 0);
      for (const mesh of meshes) mesh.visible = isOpen;
      holes.forEach(({ age }, i) => (old[i] = min(age, 1e3)));
    },
    dispose() {
      for (const { geometry, material } of meshes) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
