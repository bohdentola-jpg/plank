import downtown from './downtown.js';
import oldtown from './oldtown.js';
import metro from './metro.js';
import harbor from './harbor.js';
import jungle from './jungle.js';
import highland from './highland.js';
import plant from './plant.js';
import { World } from '../world/builder.js';
import { Foliage } from '../world/foliage.js';
import { breathe } from '../util.js';

export const MAPS = { downtown, oldtown, metro, harbor, jungle, highland, plant };
// default light for each map when played online
export const LOOK = { downtown: ['golden', null], oldtown: ['noon', 'dust'], metro: ['under', 'dust'], harbor: ['storm', 'rain'], jungle: ['jungle', 'leaf'], highland: ['snow', 'snow'], plant: ['dusk', 'ember'] };

export async function buildMap(id, scene, renderer, fx, opt, progress) {
  const def = MAPS[id], w = new World(scene, opt.seed ?? 11), emit = [];
  const ctx = { o: opt, renderer, fol: new Foliage(w), grass: opt.grass, plume: (...a) => emit.push(['plume', ...a]), steam: (...a) => emit.push(['steam', ...a]), sparks: (...a) => emit.push(['sparks', ...a]) };
  progress('Raising ' + def.name.toLowerCase(), 0); await breathe();
  def.build(w, ctx); ctx.fol.build(); await breathe();
  await w.finish(progress);
  w.def = def; fx.world = w;
  for (const e of emit) fx[e[0]](...e.slice(1)); for (const f of w.fires) { fx.fire(f.x, f.y, f.z, f.k); }
  return w;
}
