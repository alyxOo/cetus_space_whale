// How the two arms of the galaxy wind, for its stars, its gas, the grains near the eye, and for what the black hole shows of it.
export const OUTER = 4300; // where the arms end
/** how far they turn on the way outward */
export const WINDING = 3.1;

/** GLSL: arms(p, layer), their light at p in the plane of the galaxy, p counted in units of OUTER. layer: number of the thin sheet of gas */
export const ARMS = `
  vec3 arms(vec2 p,float layer){
    float r=length(p),a=atan(p.y,p.x);
    vec2 w=p+.06*(vec2(VOL(vec3(p*1.3,layer*.13)).r,VOL(vec3(p*1.3+.5,layer*.13)).r)-.5);
    float n=VOL(vec3(w*1.9,layer*.21)).r,f=VOL(vec3(w*7.5,layer*.37+.2)).g,
      arm=.5+.5*cos(2.*(a-${WINDING}*log(max(r,.02)))+(n-.5)*3.4),k=pow(max(arm,1e-4),2.2),
      dust=smoothstep(.45,.75,n*.6+f*.5+.12*sin(2.*(a-${WINDING}*log(max(r,.02)))+1.2));
    float body=smoothstep(1.,.45,r),core=exp(-r*r*16.);
    vec3 c=mix(vec3(.05,.16,.62),vec3(.62,.07,.40),smoothstep(.45,.7,f))*k*(.5+2.6*n)+vec3(1.,.42,.14)*core*.8
      +vec3(.16,.08,.20)*.55*smoothstep(1.,.2,r);
    c+=vec3(1.,.10,.32)*smoothstep(.66,.80,f)*k*1.9;
    return c*body*(1.-.78*dust*(1.-core*.6));
  }`;
