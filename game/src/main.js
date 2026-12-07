// Harbour Lights — entrypoint: the state machine and the game loop.
// One job: own the night's flow and wire the modules together.

import { VIEW_H, VIEW_W } from './config.js';
import { freshMatch, onGoal, restartMatch, startMatch, stepMatch } from './match.js';
import { stepBall } from './ball.js';
import { stepPlayers } from './players.js';
import { attachInput, clickAction, spaceAction } from './input.js';
import { renderGame } from './render.js';
import { drainSounds, ensureAudio, isMuted, setMuted } from './sound.js';
import { applyShot, shotFromQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const { shot, seed } = shotFromQuery(window.location.search);
let state = freshMatch(seed);

// In shot mode the scene clock is frozen and one frame is painted.
const shotMode = shot ? applyShot(state, shot) : false;

// For play-tests over CDP: the live state, read-only from outside.
window.__soccer = { state, version: 1 };

function restart() {
  state = restartMatch(state);
  window.__soccer.state = state;
}

const input = attachInput(state, canvas, {
  start: () => {
    if (state.mode !== 'title') return;
    ensureAudio();
    state.sounds.push('click');
    startMatch(state);
  },
  restart: () => {
    if (state.mode !== 'over') return;
    ensureAudio();
    restart();
  },
  pause: () => {
    if (state.mode === 'play') {
      state.modeBeforePause = 'play';
      state.mode = 'paused';
    } else if (state.mode === 'paused') {
      state.mode = state.modeBeforePause;
    }
  },
  mute: () => {
    ensureAudio();
    state.muted = setMuted(!isMuted());
  },
  shoot: () => spaceAction(state),
  click: (pt) => {
    ensureAudio();
    clickAction(state, pt, {
      start: () => {
        if (state.mode === 'title') startMatch(state);
      },
      restart: () => {
        if (state.mode === 'over') restart();
      },
    });
  },
});

function frame() {
  requestAnimationFrame(frame);
  const dt = 1 / 60;
  state.time += dt;

  if (!shotMode) {
    if (state.mode === 'play') {
      stepPlayers(state, dt, input.move);
      if (!state.ball.owner) {
        const scorer = stepBall(state.ball, dt);
        if (scorer) onGoal(state, scorer);
      }
      stepMatch(state, dt);
    } else if (state.mode === 'goal') {
      stepMatch(state, dt);
    }
  }
  drainSounds(state);
  renderGame(ctx, state);
}

requestAnimationFrame(frame);
