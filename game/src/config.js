// Emberline GP — every tuning number, colour and car spec in one place.
// The world is a fixed logical space; the renderer follows the player with a
// camera, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1750 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race, and the grid size (player + 3 rivals). */
export const RACE = { laps: 3, cars: 4, countdownSeconds: 3 };

/** Track shape: control points of the closed Sunset Loop, clockwise. */
export const TRACK_POINTS = [
  [1250, 300],
  [1750, 320],
  [2150, 450],
  [2320, 750],
  [2180, 1050],
  [2280, 1350],
  [1900, 1580],
  [1500, 1420],
  [1150, 1560],
  [750, 1500],
  [480, 1200],
  [420, 800],
  [550, 450],
  [850, 300],
];

export const TRACK = {
  samples: 800,
  halfWidth: 64,
  wallMargin: 26,
  /** Boost pads: [progress fraction along a lap, length in px]. */
  boostPads: [
    { at: 0.22, length: 130 },
    { at: 0.68, length: 130 },
  ],
  boostSeconds: 1.2,
  boostTopSpeed: 1.35,
};

/** Pixels per second of car speed shown as one km/h on the HUD. */
export const KMH_PER_PX = 0.34;

/** The four cars: same track, different ways to drive it. */
export const CARS = [
  {
    id: 'ember',
    name: 'Ember',
    model: 'Comet S',
    color: '#ff5a2a',
    dark: '#b23412',
    topSpeed: 620,
    accel: 430,
    brake: 560,
    turn: 2.3,
    grip: 1.0,
    blurb: 'Balanced — quick everywhere, forgiving in the hairpins.',
  },
  {
    id: 'vela',
    name: 'Vela',
    model: 'Apex GT',
    color: '#2fb7ff',
    dark: '#1565a8',
    topSpeed: 665,
    accel: 380,
    brake: 520,
    turn: 2.2,
    grip: 0.95,
    blurb: 'Top speed — fastest on the straights, late on the brakes.',
  },
  {
    id: 'kora',
    name: 'Kora',
    model: 'Razor R',
    color: '#ffd23e',
    dark: '#a67c00',
    topSpeed: 590,
    accel: 420,
    brake: 580,
    turn: 2.6,
    grip: 1.15,
    blurb: 'Handling — carves corners, wins the race in the S-curves.',
  },
  {
    id: 'juno',
    name: 'Juno',
    model: 'Bolt X',
    color: '#7dff5e',
    dark: '#2f9e1e',
    topSpeed: 600,
    accel: 500,
    brake: 540,
    turn: 2.3,
    grip: 1.0,
    blurb: 'Acceleration — launches off the line, claws back after a slide.',
  },
];

export const AI = {
  /** Rivals aim for a fraction of their car's top speed through corners. */
  skill: [0.99, 0.96, 0.93],
  /** How far ahead (seconds of travel) a rival looks when picking its line. */
  lookaheadSeconds: 0.55,
  /** Rubber-banding: rivals behind the player gain up to this, ahead lose up to this. */
  rubberBandBehind: 1.06,
  rubberBandAhead: 0.97,
};

export const PALETTE = {
  grassA: '#2e4d2a',
  grassB: '#274423',
  asphalt: '#33363d',
  asphaltEdge: '#4a4e57',
  curbRed: '#d8443a',
  curbWhite: '#f2ede2',
  line: '#e8e4d8',
  startWhite: '#f5f2e8',
  startBlack: '#15161a',
  boost: '#37e6ff',
  hudPanel: 'rgba(12, 14, 22, 0.78)',
  hudText: '#f4f1e6',
  hudMuted: '#a9b0c0',
  accent: '#ff5a2a',
  gold: '#ffd23e',
  sky: '#1c1430',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'emberline-gp.best-lap';
