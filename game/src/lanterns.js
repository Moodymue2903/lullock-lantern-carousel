// lanterns.js — the paper lanterns: their state, their places on the ring
// and in the moonbeam, and how each one is drawn (lit glow or warm ember).

export const LANTERN_COUNT = 8;

// One note per settled lantern, a descending C-major pentatonic.
export const SETTLE_NOTES = [523.25, 440.0, 392.0, 329.63, 293.66, 261.63, 220.0, 196.0];

/** Tiny seeded random generator, so every render of a shot looks the same. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh set of lanterns: evenly spaced round the ring, varied in size. */
export function makeLanterns(seed) {
  const rand = mulberry32(seed);
  const lanterns = [];
  for (let i = 0; i < LANTERN_COUNT; i++) {
    lanterns.push({
      index: i,
      baseAngle: i * (360 / LANTERN_COUNT),
      size: 86 + rand() * 26,
      hang: 34 + rand() * 22,
      settled: false,
      ember: 0,
      drift: 0,
      driftFrom: null,
      beamSlot: -1,
    });
  }
  return lanterns;
}

/** A lantern's angle on the ring, in degrees, for a carousel rotation. */
export function lanternAngle(lantern, rotation) {
  return lantern.baseAngle + rotation;
}

/** Normalise an angle to the range -180..180. */
export function wrapAngle(angle) {
  let a = angle % 360;
  if (a > 180) a -= 360;
  if (a < -180) a += 360;
  return a;
}

/** Point on the carousel ellipse for an angle, with a depth of -1..1. */
export function ringPoint(angleDeg, cx, cy, rx, ry) {
  const a = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(a) * rx,
    y: cy + Math.sin(a) * ry,
    depth: Math.sin(a),
  };
}

/** Where a settled lantern rests in the moonbeam, by its beam slot. */
export function beamSlotPoint(slot, beamX) {
  return { x: beamX, y: 168 + slot * 62 };
}

/** The nearest unlit lantern to the window (angle 0), and its gap in degrees. */
export function nearestUnlit(lanterns, rotation) {
  let best = null;
  let bestGap = Infinity;
  for (const lantern of lanterns) {
    if (lantern.settled) continue;
    const gap = Math.abs(wrapAngle(lanternAngle(lantern, rotation)));
    if (gap < bestGap) {
      bestGap = gap;
      best = lantern;
    }
  }
  return { lantern: best, gap: bestGap };
}

/** Draw one paper lantern centred at (x, y): lit glow, or warm ember. */
export function drawLantern(ctx, x, y, size, ember, brightness, time) {
  const w = size;
  const h = size * 1.18;
  const flicker = 1 + 0.02 * Math.sin(time * 0.9 + x * 0.01);
  const glowR = w * 1.15 * flicker;

  // Soft halo first, so it sits behind the paper.
  const halo = ctx.createRadialGradient(x, y, w * 0.2, x, y, glowR);
  if (ember >= 1) {
    halo.addColorStop(0, `rgba(255, 150, 58, ${0.5 * brightness})`);
    halo.addColorStop(1, 'rgba(255, 150, 58, 0)');
  } else {
    halo.addColorStop(0, `rgba(255, 226, 160, ${0.55 * brightness})`);
    halo.addColorStop(1, 'rgba(255, 226, 160, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Paper body: a soft rounded lantern with ribs and brass caps.
  const body = ctx.createLinearGradient(x - w / 2, y, x + w / 2, y);
  if (ember >= 1) {
    body.addColorStop(0, '#c96a28');
    body.addColorStop(0.5, '#ffab52');
    body.addColorStop(1, '#c96a28');
  } else {
    body.addColorStop(0, '#f3cf96');
    body.addColorStop(0.5, '#ffedb8');
    body.addColorStop(1, '#f3cf96');
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ribs: faint vertical curves across the paper.
  ctx.strokeStyle = ember >= 1 ? 'rgba(120, 52, 14, 0.4)' : 'rgba(176, 128, 60, 0.35)';
  ctx.lineWidth = 1.5;
  for (const off of [-0.28, -0.14, 0, 0.14, 0.28]) {
    ctx.beginPath();
    ctx.ellipse(x, y, (w / 2) * Math.abs(1 - Math.abs(off) * 1.4) + 2, h / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Brass caps, top and bottom, with a tiny tassel.
  ctx.fillStyle = '#b98a3e';
  ctx.beginPath();
  ctx.ellipse(x, y - h / 2 + 2, w * 0.16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y + h / 2 - 2, w * 0.16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b98a3e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2 + 3);
  ctx.lineTo(x, y + h / 2 + 14);
  ctx.stroke();

  // A warm heart of light inside a lit lantern.
  if (ember < 1) {
    const core = ctx.createRadialGradient(x, y, 1, x, y, w * 0.34);
    core.addColorStop(0, `rgba(255, 244, 200, ${0.85 * brightness})`);
    core.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Dotted guide arc along the ring from an angle to the window at angle 0. */
export function drawGuideArc(ctx, fromAngleDeg, cx, cy, rx, ry) {
  const from = wrapAngle(fromAngleDeg);
  if (Math.abs(from) < 2) return;
  const steps = 26;
  ctx.fillStyle = 'rgba(255, 236, 180, 0.85)';
  for (let i = 0; i <= steps; i++) {
    const a = from * (1 - i / steps);
    const p = ringPoint(a, cx, cy, rx, ry);
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // A small arrowhead at the window end.
  const tip = ringPoint(0, cx, cy, rx, ry);
  ctx.fillStyle = 'rgba(255, 236, 180, 0.95)';
  ctx.beginPath();
  ctx.moveTo(tip.x + 14, tip.y - 6);
  ctx.lineTo(tip.x - 2, tip.y - 14);
  ctx.lineTo(tip.x - 2, tip.y + 2);
  ctx.closePath();
  ctx.fill();
}
