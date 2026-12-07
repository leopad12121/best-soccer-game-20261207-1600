// Harbour Lights — the ten players: who they are, how they move, and the
// simple AI that presses, marks, shoots and dives. One job: the legs on
// the pitch. The match clock and the score live in match.js.

import { BALL_RADIUS, FORMATION, GOAL, PITCH, PLAYER_NAMES, PLAYER_RADIUS, TEAMS, TUNING } from './config.js';
import { clamp, dist, makeRng } from './rng.js';
import { dribbleBall, kickBall } from './ball.js';

/** Ten fresh players in kickoff formation, home on the left. */
export function freshPlayers() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    const spots = FORMATION[teamKey];
    for (let i = 0; i < spots.length; i += 1) {
      const spot = spots[i];
      players.push({
        team: teamKey,
        role: spot.role,
        num: i + 1,
        name: PLAYER_NAMES[teamKey][i],
        x: spot.x,
        y: spot.y,
        baseX: spot.x,
        baseY: spot.y,
        vx: 0,
        vy: 0,
        fx: TEAMS[teamKey].attacks,
        fy: 0,
        stamina: TUNING.staminaMax,
        kickCd: 0,
        tackleCd: 0,
        diveT: 0,
        diveVx: 0,
        diveVy: 0,
        wobble: makeRng(1000 + players.length * 77),
      });
    }
  }
  return players;
}

/** Put everyone back on their formation spot; the kickoff team's forward takes the centre. */
export function resetFormation(players, kickoffTeam) {
  for (const p of players) {
    p.x = p.baseX;
    p.y = p.baseY;
    p.vx = 0;
    p.vy = 0;
    p.fx = TEAMS[p.team].attacks;
    p.fy = 0;
    p.kickCd = 0;
    p.tackleCd = 0;
    p.diveT = 0;
    p.stamina = TUNING.staminaMax;
  }
  const kicker = players.find((p) => p.team === kickoffTeam && p.role === 'fw');
  if (kicker) {
    kicker.x = PITCH.cx - TEAMS[kickoffTeam].attacks * 14;
    kicker.y = PITCH.cy;
  }
}

/** The home player the human controls right now. */
export function activePlayer(state) {
  return state.players[state.activeIndex];
}

/** Accelerate `p` toward a point, capped at `speed`. */
function steer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
    return;
  }
  const want = Math.min(speed, d * 6);
  const ax = (dx / d) * want;
  const ay = (dy / d) * want;
  p.vx += (ax - p.vx) * Math.min(1, TUNING.accel * dt / Math.max(1, want));
  p.vy += (ay - p.vy) * Math.min(1, TUNING.accel * dt / Math.max(1, want));
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > speed) {
    p.vx = (p.vx / sp) * speed;
    p.vy = (p.vy / sp) * speed;
  }
  if (sp > 20) {
    p.fx = p.vx / sp;
    p.fy = p.vy / sp;
  }
}

/** Move a player by its velocity and keep it inside the pitch. */
function integrate(p, dt) {
  p.x = clamp(p.x + p.vx * dt, PITCH.x0 + PLAYER_RADIUS, PITCH.x1 - PLAYER_RADIUS);
  p.y = clamp(p.y + p.vy * dt, PITCH.y0 + PLAYER_RADIUS, PITCH.y1 - PLAYER_RADIUS);
}

/** The goal this team attacks, and the goal it defends. */
function attackGoalX(team) {
  return TEAMS[team].attacks === 1 ? PITCH.x1 : PITCH.x0;
}
function defendGoalX(team) {
  return TEAMS[team].attacks === 1 ? PITCH.x0 : PITCH.x1;
}

/** A goalkeeper's anchor: on the line, tracking the ball's height. */
function keeperAnchor(p, ball) {
  const gx = defendGoalX(p.team);
  const inX = gx === PITCH.x0 ? gx + 30 : gx - 30;
  const y = clamp(ball.y, GOAL.y0 + 20, GOAL.y1 - 20);
  return { x: inX, y };
}

/**
 * One AI player's decision for this step: where it runs and what it does
 * with the ball. Returns a target point and a speed, or null to stand.
 */
function aiTarget(state, p) {
  const ball = state.ball;
  const carrier = ball.owner;
  const myGoal = defendGoalX(p.team);
  const theirGoal = attackGoalX(p.team);

  // Goalkeeper: hold the line, dive at a fast ball coming at the goal.
  if (p.role === 'gk') {
    const closing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 320;
    const headingHere = (myGoal === PITCH.x0 && ball.vx < 0) || (myGoal === PITCH.x1 && ball.vx > 0);
    const near = dist(ball.x, ball.y, p.x, p.y) < TUNING.keeperDiveRange;
    if (closing && headingHere && near && p.diveT <= 0) {
      p.diveT = 0.45;
      const t = clamp((p.x - ball.x) / (ball.vx || 1), 0, 0.6);
      p.diveVx = (ball.x + ball.vx * t - p.x) * 4;
      p.diveVy = (ball.y + ball.vy * t - p.y) * 4;
    }
    if (p.diveT > 0) return null; // mid-dive: the dive velocity carries it
    const anchor = keeperAnchor(p, ball);
    return { x: anchor.x, y: anchor.y, speed: TUNING.walkSpeed * 0.9 };
  }

  // I have the ball: dribble at their goal, shoot when in range.
  if (carrier === p) {
    const goalDist = dist(p.x, p.y, theirGoal, PITCH.cy);
    const pressed = state.players.some(
      (q) => q.team !== p.team && q.role !== 'gk' && dist(q.x, q.y, p.x, p.y) < 70,
    );
    if (goalDist < TUNING.shootRange && p.kickCd <= 0) {
      const aimY = PITCH.cy + (p.wobble() - 0.5) * GOAL.halfHeight * 1.2;
      kickBall(ball, theirGoal, aimY, TUNING.shootPower, 150);
      ball.lastTouch = p;
      p.kickCd = TUNING.kickCooldown;
      state.shots[p.team] += 1;
      return null;
    }
    if (pressed && p.kickCd <= 0) {
      // A presser is on me: slip a pass to the furthest-forward teammate.
      const mates = state.players.filter((q) => q.team === p.team && q !== p && q.role !== 'gk');
      mates.sort((a, b) => Math.abs(b.x - theirGoal) - Math.abs(a.x - theirGoal));
      const mate = mates[0];
      if (mate && dist(mate.x, mate.y, p.x, p.y) > 90) {
        kickBall(ball, mate.x + mate.vx * 0.2, mate.y + mate.vy * 0.2, 520, 0);
        ball.lastTouch = p;
        p.kickCd = TUNING.kickCooldown;
        return null;
      }
    }
    // Dribble with a little wobble so the run is not a dead straight line.
    const wob = Math.sin(state.time * 2.2 + p.num) * 26;
    return { x: theirGoal, y: PITCH.cy + wob, speed: TUNING.walkSpeed * 0.92 };
  }

  // My team has the ball: get open ahead of it, spread across the pitch.
  if (carrier && carrier.team === p.team) {
    const lane = p.role === 'fw' ? 0.72 : 0.45;
    const tx = PITCH.cx + (theirGoal - PITCH.cx) * lane + (p.num % 2 === 0 ? 90 : -90);
    const ty = clamp(ball.y + (p.num % 2 === 0 ? 130 : -130), PITCH.y0 + 40, PITCH.y1 - 40);
    return { x: clamp(tx, PITCH.x0 + 40, PITCH.x1 - 40), y: ty, speed: TUNING.walkSpeed * 0.75 };
  }

  // The ball is loose: the nearest of us chases it, the rest hold shape.
  if (carrier === null) {
    const mates = state.players.filter((q) => q.team === p.team && q.role !== 'gk');
    const nearest = mates.reduce((best, q) => (dist(q.x, q.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? q : best), mates[0]);
    if (nearest === p) {
      return { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12, speed: TUNING.walkSpeed };
    }
    const tx = p.baseX + (ball.x - PITCH.cx) * 0.35;
    const ty = clamp(p.baseY + (ball.y - PITCH.cy) * 0.35, PITCH.y0 + 40, PITCH.y1 - 40);
    return { x: tx, y: ty, speed: TUNING.walkSpeed * 0.7 };
  }

  // They have the ball: the nearest two press, the rest mark and cover.
  const foes = state.players.filter((q) => q.team === p.team && q.role !== 'gk');
  const pressers = [...foes].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y)).slice(0, 2);
  if (pressers.includes(p)) {
    const t = 0.25;
    const ix = carrier.x + carrier.vx * t;
    const iy = carrier.y + carrier.vy * t;
    return { x: ix, y: iy, speed: TUNING.walkSpeed * 1.02 };
  }
  // Cover the space between the ball and my goal.
  const tx = p.baseX + (ball.x - PITCH.cx) * 0.3;
  const ty = clamp(p.baseY + (ball.y - PITCH.cy) * 0.3, PITCH.y0 + 40, PITCH.y1 - 40);
  return { x: tx, y: ty, speed: TUNING.walkSpeed * 0.8 };
}

/** The human's Space key: shoot when I own the ball, tackle when I don't. */
export function shootOrTackle(state) {
  const me = activePlayer(state);
  const ball = state.ball;
  if (me.kickCd > 0 && ball.owner === me) return;
  if (ball.owner === me) {
    const goalX = attackGoalX('home');
    let aimY = PITCH.cy;
    if (state.mouse.inside) aimY = PITCH.cy + (state.mouse.y - PITCH.cy) * 0.35;
    aimY = clamp(aimY, GOAL.y0 + 12, GOAL.y1 - 12);
    kickBall(ball, goalX, aimY, TUNING.shootPower, 170);
    ball.lastTouch = me;
    me.kickCd = TUNING.kickCooldown;
    state.shots.home += 1;
    state.sounds.push('kick');
    return;
  }
  // Tackle: a short lunge at the ball; a clean hit pops it loose.
  if (me.tackleCd > 0) return;
  me.tackleCd = TUNING.tackleCooldown;
  const carrier = ball.owner;
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  me.vx = (dx / d) * 520;
  me.vy = (dy / d) * 520;
  if (carrier && carrier.team !== 'home' && d < TUNING.tackleReach + 26) {
    if (state.rng() < TUNING.tackleSteal) {
      const away = Math.atan2(dy, dx);
      ball.owner = null;
      ball.vx = Math.cos(away) * 300;
      ball.vy = Math.sin(away) * 300;
      ball.x = carrier.x + Math.cos(away) * (PLAYER_RADIUS + BALL_RADIUS + 2);
      ball.y = carrier.y + Math.sin(away) * (PLAYER_RADIUS + BALL_RADIUS + 2);
      state.sounds.push('tackle');
    }
  }
}

/**
 * A mouse click: pass toward the click. The best teammate in that
 * direction takes it; with nobody there, the ball is knocked toward the
 * click itself.
 */
export function passToward(state, tx, ty) {
  const me = activePlayer(state);
  const ball = state.ball;
  if (ball.owner !== me || me.kickCd > 0) return;
  const dx = tx - me.x;
  const dy = ty - me.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  let best = null;
  let bestScore = -1;
  for (const mate of state.players) {
    if (mate.team !== 'home' || mate === me || mate.role === 'gk') continue;
    const mx = mate.x - me.x;
    const my = mate.y - me.y;
    const md = Math.hypot(mx, my);
    if (md < 60) continue;
    const along = (mx * ux + my * uy) / md;
    if (along < 0.55) continue;
    const score = along * 100 + Math.min(md, 420) / 10;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (best) {
    const lead = 0.22;
    const power = clamp(dist(me.x, me.y, best.x, best.y) * 1.5, TUNING.passPowerMin, TUNING.passPowerMax);
    kickBall(ball, best.x + best.vx * lead, best.y + best.vy * lead, power, 0);
  } else {
    kickBall(ball, tx, ty, 430, 0);
  }
  ball.lastTouch = me;
  me.kickCd = TUNING.kickCooldown;
  state.sounds.push('kick');
}

/** Pick up a loose ball that is slow and close enough to control. */
function tryPossess(state) {
  const ball = state.ball;
  if (ball.owner !== null) return;
  if (Math.hypot(ball.vx, ball.vy) > TUNING.possessSpeed) return;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < TUNING.possessReach && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best;
    if (best.team === 'home') {
      state.activeIndex = state.players.indexOf(best);
    }
  }
}

/** Step every player for `dt`; `move` is the human's stick {x, y, sprint}. */
export function stepPlayers(state, dt, move) {
  const ball = state.ball;
  for (const p of state.players) {
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.diveT > 0) {
      p.diveT -= dt;
      p.vx = p.diveVx;
      p.vy = p.diveVy;
      integrate(p, dt);
      continue;
    }
    if (p === activePlayer(state)) {
      // The human: run where the stick points, sprint on Shift.
      const mag = Math.hypot(move.x, move.y);
      if (mag > 0.05) {
        const sprinting = move.sprint && p.stamina > 1;
        const speed = sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
        if (sprinting) p.stamina = Math.max(0, p.stamina - TUNING.sprintDrain * dt);
        p.fx = move.x / mag;
        p.fy = move.y / mag;
        p.vx += (move.x / mag * speed - p.vx) * Math.min(1, 12 * dt);
        p.vy += (move.y / mag * speed - p.vy) * Math.min(1, 12 * dt);
      } else {
        p.vx *= Math.exp(-8 * dt);
        p.vy *= Math.exp(-8 * dt);
      }
      p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRegen * dt * (mag > 0.05 && move.sprint ? 0 : 1));
      integrate(p, dt);
      continue;
    }
    const target = aiTarget(state, p);
    if (target) steer(p, target.x, target.y, target.speed, dt);
    else {
      p.vx *= Math.exp(-8 * dt);
      p.vy *= Math.exp(-8 * dt);
    }
    integrate(p, dt);
  }

  // A loose ball is picked up by whoever gets to it first.
  tryPossess(state);

  // The dribbled ball rides with its owner; a loose ball rolls free.
  if (ball.owner) dribbleBall(ball, ball.owner);

  // Players cannot stand inside each other: push overlapping pairs apart.
  for (let i = 0; i < state.players.length; i += 1) {
    for (let j = i + 1; j < state.players.length; j += 1) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
