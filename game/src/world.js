// The race itself: countdown, laps, positions, boost pads, particles and the
// results table. Pure state — the renderer reads it, the input writes drives
// into it, and the screenshot scenes step it forward. No DOM here.

import { CARS, RACE, STEP, TRACK } from './config.js';
import { buildDecor, buildTrack, gridSlot, lapDistance, sampleAhead } from './track.js';
import { makeCar, separateCars, stepCar } from './physics.js';
import { autopilotDrive, driveCar, makeDriver } from './ai.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_FINISH = 'finish';

export const EVENT_FINISH = 1;

/** A fresh race. `playerCarIndex` picks one of CARS for the player. */
export function createWorld(playerCarIndex = 0, seed = 7) {
  const track = buildTrack();
  const decor = buildDecor(track, seed);
  const rng = makeRng(seed);
  const cars = [];
  // Player starts last on the grid; the rivals take the other cars.
  const order = [playerCarIndex, ...CARS.map((_, i) => i).filter((i) => i !== playerCarIndex)];
  const drivers = [];
  order.forEach((carIndex, grid) => {
    const pose = gridSlot(track, grid);
    const car = makeCar(CARS[carIndex], grid, pose);
    car.isPlayer = grid === 0;
    cars.push(car);
    drivers.push(car.isPlayer ? null : makeDriver(grid - 1, Math.floor(rng() * 10) - 5));
  });
  return {
    track,
    decor,
    cars,
    drivers,
    screen: SCREEN_TITLE,
    time: 0,
    countdown: RACE.countdownSeconds,
    raceTime: 0,
    message: '',
    messageAt: 0,
    particles: [],
    skidMarks: [],
    boostFlashes: [],
    results: null,
    seed,
    playerCarIndex,
    finishedCars: 0,
  };
}

/** Start the countdown; cars hold still until GO. */
export function startRace(world) {
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = RACE.countdownSeconds;
  world.raceTime = 0;
  world.message = '';
  world.results = null;
  world.finishedCars = 0;
  for (const car of world.cars) {
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
    car.lap = 1;
    car.progress = 0;
    car.finished = false;
    car.finishTime = 0;
    car.lapTimes = [];
    car.bestLap = 0;
    car.passedHalf = false;
    car.lapStart = 0;
    const pose = gridSlot(world.track, car.slot);
    car.x = pose.x;
    car.y = pose.y;
    car.angle = pose.angle;
    car.sampleIndex = pose.index;
  }
  world.particles = [];
  world.skidMarks = [];
}

/** Total race progress of a car: laps completed plus distance along this lap. */
export function totalProgress(world, car) {
  return (car.lap - 1) * world.track.length + lapDistance(world.track, car.sampleIndex);
}

/** Position of `car` in the field, 1 first, from total progress (finishers first). */
export function positionOf(world, car) {
  let pos = 1;
  for (const other of world.cars) {
    if (other === car) continue;
    if (other.finished && !car.finished) pos += 1;
    else if (other.finished && car.finished) {
      if (other.finishTime < car.finishTime) pos += 1;
    } else if (!other.finished && !car.finished && totalProgress(world, other) > totalProgress(world, car)) pos += 1;
  }
  return pos;
}

function addParticles(world, car, kind, count) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      kind,
      x: car.x + (Math.random() - 0.5) * 20,
      y: car.y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 120 - car.vx * 0.2,
      vy: (Math.random() - 0.5) * 120 - car.vy * 0.2,
      life: 0.4 + Math.random() * 0.4,
      max: 0.8,
    });
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

function checkLap(world, car) {
  const idx = car.sampleIndex;
  const count = world.track.count;
  if (idx > count * 0.5 && idx < count * 0.75) car.passedHalf = true;
  if (car.lastLapAt === 0) car.lastLapAt = idx;
  const prev = car.lastLapAt;
  car.lastLapAt = idx;
  // Crossed the line forward: from the last quarter into the first quarter.
  if (prev > count * 0.75 && idx < count * 0.25 && car.passedHalf) {
    car.passedHalf = false;
    const lapTime = world.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapStart = world.raceTime;
    if (car.isPlayer) {
      if (car.lap > RACE.laps) {
        finishCar(world, car);
      } else if (car.lap === RACE.laps) {
        world.message = 'FINAL LAP!';
        world.messageAt = world.raceTime;
      } else {
        world.message = `LAP ${car.lap}`;
        world.messageAt = world.raceTime;
      }
    } else if (car.lap > RACE.laps) {
      finishCar(world, car);
    }
  }
}

function finishCar(world, car) {
  if (car.finished) return;
  car.finished = true;
  car.finishTime = world.raceTime;
  world.finishedCars += 1;
  if (car.isPlayer) {
    world.message = 'FINISH!';
    world.messageAt = world.raceTime;
  }
}

function checkBoost(world, car) {
  if (car.boost > 0) return;
  for (const pad of world.track.boostPads) {
    const idx = car.sampleIndex;
    const inPad =
      pad.from <= pad.to
        ? idx >= pad.from && idx <= pad.to
        : idx >= pad.from || idx <= pad.to;
    if (inPad && Math.abs(car.lateral) < 60) {
      car.boost = TRACK.boostSeconds;
      world.boostFlashes.push({ x: car.x, y: car.y, life: 0.5, max: 0.5 });
      if (car.isPlayer) {
        world.message = 'BOOST!';
        world.messageAt = world.raceTime;
      }
      break;
    }
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const mark of world.skidMarks) mark.life -= dt * 0.25;
  world.skidMarks = world.skidMarks.filter((m) => m.life > 0);
  if (world.skidMarks.length > 500) world.skidMarks.splice(0, world.skidMarks.length - 500);
  for (const f of world.boostFlashes) f.life -= dt;
  world.boostFlashes = world.boostFlashes.filter((f) => f.life > 0);
}

/**
 * Step the race by `dt` seconds. `playerDrive` is the player's input (ignored
 * outside play); rivals drive themselves. Returns an event bitmask.
 */
export function stepWorld(world, playerDrive, dt = STEP) {
  let events = 0;
  world.time += dt;
  if (world.screen === SCREEN_COUNTDOWN) {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.screen = SCREEN_PLAY;
      world.raceTime = 0;
      world.message = 'GO!';
      world.messageAt = 0;
      for (const car of world.cars) car.lapStart = 0;
    }
    return events;
  }
  if (world.screen !== SCREEN_PLAY) return events;
  world.raceTime += dt;
  const leader = Math.max(...world.cars.map((c) => totalProgress(world, c)));
  for (let i = 0; i < world.cars.length; i += 1) {
    const car = world.cars[i];
    if (car.finished) continue;
    const drive = car.isPlayer
      ? playerDrive
      : driveCar(car, world.drivers[i], world.track, leader, dt);
    const ev = stepCar(car, drive, world.track, dt);
    if (ev.scrape) addParticles(world, car, 'spark', 1);
    if (ev.drift) {
      addParticles(world, car, 'smoke', 1);
      world.skidMarks.push({ x: car.x, y: car.y, angle: car.angle, life: 1.4 });
    }
    if (car.offTrack && car.speed > 150) addParticles(world, car, 'dust', 1);
    checkBoost(world, car);
    checkLap(world, car);
  }
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) separateCars(world.cars[i], world.cars[j]);
  }
  for (const car of world.cars) car.progress = totalProgress(world, car);
  stepParticles(world, dt);
  if (world.finishedCars >= world.cars.length || (world.cars[0].finished && world.raceTime - world.cars[0].finishTime > 12)) {
    world.screen = SCREEN_FINISH;
    world.results = buildResults(world);
    events |= EVENT_FINISH;
  }
  return events;
}

function buildResults(world) {
  const rows = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return totalProgress(world, b) - totalProgress(world, a);
  });
  return rows.map((car, i) => ({
    position: i + 1,
    name: car.spec.name,
    model: car.spec.model,
    color: car.spec.color,
    isPlayer: car.isPlayer,
    time: car.finished ? car.finishTime : null,
    bestLap: car.bestLap,
    laps: Math.min(car.lap, RACE.laps),
  }));
}

export { autopilotDrive };
