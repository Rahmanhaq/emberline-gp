// Sunset Loop: a closed Catmull-Rom spline through the control points, sampled
// into a fixed list of points with cumulative distance, curvature and a start
// line on the main straight. All track queries are pure math on the samples.

import { TRACK, TRACK_POINTS } from './config.js';
import { makeRng } from './random.js';

/** Catmull-Rom point at t in [0,1) between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * Build the sampled track. Samples are rotated so index 0 sits on the main
 * straight (nearest the first control point) and the race runs toward rising
 * index; the start/finish line is the segment across sample 0.
 */
export function buildTrack() {
  const n = TRACK_POINTS.length;
  const perSegment = Math.max(4, Math.floor(TRACK.samples / n));
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j += 1) raw.push(catmullRom(p0, p1, p2, p3, j / perSegment));
  }
  // Rotate so the sample nearest the first control point is index 0.
  let start = 0;
  let best = Infinity;
  for (let i = 0; i < raw.length; i += 1) {
    const d = distance(raw[i], TRACK_POINTS[0]);
    if (d < best) {
      best = d;
      start = i;
    }
  }
  const points = raw.slice(start).concat(raw.slice(0, start));
  const count = points.length;
  const cumulative = new Array(count + 1).fill(0);
  for (let i = 1; i <= count; i += 1) cumulative[i] = cumulative[i - 1] + distance(points[i - 1], points[i % count]);
  const length = cumulative[count];
  // Tangent angle and curvature (radians per px) at each sample.
  const angle = new Array(count);
  const curvature = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const prev = points[(i - 1 + count) % count];
    const next = points[(i + 1) % count];
    angle[i] = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
  }
  for (let i = 0; i < count; i += 1) {
    let turn = angle[(i + 1) % count] - angle[(i - 1 + count) % count];
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const seg = distance(points[(i - 1 + count) % count], points[(i + 1) % count]);
    curvature[i] = Math.abs(turn) / Math.max(1, seg);
  }
  const boostPads = TRACK.boostPads.map((pad) => {
    const centre = Math.floor(pad.at * count);
    const half = Math.max(4, Math.floor(((pad.length / length) * count) / 2));
    return { centre, from: centre - half, to: centre + half, length: pad.length };
  });
  return { points, count, cumulative, length, angle, curvature, boostPads };
}

/** Index of the sample nearest (x, y); searches around `hint` first, then the whole track. */
export function nearestSample(track, x, y, hint = 0) {
  const { points, count } = track;
  let bestIndex = hint;
  let bestDist = Infinity;
  const scan = (from, to) => {
    for (let i = from; i < to; i += 1) {
      const d = (points[i][0] - x) ** 2 + (points[i][1] - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }
  };
  // A car moves a few samples per step, so a window around the last index is
  // almost always right; fall back to the full scan when it is not.
  const window = 48;
  scan(Math.max(0, hint - window), Math.min(count, hint + window));
  if (bestDist > (TRACK.halfWidth + 120) ** 2) scan(0, count);
  return { index: bestIndex, dist: Math.sqrt(bestDist) };
}

/** Signed lateral offset from the centreline at `index`: + is left of travel. */
export function lateralOffset(track, index, x, y) {
  const p = track.points[index];
  const a = track.angle[index];
  const dx = x - p[0];
  const dy = y - p[1];
  return -dx * Math.sin(a) + dy * Math.cos(a);
}

/** Distance along the lap (0..length) for a car sitting at sample `index`. */
export function lapDistance(track, index) {
  return track.cumulative[index];
}

/** Sample index a given distance ahead of `index`, wrapping around the lap. */
export function sampleAhead(track, index, metres) {
  const step = track.length / track.count;
  return (index + Math.round(metres / step)) % track.count;
}

/**
 * Target speed (px/s) for a car of `topSpeed` approaching the corner at
 * `index`: slow for tight curvature, flat out on the straights. This is what
 * makes corners reward braking early.
 */
export function cornerSpeed(track, index, topSpeed) {
  let worst = 0;
  for (let d = 0; d < 26; d += 1) worst = Math.max(worst, track.curvature[(index + d) % track.count]);
  // Curvature ~0.0015 on straights, ~0.008 in the hairpins.
  const factor = 1 / (1 + worst * 340);
  return Math.max(topSpeed * 0.42, topSpeed * factor);
}

/** Grid slot for car `slot` (0 = pole): two rows behind the start line. */
export function gridSlot(track, slot) {
  const back = 46 + Math.floor(slot / 2) * 52;
  const side = slot % 2 === 0 ? -30 : 30;
  const index = (track.count - Math.round(back / (track.length / track.count))) % track.count;
  const p = track.points[index];
  const a = track.angle[index];
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  return { x: p[0] + nx * side, y: p[1] + ny * side, angle: a, index };
}

/** Deterministic decoration: trees, tyre stacks and stands, all off the track. */
export function buildDecor(track, seed = 7) {
  const rng = makeRng(seed);
  const trees = [];
  const tyres = [];
  let tries = 0;
  while (trees.length < 90 && tries < 3000) {
    tries += 1;
    const x = 60 + rng() * 2480;
    const y = 60 + rng() * 1630;
    const { dist } = nearestSample(track, x, y, 0);
    if (dist < TRACK.halfWidth + 90) continue;
    trees.push({ x, y, r: 12 + rng() * 14, shade: rng() });
  }
  tries = 0;
  while (tyres.length < 26 && tries < 2000) {
    tries += 1;
    const index = Math.floor(rng() * track.count);
    const p = track.points[index];
    const a = track.angle[index];
    const side = rng() < 0.5 ? -1 : 1;
    const off = TRACK.halfWidth + 26 + rng() * 40;
    tyres.push({ x: p[0] - Math.sin(a) * off * side, y: p[1] + Math.cos(a) * off * side, r: 10 + rng() * 6 });
  }
  // Grandstand along the main straight, outside the track.
  const stands = [];
  for (let i = 0; i < 5; i += 1) {
    const index = Math.floor(track.count * 0.02) + i * 14;
    const p = track.points[index % track.count];
    const a = track.angle[index % track.count];
    stands.push({ x: p[0] - Math.sin(a) * (TRACK.halfWidth + 62), y: p[1] + Math.cos(a) * (TRACK.halfWidth + 62), angle: a });
  }
  return { trees, tyres, stands };
}
