// Emberline GP — wiring: the fixed-step loop, the screens, the buttons, the
// sounds and the screenshot hook. The world does the racing; this file only
// connects it to the page.

import { BEST_KEY, CARS, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { BUTTONS, carCardRect, render } from './render.js';
import { stageShot } from './shots.js';
import {
  SCREEN_COUNTDOWN,
  SCREEN_FINISH,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createWorld,
  positionOf,
  startRace,
  stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const audio = createAudio();
const input = createInput(canvas);

let world = createWorld(0, seed);
let selected = 0;
let paused = false;
let bestLap = null;
try {
  bestLap = Number(window.localStorage.getItem(BEST_KEY)) || null;
} catch {
  bestLap = null;
}
let lastMessage = '';
let lastLapCount = 1;
let lastBoost = 0;

function ui() {
  return { selected, bestLap, paused };
}

function announce(text) {
  if (text === lastMessage) return;
  lastMessage = text;
  statusEl.textContent = text;
}

/** Mouse click on a button or a car card; returns what it hit, if anything. */
function hitClick(click) {
  if (!click) return null;
  const inside = (r) => click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h;
  if (world.screen === SCREEN_TITLE) {
    if (inside(BUTTONS.start)) return 'start';
    for (let i = 0; i < CARS.length; i += 1) if (inside(carCardRect(i))) return `car:${i}`;
  }
  if (world.screen === SCREEN_FINISH) {
    if (inside(BUTTONS.again)) return 'again';
    if (inside(BUTTONS.changeCar)) return 'change';
  }
  return null;
}

function beginRace() {
  audio.unlock();
  world = createWorld(selected, seed);
  startRace(world);
  lastLapCount = 1;
  lastBoost = 0;
  paused = false;
  announce('Race started. Three laps of Sunset Loop.');
}

function frame() {
  const click = input.takeClick();
  const hit = hitClick(click);
  if (hit === 'start' || hit === 'again') beginRace();
  else if (hit === 'change') {
    world = createWorld(selected, seed);
    world.screen = SCREEN_TITLE;
  } else if (hit && hit.startsWith('car:')) {
    selected = Number(hit.slice(4));
    audio.unlock();
  }

  if (input.wasPressed('KeyM')) {
    const muted = audio.toggleMute();
    announce(muted ? 'Muted.' : 'Sound on.');
  }
  if (world.screen === SCREEN_TITLE) {
    if (input.wasPressed('ArrowLeft', 'KeyA')) selected = (selected + CARS.length - 1) % CARS.length;
    if (input.wasPressed('ArrowRight', 'KeyD')) selected = (selected + 1) % CARS.length;
    if (input.wasPressed('Space', 'Enter')) beginRace();
    // Mouse steer on the title does nothing; the cards are the mouse play.
  } else if (world.screen === SCREEN_FINISH) {
    if (input.wasPressed('Space', 'Enter')) beginRace();
    if (input.wasPressed('KeyC')) {
      world = createWorld(selected, seed);
      world.screen = SCREEN_TITLE;
    }
  } else if (input.wasPressed('KeyP', 'Escape')) {
    paused = !paused;
    announce(paused ? 'Paused.' : 'Resumed.');
  }

  if (!paused && (world.screen === SCREEN_COUNTDOWN || world.screen === SCREEN_PLAY)) {
    const player = world.cars[0];
    // Mouse steering: hold the mouse and the car steers toward the cursor.
    let drive = input.drive();
    if (input.mouse.down && world.screen === SCREEN_PLAY) {
      drive = mouseDrive(world, player, drive);
    }
    const before = world.screen;
    const wasCountdown = before === SCREEN_COUNTDOWN;
    stepWorld(world, drive);
    if (wasCountdown && world.screen === SCREEN_PLAY) audio.countBeep(true);
    else if (before === SCREEN_COUNTDOWN && world.screen === SCREEN_COUNTDOWN) {
      const n = Math.ceil(world.countdown);
      if (n !== frame.lastCount) {
        frame.lastCount = n;
        audio.countBeep(false);
      }
    }
    if (player.lap !== lastLapCount) {
      lastLapCount = player.lap;
      if (player.lap <= 3) audio.lapChime();
    }
    if (player.boost > 0 && lastBoost === 0) audio.boostWhoosh();
    lastBoost = player.boost;
    if (world.screen === SCREEN_FINISH && !frame.fanfarePlayed) {
      frame.fanfarePlayed = true;
      audio.finishFanfare();
      if (player.bestLap && (!bestLap || player.bestLap < bestLap)) {
        bestLap = player.bestLap;
        try {
          window.localStorage.setItem(BEST_KEY, String(bestLap));
        } catch {
          // Private mode: the best lap just lives for this visit.
        }
      }
    }
    audio.update(player.speed, player.spec.topSpeed, player.drifting, player.scrape > 0.3);
    const pos = positionOf(world, player);
    announce(
      world.screen === SCREEN_FINISH
        ? `Finished P${pos}. Best lap ${player.bestLap ? player.bestLap.toFixed(2) : '—'} seconds.`
        : `Lap ${Math.min(player.lap, 3)} of 3, position ${pos} of 4.`,
    );
  }
  render(ctx, world, ui());
}
frame.lastCount = 3;
frame.fanfarePlayed = false;

/** Steer toward the mouse cursor (world coords through the camera). */
function mouseDrive(world, player, drive) {
  // The camera transform lives in render.js; approximate it here from the
  // player's screen position: the player sits near the centre of the view.
  const rect = canvas.getBoundingClientRect();
  const scaleX = 1280 / rect.width;
  const scaleY = 720 / rect.height;
  const mx = input.mouse.x;
  const my = input.mouse.y;
  const px = 640;
  const py = 360;
  const dx = mx - px;
  const dy = my - py;
  if (Math.hypot(dx, dy) < 30) return drive;
  const want = Math.atan2(dy, dx);
  // The camera is rotated 0 (north-up world), so screen angle maps directly.
  let diff = want - player.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return { throttle: 1, steer: Math.max(-1, Math.min(1, diff * 2)), handbrake: drive.handbrake };
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280 * dpr;
  canvas.height = 720 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, and say so.
  const staged = stageShot(shotName, world);
  render(ctx, world, ui());
  window.__emberline = { screen: staged.screen, world, selected };
  window.__shotReady = true;
} else {
  window.__emberline = { get screen() { return world.screen; }, get state() { return world; }, get world() { return world; }, get selected() { return selected; } };
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      frame();
      acc -= STEP;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
