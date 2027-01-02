// Match rules: kickoff countdown, goals, first to three.
import { ARENA, PLAYER_R, STAR_R, makeBody, step } from './physics.js';
import { makeBrain, think } from './ai.js';

export const GOALS_TO_WIN = 3;
const KICKOFF_Z = 7.5;

// Shapes: a football is longer and a touch slimmer than a round ball. Left at
// the same weight it loses two matches in three because it hops and wobbles, so
// it carries a little extra mass and less bounce to even things up.
export const SHAPES = {
  round: { r: PLAYER_R, a: PLAYER_R, mass: 1, bounce: 0.45 },
  football: { r: 0.54, a: 0.86, mass: 1.25, bounce: 0.2 },
};

export class Match {
  constructor({ level = 'medium', shapes = ['round', 'round'], rnd = Math.random } = {}) {
    this.rnd = rnd;
    this.level = level;
    this.events = [];
    this.score = [0, 0];            // [you (blue), CPU (red)]
    this.you = makeBody({ drag: 0.75, ...SHAPES[shapes[0]] });
    this.cpu = makeBody({ drag: 0.75, ...SHAPES[shapes[1]] });
    this.star = makeBody({ r: STAR_R, mass: 0.55, bounce: 0.6, drag: 0.28 });
    this.bodies = [this.you, this.cpu, this.star];
    this.brain = makeBrain(level, -1, rnd);
    this.clock = 0;
    this.kickoff(3);
  }

  kickoff(count) {
    this.brain = makeBrain(this.level, -1, this.rnd);
    const put = (b, x, y, z) => {
      b.p = [x, y, z]; b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.q = [0, 0, 0, 1];
    };
    put(this.you, 0, this.you.r + 1.1, KICKOFF_Z);
    put(this.cpu, 0, this.cpu.r + 1.1, -KICKOFF_Z);
    put(this.star, 0, 5.5, 0);
    // Show the star face to the player.
    this.star.q = [0, 0, 0, 1];
    this.state = 'countdown';
    this.count = count;
    this.t = 0.85;                  // beat while the balls drop in
    this.still = 0;
    this.events.push({ type: 'kickoff' });
  }

  get live() { return this.state === 'play'; }

  // Fixed-size step; call with 1/120.
  tick(dt) {
    this.clock += dt;
    if (this.state === 'countdown') {
      this.t -= dt;
      if (this.t <= 0) {
        if (this.count > 0) { this.events.push({ type: 'count', n: this.count }); this.count--; this.t = 0.8; }
        else { this.state = 'play'; this.events.push({ type: 'go' }); }
      }
    } else if (this.state === 'play') {
      think(this.brain, this.cpu, this.star, dt);
      this.unstick(dt);
    } else if (this.state === 'goal') {
      this.t -= dt;
      if (this.t <= 0) {
        if (Math.max(...this.score) >= GOALS_TO_WIN) {
          this.state = 'over';
          this.events.push({ type: 'over', won: this.score[0] > this.score[1] });
        } else this.kickoff(1);
      }
    }
    step(this, dt);
    if (this.state === 'play') {
      const z = this.star.p[2];
      if (Math.abs(z) > ARENA.H + this.star.r * 0.75) {
        const who = z < 0 ? 0 : 1;
        this.score[who]++;
        this.state = 'goal';
        this.t = 2.5;
        this.events.push({ type: 'goal', who, last: this.score[who] >= GOALS_TO_WIN });
      }
    }
  }

  // If the star ball is wedged somewhere for a few seconds, ease it to the middle.
  unstick(dt) {
    const s = this.star, sp = Math.hypot(s.v[0], s.v[2]);
    const wall = Math.abs(s.p[0]) > ARENA.W - 2.6 || Math.abs(s.p[2]) > ARENA.H - 2.6;
    this.still = sp < 1.5 && wall ? this.still + dt : Math.max(0, this.still - dt * 3);
    if (this.still > 2.5) {
      const l = Math.hypot(s.p[0], s.p[2]) || 1;
      s.v[0] -= s.p[0] / l * 7; s.v[2] -= s.p[2] / l * 7; s.v[1] += 5;
      this.still = 0;
    }
  }
}
