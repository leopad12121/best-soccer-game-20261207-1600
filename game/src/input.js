// Harbour Lights — keyboard and mouse: the human's hands on the match.
// One job: turn keys and clicks into intents the game loop reads.

import { HUD_H, PITCH, VIEW_H, VIEW_W } from './config.js';
import { activePlayer, passToward, shootOrTackle } from './players.js';

/** The mute button's corner in the scoreboard bar. */
export const MUTE_BUTTON = { x: VIEW_W - 64, y: 14, w: 48, h: 48 };

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/**
 * Listen on the canvas and the window. `hooks` is what the game loop does
 * with each intent: start, pause, mute, restart, shoot, pass, select.
 * Returns the live input state the loop polls each frame.
 */
export function attachInput(state, canvas, hooks) {
  const input = {
    keys: new Set(),
    mouse: state.mouse,
    move: { x: 0, y: 0, sprint: false },
  };

  function refreshMove() {
    let x = 0;
    let y = 0;
    for (const code of input.keys) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    const mag = Math.hypot(x, y) || 1;
    input.move.x = x / mag;
    input.move.y = y / mag;
    input.move.sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW_W / rect.width),
      y: (event.clientY - rect.top) * (VIEW_H / rect.height),
    };
  }

  function onMuteClick(pt) {
    return pt.x >= MUTE_BUTTON.x && pt.x <= MUTE_BUTTON.x + MUTE_BUTTON.w
      && pt.y >= MUTE_BUTTON.y && pt.y <= MUTE_BUTTON.y + MUTE_BUTTON.h;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    refreshMove();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Space') hooks.shoot();
    if (event.code === 'Enter') hooks.start();
    if (event.code === 'KeyR') hooks.restart();
    if (event.code === 'KeyM') hooks.mute();
    if (event.code === 'Escape') hooks.pause();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    refreshMove();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    refreshMove();
  });

  canvas.addEventListener('pointermove', (event) => {
    const pt = canvasPoint(event);
    state.mouse.x = pt.x;
    state.mouse.y = pt.y;
    state.mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    state.mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const pt = canvasPoint(event);
    state.mouse.x = pt.x;
    state.mouse.y = pt.y;
    state.mouse.inside = true;
    if (onMuteClick(pt)) {
      hooks.mute();
      return;
    }
    hooks.click(pt);
  });

  return input;
}

/**
 * What a click means, by game mode: start from the title, restart at full
 * time, pass (or select a teammate) during play.
 */
export function clickAction(state, pt, hooks) {
  if (state.mode === 'title') {
    hooks.start();
    return;
  }
  if (state.mode === 'over') {
    hooks.restart();
    return;
  }
  if (state.mode !== 'play') return;
  // A click on a teammate selects them; anywhere else is a pass that way.
  let nearest = null;
  let nearestD = 30;
  for (const p of state.players) {
    if (p.team !== 'home') continue;
    const d = Math.hypot(p.x - pt.x, p.y - pt.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = p;
    }
  }
  const me = activePlayer(state);
  if (nearest && nearest !== me && state.ball.owner !== me) {
    state.activeIndex = state.players.indexOf(nearest);
    return;
  }
  if (state.ball.owner === me) passToward(state, pt.x, pt.y);
}

/** The Space key, by mode: shoot or tackle during play, nothing elsewhere. */
export function spaceAction(state) {
  if (state.mode !== 'play') return;
  shootOrTackle(state);
}

/** Is this point on the pitch itself (not the scoreboard or the hint line)? */
export function onPitch(pt) {
  return pt.x >= PITCH.x0 && pt.x <= PITCH.x1 && pt.y >= PITCH.y0 && pt.y <= PITCH.y1;
}
