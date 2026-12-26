// A picture that is too large for one moment goes to the graphics card strip by strip, with time for a frame in between.
import * as THREE from 'three';
import { min } from '../core/math.js';
import { renderer } from './stage.js';

const ROWS = 32; // half a megabyte of a picture that is 4096 wide. The whole of it has stopped the game for a quarter of a second
const PAUSE = 8; // milliseconds between two strips

/**
 * Returns a function that cuts so many rows out of the picture, from row y of the texture on. Firefox gives the card the whole picture instead of the strip that
 * createImageBitmap() has cut out of it, and not every browser makes a strip smaller in the same step. There it is drawn first, which takes a little longer
 * @param {ImageBitmap} picture @param {number} width  of the texture
 * @returns {(y: number, rows: number) => ImageBitmap | ImageData | Promise<ImageBitmap>}
 */
function createKnife(picture, width) {
  const share = picture.width / width;
  if (share === 1 && !/firefox/i.test(navigator.userAgent)) return (y, rows) => createImageBitmap(picture, 0, y, width, rows);
  const pen = new OffscreenCanvas(width, ROWS).getContext('2d', { willReadFrequently: true });
  pen.imageSmoothingQuality = 'high';
  return (y, rows) => {
    pen.drawImage(picture, 0, y * share, picture.width, rows * share, 0, 0, width, rows);
    return pen.getImageData(0, 0, width, rows);
  };
}
/**
 * One strip. y: its first row. three.js has copyTextureToTexture() for it, but that asks the card about its settings every time, and has to wait until the card is
 * through with all it has got so far
 */
function send(texture, strip, y, isLast) {
  const gl = renderer.getContext();
  const { __webglTexture: known } = /** @type {any} */ (renderer.properties.get(texture));
  renderer.state.bindTexture(gl.TEXTURE_2D, known);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
  if (isLast) gl.generateMipmap(gl.TEXTURE_2D); // the small copies of it are made from the whole
  renderer.state.unbindTexture();
}

/**
 * Resolves to a texture that holds the picture, made smaller if it is wider than that, or to null if nobody waits for it any more. The picture is closed then
 * @param {ImageBitmap} picture
 * @param {{ width: number, height: number, look: Partial<THREE.Texture>, isWanted: () => boolean }} wish look: how the texture is read
 */
export async function unroll(picture, { width, height, look, isWanted }) {
  // the room for all of it and its small copies, and nothing is in there yet
  const texture = Object.assign(new THREE.FramebufferTexture(width, height), look, { flipY: false });
  let y = 0;
  try {
    const cut = createKnife(picture, width);
    renderer.initTexture(texture);
    while (y < height && isWanted()) {
      const rows = min(ROWS, height - y);
      const strip = await cut(y, rows);
      send(texture, strip, y, y + rows === height);
      if ('close' in strip) strip.close();
      y += rows;
      await new Promise((go) => setTimeout(go, PAUSE));
    }
  } finally {
    picture.close();
    if (y < height || !isWanted()) texture.dispose();
  }
  return isWanted() ? texture : null;
}
