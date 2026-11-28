// breathing.js — the closing breathing cue: four slow breaths, four seconds
// in and six seconds out, around one large heart-lantern at the spindle.
// The lantern swells about twelve percent and brightens on the in-breath,
// and a thin ring expands with it.

export const BREATH_COUNT = 4;
export const BREATH_IN_SEC = 4;
export const BREATH_OUT_SEC = 6;
export const BREATH_TOTAL_SEC = BREATH_COUNT * (BREATH_IN_SEC + BREATH_OUT_SEC);

function easeSine(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
}

/** Where a breathing cue is at time t (seconds since it began). */
export function breathPhaseAt(t) {
  if (t >= BREATH_TOTAL_SEC) {
    return { breath: BREATH_COUNT, phase: 'done', swell: 0, done: true };
  }
  const cycle = BREATH_IN_SEC + BREATH_OUT_SEC;
  const breath = Math.floor(t / cycle) + 1;
  const inCycle = t % cycle;
  if (inCycle < BREATH_IN_SEC) {
    return { breath, phase: 'in', swell: easeSine(inCycle / BREATH_IN_SEC), done: false };
  }
  return {
    breath,
    phase: 'out',
    swell: 1 - easeSine((inCycle - BREATH_IN_SEC) / BREATH_OUT_SEC),
    done: false,
  };
}

/** The words the cue shows at time t. */
export function breathWordsAt(t) {
  const phase = breathPhaseAt(t);
  if (phase.done) return { line: '', count: '' };
  return {
    line: phase.phase === 'in' ? 'breathe in…' : 'breathe out…',
    count: `breath ${phase.breath} of ${BREATH_COUNT}`,
  };
}

/** Draw the large heart-lantern, swelling with the breath. */
export function drawHeartLantern(ctx, x, y, baseSize, swell, brightness) {
  const size = baseSize * (1 + 0.12 * swell);
  const glow = 0.35 + 0.45 * swell;
  // The heart-lantern is the cue's focus, so its own light stays strong
  // even at the session's dimmest point.
  const lit = Math.max(brightness, 0.65);

  const halo = ctx.createRadialGradient(x, y, size * 0.2, x, y, size * 1.5);
  halo.addColorStop(0, `rgba(255, 214, 140, ${(glow * lit).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, size * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Heart shape, drawn as two lobes and a point.
  const s = size / 2;
  ctx.fillStyle = '#ffcf8a';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.95);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.1, x - s * 0.75, y - s * 1.05, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.75, y - s * 1.05, x + s * 1.25, y - s * 0.1, x, y + s * 0.95);
  ctx.closePath();
  ctx.fill();

  // Soft inner light.
  const core = ctx.createRadialGradient(x, y - s * 0.15, 1, x, y - s * 0.15, s * 0.8);
  core.addColorStop(0, `rgba(255, 248, 220, ${(0.75 * lit).toFixed(3)})`);
  core.addColorStop(1, 'rgba(255, 248, 220, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.15, s * 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Brass cap and tassel, as on the ring lanterns.
  ctx.fillStyle = '#b98a3e';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.02, s * 0.3, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b98a3e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.95);
  ctx.lineTo(x, y + s * 0.95 + 16);
  ctx.stroke();
}

/** A thin ring that expands as the breath comes in. */
export function drawBreathRing(ctx, x, y, baseRadius, swell) {
  const r = baseRadius * (1 + 0.35 * swell);
  ctx.strokeStyle = `rgba(255, 233, 189, ${(0.25 + 0.45 * swell).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}
