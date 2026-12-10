// Nova Flipper — every tuning number, colour and table measurement in one place.
// The table is a fixed 760x1080 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 760, height: 1080 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Ball radius in logical pixels. */
export const BALL_RADIUS = 11;

/** Gravity, px/s^2, pulling the ball down the table. */
export const GRAVITY = 1500;

/** Wall bounce: how much speed survives a wall hit. */
export const WALL_RESTITUTION = 0.42;

/** A physics substep never moves the ball more than this far, so fast balls cannot tunnel through a wall. */
export const MAX_SUBSTEP_MOVE = 6;

export const BALLS_PER_GAME = 3;
export const EXTRA_BALL_AT = 25000;
/** Seconds after a launch during which a drain hands the ball back instead of costing one. */
export const BALL_SAVER_SECONDS = 8;

export const PLUNGER = {
  /** Ball rest spot in the lane, and the lane's centre x. */
  restX: 690,
  restY: 985,
  laneLeft: 660,
  laneRight: 720,
  /** Launch speed at zero and full power (upwards). */
  minSpeed: 620,
  maxSpeed: 1650,
  /** Seconds holding to reach full power. */
  chargeSeconds: 0.9,
};

export const FLIPPER = {
  length: 95,
  leftPivot: { x: 270, y: 985 },
  rightPivot: { x: 490, y: 985 },
  /** Rest angle (deg, 0 = pointing right, positive = clockwise on screen). */
  restDeg: 25,
  /** Active angle: the tip swings up to this. */
  activeDeg: -28,
  /** Angular speed up and back down, rad/s. */
  upSpeed: 14,
  downSpeed: 16,
  /** Extra kick along the flipper normal when the ball lands on a held flipper. */
  kick: 260,
};

export const BUMPER = {
  radius: 26,
  kickSpeed: 780,
  points: 100,
  positions: [
    { x: 270, y: 340 },
    { x: 490, y: 340 },
    { x: 380, y: 460 },
  ],
};

export const SLING = {
  points: 50,
  kick: 330,
  /** The two sling faces, each a segment the ball bounces off with a kick. */
  faces: [
    { x1: 100, y1: 810, x2: 180, y2: 870 },
    { x1: 660, y1: 810, x2: 580, y2: 870 },
  ],
};

export const ROLLOVER = {
  radius: 15,
  points: 250,
  /** A, B, C lanes across the top of the field. */
  positions: [
    { x: 230, y: 250, label: 'A' },
    { x: 380, y: 240, label: 'B' },
    { x: 530, y: 250, label: 'C' },
  ],
  /** Lighting all three raises the multiplier and pays this bonus. */
  completeBonus: 500,
  maxMultiplier: 5,
};

export const TARGETS = {
  points: 150,
  completeBonus: 1000,
  /** Three drop targets standing off the left wall. */
  boxes: [
    { x: 40, y: 510, w: 14, h: 42 },
    { x: 40, y: 566, w: 14, h: 42 },
    { x: 40, y: 622, w: 14, h: 42 },
  ],
};

export const RAMP = {
  points: 500,
  /** The sensor in the left orbit channel; crossing it upward fast pays the ramp bonus. */
  sensor: { x: 75, y: 330 },
  sensorRadius: 30,
  minUpSpeed: 450,
};

export const PALETTE = {
  backdrop: '#070a14',
  table: '#0e1530',
  tableEdge: '#22d3ee',
  wall: '#1fb6cf',
  bumper: '#e879f9',
  bumperLit: '#fdf4ff',
  sling: '#34d399',
  target: '#fbbf24',
  flipper: '#f59e0b',
  flipperEdge: '#fde68a',
  ball: '#e2e8f0',
  ballEdge: '#94a3b8',
  lane: '#facc15',
  laneLit: '#fef08a',
  text: '#eef2ff',
  muted: '#8b93a3',
  danger: '#f87171',
  plunger: '#64748b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-flipper.best';
