// carousel.js — turning the carousel: drag with the mouse, or arrow keys.
// The turn is gentle by design: at most 25 degrees a second, no inertia,
// and it stops dead within a third of a second of letting go.

export const MAX_SPEED_DEG_PER_SEC = 25;
export const SNAP_WINDOW_DEG = 6;
export const PAUSE_BEFORE_SNAP_SEC = 0.8;
export const SETTLE_LOCKOUT_SEC = 1.5;

export function createCarousel() {
  return {
    rotation: 0,
    velocity: 0,
    dragging: false,
    lastX: 0,
    lastMoveAt: 0,
    stillSince: 0,
    justReleased: false,
    keys: { left: false, right: false },
    snap: null,
  };
}

/** Begin a drag. */
export function pointerDown(carousel, x, now) {
  carousel.dragging = true;
  carousel.lastX = x;
  carousel.lastMoveAt = now;
  carousel.velocity = 0;
  carousel.justReleased = false;
  carousel.stillSince = now;
}

/** Drag the carousel: horizontal movement turns it, capped at the max speed. */
export function pointerMove(carousel, x, now, dt) {
  if (!carousel.dragging) return;
  const dx = x - carousel.lastX;
  carousel.lastX = x;
  carousel.lastMoveAt = now;
  const wanted = dx * 0.12;
  const cap = MAX_SPEED_DEG_PER_SEC * Math.max(dt, 0.001);
  const step = Math.max(-cap, Math.min(cap, wanted));
  carousel.rotation -= step;
  carousel.velocity = dt > 0 ? step / dt : 0;
  carousel.stillSince = now;
}

/** Let go: the carousel coasts only briefly, then stops dead. */
export function pointerUp(carousel, now) {
  if (!carousel.dragging) return;
  carousel.dragging = false;
  carousel.justReleased = true;
  carousel.stillSince = now;
}

export function setKey(carousel, direction, down) {
  if (direction === 'left') carousel.keys.left = down;
  if (direction === 'right') carousel.keys.right = down;
}

/** Advance the turn by dt seconds: keys turn it, release damps it to a stop. */
export function updateCarousel(carousel, dt, now) {
  if (carousel.snap) return;
  if (carousel.dragging) {
    carousel.stillSince = now;
    return;
  }
  if (carousel.keys.right || carousel.keys.left) {
    const dir = carousel.keys.right ? -1 : 1;
    carousel.rotation += dir * MAX_SPEED_DEG_PER_SEC * dt;
    carousel.velocity = dir * MAX_SPEED_DEG_PER_SEC;
    carousel.stillSince = now;
    return;
  }
  // Strong damping: any leftover speed is gone within about 0.3 seconds.
  carousel.velocity *= Math.exp(-dt * 14);
  carousel.rotation += carousel.velocity * dt;
  if (Math.abs(carousel.velocity) < 0.5) carousel.velocity = 0;
}

/** True when the carousel has sat still long enough to consider a snap. */
export function isStill(carousel, now) {
  return (
    !carousel.dragging &&
    carousel.snap === null &&
    Math.abs(carousel.velocity) < 2 &&
    now - carousel.stillSince >= PAUSE_BEFORE_SNAP_SEC
  );
}
