// The photographs of the real planets: small ones to begin with, large ones for the world you swim to.
import * as THREE from 'three';
import { min, PI, v3 } from '../../core/math.js';
import { byTier, device } from '../../render/stage.js';
import { unroll } from '../../render/strips.js';
import { SURFACES } from '../surfaces.js';
import { globe } from './spin.js';

/** how large the photographs really are, so that nothing is blown up. All others are 4096 wide */
const WIDTHS = { mercury: 2048, venus: 2048, mars: 2048, neptune: 2048, moon: 1638, europa: 1440, enceladus: 1440 };

/** what a planet may have photographs of: the key in its description, the uniform, and whether they show colours */
const KINDS = [
  { key: 'map', uniform: 'uMap', isColour: true },
  { key: 'extraMap', uniform: 'uExtra', isColour: false }, // red: height, green: land, blue: clouds
  { key: 'nightMap', uniform: 'uNight', isColour: true },
];
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); // for those it does not have
blank.needsUpdate = true;

const files = {};
const fetchFile = (name) =>
  (files[name] ??= fetch(`maps/${name}.jpg`)
    .then((answer) => {
      if (!answer.ok) throw new Error(`map ${name}: ${answer.status}`);
      return answer.blob();
    })
    .catch((problem) => {
      delete files[name]; // the net may be back when somebody comes here again
      throw problem;
    }));

/** how a photograph lies round a planet */
const lookOf = (isColour) => ({
  colorSpace: isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  magFilter: THREE.LinearFilter,
  minFilter: THREE.LinearMipmapLinearFilter,
  anisotropy: device.anisotropy,
});
async function loadSmall(name, width, isColour) {
  const file = await fetchFile(name);
  let picture;
  try {
    picture = await createImageBitmap(file, { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' });
  } catch {
    picture = await createImageBitmap(file);
  }
  const texture = Object.assign(new THREE.Texture(picture), lookOf(isColour), { flipY: false, needsUpdate: true });
  texture.onUpdate = () => {
    picture.close?.(); // the picture lives on the graphics card from here on
    texture.onUpdate = null;
  };
  return texture;
}

/**
 * What a world needs before it can be built: spec, its description in data/voyages.js, and the small photographs if it is a real planet.
 * Without them it gets an invented surface
 */
export async function fetchLooks(spec) {
  if (!SURFACES[spec.surface]?.map) return { spec, maps: null };
  const width = byTier(512, 1024, 1024);
  try {
    const maps = await Promise.all(KINDS.map(({ key, isColour }) => (spec[key] ? loadSmall(spec[key], width, isColour) : blank)));
    return { spec, maps };
  } catch (problem) {
    console.warn('drawing', spec.name, 'without its photograph:', problem.message);
    // the knobs of a photographed ground mean something else. Unless the other one brings its own, they stand as its recipe says
    return { spec: { ...spec, surface: 'craters', mix: undefined, ...spec.fallback }, maps: null };
  }
}

/** mountains and basins that everybody knows, for the shader in surfaces/photographed.js. known: [latitude, longitude, width in degrees, height] each */
function placeKnown(known) {
  const peaks = Array.from({ length: 16 }, () => new THREE.Vector4());
  const rises = new Array(16).fill(0);
  known.forEach(([latitude, longitude, width, height], i) => {
    const { x, y, z } = globe(latitude, longitude);
    peaks[i].set(x, y, z, (width * PI) / 180);
    rises[i] = height;
  });
  return { uPeak: { value: peaks }, uRise: { value: rises } };
}

/** the photographs of one planet as its shaders see them. small: the maps that fetchLooks() found */
export function createPhotographs(spec, small) {
  const uniforms = {
    ...Object.fromEntries(KINDS.map(({ uniform }, i) => [uniform, { value: small[i] }])),
    uBlank: { value: v3(...(spec.blank ?? [9, 9, 9])) }, // the colour of places that nobody has photographed yet
    uPhoto: { value: new THREE.Vector2(...(spec.photo ?? [1.5, 1.1])) }, // contrast, strength of the colours
    ...placeKnown(spec.known ?? []),
  };
  let order = null; // for the large ones
  return {
    uniforms,
    /** the large ones are there */
    get large() {
      return !!order?.done;
    },
    async enlarge() {
      if (order) return;
      const mine = (order = { done: false, dropped: false, maps: [] });
      const width = min(byTier(2048, 4096, 4096), WIDTHS[spec.map] ?? 4096);
      try {
        const size = { width, height: width / 2, isWanted: () => !mine.dropped };
        for (const { key, uniform, isColour } of KINDS) {
          if (!spec[key] || mine.dropped) continue;
          const picture = await createImageBitmap(await fetchFile(spec[key]));
          const map = await unroll(picture, { ...size, look: lookOf(isColour) });
          if (!map) continue;
          mine.maps.push(map);
          uniforms[uniform].value = map;
        }
      } catch {
        /* the small ones stay */
      }
      mine.done = true;
    },
    /** back to the small ones */
    shrink() {
      if (!order) return;
      KINDS.forEach(({ uniform }, i) => (uniforms[uniform].value = small[i]));
      order.dropped = true;
      order.maps.forEach((map) => map.dispose());
      order = null;
    },
    dispose() {
      small.forEach((map) => map !== blank && map.dispose());
    },
  };
}
