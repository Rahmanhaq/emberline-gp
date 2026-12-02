// Rival drivers: each follows the racing line a little ahead, brakes for the
// corner it is about to meet, and runs a touch quicker when it trails the
// player so the field stays close for a whole race. The same driver steers
// the player car in screenshot scenes.

import { AI } from './config.js';
import { cornerSpeed, sampleAhead } from './track.js';
import { wrapAngle } from './physics.js';

/** Per-rival tuning: a skill factor and a lateral offset from the centreline. */
export function makeDriver(skillIndex, seedOffset) {
  return {
    skill: AI.skill[skillIndex % AI.skill.length],
    offset: [-18, 8, 22][skillIndex % 3] + seedOffset,
    wobble: 0,
  };
}

/**
 * Drive input for `car` from its driver: { throttle, steer, handbrake }.
 * `leaderProgress` is the furthest any car has gone; rubber-banding compares
 * this car against it.
 */
export function driveCar(car, driver, track, leaderProgress, dt) {
  const lookahead = Math.max(90, car.speed * AI.lookaheadSeconds);
  const targetIndex = sampleAhead(track, car.sampleIndex, lookahead);
  const p = track.points[targetIndex];
  const a = track.angle[targetIndex];
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  const tx = p[0] + nx * driver.offset;
  const ty = p[1] + ny * driver.offset;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(wantAngle - car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Target speed from the corner ahead, scaled by skill and rubber-band.
  let target = cornerSpeed(track, targetIndex, car.spec.topSpeed) * driver.skill;
  const gap = leaderProgress - car.progress;
  if (gap > 300) target *= AI.rubberBandBehind;
  else if (gap < -300) target *= AI.rubberBandAhead;
  if (car.offTrack) target *= 0.6;

  const throttle = car.speed < target ? 1 : car.speed > target * 1.08 ? -0.9 : 0.15;
  // Handbrake through the tightest corners when carrying too much speed.
  const handbrake = Math.abs(diff) > 0.9 && car.speed > 380;
  return { throttle, steer, handbrake };
}

/** The autopilot that drives the player's car for screenshots: the best driver. */
export function autopilotDrive(car, track, leaderProgress) {
  return driveCar(car, { skill: 1.0, offset: 0, wobble: 0 }, track, leaderProgress, 1 / 60);
}
