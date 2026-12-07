// Harbour Lights — the ball: friction, bounces off the boards and the
// posts, a little lift on a hard shot, and the goal-line decision.
// One job: where the ball goes when nobody owns it.

import { BALL_RADIUS, GOAL, PITCH, TUNING } from './config.js';
import { clamp } from './rng.js';

/** A fresh ball, dead still on the centre spot. */
export function freshBall() {
  return {
    x: PITCH.cx,
    y: PITCH.cy,
    z: 0, // height above the grass; a hard shot rises, then drops
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null when it is loose
    lastTouch: null,
  };
}

/**
 * Kick the ball from (x, y) toward (tx, ty) at `power`, with `lift` height.
 * The ball is loose from here on; its old owner lets go of it.
 */
export function kickBall(ball, tx, ty, power, lift) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.vz = lift;
  ball.owner = null;
}

/** Bounce the ball off one round post; returns true when it hit. */
function bouncePost(ball, px, py) {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const d = Math.hypot(dx, dy);
  const min = BALL_RADIUS + GOAL.postRadius;
  if (d === 0 || d >= min) return false;
  const nx = dx / d;
  const ny = dy / d;
  ball.x = px + nx * min;
  ball.y = py + ny * min;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * nx * TUNING.ballBounce;
    ball.vy -= 2 * dot * ny * TUNING.ballBounce;
  }
  return true;
}

/**
 * Step a loose ball for `dt` seconds. Returns 'home' or 'away' when the
 * ball crossed that team's goal line inside the mouth — the team that
 * scored — or null when play goes on.
 */
export function stepBall(ball, dt) {
  const r = BALL_RADIUS;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Lift: rises on a hard shot, falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Friction, and a rolling ball that has nearly stopped does stop.
  const drag = Math.exp(-TUNING.ballFriction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // The posts catch a ball that clips the mouth's edge.
  bouncePost(ball, PITCH.x0, GOAL.y0);
  bouncePost(ball, PITCH.x0, GOAL.y1);
  bouncePost(ball, PITCH.x1, GOAL.y0);
  bouncePost(ball, PITCH.x1, GOAL.y1);

  // Top and bottom boards always bounce.
  if (ball.y < PITCH.y0 + r) {
    ball.y = PITCH.y0 + r;
    ball.vy = Math.abs(ball.vy) * TUNING.ballBounce;
  }
  if (ball.y > PITCH.y1 - r) {
    ball.y = PITCH.y1 - r;
    ball.vy = -Math.abs(ball.vy) * TUNING.ballBounce;
  }

  // End lines: a bounce everywhere except inside a goal mouth, where the
  // ball crosses the line and the goal stands.
  const inMouth = ball.y > GOAL.y0 + r * 0.4 && ball.y < GOAL.y1 - r * 0.4;
  if (ball.x < PITCH.x0 - r * 0.4) {
    if (inMouth && ball.z < 26) return 'away'; // away attacked the left goal
    ball.x = PITCH.x0 + r;
    ball.vx = Math.abs(ball.vx) * TUNING.ballBounce;
  }
  if (ball.x > PITCH.x1 + r * 0.4) {
    if (inMouth && ball.z < 26) return 'home'; // home attacked the right goal
    ball.x = PITCH.x1 - r;
    ball.vx = -Math.abs(ball.vx) * TUNING.ballBounce;
  }
  return null;
}

/** Keep the ball glued ahead of its owner while it is dribbled. */
export function dribbleBall(ball, owner) {
  ball.x = owner.x + owner.fx * TUNING.dribbleGap;
  ball.y = owner.y + owner.fy * TUNING.dribbleGap;
  ball.z = 0;
  ball.vx = owner.vx * 0.85;
  ball.vy = owner.vy * 0.85;
  ball.vz = 0;
  // The ball never leaves the pitch on a dribble.
  ball.x = clamp(ball.x, PITCH.x0 + BALL_RADIUS, PITCH.x1 - BALL_RADIUS);
  ball.y = clamp(ball.y, PITCH.y0 + BALL_RADIUS, PITCH.y1 - BALL_RADIUS);
}
