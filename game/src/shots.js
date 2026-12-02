// The screenshot scenes behind ?shot=cover|race|drift|finish. Each one plays
// the real race forward from a fresh world, the player's car steered by the
// same autopilot that drives the rivals, and stops at a moment the scene
// asks for — so the frame is what a real race looks like and the same seed
// always gives the same frame.

import { SCREEN_FINISH, SCREEN_PLAY, autopilotDrive, createWorld, startRace, stepWorld } from './world.js';
import { lapDistance } from './track.js';
import { STEP } from './config.js';

const SAMPLE = STEP;
/** Hard cap per scene, in seconds of simulated race. */
const LIMIT = 300;

function stepToPlay(world) {
  while (world.screen !== SCREEN_PLAY) stepWorld(world, { throttle: 0, steer: 0, handbrake: false });
}

function stepRace(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREEN_FINISH) break;
    const leader = Math.max(...world.cars.map((c) => c.progress));
    stepWorld(world, autopilotDrive(world.cars[0], world.track, leader));
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any unknown name is the cover.
 */
export function stageShot(name, world) {
  const playerCar = 0;
  const fresh = createWorld(playerCar, 7);
  Object.assign(world, fresh);
  startRace(world);
  stepToPlay(world);

  if (name === 'cover') {
    // Stop on lap 2, just before the start/finish line: the checkered band,
    // the main straight and the grandstand are all in the frame, HUD on LAP 2.
    for (let i = 0; i < LIMIT / SAMPLE; i += 1) {
      const player = world.cars[0];
      const remaining = world.track.length - lapDistance(world.track, player.sampleIndex);
      if (player.lap === 2 && remaining < 420 && player.speed > 300) break;
      if (world.screen === SCREEN_FINISH) break;
      const leader = Math.max(...world.cars.map((c) => c.progress));
      stepWorld(world, autopilotDrive(player, world.track, leader));
    }
  } else if (name === 'drift') {
    // Stop mid-drift in a tight corner: skid marks, smoke and the chasing pack.
    // The hairpins peak near curvature 0.004, so "tight" is 0.0028 and up.
    for (let i = 0; i < LIMIT / SAMPLE; i += 1) {
      const player = world.cars[0];
      const tight = world.track.curvature[player.sampleIndex] > 0.0028;
      if ((player.drifting && tight) || world.skidMarks.length > 60) break;
      if (world.screen === SCREEN_FINISH) break;
      const leader = Math.max(...world.cars.map((c) => c.progress));
      const drive = autopilotDrive(player, world.track, leader);
      // The Ember car loves the handbrake through the hairpins.
      if (tight && player.speed > 320) drive.handbrake = true;
      stepWorld(world, drive);
    }
  } else if (name === 'finish') {
    stepRace(world, LIMIT);
  } else {
    // race: lap 2 through the S-curves at the bottom, the field bunched.
    stepRace(world, 24);
  }
  return { screen: world.screen, scene: name };
}
