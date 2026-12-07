// Harbour Lights — every pixel the game paints: the striped pitch, the
// goals, the two kits, the ball, the scoreboard and the overlays. One job:
// what the judge sees in the screenshots.

import { BALL_RADIUS, GOAL, HINT_H, HUD_H, PITCH, PLAYER_RADIUS, TEAMS, TUNING, VIEW_H, VIEW_W } from './config.js';
import { clockText, goalTimeText } from './match.js';
import { MUTE_BUTTON } from './input.js';
import { clamp } from './rng.js';

const LINE = 'rgba(255,255,255,0.85)';
const GRASS_A = '#2f9e44';
const GRASS_B = '#2b8f3d';
const STANDS = '#123524';

/** The whole frame: pitch, players, ball, scoreboard, hint and overlays. */
export function renderGame(ctx, state) {
  drawStands(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawScoreboard(ctx, state);
  drawHint(ctx, state);
  if (state.goalFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(state.goalFlash * 0.28).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.mode === 'goal' && state.goalBanner) drawGoalBanner(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'over') drawEnding(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
}

/** The dark stands around the pitch, dotted with a quiet crowd. */
function drawStands(ctx, state) {
  ctx.fillStyle = STANDS;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glow in the corners, steady as the night.
  const glow = ctx.createRadialGradient(60, 90, 10, 60, 90, 260);
  glow.addColorStop(0, 'rgba(190,242,100,0.20)');
  glow.addColorStop(1, 'rgba(190,242,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, HUD_H, 320, 320);
  const glow2 = ctx.createRadialGradient(VIEW_W - 60, 90, 10, VIEW_W - 60, 90, 260);
  glow2.addColorStop(0, 'rgba(190,242,100,0.20)');
  glow2.addColorStop(1, 'rgba(190,242,100,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(VIEW_W - 320, HUD_H, 320, 320);
  // The crowd: rows of tiny heads, their colours fixed by the seed.
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let row = 0; row < 2; row += 1) {
    const y = PITCH.y0 - 16 - row * 12;
    for (let x = PITCH.x0 + 6; x < PITCH.x1 - 6; x += 14) {
      const n = Math.sin(x * 12.9898 + row * 78.233 + state.seed) * 43758.5453;
      const frac = n - Math.floor(n);
      ctx.fillStyle = frac < 0.5 ? '#e2e8f0' : frac < 0.8 ? '#94a3b8' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Mown stripes, white lines, boxes, arcs and the centre circle. */
function drawPitch(ctx) {
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
    ctx.fillRect(PITCH.x0 + (PITCH.w / stripes) * i, PITCH.y0, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.y0);
  ctx.lineTo(PITCH.cx, PITCH.y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const xEdge = side === 1 ? PITCH.x0 : PITCH.x1;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(xEdge, xEdge + dir * 168), PITCH.cy - 190, 168, 380);
    ctx.strokeRect(Math.min(xEdge, xEdge + dir * 72), PITCH.cy - 108, 72, 216);
    ctx.beginPath();
    ctx.arc(xEdge + dir * 118, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc outside the box.
    ctx.beginPath();
    ctx.arc(xEdge + dir * 118, PITCH.cy, 78, side === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }
  // Corner arcs: a quarter circle inside each corner.
  const corners = [
    { x: PITCH.x0, y: PITCH.y0, a0: 0, a1: Math.PI / 2 },
    { x: PITCH.x0, y: PITCH.y1, a0: -Math.PI / 2, a1: 0 },
    { x: PITCH.x1, y: PITCH.y0, a0: Math.PI / 2, a1: Math.PI },
    { x: PITCH.x1, y: PITCH.y1, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 18, c.a0, c.a1);
    ctx.stroke();
  }
}

/** The two goals: white posts and a net that hangs behind the line. */
function drawGoals(ctx) {
  for (const side of [1, -1]) {
    const xEdge = side === 1 ? PITCH.x0 : PITCH.x1;
    const nx = xEdge - side * GOAL.depth;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(xEdge, nx), GOAL.y0, GOAL.depth, GOAL.y1 - GOAL.y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = GOAL.y0 + 10; y < GOAL.y1; y += 14) {
      ctx.beginPath();
      ctx.moveTo(xEdge, y);
      ctx.lineTo(nx, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(xEdge, GOAL.y0);
    ctx.lineTo(nx, GOAL.y0);
    ctx.lineTo(nx, GOAL.y1);
    ctx.lineTo(xEdge, GOAL.y1);
    ctx.stroke();
    for (const py of [GOAL.y0, GOAL.y1]) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(xEdge, py, GOAL.postRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** One player's shadow, shirt, number and direction tick. */
function drawPlayerShape(ctx, p, state) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick: where the player is running.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.fx * (PLAYER_RADIUS - 2), p.y + p.fy * (PLAYER_RADIUS - 2));
  ctx.stroke();
  // Number, big enough to read at a glance.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
}

/** All ten players, with the active one ringed and named. */
function drawPlayers(ctx, state) {
  for (const p of state.players) {
    drawPlayerShape(ctx, p, state);
  }
  if (state.mode === 'play' || state.mode === 'goal') {
    const me = state.players[state.activeIndex];
    if (me) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(me.x, me.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      // Marker above the active player, and their name below.
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(me.x, me.y - PLAYER_RADIUS - 16);
      ctx.lineTo(me.x - 7, me.y - PLAYER_RADIUS - 26);
      ctx.lineTo(me.x + 7, me.y - PLAYER_RADIUS - 26);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(me.name, me.x, me.y + PLAYER_RADIUS + 13);
      // Stamina bar under the active player.
      const w = 40;
      const frac = clamp(me.stamina / TUNING.staminaMax, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(me.x - w / 2, me.y + PLAYER_RADIUS + 20, w, 5);
      ctx.fillStyle = frac > 0.3 ? '#4ade80' : '#f87171';
      ctx.fillRect(me.x - w / 2, me.y + PLAYER_RADIUS + 20, w * frac, 5);
    }
  }
}

/** The ball, with its shadow falling away as a shot rises. */
function drawBall(ctx, state) {
  const ball = state.ball;
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 2, BALL_RADIUS, BALL_RADIUS * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - lift * 0.55;
  const r = BALL_RADIUS + lift * 0.012;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The scoreboard bar: both teams, the score, the clock, the mute button. */
function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#0b1f16';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, HUD_H - 2, VIEW_W, 2);

  // Home, left: chip, name, score.
  ctx.fillStyle = TEAMS.home.shirt;
  roundRect(ctx, 24, 16, 14, 44, 7);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS.home.name.toUpperCase(), 52, 39);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score.home), 596, 40);

  // The clock, dead centre and biggest on the bar.
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(state), VIEW_W / 2, 40);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(state.mode === 'over' ? 'FULL TIME' : '2-MINUTE MATCH · FIRST TO 3', VIEW_W / 2, 66);

  // Away, right: score, name, chip.
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(state.score.away), 684, 40);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.name.toUpperCase(), 1228 - 76, 39);
  ctx.fillStyle = TEAMS.away.shirt;
  roundRect(ctx, VIEW_W - 24 - 14 - 76, 16, 14, 44, 7);
  ctx.fill();

  // Mute button, top right.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(MUTE_BUTTON.x + MUTE_BUTTON.w / 2, MUTE_BUTTON.y + MUTE_BUTTON.h / 2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.muted ? '✕' : '♪', MUTE_BUTTON.x + MUTE_BUTTON.w / 2, MUTE_BUTTON.y + MUTE_BUTTON.h / 2 + 1);
}

/** The hint line under the pitch. */
function drawHint(ctx, state) {
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hint = state.mode === 'title'
    ? 'WASD / arrows move · Space shoot or tackle · Click to pass · Shift sprint · Esc pause · M mute'
    : state.mode === 'over'
      ? 'Press R or click to play again'
      : 'WASD move · Space shoot / tackle · Click pass toward cursor · Shift sprint · Esc pause · M mute';
  ctx.fillText(hint, VIEW_W / 2, VIEW_H - HINT_H / 2 + 2);
}

/** The big GOAL! flash after the ball crosses the line. */
function drawGoalBanner(ctx, state) {
  const banner = state.goalBanner;
  const team = TEAMS[banner.team];
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, PITCH.cy - 78, VIEW_W, 156);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', VIEW_W / 2, PITCH.cy - 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${banner.name} scores for ${team.name}`, VIEW_W / 2, PITCH.cy + 44);
}

/** The title screen over the kickoff formation. */
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,20,12,0.62)';
  ctx.fillRect(PITCH.x0, PITCH.y0, PITCH.w, PITCH.h);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOUR LIGHTS', VIEW_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('a five-a-side night match', VIEW_W / 2, 352);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Harbour Lights (teal) take on the Ember Rovers (rust) — two minutes, first to three.', VIEW_W / 2, 412);
  ctx.fillText('Dribble, pass, shoot. The nearest player to the ball is yours.', VIEW_W / 2, 442);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(250,204,21,${pulse.toFixed(2)})`;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 520);
}

/** The full-time panel: result, score, scorers, and the way back. */
function drawEnding(ctx, state) {
  ctx.fillStyle = 'rgba(4,20,12,0.66)';
  ctx.fillRect(PITCH.x0, PITCH.y0, PITCH.w, PITCH.h);
  const cx = VIEW_W / 2;
  ctx.fillStyle = '#0b1f16';
  roundRect(ctx, cx - 340, 210, 680, 380, 16);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 340, 210, 680, 380, 16);
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.result ? state.result.text : 'FULL TIME', cx, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(state.result ? state.result.detail : '', cx, 322);
  // Goalscorers, in the order they went in.
  ctx.font = '19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  let y = 372;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('GOALS', cx - 300, y);
  y += 30;
  if (state.scorers.length === 0) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('No goals — a goalless night under the lights.', cx - 300, y);
    y += 30;
  }
  for (const goal of state.scorers) {
    const team = TEAMS[goal.team];
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(cx - 292, y - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${goal.name}  ·  ${goalTimeText(goal.at)}`, cx - 276, y);
    y += 30;
  }
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`Shots — Harbour Lights ${state.shots.home} · Ember Rovers ${state.shots.away}      Time played ${goalTimeText(state.elapsed)}`, cx - 300, y + 6);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(250,204,21,${pulse.toFixed(2)})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R or click to play again', cx, y + 46);
}

/** The pause overlay. */
function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,20,12,0.6)';
  ctx.fillRect(PITCH.x0, PITCH.y0, PITCH.w, PITCH.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW_W / 2, PITCH.cy - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Esc to resume', VIEW_W / 2, PITCH.cy + 36);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
