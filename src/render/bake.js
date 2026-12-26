// Runs shaders over whole textures: once for the picture passes, or tile by tile for surfaces that are painted while you swim.
import * as THREE from 'three';
import { attribute, createMaterial } from './material.js';
import { renderer } from './stage.js';

const stage = new THREE.Scene();
const eye = new THREE.Camera();
const triangle = new THREE.Mesh(new THREE.BufferGeometry());
triangle.geometry.setAttribute('position', attribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
triangle.frustumCulled = false;
stage.add(triangle);

/** vertex shader for drawPass: gives vU from 0 to 1 */
export const FLAT = 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

/** fills a target (null is the screen) with a material */
export function drawPass(material, target, face = 0) {
  triangle.material = material;
  renderer.setRenderTarget(target, face);
  renderer.render(stage, eye);
}

const createCube = (size) =>
  new THREE.WebGLCubeRenderTarget(size, {
    format: THREE.RGBAFormat,
    generateMipmaps: false,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });

// direction of a texel on each face of a cube map, as OpenGL defines it: the columns say what u, v and 1 add to it
const FACES = [
  [0, 0, -1, 0, -1, 0, 1, 0, 0],
  [0, 0, 1, 0, -1, 0, -1, 0, 0],
  [1, 0, 0, 0, 0, 1, 0, 1, 0],
  [1, 0, 0, 0, 0, -1, 0, -1, 0],
  [1, 0, 0, 0, -1, 0, 0, 0, 1],
  [-1, 0, 0, 0, -1, 0, 0, 0, -1],
].map((columns) => new THREE.Matrix3().fromArray(columns));

const cubeMaterial = (code, uniforms = {}) =>
  createMaterial({
    paint: true,
    uniforms: { ...uniforms, uFace: { value: FACES[0] } },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    vs: FLAT,
    fs: `varying vec2 vU;uniform mat3 uFace;${code}\nvoid main(){gl_FragColor=paint(normalize(uFace*vec3(vU*2.-1.,1.)));}`,
  });

const somewhere = new THREE.WebGLRenderTarget(1, 1);
/**
 * Builds the shaders of an object and everything in it side by side, as far as the browser can, instead of one after another when they are first drawn.
 * three.js builds different programs for the screen and for pictures, and here nearly everything draws into a picture
 */
export function compile(object, camera = eye) {
  renderer.setRenderTarget(somewhere);
  const ready = renderer.compileAsync(object, camera);
  renderer.setRenderTarget(null);
  return ready;
}
/** the same for materials that go through drawPass() */
export function compilePasses(materials) {
  const all = new THREE.Scene();
  for (const material of materials) all.add(new THREE.Mesh(triangle.geometry, material));
  return compile(all);
}

// A program goes away with its last material, and the ones that paint take longest to build. One quiet material keeps each of them,
// so that a world gets its sharp surface later without a hitch.
const kept = new Map();
/** builds the program of a recipe for startCube(). Resolves when it can paint, at once if it is there already */
export function prepareCube(code) {
  if (!kept.has(code)) {
    const material = cubeMaterial(code);
    kept.set(code, { material, ready: compilePasses([material]) });
  }
  return kept.get(code).ready;
}
/** lets go of all recipes but these */
export function forgetCubes(needed) {
  for (const [code, { material, ready }] of kept)
    if (!needed.includes(code)) {
      kept.delete(code);
      ready.then(() => material.dispose());
    }
}

/**
 * Paints a cube map. code must define vec4 paint(vec3 direction).
 * Returns { target, texture, step(tiles), done, dispose() }. Call step() until done, one or more tiles at a time. faces: paint only some sides, for tests
 */
export function startCube(size, code, { uniforms = {}, tiles = 1, faces = [0, 1, 2, 3, 4, 5] } = {}) {
  const target = createCube(size);
  const material = cubeMaterial(code, uniforms);
  const total = faces.length * tiles * tiles;
  let next = 0;
  const job = {
    target,
    material,
    texture: target.texture,
    size,
    done: false,
    step(count = 1) {
      while (count-- > 0 && next < total) {
        const side = faces[(next / (tiles * tiles)) | 0];
        const tile = next % (tiles * tiles);
        const width = size / tiles;
        material.uniforms.uFace.value = FACES[side];
        target.scissorTest = true;
        target.scissor.set((tile % tiles) * width, ((tile / tiles) | 0) * width, width, width);
        target.viewport.set(0, 0, size, size);
        if (next === total - 1) target.texture.generateMipmaps = true;
        drawPass(material, target, side);
        next++;
      }
      if (next === total && !job.done) {
        job.done = true;
        material.dispose();
      }
      renderer.setRenderTarget(null); // somebody may read something before the next tile, and three.js cannot go back to one side of a cube then
      return job.done;
    },
    dispose() {
      material.dispose(); // nobody may have waited for the last tile
      target.dispose();
    },
  };
  return job;
}

/** paints a whole cube map at once */
export function paintCube(size, code, options) {
  const job = startCube(size, code, options);
  job.step(Infinity);
  return job;
}

const LATE = 50; // milliseconds. A page that nobody looks at draws no pictures
/** Waits until a picture is drawn. The graphics card takes work faster than it is through with it, and one large piece after the other would stop the game */
export const nextPicture = () =>
  new Promise((go) => {
    setTimeout(go, LATE);
    requestAnimationFrame(go);
  });
