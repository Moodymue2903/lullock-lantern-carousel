// main.js — bootstrap, session, input wiring, frame loop, and the scene.
// One slow session: turn the carousel, rest each lantern in the moonbeam,
// watch the garden dim and the music quiet, then breathe. No hurry anywhere.

import { brightnessOf, gainOf, overlayAlphaOf, skyColorsOf, groundColorOf, bushColorOf } from './dimming.js';
import {
  LANTERN_COUNT,
  makeLanterns,
  mulberry32,
  lanternAngle,
  wrapAngle,
  ringPoint,
  beamSlotPoint,
  nearestUnlit,
  drawLantern,
  drawGuideArc,
} from './lanterns.js';
import {
  createCarousel,
  pointerDown,
  pointerMove,
  pointerUp,
  setKey,
  updateCarousel,
  isStill,
  SNAP_WINDOW_DEG,
  PAUSE_BEFORE_SNAP_SEC,
  SETTLE_LOCKOUT_SEC,
} from './carousel.js';
import { LullabyAudio } from './audio.js';
import { BREATH_TOTAL_SEC, breathPhaseAt, breathWordsAt, drawHeartLantern, drawBreathRing } from './breathing.js';
import { applyShot } from './shots.js';

const VIEW_W = 1280;
const VIEW_H = 800;
const CENTRE_X = 640;
const CENTRE_Y = 400;
const RING_RX = 330;
const RING_RY = 140;
const BEAM_X = 1060;
const SNAP_ANIM_SEC = 0.6;
const DRIFT_SEC = 1.2;
const EMBER_SEC = 2.0;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const titleEl = document.getElementById('title');
const subEl = document.getElementById('sub');
const hintEl = document.getElementById('hint');
const breathEl = document.getElementById('breath');
const breathCountEl = document.getElementById('breathCount');
const sleepwellEl = document.getElementById('sleepwell');
const againEl = document.getElementById('again');
const statusEl = document.getElementById('status');

const audio = new LullabyAudio();

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}

const game = {
  seed: 1,
  lanterns: makeLanterns(1),
  carousel: createCarousel(),
  fireflies: [],
  phase: 'play',
  breathTime: 0,
  frozen: false,
  progress: 0,
  smoothProgress: 0,
  brightness: 1,
  gain: 1,
  lastSettleAt: -10,
  lockoutUntil: -10,
  time: 0,
  frames: 0,
  curveLog: [],
  subText: '',
  hintText: '',
};

function seedFireflies(seed) {
  const rand = mulberry32(seed * 7919 + 13);
  game.fireflies = [];
  for (let i = 0; i < 42; i++) {
    game.fireflies.push({
      x: 40 + rand() * (VIEW_W - 80),
      y: 60 + rand() * 560,
      r: 1.2 + rand() * 2.2,
      phase: rand() * Math.PI * 2,
      speed: 0.4 + rand() * 0.8,
    });
  }
}

function settledCount() {
  let n = 0;
  for (const lantern of game.lanterns) if (lantern.settled) n++;
  return n;
}

function settledLanterns() {
  return game.lanterns.filter((l) => l.settled);
}

game.reset = function reset(seed) {
  game.seed = seed;
  game.lanterns = makeLanterns(seed);
  game.carousel = createCarousel();
  seedFireflies(seed);
  game.phase = 'play';
  game.breathTime = 0;
  game.frozen = false;
  game.progress = 0;
  game.smoothProgress = 0;
  game.brightness = 1;
  game.gain = 1;
  game.lastSettleAt = -10;
  game.lockoutUntil = -10;
  game.curveLog = [];
  game.subText =
    'Turn the carousel &middot; rest each lantern &middot; the garden dims, the music quiets, then breathe';
  game.hintText = '8 lanterns glowing &mdash; drag to turn';
  game.syncOverlays();
};

game.setCaption = function setCaption(sub, hint) {
  game.subText = sub;
  game.hintText = hint;
};

game.settleLanternInstant = function settleLanternInstant(index) {
  const lantern = game.lanterns[index];
  lantern.settled = true;
  lantern.ember = 1;
  lantern.drift = 1;
  lantern.driftFrom = null;
  lantern.beamSlot = index;
  game.progress = settledCount() / LANTERN_COUNT;
  game.smoothProgress = game.progress;
  game.brightness = brightnessOf(game.progress);
  game.gain = gainOf(game.progress);
};

game.beginBreathing = function beginBreathing() {
  if (game.phase !== 'play') return;
  game.phase = 'breathing';
  game.breathTime = 0;
  game.syncOverlays();
};

game.syncOverlays = function syncOverlays() {
  subEl.innerHTML = game.subText;
  hintEl.innerHTML = game.hintText;
  const breathing = game.phase === 'breathing';
  const done = game.phase === 'done';
  breathEl.hidden = !breathing;
  breathCountEl.hidden = !breathing;
  sleepwellEl.hidden = !done;
  againEl.hidden = !done;
  if (breathing) {
    const words = breathWordsAt(game.breathTime);
    breathEl.textContent = words.line;
    breathCountEl.textContent = words.count;
  }
  if (done) {
    breathEl.hidden = true;
    breathCountEl.hidden = true;
  }
  const resting = settledCount();
  statusEl.textContent =
    game.phase === 'done'
      ? 'Sleep well. All eight lanterns are resting.'
      : `${resting} of 8 lanterns resting.`;
};

function startSnap(lantern, now) {
  const angle = wrapAngle(lanternAngle(lantern, game.carousel.rotation));
  game.carousel.snap = {
    lantern,
    fromRotation: game.carousel.rotation,
    toRotation: game.carousel.rotation - angle,
    t: 0,
  };
  game.carousel.velocity = 0;
}

function finishSnap(now) {
  const snap = game.carousel.snap;
  game.carousel.snap = null;
  game.carousel.rotation = snap.toRotation;
  const lantern = snap.lantern;
  const point = ringPoint(0, CENTRE_X, CENTRE_Y, RING_RX, RING_RY);
  lantern.settled = true;
  lantern.driftFrom = { x: point.x, y: point.y + lantern.hang + lantern.size * 0.59 };
  lantern.drift = 0;
  lantern.ember = 0;
  lantern.beamSlot = settledCount() - 1;
  game.progress = settledCount() / LANTERN_COUNT;
  game.lastSettleAt = now;
  game.lockoutUntil = now + SETTLE_LOCKOUT_SEC;
  audio.chime(lantern.beamSlot);
  if (settledCount() === LANTERN_COUNT) {
    game.subText = 'Every lantern resting &mdash; the garden is quiet now';
    game.hintText = '';
  } else if (settledCount() === LANTERN_COUNT - 1) {
    game.subText = 'One lantern left';
    game.hintText = '';
  } else {
    game.subText = `${settledCount()} of 8 lanterns resting &mdash; the garden grows quieter`;
    game.hintText = '';
  }
  game.syncOverlays();
}

function update(dt, now) {
  const carousel = game.carousel;
  const wasReleased = carousel.justReleased;
  carousel.justReleased = false;

  if (!game.frozen) {
    updateCarousel(carousel, dt, now);

    if (carousel.snap) {
      const snap = carousel.snap;
      snap.t += dt;
      const k = clamp01(snap.t / SNAP_ANIM_SEC);
      carousel.rotation = snap.fromRotation + (snap.toRotation - snap.fromRotation) * easeOutCubic(k);
      if (k >= 1) finishSnap(now);
    } else if (game.phase === 'play' && now >= game.lockoutUntil) {
      const { lantern, gap } = nearestUnlit(game.lanterns, carousel.rotation);
      if (lantern && gap <= SNAP_WINDOW_DEG && (wasReleased || isStill(carousel, now))) {
        startSnap(lantern, now);
      }
    }

    for (const lantern of game.lanterns) {
      if (!lantern.settled) continue;
      if (lantern.drift < 1) lantern.drift = clamp01(lantern.drift + dt / DRIFT_SEC);
      if (lantern.ember < 1) lantern.ember = clamp01(lantern.ember + dt / EMBER_SEC);
    }

    if (game.phase === 'play' && settledCount() === LANTERN_COUNT && now - game.lastSettleAt > 1.5) {
      game.beginBreathing();
    }
  }

  if (game.phase === 'breathing') {
    if (!game.frozen) game.breathTime += dt;
    const phase = breathPhaseAt(game.breathTime);
    audio.setBreathSwell(phase.swell);
    if (phase.done) {
      game.phase = 'done';
      audio.setBreathSwell(0);
    }
    game.syncOverlays();
  }

  // The light and the sound ease toward the session's progress, never jump.
  const target = game.progress;
  game.smoothProgress += (target - game.smoothProgress) * (1 - Math.exp(-dt * 0.9));
  if (Math.abs(target - game.smoothProgress) < 0.0005) game.smoothProgress = target;
  game.brightness = brightnessOf(game.smoothProgress);
  game.gain = gainOf(game.smoothProgress);
  audio.setProgress(game.smoothProgress);

  game.curveLog.push({ t: game.time, p: game.smoothProgress, B: game.brightness, G: game.gain });
  if (game.curveLog.length > 6000) game.curveLog.shift();
}

function drawScene(now) {
  const p = game.smoothProgress;
  const B = game.brightness;
  const sky = skyColorsOf(p);

  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Fireflies wake as the garden darkens.
  const fireflyAlpha = 0.15 + 0.65 * p;
  for (const f of game.fireflies) {
    const twinkle = 0.55 + 0.45 * Math.sin(now * f.speed + f.phase);
    ctx.fillStyle = `rgba(255, 232, 160, ${(fireflyAlpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(f.x + 6 * Math.sin(now * 0.22 + f.phase), f.y + 4 * Math.cos(now * 0.17 + f.phase), f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling garden ground and soft bushes.
  const ground = groundColorOf(p);
  const bush = bushColorOf(p);
  ctx.fillStyle = `rgb(${ground.map((v) => Math.round(v)).join(',')})`;
  ctx.beginPath();
  ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(320, 590, 640, 628);
  ctx.quadraticCurveTo(960, 664, VIEW_W, 622);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = `rgb(${bush.map((v) => Math.round(v)).join(',')})`;
  for (const [bx, br] of [
    [90, 70],
    [210, 46],
    [1160, 60],
    [1240, 40],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, 648, br, Math.PI, 0);
    ctx.fill();
  }

  // The moon and its beam: the window every lantern is turned toward.
  const moonGlow = ctx.createRadialGradient(BEAM_X, 108, 8, BEAM_X, 108, 110);
  moonGlow.addColorStop(0, `rgba(255, 244, 205, ${0.75 * B})`);
  moonGlow.addColorStop(1, 'rgba(255, 244, 205, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(BEAM_X, 108, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 246, 214, ${0.95 * B})`;
  ctx.beginPath();
  ctx.arc(BEAM_X, 108, 34, 0, Math.PI * 2);
  ctx.fill();

  const beam = ctx.createLinearGradient(BEAM_X - 78, 0, BEAM_X + 78, 0);
  beam.addColorStop(0, 'rgba(255, 240, 190, 0)');
  beam.addColorStop(0.5, `rgba(255, 240, 190, ${0.26 + 0.1 * B})`);
  beam.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(BEAM_X - 78, 130, 156, 580);
  const beamCore = ctx.createLinearGradient(BEAM_X - 30, 0, BEAM_X + 30, 0);
  beamCore.addColorStop(0, 'rgba(255, 242, 200, 0)');
  beamCore.addColorStop(0.5, `rgba(255, 242, 200, ${0.1 + 0.06 * B})`);
  beamCore.addColorStop(1, 'rgba(255, 242, 200, 0)');
  ctx.fillStyle = beamCore;
  ctx.fillRect(BEAM_X - 30, 130, 60, 580);

  const breathing = game.phase === 'breathing' || game.phase === 'done';
  const carouselAlpha = breathing ? 0.32 : 1;

  ctx.save();
  ctx.globalAlpha = carouselAlpha;

  // The wooden spindle the carousel hangs from.
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CENTRE_X, 128);
  ctx.lineTo(CENTRE_X, 668);
  ctx.stroke();
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.arc(CENTRE_X, 122, 12, 0, Math.PI * 2);
  ctx.fill();

  // Back half of the turning ring.
  ctx.strokeStyle = '#7a5a38';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(CENTRE_X, CENTRE_Y, RING_RX, RING_RY, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Lanterns still turning, back to front.
  const turning = game.lanterns
    .filter((l) => !l.settled)
    .map((l) => {
      const angle = lanternAngle(l, game.carousel.rotation);
      const point = ringPoint(angle, CENTRE_X, CENTRE_Y, RING_RX, RING_RY);
      return { lantern: l, point };
    })
    .sort((a, b) => a.point.depth - b.point.depth);
  for (const { lantern, point } of turning) {
    const scale = 0.82 + 0.18 * ((point.depth + 1) / 2);
    const size = lantern.size * scale;
    const x = point.x;
    const y = point.y + lantern.hang + size * 0.59;
    ctx.strokeStyle = 'rgba(220, 190, 140, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(x, y - size * 0.59);
    ctx.stroke();
    drawLantern(ctx, x, y, size, 0, B, now);
  }

  // Front half of the ring.
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(CENTRE_X, CENTRE_Y, RING_RX, RING_RY, 0, 0, Math.PI);
  ctx.stroke();

  // The dotted guide arc to the next lantern still waiting.
  if (game.phase === 'play' && !game.frozen) {
    const { lantern, gap } = nearestUnlit(game.lanterns, game.carousel.rotation);
    if (lantern && gap > 2) {
      drawGuideArc(ctx, lanternAngle(lantern, game.carousel.rotation), CENTRE_X, CENTRE_Y, RING_RX, RING_RY);
    }
  } else if (game.phase === 'play' && game.frozen) {
    const { lantern, gap } = nearestUnlit(game.lanterns, game.carousel.rotation);
    if (lantern && gap > 2) {
      drawGuideArc(ctx, lanternAngle(lantern, game.carousel.rotation), CENTRE_X, CENTRE_Y, RING_RX, RING_RY);
    }
  }

  // Lanterns resting in the moonbeam, drifting in or parked as embers.
  for (const lantern of settledLanterns()) {
    const slot = beamSlotPoint(lantern.beamSlot, BEAM_X);
    let x = slot.x;
    let y = slot.y;
    if (lantern.drift < 1 && lantern.driftFrom) {
      const k = easeInOut(lantern.drift);
      x = lantern.driftFrom.x + (slot.x - lantern.driftFrom.x) * k;
      y = lantern.driftFrom.y + (slot.y - lantern.driftFrom.y) * k;
    }
    drawLantern(ctx, x, y, lantern.size * 0.92, lantern.ember, B, now);
  }

  ctx.restore();

  // The garden dims over everything, and never to black.
  ctx.fillStyle = `rgba(24, 22, 54, ${overlayAlphaOf(p).toFixed(3)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // The breathing close: one large heart-lantern at the spindle, drawn
  // after the dimming so it glows through the dark as the cue's focus.
  if (breathing) {
    const phase = breathPhaseAt(game.phase === 'done' ? BREATH_TOTAL_SEC : game.breathTime);
    const swell = game.phase === 'done' ? 0 : phase.swell;
    drawBreathRing(ctx, CENTRE_X, 380, 152, swell);
    drawHeartLantern(ctx, CENTRE_X, 380, 185, swell, B);
  }

  // A soft vignette, so the words stay readable at the edges.
  const vig = ctx.createRadialGradient(640, 400, 320, 640, 400, 760);
  vig.addColorStop(0, 'rgba(20, 14, 48, 0)');
  vig.addColorStop(1, 'rgba(20, 14, 48, 0.16)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.0001, now - (game.lastFrame ?? now)));
  game.lastFrame = now;
  game.time = now;
  update(dt, now);
  drawScene(now);
  game.frames++;
  if (game.frames === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// ---- input ----

canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  canvas.classList.add('dragging');
  canvas.setPointerCapture(event.pointerId);
  pointerDown(game.carousel, event.clientX, performance.now() / 1000);
});

canvas.addEventListener('pointermove', (event) => {
  if (!game.carousel.dragging) return;
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - game.carousel.lastMoveAt));
  pointerMove(game.carousel, event.clientX, now, dt);
});

function endDrag(event) {
  canvas.classList.remove('dragging');
  pointerUp(game.carousel, performance.now() / 1000);
}

canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    audio.ensure();
    setKey(game.carousel, event.key === 'ArrowLeft' ? 'left' : 'right', true);
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    setKey(game.carousel, event.key === 'ArrowLeft' ? 'left' : 'right', false);
    game.carousel.stillSince = performance.now() / 1000;
  }
});

againEl.addEventListener('click', () => {
  audio.ensure();
  game.reset(game.seed);
});

// ---- start ----

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

game.reset(seed);
if (shot) applyShot(game, shot, seed);
game.syncOverlays();

// Handles the playtest and the shot tooling read (never shown in the game).
window.__lullock = {
  game,
  settledCount,
  nearestGap() {
    return nearestUnlit(game.lanterns, game.carousel.rotation).gap;
  },
  phase() {
    return game.phase;
  },
  curveLog() {
    return game.curveLog;
  },
};

requestAnimationFrame(frame);
