// Harbour Lights — the staged screenshots behind ?shot=cover|attack|goal|
// fulltime. Each one sets the real match state to a fixed moment and lets
// the real renderer paint it, so the same seed always gives the same frame.
// Never the wall clock: the scene clock is frozen at a chosen instant.

import { MATCH_SECONDS, PITCH, TUNING } from './config.js';
import { resetFormation } from './players.js';

/** Read ?shot=<scene>&seed=<n> from the page's query string. */
export function shotFromQuery(search) {
  const params = new URLSearchParams(search);
  return {
    shot: params.get('shot') || '',
    seed: Number(params.get('seed') || '1') || 1,
  };
}

/** Place the home forward on the ball at the centre spot, ready to kick off. */
function stageKickoff(state) {
  state.mode = 'play';
  state.clock = MATCH_SECONDS;
  state.elapsed = 0;
  state.score = { home: 0, away: 0 };
  state.scorers = [];
  resetFormation(state.players, 'home');
  const kicker = state.players.find((p) => p.team === 'home' && p.role === 'fw');
  state.ball.owner = kicker || null;
  state.activeIndex = state.players.indexOf(kicker);
  if (kicker) {
    state.ball.x = kicker.x + TUNING.dribbleGap;
    state.ball.y = kicker.y;
  }
  state.time = 3;
}

/** A mid-match attack: Harbour Lights pressing the Rovers' goal. */
function stageAttack(state) {
  state.mode = 'play';
  state.clock = 68;
  state.elapsed = MATCH_SECONDS - 68;
  state.score = { home: 1, away: 0 };
  state.scorers = [{ team: 'home', name: 'Tide', at: 34 }];
  state.shots = { home: 5, away: 2 };
  resetFormation(state.players, 'home');
  const tide = state.players.find((p) => p.team === 'home' && p.name === 'Tide');
  tide.x = 1010;
  tide.y = 400;
  tide.fx = 1;
  tide.fy = 0;
  state.ball.owner = tide;
  state.ball.x = tide.x + TUNING.dribbleGap;
  state.ball.y = tide.y;
  state.activeIndex = state.players.indexOf(tide);
  const skipper = state.players.find((p) => p.team === 'home' && p.name === 'Skipper');
  skipper.x = 880;
  skipper.y = 520;
  const coral = state.players.find((p) => p.team === 'home' && p.name === 'Coral');
  coral.x = 860;
  coral.y = 300;
  const dune = state.players.find((p) => p.team === 'home' && p.name === 'Dune');
  dune.x = 420;
  dune.y = 560;
  // The keepers stay home: Ash dives across his own goal, Marina holds hers.
  const keeper = state.players.find((p) => p.team === 'away' && p.role === 'gk');
  keeper.x = 1196;
  keeper.y = 380;
  keeper.diveT = 0.4;
  keeper.diveVx = -160;
  keeper.diveVy = 90;
  const cinder = state.players.find((p) => p.team === 'away' && p.name === 'Cinder');
  cinder.x = 950;
  cinder.y = 470;
  const flint = state.players.find((p) => p.team === 'away' && p.name === 'Flint');
  flint.x = 930;
  flint.y = 330;
  const rust = state.players.find((p) => p.team === 'away' && p.name === 'Rust');
  rust.x = 1080;
  rust.y = 300;
  const blaze = state.players.find((p) => p.team === 'away' && p.name === 'Blaze');
  blaze.x = 700;
  blaze.y = 560;
  state.time = 12;
}

/** The moment after a goal: the ball in the net, the banner up. */
function stageGoal(state) {
  state.mode = 'goal';
  state.clock = 41;
  state.elapsed = MATCH_SECONDS - 41;
  state.score = { home: 2, away: 1 };
  state.scorers = [
    { team: 'home', name: 'Tide', at: 34 },
    { team: 'away', name: 'Flint', at: 52 },
    { team: 'home', name: 'Skipper', at: 79 },
  ];
  state.shots = { home: 8, away: 4 };
  resetFormation(state.players, 'home');
  const tide = state.players.find((p) => p.team === 'home' && p.name === 'Tide');
  tide.x = 1060;
  tide.y = 400;
  tide.fx = 1;
  tide.fy = -0.2;
  const skipper = state.players.find((p) => p.team === 'home' && p.name === 'Skipper');
  skipper.x = 1000;
  skipper.y = 470;
  const coral = state.players.find((p) => p.team === 'home' && p.name === 'Coral');
  coral.x = 980;
  coral.y = 330;
  const keeper = state.players.find((p) => p.team === 'away' && p.role === 'gk');
  keeper.x = 1206;
  keeper.y = 480;
  keeper.diveT = 0.3;
  keeper.diveVx = -120;
  keeper.diveVy = 140;
  state.ball.owner = null;
  state.ball.x = 1218;
  state.ball.y = 420;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.goalBanner = { team: 'home', name: 'Skipper', t: 2.0 };
  state.goalFlash = 0.7;
  state.time = 20;
}

/** Full time: the ending panel over the final score. */
function stageFullTime(state) {
  state.mode = 'over';
  state.clock = 0;
  state.elapsed = MATCH_SECONDS;
  state.score = { home: 3, away: 1 };
  state.scorers = [
    { team: 'home', name: 'Tide', at: 34 },
    { team: 'away', name: 'Flint', at: 52 },
    { team: 'home', name: 'Skipper', at: 79 },
    { team: 'home', name: 'Coral', at: 104 },
  ];
  state.shots = { home: 11, away: 6 };
  state.result = {
    text: 'HARBOUR LIGHTS WIN',
    detail: 'Harbour Lights 3 — 1 Ember Rovers',
  };
  resetFormation(state.players, 'home');
  state.ball.owner = null;
  state.ball.x = PITCH.cx;
  state.ball.y = PITCH.cy;
  state.time = 7;
}

/**
 * Set `state` to the named scene and return true when a scene was staged.
 * Unknown names stage the kickoff, so a stray query still shows the game.
 */
export function applyShot(state, name) {
  if (name === 'attack') stageAttack(state);
  else if (name === 'goal') stageGoal(state);
  else if (name === 'fulltime') stageFullTime(state);
  else stageKickoff(state);
  return true;
}
