// The whole screen for the game, and back again.

export function toggleFullscreen() {
  if (!document.fullscreenEnabled) return;
  const turned = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  turned.catch(() => {}); // some browsers do not like it, and nobody has to know
}
