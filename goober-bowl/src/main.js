import { App } from './core/app.js';
import { load } from './core/save.js';
import { Sound } from './core/audio.js';
import { S } from './core/save.js';
import { Input } from './core/input.js';
import { UI } from './ui.js';
import * as flow from './flow.js';

load();
const fonts = ['400 40px Chango', '400 20px Fredoka', '600 20px Fredoka', '700 20px Fredoka'];
Promise.all(fonts.map(f => document.fonts.load(f))).then(() => {
  App.init(); Sound.setVol(S.set.music, S.set.sfx); window.__GB = { App, UI, Input, flow, get S() { return S; } };
  Input.listeners.push(id => UI.toast(`🎮 <b>${/dualsense|054c|playstation|wireless controller/i.test(id) ? 'PS5 controller' : 'Controller'}</b> connected. Game on!`, 3200, 'good')); flow.boot();
});
