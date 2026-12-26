// The body of the whale in the sky: light as long as she sings, and stone after that. Only the story before the voyage and the farewell show it.
import * as THREE from 'three';
import { attribute, createMaterial, VEIL } from '../../render/material.js';
import { AXIS, fillWhale } from './whale.js';

const vec3 = ({ x, y, z }) => `vec3(${[x, y, z].map((n) => n.toFixed(4)).join()})`;
/** She beats her tail up and down, as whales do and fish do not: a wave that grows on its way from the nose to the flukes. amount: 0..1 */
export const SWIM = `
    vec3 swum(vec3 p,float amount){
      const vec3 axis=${vec3(AXIS.along)};
      float s=dot(p-${vec3(AXIS.nose)},axis)/dot(axis,axis);
      return p+${vec3(AXIS.back)}*(length(axis)*amount*(.006+.055*s*s)*sin(uT*.9-s*3.8));
    }`;

const BODY = {
  vs: `
    attribute vec2 aPart;
    uniform vec3 uTold;
    varying vec2 vB;varying vec3 vW;
    ${SWIM}
    void main(){
      vB=aPart;vW=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(swum(position,uTold.y),1.);
    }`,
  fs: `
    uniform vec3 uTold;uniform float uFlesh;
    varying vec2 vB;varying vec3 vW;
    void main(){
      float s=vB.x,k=vB.y,isFin=step(1.5,k),edge=mix(smoothstep(.4,1.,abs(k)),.5,isFin);
      k=mix(k,.25,isFin);
      vec3 q=vW/420000.;
      float slow=VOL(q+vec3(uT*.0012,0.,uT*.0008)).r,mid=VOL(q*2.6+slow*.35).g,fine=VOL(q*21.+mid*.3).g;
      float form=clamp(.30+.42*k+.62*sqrt(1.-k*k),0.,1.); // she is round, and the light falls on her back
      // She is made of the same light as the sky. Grooves run along her throat, and her song runs through her from head to tail
      float grooves=smoothstep(.0,.9,sin(k*42.))*smoothstep(-.08,-.4,k)*smoothstep(.60,.36,s)*(1.-isFin),
        song=pow(max(0.,1.-abs(fract(s*1.1-uT*.17+slow*.3)-.5)*5.),2.);
      vec3 alive=mix(vec3(.13,.03,.42),vec3(.02,.40,.78),smoothstep(.40,.66,slow*.55+mid*.45))*(.35+.9*form)+vec3(.95,.07,.42)*edge*.8
        -vec3(.04,.08,.13)*grooves+vec3(1.,.52,.34)*song*(.20+.3*edge);
      // stone: grey, rough and full of cracks
      float crack=min(1.,(1.-smoothstep(.0,.014,abs(mid-.5)))+.7*(1.-smoothstep(.0,.03,abs(VOL(q*7.+mid*.2).g-.5))));
      vec3 rock=mix(vec3(.24,.21,.31),vec3(.47,.43,.52),form)*(.35+.5*fine+.35*mid)*(1.-.75*crack)*(1.-.35*grooves)*mix(.30,1.,uTold.z);
      gl_FragColor=vec4(mix(alive,rock,uTold.x),mix(.50+.22*edge,.90,uTold.x)*uFlesh);
    }`,
};

/** told: { value: Vector3 } stone, swims and stars, see constellation.js. flesh: { value: 0..1 } how much of the body is there */
export function createWhaleBody(told, flesh) {
  const { places, parts, index } = fillWhale();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute('aPart', attribute(parts, 2));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, createMaterial({ ...VEIL, side: THREE.DoubleSide, uniforms: { uTold: told, uFlesh: flesh }, ...BODY }));
}
