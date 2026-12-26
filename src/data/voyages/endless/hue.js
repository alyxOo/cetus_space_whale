// Turns colours round the colour wheel, so that every endless sky has colours of its own.

/** turn: 0..1, once round the wheel. richer: how much stronger the colour gets */
export function shiftHue(hex, turn, richer = 1) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => c / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const range = high - low;
  const light = Math.min(0.97, (high + low) / 2);
  const strong = range === 0 ? 0 : Math.min(1, (range / (1 - Math.abs(high + low - 1) || 1)) * richer);
  let hue = 0; // where it stands on the wheel, 0 to 6
  if (range > 0) hue = high === r ? ((g - b) / range + 6) % 6 : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  // back to red, green and blue
  const start = ((hue / 6 + turn) % 1) + 1;
  const channel = (offset) => {
    const at = (offset + start * 12) % 12;
    const value = light - strong * Math.min(light, 1 - light) * Math.max(-1, Math.min(at - 3, 9 - at, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return '#' + channel(0) + channel(8) + channel(4);
}
