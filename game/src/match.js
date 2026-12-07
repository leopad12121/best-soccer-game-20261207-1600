// Harbour Lights — the match itself: the clock, the score, the goalscorers
// and the moment a match ends. One job: the rules of the night.

import { MATCH_SECONDS, PITCH, TEAMS, TUNING, WINNING_GOALS } from './config.js';
import { makeRng } from './rng.js';
import { freshBall } from './ball.js';
import { freshPlayers, resetFormation } from './players.js';

/** A fresh match: kickoff formation, a two-minute clock, nobody scored yet. */
export function freshMatch(seed) {
  const state = {
    seed,
    rng: makeRng(seed),
    time: 0, // animation clock, seconds since the page loaded
    mode: 'title', // title | play | goal | over | paused
    modeBeforePause: 'play',
    clock: MATCH_SECONDS, // seconds left in the match
    elapsed: 0, // seconds of play so far
    score: { home: 0, away: 0 },
    scorers: [], // { team, name, at } in the order the goals went in
    shots: { home: 0, away: 0 },
    ball: freshBall(),
    players: freshPlayers(),
    activeIndex: 3, // Skipper, the home forward on the centre spot
    goalBanner: null, // { team, name, t } while a goal is celebrated
    goalFlash: 0,
    mouse: { x: 0, y: 0, inside: false },
    muted: false,
    sounds: [], // sound names queued this step, drained by main.js
    hint: '',
    result: null, // filled at full time: { text, detail }
  };
  resetFormation(state.players, 'home');
  const kicker = state.players.find((p) => p.team === 'home' && p.role === 'fw');
  state.ball.owner = kicker || null;
  state.activeIndex = state.players.indexOf(kicker);
  return state;
}

/** Format seconds left as M:SS for the scoreboard. */
export function clockText(state) {
  const s = Math.max(0, Math.ceil(state.clock));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Format a goal's time as MM:SS of play. */
export function goalTimeText(at) {
  const s = Math.floor(at);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** The name of the team that leads, or null when level. */
export function leader(state) {
  if (state.score.home > state.score.away) return 'home';
  if (state.score.away > state.score.home) return 'away';
  return null;
}

/** Start the match from the title screen. */
export function startMatch(state) {
  state.mode = 'play';
  state.sounds.push('whistle-start');
}

/** Put everyone back for a kickoff to the team that conceded. */
export function kickoff(state, kickoffTeam) {
  resetFormation(state.players, kickoffTeam);
  state.ball = freshBall();
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'fw');
  state.ball.owner = kicker || null;
  state.activeIndex = state.players.findIndex((p) => p.team === 'home' && p.role === 'fw' && p.y > PITCH.cy) ;
  if (state.activeIndex < 0) state.activeIndex = 4;
  state.goalBanner = null;
  state.mode = 'play';
}

/**
 * A goal went in for `team`: score it, note the scorer, show the banner,
 * and let the crowd roar. The scorer is whoever touched it last, or the
 * nearest attacker when nobody did.
 */
export function onGoal(state, team) {
  state.score[team] += 1;
  const touch = state.ball.lastTouch;
  const scorer = touch && touch.team === team
    ? touch
    : state.players
      .filter((p) => p.team === team && p.role !== 'gk')
      .reduce((best, p) => (Math.abs(p.x - (TEAMS[team].attacks === 1 ? PITCH.x1 : PITCH.x0)) < Math.abs(best.x - (TEAMS[team].attacks === 1 ? PITCH.x1 : PITCH.x0)) ? p : best));
  state.scorers.push({ team, name: scorer.name, at: state.elapsed });
  state.goalBanner = { team, name: scorer.name, t: TUNING.goalBannerSeconds };
  state.goalFlash = 1;
  state.mode = 'goal';
  state.sounds.push('goal');
}

/** The match is over: work out the result line and the summary. */
export function endMatch(state) {
  state.mode = 'over';
  const home = state.score.home;
  const away = state.score.away;
  const text = home > away
    ? 'HARBOUR LIGHTS WIN'
    : away > home
      ? 'EMBER ROVERS WIN'
      : 'A DRAW UNDER THE LIGHTS';
  state.result = {
    text,
    detail: `${TEAMS.home.name} ${home} — ${away} ${TEAMS.away.name}`,
  };
  state.sounds.push('whistle-fulltime');
}

/**
 * Step the match clock and the goal banner for `dt`. Call only while the
 * mode is 'play' or 'goal'. Returns true the moment the match ends.
 */
export function stepMatch(state, dt) {
  state.goalFlash = Math.max(0, state.goalFlash - dt * 1.4);
  if (state.mode === 'goal') {
    state.goalBanner.t -= dt;
    if (state.goalBanner.t <= 0) {
      const conceded = state.goalBanner.team === 'home' ? 'away' : 'home';
      kickoff(state, conceded);
    }
    return false;
  }
  state.clock -= dt;
  state.elapsed += dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch(state);
    return true;
  }
  if (state.score.home >= WINNING_GOALS || state.score.away >= WINNING_GOALS) {
    endMatch(state);
    return true;
  }
  return false;
}

/** Play again from the ending screen: a fresh match, same seed family. */
export function restartMatch(state) {
  const seed = state.seed + 1;
  const next = freshMatch(seed);
  next.muted = state.muted;
  next.mode = 'play';
  return next;
}
