// dimming.js — the light and quiet curves of one session.
// Progress p runs 0 (first lantern lit, bright garden) to 1 (every lantern
// resting, deep dusk). Both curves fall smoothly and never jump: brightness
// keeps a floor of 0.38 so the garden is never black.

export const DIM_FLOOR = 0.38;

/** Scene brightness at progress p: 1 down to the 0.38 floor. */
export function brightnessOf(p) {
  const clamped = Math.min(1, Math.max(0, p));
  return Math.max(DIM_FLOOR, 1 - 0.62 * Math.pow(clamped, 1.15));
}

/** Master audio gain at progress p: 1 down to 0.30. */
export function gainOf(p) {
  const clamped = Math.min(1, Math.max(0, p));
  return 1 - 0.70 * Math.pow(clamped, 1.1);
}

/** Deep-indigo overlay alpha at progress p: 0 up to 0.62. */
export function overlayAlphaOf(p) {
  const clamped = Math.min(1, Math.max(0, p));
  return 0.62 * clamped;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function rgb(c) {
  const [r, g, b] = c.map((v) => Math.round(Math.max(0, Math.min(255, v))));
  return `rgb(${r},${g},${b})`;
}

// Warm dusk rose at the start, deep plum-indigo at the end.
const SKY_TOP_START = [247, 178, 168];
const SKY_TOP_END = [43, 35, 80];
const SKY_MID_START = [232, 183, 212];
const SKY_MID_END = [74, 54, 112];
const SKY_LOW_START = [242, 216, 168];
const SKY_LOW_END = [122, 74, 114];

/** Sky gradient stops at progress p, as CSS colours. */
export function skyColorsOf(p) {
  const clamped = Math.min(1, Math.max(0, p));
  return {
    top: rgb(lerpColor(SKY_TOP_START, SKY_TOP_END, clamped)),
    mid: rgb(lerpColor(SKY_MID_START, SKY_MID_END, clamped)),
    low: rgb(lerpColor(SKY_LOW_START, SKY_LOW_END, clamped)),
  };
}

/** Garden ground colour at progress p, as [r, g, b]. */
export function groundColorOf(p) {
  const clamped = Math.min(1, Math.max(0, p));
  return lerpColor([122, 96, 110], [38, 30, 62], clamped);
}

/** Bush silhouette colour at progress p, as [r, g, b]. */
export function bushColorOf(p) {
  const clamped = Math.min(1, Math.max(0, p));
  return lerpColor([94, 84, 106], [30, 24, 54], clamped);
}
