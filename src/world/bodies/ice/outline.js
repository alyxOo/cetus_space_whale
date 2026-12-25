// The outline of a hole in the ice: a ring of corners, none as far out as the next, with straight edges between them. What is drawn and what one swims through
// have to agree about it, so it stands here twice, for shaders and for everybody else.
import { abs, atan2, clamp, cos, floor, hypot, min, sin, TAU, v3 } from '../../../core/math.js';
import { createRandom } from '../../../core/random.js';
import { SHAFTS } from '../../../render/water.js';

export const HOLES = SHAFTS; // at once in one world
export const CORNERS = 18;
export const EACH = TAU / CORNERS; // from one corner to the next, in radians
const dice = createRandom(23);
/** how far each corner is from the middle, in radii. Every other one lies farther in, so that the edge is torn and not round */
export const REACH = Array.from({ length: CORNERS }, (_, i) => 1 + (i % 2 ? -0.05 : 0.05) + dice.span(-0.11, 0.11));

const NORTH = v3(0, 1, 0);
const EAST = v3(1, 0, 0);
/** two ways along the ground from which places in a hole are counted. at: the direction of its middle in the space of its world */
export function axesOf(at, side, over) {
  side.crossVectors(abs(at.y) > 0.9 ? EAST : NORTH, at).normalize();
  over.crossVectors(at, side);
}
/** units to the edge of an outline, above 0 inside of it. x, y: a place in units from its middle, wide: its radius, turn: how it lies, 0 to 1 */
export function insideOf(x, y, wide, turn) {
  const at = ((atan2(y, x) / TAU + turn + 2) % 1) * CORNERS;
  const far = hypot(x, y);
  const [px, py] = [far * cos(at * EACH), far * sin(at * EACH)];
  let least = Infinity;
  let isIn = true;
  // to the edge that lies in this direction, and to those beside it
  for (let j = -1; j < 2; j++) {
    const k = floor(at) + j;
    const [from, to] = [REACH[(k + CORNERS) % CORNERS] * wide, REACH[(k + 1 + CORNERS) % CORNERS] * wide];
    const [ax, ay] = [from * cos(k * EACH), from * sin(k * EACH)];
    const [ex, ey] = [to * cos((k + 1) * EACH) - ax, to * sin((k + 1) * EACH) - ay];
    const [ox, oy] = [px - ax, py - ay];
    const t = clamp((ox * ex + oy * ey) / (ex * ex + ey * ey));
    least = min(least, hypot(ox - ex * t, oy - ey * t));
    if (!j) isIn = ex * oy - ey * ox > 0;
  }
  return isIn ? least : -least;
}

/**
 * Shader code. uHoleAt: the direction of each hole and its radius in units, 0 is closed. uHoleOf: x the radius that it had when it broke, y how it lies,
 * z how fresh the ice is that has grown over it, 0 to 1, w how high the water stands in it, in units above the radius of the world
 *   insideOf(q, wide, turn)  the same as above
 *   besideHole(i, P)         where P lies in units from the middle of hole i
 *   openAt(P)                units from P to the edge of the nearest hole, above 0 inside. P: a direction in the space of the world
 */
export const OUTLINE = `
#define HOLES ${HOLES}
uniform vec4 uHoleAt[HOLES],uHoleOf[HOLES];uniform float uOutline[${CORNERS}],uHoles;
vec2 cornerOf(float k,float wide){float a=k*${EACH.toFixed(8)};return uOutline[int(mod(k+${CORNERS}.5,${CORNERS}.))]*wide*vec2(cos(a),sin(a));}
float insideOf(vec2 q,float wide,float turn){
  float at=fract(atan(q.y,q.x)/6.28318531+turn)*${CORNERS}.,least=1e9,way=1.;
  vec2 p=length(q)*vec2(cos(at*${EACH.toFixed(8)}),sin(at*${EACH.toFixed(8)}));
  for(int j=-1;j<2;j++){
    float k=floor(at)+float(j);
    vec2 a=cornerOf(k,wide),e=cornerOf(k+1.,wide)-a,o=p-a;
    least=min(least,length(o-e*clamp(dot(o,e)/dot(e,e),0.,1.)));
    if(j==0)way=e.x*o.y-e.y*o.x>0.?1.:-1.;
  }
  return least*way;
}
vec3 holeSide(vec3 at){return normalize(cross(abs(at.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.),at));}
vec2 besideHole(int i,vec3 P){vec3 at=uHoleAt[i].xyz,side=holeSide(at);return vec2(dot(P,side),dot(P,cross(at,side)))*uR;}
float openAt(vec3 P){
  float most=-1e5;
  if(uHoles<.5)return most;
  for(int i=0;i<HOLES;i++){
    float wide=uHoleAt[i].w;
    // most of the world is far away from it
    if(wide<=0.||distance(P,uHoleAt[i].xyz)*uR>wide*3.)continue;
    most=max(most,insideOf(besideHole(i,P),wide,uHoleOf[i].y));
  }
  return most;
}
`;
