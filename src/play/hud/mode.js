// Says who steers. While the animal swims by itself the display steps back like in a film, until somebody touches something.
import { prefs } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { at, createLabel, setClass } from '../page/elements.js';
import { state } from '../state.js';

const STIRRED = 3; // seconds that the display stays after a movement
const TOLD = 8; // seconds that the badge shows by itself after the autopilot was switched on
const TOLD_AFTER = 4; // and after you have steered for a moment

const setPressed = (element, on) => element.getAttribute('aria-pressed') !== String(on) && element.setAttribute('aria-pressed', on);

export function createMode() {
  const hud = at('hud');
  const view = at('view');
  const badge = at('badge');
  const [setBadge, setHint] = [...badge.children].map(createLabel);
  const autoButton = hud.querySelector('[data-tap="auto"]');
  const soundButton = at('soundButton');
  let stirred = 0;
  let told = 0; // seconds the badge still shows by itself
  addEventListener('pointermove', (e) => e.isTrusted && (stirred = STIRRED));
  addEventListener('keydown', () => (stirred = STIRRED));

  function tell(dt) {
    if (badge.hidden === state.auto) {
      badge.hidden = !state.auto;
      told = TOLD;
    }
    const { helm, helmHint, badge: name, badgeHint } = texts.hud;
    setBadge(state.helm ? helm : name);
    setHint(state.helm ? helmHint : badgeHint);
    told = state.helm ? TOLD_AFTER : told - dt;
    setClass(badge, 'told', told <= 0);
  }
  return {
    update(dt) {
      stirred -= dt;
      setClass(hud, 'film', state.alone);
      setClass(hud, 'stirred', stirred > 0);
      tell(dt);
      setPressed(autoButton, state.auto);
      setPressed(soundButton, prefs.sound);
      setClass(document.body, 'calm', prefs.calm);
      setClass(view, 'playing', state.mode === 'play' && (!state.alone || stirred <= 0));
    },
  };
}
