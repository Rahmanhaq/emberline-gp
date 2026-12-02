// Car dynamics: one step of a top-down racer. A car has a heading and a
// velocity vector; steering turns the heading, grip bleeds off sideways slide,
// the handbrake trades grip for drift, and the track edge scrapes speed away.

import { STEP, TRACK } from './config.js';
import { lateralOffset, nearestSample } from './track.js';

/** A fresh car on the grid. `spec` is one of CARS; `slot` is its grid slot. */
export function makeCar(spec, slot, pose) {
  return {
    spec,
    slot,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    lap: 1,
    progress: 0,
    sampleIndex: pose.index,
    lateral: 0,
    offTrack: false,
    drifting: false,
    boost: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    passedHalf: false,
    lastLapAt: 0,
    scrape: 0,
    skid: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Step one car. `drive` is { throttle: -1..1, steer: -1..1, handbrake: bool }.
 * Returns events the world turns into particles and sound: { scrape, drift, boost }.
 */
export function stepCar(car, drive, track, dt = STEP) {
  const spec = car.spec;
  const events = { scrape: false, drift: false, boost: false };
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const rightX = -forwardY;
  const rightY = forwardX;
  let lateralSpeed = car.vx * rightX + car.vy * rightY;

  // Top speed: lower off the track, higher while a boost pad burns.
  let top = spec.topSpeed;
  if (car.offTrack) top *= 0.55;
  if (car.boost > 0) {
    top *= TRACK.boostTopSpeed;
    car.boost -= dt;
  }

  // Throttle and brake along the heading.
  if (drive.throttle > 0) {
    const accel = spec.accel * (car.boost > 0 ? 1.6 : 1);
    car.vx += forwardX * accel * drive.throttle * dt;
    car.vy += forwardY * accel * drive.throttle * dt;
  } else if (drive.throttle < 0) {
    if (forwardSpeed > 12) {
      car.vx += forwardX * spec.brake * drive.throttle * dt;
      car.vy += forwardY * spec.brake * drive.throttle * dt;
    } else {
      // Reversing, capped and slow.
      car.vx += forwardX * spec.accel * 0.35 * drive.throttle * dt;
      car.vy += forwardY * spec.accel * 0.35 * drive.throttle * dt;
    }
  }

  // Steering: sharper at mid speed, numb when crawling or flat out.
  const speedNow = Math.hypot(car.vx, car.vy);
  const steerAuthority = Math.min(1, speedNow / 120) * (1 - Math.min(0.55, speedNow / (spec.topSpeed * 2.0)));
  car.angle += drive.steer * spec.turn * steerAuthority * dt * (forwardSpeed < -5 ? -1 : 1);

  // Grip: kill sideways slide, slowly when the handbrake is down (drift).
  const grip = (drive.handbrake ? 2.2 : 9.5) * spec.grip;
  const keep = Math.exp(-grip * dt);
  lateralSpeed *= keep;
  car.drifting = drive.handbrake && Math.abs(lateralSpeed) > 60 && speedNow > 200;
  if (car.drifting) {
    car.skid = Math.min(1, car.skid + dt * 3);
    events.drift = true;
  } else {
    car.skid = Math.max(0, car.skid - dt * 2);
  }
  const fwd = car.vx * forwardX + car.vy * forwardY;
  car.vx = forwardX * fwd + rightX * lateralSpeed;
  car.vy = forwardY * fwd + rightY * lateralSpeed;

  // Rolling drag, stronger off the track; cap at top speed.
  const drag = car.offTrack ? 0.9 : 0.12;
  car.vx *= Math.exp(-drag * dt);
  car.vy *= Math.exp(-drag * dt);
  const after = Math.hypot(car.vx, car.vy);
  if (after > top) {
    car.vx *= top / after;
    car.vy *= top / after;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Where the car is on the track, and whether it is off it or in the wall.
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.lateral = lateralOffset(track, near.index, car.x, car.y);
  car.offTrack = Math.abs(car.lateral) > TRACK.halfWidth;
  const wall = TRACK.halfWidth + TRACK.wallMargin;
  if (Math.abs(car.lateral) > wall) {
    // Push back inside the wall and scrape speed off.
    const p = track.points[near.index];
    const a = track.angle[near.index];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const excess = Math.abs(car.lateral) - wall;
    const sign = car.lateral > 0 ? 1 : -1;
    car.x -= nx * sign * excess;
    car.y -= ny * sign * excess;
    const intoWall = car.vx * nx * sign + car.vy * ny * sign;
    if (intoWall > 0) {
      car.vx -= nx * sign * intoWall * 1.4;
      car.vy -= ny * sign * intoWall * 1.4;
    }
    // A guard rail guides the car back along the track instead of wedging it:
    // nudge the heading toward the track's direction while scraping.
    car.angle += wrapAngle(track.angle[near.index] - car.angle) * Math.min(1, dt * 1.6);
    car.scrape = Math.min(1, car.scrape + dt * 4);
    events.scrape = true;
  } else {
    car.scrape = Math.max(0, car.scrape - dt * 3);
  }
  return events;
}

/** Push two overlapping cars apart and share a little of their speed. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const jolt = -rel * 0.4;
    a.vx -= nx * jolt;
    a.vy -= ny * jolt;
    b.vx += nx * jolt;
    b.vy += ny * jolt;
  }
}

export { wrapAngle };
