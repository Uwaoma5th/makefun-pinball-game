// Nova Flipper — the table, the physics and the scoring. No DOM here: the
// world is pure numbers, so a headless Node run can play it for the tests and
// the screenshot scenes. The renderer and the boot code live elsewhere.

import {
  BALL_RADIUS,
  BALL_SAVER_SECONDS,
  BALLS_PER_GAME,
  BUMPER,
  EXTRA_BALL_AT,
  FIELD,
  FLIPPER,
  GRAVITY,
  MAX_SUBSTEP_MOVE,
  PLUNGER,
  RAMP,
  ROLLOVER,
  SLING,
  STEP,
  TARGETS,
  WALL_RESTITUTION,
} from './config.js';

/** Build the table's wall segments, including the rounded top arc. */
function buildWalls() {
  const walls = [];
  // Rounded top: an ellipse centred (380, 270), rx 340, ry 150, upper half.
  const cx = 380;
  const cy = 270;
  const rx = 340;
  const ry = 150;
  const steps = 16;
  let prev = null;
  for (let i = 0; i <= steps; i += 1) {
    const a = Math.PI + (Math.PI * i) / steps;
    const p = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
    if (prev) walls.push({ x1: prev.x, y1: prev.y, x2: p.x, y2: p.y });
    prev = p;
  }
  // Left wall and funnel down to the left flipper.
  walls.push({ x1: 40, y1: 270, x2: 40, y2: 860 });
  walls.push({ x1: 40, y1: 860, x2: 180, y2: 950 });
  // Right wall and the plunger lane (divider at x=660, lane x 660..720).
  // The divider ends at y=320, well below the arc: a launched ball rises past
  // its top end, curves left around the arc and drops into the field. The
  // one-way gate below seals the lane mouth against balls falling back in.
  walls.push({ x1: 720, y1: 270, x2: 720, y2: 1000 });
  walls.push({ x1: 660, y1: 320, x2: 660, y2: 1000 });
  walls.push({ x1: 660, y1: 1000, x2: 720, y2: 1000 });
  // Right funnel from the divider down to the right flipper.
  walls.push({ x1: 660, y1: 870, x2: 560, y2: 950 });
  // The ramp channel's inner wall, left side.
  walls.push({ x1: 110, y1: 300, x2: 110, y2: 470 });
  // Flipper pits: short walls under each pivot so a ball cannot slip under a flipper.
  walls.push({ x1: FLIPPER.leftPivot.x, y1: FLIPPER.leftPivot.y, x2: FLIPPER.leftPivot.x, y2: 1075 });
  walls.push({ x1: FLIPPER.rightPivot.x, y1: FLIPPER.rightPivot.y, x2: FLIPPER.rightPivot.x, y2: 1075 });
  // One-way gate across the plunger lane's mouth, from the divider's top end
  // to the right wall: a falling ball bounces off it into the field; a rising
  // ball (vy <= 0) passes straight through.
  walls.push({ x1: 660, y1: 320, x2: 720, y2: 268, gate: true });
  return walls;
}

function closestOnSegment(px, py, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - s.x1) * dx + (py - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: s.x1 + t * dx, y: s.y1 + t * dy, t };
}

export function createWorld(random) {
  const walls = buildWalls();

  const state = {
    time: 0,    score: 0,
    best: 0,
    multiplier: 1,
    balls: BALLS_PER_GAME,
    ball: { x: PLUNGER.restX, y: PLUNGER.restY, vx: 0, vy: 0 },
    inLane: true,
    plungerPower: 0,
    charging: false,
    launchedAt: -Infinity,
    ballSaver: false,
    /** The saver protects the first quick drain of each ball, then is spent. */
    saverUsed: false,
    /** Set when the last ball drains; the table then stops simulating. */
    over: false,
    flippers: {
      left: { angle: (FLIPPER.restDeg * Math.PI) / 180, omega: 0, active: false },
      right: { angle: ((180 - FLIPPER.restDeg) * Math.PI) / 180, omega: 0, active: false },
    },
    bumpers: BUMPER.positions.map((p) => ({ ...p, r: BUMPER.radius, flash: 0 })),
    lanes: [false, false, false],
    targets: [true, true, true],
    rampArmed: true,
    extraBallGiven: false,
    popups: [],
    trail: [],
    slingFlash: [0, 0],
    slingCooldown: [0, 0],
    attractAt: 0,
  };

  // The events object of the step in progress, so scoring can flag an extra ball.
  let currentEvents = null;

  function addPopup(x, y, text) {
    state.popups.push({ x, y, text, life: 1 });
    if (state.popups.length > 12) state.popups.shift();
  }

  function addScore(points, x, y, label) {
    const gained = points * state.multiplier;
    state.score += gained;
    if (label !== false) addPopup(x, y, `+${gained}`);
    if (!state.extraBallGiven && state.score >= EXTRA_BALL_AT) {
      state.extraBallGiven = true;
      state.balls = Math.min(4, state.balls + 1);
      if (currentEvents) currentEvents.extraBall = true;
      addPopup(380, 540, 'EXTRA BALL');
    }
    return gained;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.multiplier = 1;
    state.balls = BALLS_PER_GAME;
    state.ball.x = PLUNGER.restX;
    state.ball.y = PLUNGER.restY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.inLane = true;
    state.plungerPower = 0;
    state.charging = false;
    state.launchedAt = -Infinity;
    state.ballSaver = false;
    state.saverUsed = false;
    state.over = false;
    state.flippers.left.angle = (FLIPPER.restDeg * Math.PI) / 180;
    state.flippers.left.omega = 0;
    state.flippers.right.angle = ((180 - FLIPPER.restDeg) * Math.PI) / 180;
    state.flippers.right.omega = 0;
    for (const b of state.bumpers) b.flash = 0;
    state.lanes = [false, false, false];
    state.targets = [true, true, true];
    state.rampArmed = true;
    state.extraBallGiven = false;
    state.popups = [];
    state.trail = [];
    state.slingFlash = [0, 0];
    state.slingCooldown = [0, 0];
  }

  function placeInLane() {
    state.ball.x = PLUNGER.restX;
    state.ball.y = PLUNGER.restY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.inLane = true;
    state.plungerPower = 0;
    state.charging = false;
    state.trail = [];
  }

  function collideSegment(ball, s, restitution) {
    if (s.gate && ball.vy <= 0) return false;
    const c = closestOnSegment(ball.x, ball.y, s);
    let nx = ball.x - c.x;
    let ny = ball.y - c.y;
    const d2 = nx * nx + ny * ny;
    if (d2 >= BALL_RADIUS * BALL_RADIUS || d2 === 0) return false;
    const d = Math.sqrt(d2);
    nx /= d;
    ny /= d;
    ball.x = c.x + nx * BALL_RADIUS;
    ball.y = c.y + ny * BALL_RADIUS;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + restitution) * vn * nx;
      ball.vy -= (1 + restitution) * vn * ny;
      return true;
    }
    return false;
  }

  function flipperSegment(side) {
    const f = state.flippers[side];
    const pivot = side === 'left' ? FLIPPER.leftPivot : FLIPPER.rightPivot;
    return {
      x1: pivot.x,
      y1: pivot.y,
      x2: pivot.x + FLIPPER.length * Math.cos(f.angle),
      y2: pivot.y + FLIPPER.length * Math.sin(f.angle),
    };
  }

  function collideFlipper(ball, side) {
    const f = state.flippers[side];
    const pivot = side === 'left' ? FLIPPER.leftPivot : FLIPPER.rightPivot;
    const seg = flipperSegment(side);
    const c = closestOnSegment(ball.x, ball.y, seg);
    let nx = ball.x - c.x;
    let ny = ball.y - c.y;
    const d2 = nx * nx + ny * ny;
    if (d2 >= BALL_RADIUS * BALL_RADIUS || d2 === 0) return false;
    const d = Math.sqrt(d2);
    nx /= d;
    ny /= d;
    ball.x = c.x + nx * BALL_RADIUS;
    ball.y = c.y + ny * BALL_RADIUS;
    // The surface velocity at the contact point: the flipper is a rotating arm.
    const rx = c.x - pivot.x;
    const ry = c.y - pivot.y;
    const svx = -f.omega * ry;
    const svy = f.omega * rx;
    const rvx = ball.vx - svx;
    const rvy = ball.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      ball.vx -= (1 + 0.35) * vn * nx;
      ball.vy -= (1 + 0.35) * vn * ny;
      // A held flipper is live: a ball landing on it hard is thrown back up
      // the table, even if the flipper finished its swing a moment earlier.
      // The approach-speed gate keeps a resting ball from being kicked twice.
      if (f.active && vn < -100) {
        ball.vx += nx * FLIPPER.kick;
        ball.vy += ny * FLIPPER.kick;
      }
      return true;
    }
    return false;
  }

  function stepBall(dt, events) {
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    const substeps = Math.max(1, Math.min(8, Math.ceil((speed * dt) / MAX_SUBSTEP_MOVE)));
    const h = dt / substeps;
    for (let i = 0; i < substeps; i += 1) {
      ball.vy += GRAVITY * h;
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      for (const w of walls) collideSegment(ball, w, WALL_RESTITUTION);
      collideFlipper(ball, 'left');
      collideFlipper(ball, 'right');
      collideBumpers(ball, events);
      collideSlings(ball, events);
      collideTargets(ball, events);
      senseRollovers(ball, events);
      senseRamp(ball, events);
    }
    state.trail.push({ x: ball.x, y: ball.y });
    if (state.trail.length > 10) state.trail.shift();
  }

  function collideBumpers(ball, events) {
    for (const b of state.bumpers) {
      const dx = ball.x - b.x;
      const dy = ball.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d >= b.r + BALL_RADIUS || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      ball.x = b.x + nx * (b.r + BALL_RADIUS);
      ball.y = b.y + ny * (b.r + BALL_RADIUS);
      // Keep a little of the tangential speed, then throw the ball off the bumper.
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      ball.vx = nx * BUMPER.kickSpeed + tx * vt * 0.25;
      ball.vy = ny * BUMPER.kickSpeed + ty * vt * 0.25;
      b.flash = 1;
      addScore(BUMPER.points, b.x, b.y - b.r - 8);
      events.sounds.push('bumper');
    }
  }

  function collideSlings(ball, events) {
    SLING.faces.forEach((face, i) => {
      if (state.slingCooldown[i] > 0) return;
      const c = closestOnSegment(ball.x, ball.y, face);
      const dx = ball.x - c.x;
      const dy = ball.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d >= BALL_RADIUS || d === 0) return;
      const nx = dx / d;
      const ny = dy / d;
      ball.x = c.x + nx * BALL_RADIUS;
      ball.y = c.y + ny * BALL_RADIUS;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + 0.6) * vn * nx;
        ball.vy -= (1 + 0.6) * vn * ny;
      }
      // The sling's kick drives the ball down and toward the centre.
      ball.vy += SLING.kick * 0.6;
      ball.vx += (380 - ball.x > 0 ? 1 : -1) * SLING.kick * 0.35;
      state.slingFlash[i] = 1;
      state.slingCooldown[i] = 0.12;
      addScore(SLING.points, (face.x1 + face.x2) / 2, (face.y1 + face.y2) / 2 - 10);
      events.sounds.push('sling');
    });
  }

  function collideTargets(ball, events) {
    TARGETS.boxes.forEach((box, i) => {
      if (!state.targets[i]) return;
      if (
        ball.x + BALL_RADIUS < box.x ||
        ball.x - BALL_RADIUS > box.x + box.w ||
        ball.y + BALL_RADIUS < box.y ||
        ball.y - BALL_RADIUS > box.y + box.h
      ) {
        return;
      }
      state.targets[i] = false;
      // The target stands off the left wall: bounce the ball back right.
      ball.x = box.x + box.w + BALL_RADIUS;
      if (ball.vx < 0) ball.vx = Math.abs(ball.vx) * 0.5 + 60;
      addScore(TARGETS.points, box.x + 30, box.y + box.h / 2);
      events.sounds.push('target');
      if (state.targets.every((t) => !t)) {
        addScore(TARGETS.completeBonus, 200, 560, true);
        addPopup(200, 590, 'TARGETS CLEAR!');
        state.targets = [true, true, true];
      }
    });
  }

  function senseRollovers(ball, events) {
    ROLLOVER.positions.forEach((lane, i) => {
      const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
      if (d < ROLLOVER.radius + BALL_RADIUS && !state.lanes[i]) {
        state.lanes[i] = true;
        addScore(ROLLOVER.points, lane.x, lane.y - 24);
        events.sounds.push('rollover');
        if (state.lanes.every(Boolean)) {
          state.multiplier = Math.min(ROLLOVER.maxMultiplier, state.multiplier + 1);
          addScore(ROLLOVER.completeBonus, 380, 300, true);
          addPopup(380, 330, `MULTIPLIER x${state.multiplier}`);
          state.lanes = [false, false, false];
        }
      }
    });
  }

  function senseRamp(ball, events) {
    const s = RAMP.sensor;
    const d = Math.hypot(ball.x - s.x, ball.y - s.y);
    if (state.rampArmed && d < RAMP.sensorRadius + BALL_RADIUS && ball.vy < -RAMP.minUpSpeed) {
      state.rampArmed = false;
      addScore(RAMP.points, s.x + 40, s.y - 10);
      addPopup(s.x + 40, s.y + 14, 'RAMP!');
      events.sounds.push('ramp');
    } else if (!state.rampArmed && d > 90) {
      state.rampArmed = true;
    }
  }

  function stepFlippers(dt, input) {
    const restL = (FLIPPER.restDeg * Math.PI) / 180;
    const activeL = (FLIPPER.activeDeg * Math.PI) / 180;
    const restR = ((180 - FLIPPER.restDeg) * Math.PI) / 180;
    const activeR = ((180 - FLIPPER.activeDeg) * Math.PI) / 180;
    const l = state.flippers.left;
    const r = state.flippers.right;
    const lWas = l.active;
    const rWas = r.active;
    l.active = input.left;
    r.active = input.right;
    for (const [f, target, up] of [
      [l, l.active ? activeL : restL, true],
      [r, r.active ? activeR : restR, false],
    ]) {
      const speed = f.active ? FLIPPER.upSpeed : FLIPPER.downSpeed;
      const prev = f.angle;
      if (Math.abs(target - f.angle) < speed * dt) f.angle = target;
      else f.angle += Math.sign(target - f.angle) * speed * dt;
      f.omega = (f.angle - prev) / dt;
      void up;
    }
    return { lHit: l.active && !lWas, rHit: r.active && !rWas };
  }

  function step(dt, input, attract) {
    const events = { sounds: [], drained: false, gameOver: false, launched: false, extraBall: false, saved: false };
    currentEvents = events;
    state.time += dt;
    for (const b of state.bumpers) b.flash = Math.max(0, b.flash - dt * 3);
    for (let i = 0; i < 2; i += 1) {
      state.slingFlash[i] = Math.max(0, state.slingFlash[i] - dt * 3);
      state.slingCooldown[i] = Math.max(0, state.slingCooldown[i] - dt);
    }
    for (const p of state.popups) p.life -= dt * 1.1;
    state.popups = state.popups.filter((p) => p.life > 0);

    // Once the game is over the table freezes; the boot code stops stepping.
    if (state.over) return events;

    if (attract) {
      // The title screen's idle shimmer: bumpers light in turn.
      state.attractAt += dt;
      const idx = Math.floor(state.attractAt * 2) % 3;
      state.bumpers[idx].flash = 0.8;
      stepFlippers(dt, { left: false, right: false });
      return events;
    }

    const flip = stepFlippers(dt, input);
    if (flip.lHit || flip.rHit) events.sounds.push('flipper');

    if (state.inLane) {
      if (input.plunger) {
        state.charging = true;
        state.plungerPower = Math.min(1, state.plungerPower + dt / PLUNGER.chargeSeconds);
      } else if (state.charging) {
        // Release: launch the ball up the lane, with a whisper of sideways
        // variation so no two launches trace the same path.
        const speed = PLUNGER.minSpeed + state.plungerPower * (PLUNGER.maxSpeed - PLUNGER.minSpeed);
        state.ball.vy = -speed;
        state.ball.vx = (random.next() - 0.5) * 60;
        state.inLane = false;
        state.charging = false;
        state.plungerPower = 0;
        state.launchedAt = state.time;
        state.ballSaver = !state.saverUsed;
        events.launched = true;
        events.sounds.push('launch');
      }
      return events;
    }

    stepBall(dt, events);

    // A ball that fell back into the plunger lane and came to rest there is
    // handed back to the plunger instead of stranding the game.
    if (
      !state.inLane &&
      state.ball.x > PLUNGER.laneLeft + 4 &&
      state.ball.x < PLUNGER.laneRight - 4 &&
      state.ball.y > 940 &&
      Math.hypot(state.ball.vx, state.ball.vy) < 30
    ) {
      placeInLane();
    }

    // The ball saver ends a few seconds after launch.
    if (state.ballSaver && state.time - state.launchedAt > BALL_SAVER_SECONDS) state.ballSaver = false;

    if (state.ball.y > 1065) {
      events.drained = true;
      if (state.ballSaver) {
        events.saved = true;
        events.sounds.push('saved');
        addPopup(380, 700, 'BALL SAVED');
        state.saverUsed = true;
        state.ballSaver = false;
        placeInLane();
      } else {
        events.sounds.push('drain');
        state.balls -= 1;
        state.saverUsed = false;
        if (state.balls > 0) {
          placeInLane();
        } else {
          state.over = true;
          events.gameOver = true;
          events.sounds.push('gameOver');
        }
      }
    }
    return events;
  }

  return { state, walls, reset, step, placeInLane, flipperSegment };
}
