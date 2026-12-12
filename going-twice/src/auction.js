// Live bidding: an auctioneer, a handful of regulars with opinions, and you.
import { RNG, niceRound, clamp } from './util.js';
import { streetEstimate } from './unit.js';

export function increment(p) {
  if (p < 100) return 5;
  if (p < 300) return 10;
  if (p < 1000) return 25;
  if (p < 3000) return 50;
  if (p < 10000) return 100;
  if (p < 30000) return 250;
  return 500;
}

const LINES = {
  bid: ['Yep.', 'Here.', 'Sure.', 'Mm-hm.', 'Go on.', 'Right here.', 'Yeah!', 'Fine.'],
  out: ['I\'m out.', 'Nope.', 'Too rich.', 'All yours.', 'Pass.', 'Not for that.', 'Enjoy the mattresses.'],
  win: ['Ha!', 'Mine.', 'Lucky me.', 'Easy money.', 'Come to papa.'],
  open: ['Who\'ll start me at', 'Let\'s open at', 'Somebody give me'],
  chant: ['Now', 'Who\'ll give', 'Do I hear', 'Gimme', 'Bid it up,'],
  once: 'Going once…',
  twice: 'Going twice…',
  sold: 'SOLD!',
};

export class Auction {
  // bidders: cast entries. cash: player's money.
  constructor({ unit, fac, bidders, seed, playerCash, onEvent }) {
    this.unit = unit;
    this.fac = fac;
    this.rng = new RNG(seed);
    this.onEvent = onEvent || (() => {});
    this.playerCash = playerCash;
    this.price = 0;
    this.leader = null; // 'you' | bidder id
    this.state = 'opening';
    this.quiet = 0;
    this.calls = 0;
    this.t = 0;
    this.history = [];
    const rng = this.rng;
    this.bidders = bidders.map((b) => {
      const est = streetEstimate(unit, fac, b, rng);
      // how much they'll actually go to
      let max = est * b.greed * (fac.heat || 1) * rng.range(0.82, 1.12);
      if (b.rich) max *= 1.25;
      if (rng.chance(0.12)) max *= rng.range(1.3, 1.7); // got a feeling about this one
      max = niceRound(Math.max(15, max));
      return { ...b, est, max, out: false, nextAt: null, lastBidT: -9 };
    });
    const top = Math.max(...this.bidders.map((b) => b.est));
    this.openAsk = niceRound(clamp(top * rng.range(0.18, 0.3), 10, 100000));
    this.timers = { once: 2.3, twice: 3.8, sold: 5.3 };
  }

  get inc() {
    return increment(this.price || this.openAsk);
  }

  nextBid() {
    return this.price === 0 ? this.openAsk : this.price + increment(this.price);
  }

  start() {
    this.state = 'open';
    this.t = 0;
    this.quiet = 0;
    this.onEvent({ type: 'ask', amount: this.openAsk, line: `${this.rng.pick(LINES.open)} $${this.openAsk.toLocaleString()}?` });
    this.schedule();
  }

  schedule() {
    const rng = this.rng;
    const next = this.nextBid();
    for (const b of this.bidders) {
      if (b.out || b.id === this.leader) {
        b.nextAt = null;
        continue;
      }
      if (next > b.max) {
        b.nextAt = null;
        if (!b.out && this.price > 0) {
          b.out = true;
          this.onEvent({ type: 'out', who: b.id, line: rng.pick(LINES.out) });
        }
        continue;
      }
      const close = next / b.max; // 0..1, how near their limit
      // eager when cheap, slow and dramatic near the limit
      let delay = rng.range(0.4, 1.4) / b.speed;
      if (close > 0.75) delay += rng.range(0.6, 2.2) * (1 - b.nerve * 0.5);
      if (close > 0.9 && rng.chance(0.4)) delay = this.timers.twice - this.quiet + rng.range(0.15, 0.9); // last-second
      if (this.price === 0) delay = rng.range(0.6, 2.0);
      b.nextAt = this.t + delay;
    }
  }

  playerBid(amount) {
    if (this.state !== 'open') return false;
    const min = this.nextBid();
    amount = Math.max(amount, min);
    if (amount > this.playerCash) return false;
    const jump = amount - min;
    this.place('you', amount);
    // jump bids rattle the timid ones
    if (jump > 0) {
      for (const b of this.bidders) {
        if (b.out) continue;
        if (this.rng.chance((1 - b.nerve) * 0.35 * Math.min(1, jump / (increment(amount) * 3)))) b.max = Math.min(b.max, amount);
      }
      this.schedule();
    }
    return true;
  }

  place(who, amount) {
    this.price = amount;
    this.leader = who;
    this.quiet = 0;
    this.calls = 0;
    this.history.push({ who, amount });
    this.onEvent({ type: 'bid', who, amount, line: who === 'you' ? null : this.rng.pick(LINES.bid) });
    this.schedule();
  }

  update(dt) {
    if (this.state !== 'open') return;
    this.t += dt;
    this.quiet += dt;
    // bidders who are due
    const due = this.bidders.filter((b) => b.nextAt != null && this.t >= b.nextAt).sort((a, b) => a.nextAt - b.nextAt);
    if (due.length) {
      const b = due[0];
      const amt = this.nextBid();
      if (amt <= b.max) {
        b.lastBidT = this.t;
        this.place(b.id, amt);
        return;
      }
      b.nextAt = null;
    }
    // nobody wants to open: drop the ask
    if (this.price === 0 && this.quiet > 3.2) {
      const lowest = this.openAsk;
      const best = Math.max(...this.bidders.map((x) => x.max));
      this.openAsk = niceRound(Math.max(5, Math.min(lowest * 0.55, best * 0.9)));
      this.quiet = 0;
      this.drops = (this.drops || 0) + 1;
      if (this.drops > 3) {
        this.state = 'done';
        this.onEvent({ type: 'pass', line: 'No takers. We\'ll move on.' });
        return;
      }
      this.onEvent({ type: 'ask', amount: this.openAsk, line: `Alright, $${this.openAsk.toLocaleString()} then. Anybody?` });
      this.schedule();
      return;
    }
    if (this.price > 0) {
      const T = this.timers;
      if (this.calls === 0 && this.quiet > T.once) {
        this.calls = 1;
        this.onEvent({ type: 'call', n: 1, line: LINES.once });
      } else if (this.calls === 1 && this.quiet > T.twice) {
        this.calls = 2;
        this.onEvent({ type: 'call', n: 2, line: LINES.twice });
      } else if (this.calls === 2 && this.quiet > T.sold) {
        this.calls = 3;
        this.state = 'done';
        for (const b of this.bidders) if (!b.out && b.id !== this.leader) b.out = true;
        this.onEvent({ type: 'sold', who: this.leader, amount: this.price, line: LINES.sold });
      }
    }
  }

  chant() {
    const next = this.nextBid();
    return `${this.rng.pick(LINES.chant)} $${next.toLocaleString()}?`;
  }

  winLine() {
    return this.rng.pick(LINES.win);
  }

  // progress toward SOLD for the UI (0..1)
  get progress() {
    if (this.price === 0 || this.state !== 'open') return 0;
    return clamp(this.quiet / this.timers.sold, 0, 1);
  }
}
