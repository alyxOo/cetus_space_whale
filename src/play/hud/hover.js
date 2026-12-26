// The name of what lies under the mouse, so that you know what a click would mark.
import { at, createLabel, setClass } from '../page/elements.js';

const LONGEST = 200; // pixels that a name takes. Where less than that is left it stands to the left of the mouse

export function createHover() {
  const hover = at('hover');
  const canvas = at('view');
  const setName = createLabel(hover);
  return (found) => {
    setClass(canvas, 'over', !!found);
    setClass(hover, 'away', !found);
    if (!found) return;
    const { name, x, y } = found;
    setName(name);
    setClass(hover, 'left', (1 - x) * innerWidth < LONGEST);
    hover.style.transform = `translate(${(x * innerWidth).toFixed(1)}px,${(y * innerHeight).toFixed(1)}px)`;
  };
}
