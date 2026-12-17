// Boot: the picture tube is dark. Any button turns it on — the CRT
// collapses open from a bright line, static hisses in, a moment of AV-input
// blue, and we cut to the main menu: the huddle.
import { registerScreen, game, go } from '../main.js';
import { input } from '../core/input.js';
import { audio } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { text } from '../core/ui.js';

registerScreen('boot', () => {
  let on = false;
  let t = 0;
  const hint = document.getElementById('room-hint');
  return {
    enter() {
      game.renderer.power = 0;
      if (hint) hint.textContent = game.mobile ? 'tap to turn on the tv' : 'press any button to turn on the tv';
    },
    exit() {
      if (hint) hint.textContent = '';
    },
    update(dt) {
      t += dt;
      if (!on && (input.pressed('any') || input.takeClick())) {
        on = true;
        t = 0;
        audio.unlock();
        try { sfx.tvOn(); } catch { /* */ }
        hint?.classList.add('gone');
      }
      if (on) {
        game.renderer.power = Math.min(1, t / 0.75);
        game.fx.staticAmt = t < 0.9 ? 1 : Math.max(0, 1 - (t - 0.9) / 0.6);
        if (t > 1.5) go('huddle', { intro: true }, { transition: 'none' });
      }
    },
    draw(ctx) {
      if (!on) return;
      // a moment of "NO SIGNAL" blue as the tube warms up
      if (t > 0.5 && t < 1.4) {
        ctx.fillStyle = `rgba(20,40,160,${Math.min(1, (t - 0.5) * 3) * 0.8})`;
        ctx.fillRect(0, 0, 1024, 768);
        text(ctx, 'AV 1', 70, 90, { size: 30, color: '#e8ffe8', weight: 800, font: '"Consolas", monospace' });
      }
    },
  };
});
