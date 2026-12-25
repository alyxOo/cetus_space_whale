// What flies up from a ground or a sea and falls back: sand, snow, ash, leaves, splinters of ice, drops of water, and clouds of dust and spray.
// The sun shines on it, so it is dark at night. What glows by itself is in sparks.js.
import { VEIL } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { createPool } from './pool.js';

/** kinds of them, and how the air holds each one back, as a rate per second: the higher, the sooner its push is spent, and the slower it falls */
const KINDS = { grain: 0.9, cloud: 2.4, drop: 0.22, flake: 3, chip: 0.5 };
/** @typedef {keyof typeof KINDS} Grain */
const NAMES = Object.keys(KINDS);

const drags = NAMES.map((name, i) => `kind<${i}.5?${KINDS[name].toFixed(2)}:`).join('') + '1.';

export function createGrains() {
  const pool = createPool(byTier(420, 800, 1300), ['aPlace', 'aSpeed', 'aColour', 'aFall'], {
    order: 4,
    light: VEIL,
    vs: `attribute vec4 aPlace,aSpeed,aColour,aFall;varying vec2 vQ;varying vec4 vC;varying vec3 vK;varying float vHigh;
      void main(){
        float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),on=step(0.,t)*step(k,.999),kind=floor(aFall.w),own=fract(aFall.w),drag=${drags},spent=(1.-exp(-t*drag))/drag;
        vec3 way=aSpeed.xyz*spent+aFall.xyz*(t-spent)/drag;vec4 m=modelViewMatrix*vec4(aPlace.xyz+way,1.);
        float size=aColour.w*on,turn=own*40.+t*(own-.5)*(kind>2.5?14.:1.2),c=cos(turn),s=sin(turn);
        vQ=position.xy;vec2 q=vQ;
        if(kind>.5&&kind<1.5)size*=.35+1.65*(1.-exp(-t*1.7));   // a cloud swells
        if(kind>2.5)q.x*=.25+.75*abs(cos(t*(5.+9.*own)+own*30.)); // a flake and a splinter tumble
        q=mat2(c,s,-s,c)*q*size;m.xy+=q;gl_Position=projectionMatrix*m;
        vec3 L=normalize(uSunP-(modelMatrix*vec4(aPlace.xyz,1.)).xyz),up=dot(aFall.xyz,aFall.xyz)>0.?-normalize(aFall.xyz):vec3(0.);
        // how high this corner is above the place where it began, in sizes. A cloud melts into the ground that it comes from
        vHigh=dot(up,up)>0.?(dot(way,up)+dot((viewMatrix*vec4(up,0.)).xy,q))/max(size,.01):9.;
        vK=vec3(kind,own,dot(up,up)>0.?smoothstep(-.12,.22,dot(up,L)):1.);
        vC=vec4(aColour.rgb,(1.-smoothstep(.55,1.,k))*smoothstep(0.,.04,t)*smoothstep(uSize,5.*uSize,-m.z));
      }`,
    fs: `varying vec2 vQ;varying vec4 vC;varying vec3 vK;varying float vHigh;
      void main(){
        float r=dot(vQ,vQ),kind=vK.x,a=1.;vec2 q=vQ;if(r>1.)discard;
        vec3 L=normalize(uSunP-cameraPosition),S=(viewMatrix*vec4(L,0.)).xyz,n=vec3(q,sqrt(1.-r));
        vec3 light=uSunlight*(.30+.70*max(dot(n,S),0.))*vK.z,air=vec3(.16,.18,.26)*(.35+.65*vK.z),c=vC.rgb*(light+air);
        if(kind<.5)a=1.-smoothstep(.45,1.,r);
        else if(kind<1.5){float d=VOL(vec3(q*.24,vK.y*7.+uT*.02)).r*.6+VOL(vec3(q*.75,vK.y*13.)).g*.4;a=smoothstep(.34,.72,d*(1.2-r*.5))*(1.-r)*(1.-r)*.62*smoothstep(-.1,.55,vHigh);}
        else if(kind<2.5){a=(1.-smoothstep(.55,1.,r))*(.35+.5*r);c+=uSunlight*vK.z*pow(max(dot(n,normalize(S+vec3(0.,0.,1.))),0.),40.)*1.4;}
        else if(kind<3.5)a=1.-smoothstep(.6,1.,r);
        else{vec2 e=abs(q);float edge=max(e.x*1.25+e.y*.62,e.y*1.05);a=1.-smoothstep(.72,.80,edge);c*=.8+.5*step(q.x*.7,q.y);c+=uSunlight*vK.z*pow(max(0.,sin(uT*7.+vK.y*50.)),24.)*.8;}
        gl_FragColor=vec4(c,vC.a*a);
      }`,
  });
  const { aSpeed, aColour, aFall } = pool.slots;
  return {
    mesh: pool.mesh,
    /**
     * kind: one of the KINDS. fall: the way down, times how fast things fall there in units a second squared
     * @param {number} count
     * @param {{ kind: Grain, fall: import('three').Vector3 }} look
     * @param {(i: number) => [import('three').Vector3, import('three').Vector3, number, import('three').Vector3, number]} make place, velocity, seconds, colour, size
     */
    burst(count, { kind, fall }, make) {
      const number = NAMES.indexOf(kind);
      for (let n = 0; n < count; n++) {
        const [p, v, seconds, c, size] = make(n);
        const i = pool.next();
        pool.place(i, p, shared.uT.value);
        aSpeed.setXYZW(i, v.x, v.y, v.z, seconds);
        aColour.setXYZW(i, c.x, c.y, c.z, size);
        aFall.setXYZW(i, fall.x, fall.y, fall.z, number + 0.001 + 0.998 * ((i * 0.618034) % 1)); // the part behind the point makes each of them different
      }
      pool.changed();
    },
  };
}
