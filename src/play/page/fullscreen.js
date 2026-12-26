// The whole screen for the game, and back again.

let isAllowed; // asked once, because in a frame Safari complains in the console every time
export const canFillScreen = () => (isAllowed ??= !!document.fullscreenEnabled);

export function toggleFullscreen() {
  if (!canFillScreen()) return;
  const turned = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  turned.catch(() => {}); // some browsers do not like it, and nobody has to know
}
