// The weather of all worlds: four kinds of it in one cube map, painted once.
import { v3 } from '../../core/math.js';
import { paintCube, prepareCube } from '../../render/bake.js';
import { byTier } from '../../render/stage.js';

// one kind in each channel: swirling storms, streaks along the parallels, small fleecy cells, a few great cyclones
const WEATHER = `
vec3 twist(vec3 p,vec3 at,float size,float turns){float r=distance(p,at)/size,g=turns*exp(-r*r);return p*cos(g)+cross(at,p)*sin(g)+at*dot(at,p)*(1.-cos(g));}
vec4 paint(vec3 d){
  vec3 q=d,w=d;
  for(int i=0;i<4*uOnce;i++){float k=float(i);q=normalize(q+swirl(q*(1.6+k*1.1)+k*5.)*.055/(1.+k*.5));}
  for(int i=0;i<5*uOnce;i++){vec3 c=normalize(h33(vec3(float(i)*3.,7.,1.)));c.y*=.6;w=twist(w,normalize(c),.34,c.y>0.?3.2:-3.2);}
  float body=.5+.42*(fb(q*2.1+40.,8)+.30*fb(d*1.1+61.,3))+.10*gn(q*9.),streak=.5+.62*fb(q*vec3(2.4,8.5,2.4)+11.,8);
  vec3 c=cells(q*9.+.3*vec3(gn(q*6.),gn(q*6.+3.),gn(q*6.+8.)));
  float fleece=.42+.40*fb(q*1.7+21.,4)+.34*(.55-c.x)+.18*fb(d*31.,4),storm=.44+.62*fb(w*vec3(2.6)+31.,8);
  return clamp(vec4(body,streak,fleece,storm),0.,1.);
}`;

/** the uniform that all worlds share */
export const weather = { value: null };
let painted = null;

/** paints it, unless it is there already in the size that the machine can take */
export async function prepareWeather() {
  const size = byTier(256, 512, 512);
  if (painted?.size === size) return;
  await prepareCube(WEATHER);
  if (painted?.size === size) return; // somebody else was faster
  painted?.dispose();
  painted = paintCube(size, WEATHER, { uniforms: { uSeed: { value: v3(5, 3, 9) } } });
  weather.value = painted.texture;
}
