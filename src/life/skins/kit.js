// What all skins are painted with: the words of GLSL for grain, scars, folds, knobs, gills and the like. What is painted stands in life/species/.

/**
 * The skin of a species. The markings follow photographs of the real animals.
 *
 * The snippets of GLSL in it can use the words of KIT below, the noise of PAINT in render/glsl.js, and
 *   p            the place on the skin in units of the drawing. On side fins and flukes x is positive on both sides
 *   part         see PART in anatomy/parts.js
 *   s, f         from nose to tail and from back to belly, 0 to 1
 *   u, v         from root to tip and from the front to the rear edge of a fin, 0 to 1
 *   side         1 left, -1 right
 *   under        1 on the underside of fins, fading out toward the front edge
 *   young        1 for a newborn, 0 for everybody who is grown
 *   n1, n2       slow and fast noise, n2 only in `colour`
 *   uVar         four numbers from 0 to 1 that differ from animal to animal, in `colour`
 *   uHole        how far a blowhole lies from the middle, and its place on the z axis
 *   uEyeAt       the place of the left eye
 *
 * @typedef {object} Skin
 * @property {number[]} wash  the colour around the fins in the picture, as the square root of linear light. From afar it shines through at their edges
 * @property {number[]} belly  the same around the body
 * @property {number[]} [over]  the same around the back of a manta, whose back and belly are two pictures
 * @property {string} [share]  functions that the next two have in common
 * @property {string} relief  raises or lowers h, the height of the skin in units of the drawing. The same for a whole species
 * @property {string} colour  sets c, the colour in linear light, and rough, how rough it is
 */

/**
 * knobs(s, f, row, a, b, n, r)    a row of n knobs at f = row from s = a to s = b, r: how large they are
 * scratch(p, k, w, share)         thin scars. k: how close together, w: how wide, share: in how many places there is one
 * rake(p, k, w, share)            the same as a few parallel lines
 * folds(f0, count, f, p, sway)    counts the grooves from f0 to the belly: the whole part is the number of one, the rest the way across it
 * rings(p, k, share, r0)          circles, r0: how large
 * grain(p), creases(p)            fine bumps and fine lines, as heights
 * lids(p)                         the folds around an eye, as a height
 * slits(s, f, top, low)           the gills, which reach from f = top to f = low
 */
export const KIT = `
  varying vec3 vL,vB;
  varying vec4 vI;
  uniform vec4 uBody,uVar,uGills;
  uniform vec3 uEyeAt,uHole;
  uniform float uEyeSize,uUnder;
  float knobs(float s,float f,float row,float a,float b,float n,float r){
    float k=(s-a)/(b-a)*n,c=clamp(floor(k)+.5,.5,n-.5),i=h11(c*7.3+row*91.);
    vec2 d=vec2((k-c+(i-.5)*.35)*(b-a)/n*12.6,(f-row-(h11(i*37.)-.5)*.035)*(1.+14.*s));
    float q=clamp(1.-length(d)/(r*(.62+.5*i)),0.,1.);
    return q*q*(3.-2.*q)*(.55+.55*i);
  }
  float scratch(vec3 p,float k,float w,float share){
    vec3 q=p*k,i=floor(q),f=fract(q)-.5,d=normalize(h33(i)+.01),o=h33(i+7.)*.22;
    f-=o;
    f-=d*clamp(dot(f,d),-.42,.42);
    return (1.-smoothstep(w*.3,w,length(f)))*step(h33(i+3.).x*.5+.5,share);
  }
  // tooth marks of others of its kind: a few parallel lines
  float rake(vec3 p,float k,float w,float share){
    vec3 q=p*k,i=floor(q),f=fract(q)-.5,d=normalize(h33(i)+.01),o=h33(i+7.)*.18,e=normalize(cross(d,h33(i+5.)+.01));
    f-=o;
    float a=dot(f,d),b=dot(f,e),c=dot(f,cross(d,e)),lines=abs(fract(b*k*3.4/(k*.34))-.5);
    return (1.-smoothstep(w*.4,w,lines))*(1.-smoothstep(.26,.38,abs(a)))*(1.-smoothstep(.10,.16,abs(b)))*(1.-smoothstep(.25,.42,abs(c)))
      *step(h33(i+3.).x*.5+.5,share);
  }
  float folds(float f0,float count,float f,vec3 p,float sway){
    return (f-f0)/(1.-f0)*count+sway*gn(p*vec3(1.1,1.1,.45)*12.6/uBody.z);
  }
  float rings(vec3 p,float k,float share,float r0){
    vec3 q=p*k,c=cells(q);
    float r=r0*(.55+.9*fract(c.z*17.)),d=abs(c.x-r);
    return (1.-smoothstep(.014,.045,d))*step(c.z,share)*(.65+.35*sin(c.x*160.));
  }
  float grain(vec3 p){
    float k=12.6/uBody.z;
    p*=k;
    return (.0050*gn(p*vec3(4.5,4.5,1.6))+.0024*gn(p*vec3(13.,13.,5.))+.0011*gn(p*31.)+.00055*gn(p*74.))/k;
  }
  float creases(vec3 p){
    float k=12.6/uBody.z;
    p*=k;
    return (.0011*pow(max(0.,1.-abs(gn(p*vec3(3.2,3.2,15.)+.6*gn(p*2.)))),9.)+.0007*pow(max(0.,1.-abs(gn(p*vec3(24.,24.,7.)))),7.))/k;
  }
  // folds around the eye
  float lids(vec3 p){
    float r=length((p.zy-uEyeAt.zy)*vec2(1.,1.35))/uEyeSize;
    r+=.14*gn(p*3.)+.05*gn(p*9.);
    return (-.078*exp(-pow(abs((r-1.42)/.13),2.))+.032*exp(-pow(abs((r-1.85)/.13),2.))*smoothstep(-.1,.4,gn(p*2.2+5.))
      -.03*exp(-pow(abs((r-2.35)/.14),2.)))*uEyeSize*step(uEyeAt.x*.3,abs(p.x));
  }
  // gill slits: x is where along the body, y how far they reach over the skin
  float slits(float s,float f,float top,float low){
    float k=(s-uGills.x)/(uGills.y-uGills.x)*uGills.z-.35*sin((f-top)/(low-top)*3.14),i=clamp(floor(k),0.,uGills.z-1.),d=(k-i-.5);
    float len=1.-.12*abs(i-2.);
    float y=(f-mix(top,low,.5))/(low-top)*2./len;
    return step(abs(y),1.)*exp(-d*d*90.)*sqrt(max(0.,1.-y*y));
  }
`;
