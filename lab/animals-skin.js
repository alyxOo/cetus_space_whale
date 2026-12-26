// shows the painted skin and the relief of an animal as flat pictures. options: species=, seed=, age=calf, zoom=x,y,width,height (a part of it, from 0 to 1)
import { canvas, done, options, THREE } from './kit.js';
import { drawPass, FLAT } from '../src/render/bake.js';
import { createAnimal } from '../src/life/animal.js';

const animal = createAnimal(options.species ?? 'manta', { seed: +(options.seed ?? 3), skin: 2048, age: options.age ?? 'adult' });
const show = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: null }, uFrom: { value: new THREE.Vector4(...(options.zoom ?? '0,0,1,1').split(',').map(Number)) } },
  vertexShader: FLAT,
  fragmentShader:
    'varying vec2 vU;uniform sampler2D uTex;uniform vec4 uFrom;void main(){gl_FragColor=vec4(texture2D(uTex,uFrom.xy+vU*uFrom.zw).rgb,1.);}',
});
for (const name of ['uPaint', 'uSlopes']) {
  show.uniforms.uTex.value = animal.uniforms[name].value;
  drawPass(show, null);
  await window.saveShot(name, canvas.toDataURL('image/jpeg', 0.92));
}
done();
