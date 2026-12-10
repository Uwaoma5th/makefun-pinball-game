// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh table for a fixed stretch, steered by a simple
// autopilot (fire a flipper when the ball is falling onto it), so the frame is
// what a short game really looks like and the same seed always gives the same
// frame.
import { FLIPPER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const END_LIMIT_SECONDS = 600;

/**
 * Fire a flipper when the ball is falling toward it and close above it.
 * `reach` is how far above the flipper the pilot starts watching: a good
 * pilot watches far ahead and keeps the ball alive; the end scene's pilot
 * watches only the last instant, so it is caught out, as a hurried player is.
 */
function autopilot(state, reach) {
  const ball = state.ball;
  if (state.inLane) return { left: false, right: false, plunger: true };
  const falling = ball.vy > 0;
  const near = ball.y > FLIPPER.leftPivot.y - reach && ball.y < FLIPPER.leftPivot.y + 60;
  const left = falling && near && ball.x < 400;
  const right = falling && near && ball.x >= 360;
  return { left, right, plunger: false };
}

/** Charge the plunger to ~85% and release, then play with the pilot. */
function simulate(world, seconds, reach) {
  let charging = true;
  for (let steps = 0; steps < seconds / STEP; steps += 1) {
    let input;
    if (world.state.inLane) {
      if (charging && world.state.plungerPower < 0.85) {
        input = { left: false, right: false, plunger: true };
      } else {
        // Release: the world launches the ball on this step.
        charging = false;
        input = { left: false, right: false, plunger: false };
      }
    } else {
      charging = true;
      input = autopilot(world.state, reach);
    }
    const events = world.step(STEP, input);
    if (events.gameOver) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { left: false, right: false, plunger: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const reach = name === 'end' ? 55 : 190;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  simulate(world, limit, reach);
  if (name === 'end' && world.state.balls > 0) {
    // A stubborn ball outlasted the cap: the game is over regardless, with the
    // score it earned, as a long game that finally drained would be.
    world.state.balls = 0;
  }
  return { screen: world.state.balls <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
