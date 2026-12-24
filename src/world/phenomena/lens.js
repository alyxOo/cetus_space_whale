// A cluster of galaxies whose mass bends the light of everything behind it, after Abell 370. Every pixel asks: from which direction
// did this light really come? The far galaxies stand still in the sky, so their arcs change with every length you swim, and when one
// of them stands exactly behind the middle, its light closes to a ring.
import * as THREE from 'three';
import { max, pow, TAU, v3 } from '../../core/math.js';
import { add, createMaterial, GLOW, instanced, quad } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createGlow, createGroup, disposeGroup, measured, pixels, quadGeometry, SPRITE } from './kit.js';

const SIGHT = 2600; // half the width of the field in which light is bent visibly

export function lens({ position }, { random }) {
  const group = createGroup(position);
  // the heavy middles: Abell 370 has two giant galaxies
  const masses = [v3(-230, 40, 60), v3(290, -90, -110), v3(40, 260, 200)];
  add(
    new THREE.Mesh(
      quadGeometry(),
      createMaterial({
        ...GLOW,
        uniforms: { uAt: { value: position }, uMass: { value: masses.map((m) => m.clone().add(position)) } },
        vs: `uniform vec3 uAt;varying vec3 vW;void main(){vec4 m=viewMatrix*vec4(uAt,1.);float d=max(-m.z,1.);m.xy+=position.xy*(${SIGHT.toFixed(1)}*1.05)*min(1.,.45+d*.0004);
          m.z+=min(${(SIGHT * 0.3).toFixed(1)},d*.1);vW=(transpose(mat3(viewMatrix))*(m.xyz-viewMatrix[3].xyz));gl_Position=projectionMatrix*m;}`,
        fs: `uniform vec3 uAt,uMass[3];varying vec3 vW;
          float gal(vec2 q,float seed,out vec3 c){float a=seed*40.,e=.30+.6*fract(seed*7.3);mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));q=R*q;q.y/=e;float r=length(q),arm=.6+.4*cos(2.*atan(q.y,q.x)-r*34.);
            c=fract(seed*13.7)<.62?vec3(.24,.48,1.):fract(seed*3.1)<.6?vec3(1.,.42,.55):vec3(1.,.74,.42);return exp(-r*15.)*arm+exp(-r*r*900.)*1.3;}
          // far galaxies: one in every other cell of a grid laid over all directions
          vec3 far(vec3 d){vec3 s=vec3(0.),g=d*13.,i=floor(g);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 k=i+vec3(x,y,z);float h=h21(k.xy+k.z*31.7);if(h>.80)continue;vec3 o=k+.2+.6*vec3(h11(h*91.+1.),h11(h*57.+2.),h11(h*33.+3.));float l=length(o);if(abs(l-13.)>.62)continue;
              vec3 n=o/l,e=d-n*dot(d,n);if(dot(e,e)>.0049)continue;vec3 u=normalize(cross(n,vec3(.2,1.,.1))),v=cross(n,u),c;float b=gal(vec2(dot(e,u),dot(e,v))*13.*(.62+1.5*h),h,c);s+=c*b*(.5+1.2*h);}return s;}
          void main(){vec3 d=normalize(vW-cameraPosition),c=uAt-cameraPosition;float D=length(c);c/=D;vec3 u=normalize(cross(c,abs(c.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))),v=cross(c,u);float f=max(dot(d,c),.05);vec2 at=vec2(dot(d,u),dot(d,v))/f,bent=at;
            float size=.30/sqrt(1.+D/3400.),mag=0.; // angle of the ring that a mass draws, smaller from far away
            for(int i=0;i<3;i++){vec3 m=uMass[i]-cameraPosition;float mf=dot(m,c);if(mf<60.)continue;vec2 o=at-vec2(dot(m,u),dot(m,v))/mf;float w=i==0?.52:i==1?.40:.20,r2=dot(o,o)+size*size*.012;bent-=o*(w*size*size/r2);mag+=w*size*size/r2;}
            vec3 e=normalize(c+u*bent.x+v*bent.y),light=far(e);
            // the Dragon: one large spiral behind the cluster, pulled into a long arc
            vec3 k=normalize(vec3(.075,.926,.392)),kc;vec3 ku=normalize(cross(k,vec3(0.,0.,1.))),kv=cross(k,ku);vec3 kd=e-k*dot(e,k);if(dot(e,k)>0.)light+=gal(vec2(dot(kd,ku),dot(kd,kv))*4.4,.37,kc)*mix(vec3(1.,.16,.46),vec3(.35,.60,1.),smoothstep(.02,.10,length(kd)))*(.5+1.6*VOL(kd*9.+.3).g)*3.4;
            float a=length(at)/(size*2.9),edge=1.-smoothstep(.72,1.,a);light*=.85+min(mag,2.2)*.9;
            float ring=exp(-dot(bent,bent)/(size*size*.0032))*.05;gl_FragColor=vec4(min(light,vec3(5.))*edge+vec3(.45,.55,1.)*ring*edge,smoothstep(40.,500.,D)*.95);}`,
      }),
    ),
    5,
    group,
  );

  // the cluster itself: golden elliptical galaxies, the two giants in the middle
  const count = byTier(50, 90, 130);
  const places = new Float32Array(count * 4);
  const looks = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const giant = i < 3;
    const p = giant ? masses[i].clone() : random.ball(v3()).multiplyScalar(260 + 1500 * pow(random(), 1.3));
    places.set([p.x + position.x, p.y + position.y, p.z + position.z, giant ? 210 - i * 45 : 26 + 80 * pow(random(), 3)], i * 4);
    looks.set([random() * TAU, giant ? 0.62 : random.span(0.35, 1), random(), giant ? 1 : random.span(0.3, 0.9)], i * 4);
  }
  const geometry = quad();
  geometry.setAttribute('aPlace', instanced(places, 4));
  geometry.setAttribute('aLook', instanced(looks, 4));
  geometry.instanceCount = count;
  add(
    measured(
      new THREE.Mesh(
        geometry,
        createMaterial({
          ...GLOW,
          uniforms: { ...pixels },
          vs: `attribute vec4 aPlace,aLook;varying vec2 vQ;varying vec3 vC;varying float vA;${SPRITE}void main(){vQ=position.xy;float c=cos(aLook.x),s=sin(aLook.x);vec2 q=mat2(c,s,-s,c)*(position.xy*vec2(1.,aLook.y));vA=sprite(aPlace.xyz,aPlace.w,q)*aLook.w*smoothstep(aPlace.w*.4,aPlace.w*1.6,distance(cameraPosition,aPlace.xyz));
            vC=aLook.z<.72?vec3(1.,.60,.26):aLook.z<.9?vec3(1.,.42,.30):vec3(.45,.62,1.);}`,
          fs: 'varying vec2 vQ;varying vec3 vC;varying float vA;void main(){float r=length(vQ);if(r>1.)discard;gl_FragColor=vec4(vC*(exp(-r*7.)*.9+exp(-r*r*160.)*2.2)*(1.-smoothstep(.7,1.,r)),vA);}',
        }),
      ),
    ),
    5,
    group,
  );
  createGlow({
    at: position,
    radius: 1500,
    order: 5,
    parent: group,
    fall: 'vec3(1.,.52,.26)*exp(-r*5.)*.10+vec3(.30,.20,.9)*exp(-r*2.6)*.03',
  });
  return {
    group,
    sight: 70000,
    update() {},
    room: (p) => max(320, p.distanceTo(position) - SIGHT * 0.5),
    dispose: () => disposeGroup(group),
  };
}
