// Harbour Lights — tuning and layout for a five-a-side night match.
// One job: every number the pitch, the teams and the rules agree on.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The scoreboard bar at the top; the pitch sits below it, the hint line under it.
export const HUD_H = 76;
export const HINT_H = 30;

export const PITCH = {
  x0: 48,
  y0: 100,
  x1: 1232,
  y1: 752,
};
PITCH.w = PITCH.x1 - PITCH.x0;
PITCH.h = PITCH.y1 - PITCH.y0;
PITCH.cx = (PITCH.x0 + PITCH.x1) / 2;
PITCH.cy = (PITCH.y0 + PITCH.y1) / 2;

// A goal mouth is a gap in the end line, with a post at each end.
export const GOAL = {
  halfHeight: 82,
  depth: 26,
  postRadius: 7,
};
GOAL.y0 = PITCH.cy - GOAL.halfHeight;
GOAL.y1 = PITCH.cy + GOAL.halfHeight;

export const MATCH_SECONDS = 120;
export const WINNING_GOALS = 3;

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbour Lights',
    short: 'HAR',
    shirt: '#14b8a6',
    shirtDark: '#0f766e',
    trim: '#f8fafc',
    attacks: 1, // home attacks the right-hand goal
    goalX: PITCH.x0,
  },
  away: {
    key: 'away',
    name: 'Ember Rovers',
    short: 'EMB',
    shirt: '#c2410c',
    shirtDark: '#7c2d12',
    trim: '#fde68a',
    attacks: -1, // away attacks the left-hand goal
    goalX: PITCH.x1,
  },
};

// Kickoff formation spots, from each team's own goal outward.
// Home attacks right; away is the mirror image.
export const FORMATION = {
  home: [
    { role: 'gk', x: 92, y: PITCH.cy },
    { role: 'df', x: 300, y: 296 },
    { role: 'df', x: 300, y: 556 },
    { role: 'fw', x: 520, y: 336 },
    { role: 'fw', x: 520, y: 516 },
  ],
  away: [
    { role: 'gk', x: 1188, y: PITCH.cy },
    { role: 'df', x: 980, y: 296 },
    { role: 'df', x: 980, y: 556 },
    { role: 'fw', x: 760, y: 336 },
    { role: 'fw', x: 760, y: 516 },
  ],
};

export const PLAYER_NAMES = {
  home: ['Marina', 'Dune', 'Coral', 'Skipper', 'Tide'],
  away: ['Ash', 'Cinder', 'Flint', 'Rust', 'Blaze'],
};

export const TUNING = {
  // Movement: metres per second in pitch units.
  walkSpeed: 235,
  sprintSpeed: 305,
  accel: 1500,
  // Stamina: seconds of sprint before empty, seconds to refill from empty.
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 22,
  // Ball: friction per second, kick powers, tackle reach.
  ballFriction: 1.15,
  ballBounce: 0.62,
  shootPower: 660,
  passPowerMin: 360,
  passPowerMax: 620,
  tackleReach: 30,
  tackleSteal: 0.7,
  // AI: how close an attacker must be to try a shot, how far a presser runs.
  shootRange: 300,
  pressRange: 420,
  keeperDiveRange: 260,
  // Match flow.
  goalBannerSeconds: 2.4,
  kickCooldown: 0.45,
  tackleCooldown: 0.8,
  // Dribble: how far ahead of its owner the ball sits.
  dribbleGap: 24,
  possessSpeed: 300,
  possessReach: 30,
};
