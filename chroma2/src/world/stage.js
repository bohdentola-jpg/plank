// Battle stages. Layouts are point-symmetric around the origin so both teams
// get the same map; team A spawns at -Z, team B at +Z.
import * as THREE from 'three';
import { Level } from './level.js';
import { PaintSystem, makeNoiseTexture } from './paint.js';
import { levelMaterials } from './materials.js';
import { FIZZWATER } from './stages/fizzwater.js';
import { MESA } from './stages/mesa.js';
import { FROSTBITE } from './stages/frostbite.js';
import { TERMINAL } from './stages/terminal.js';
import { SKYLINE } from './stages/skyline.js';
import { PIER } from './stages/pier.js';
import { RUINS } from './stages/ruins.js';
import { GALE } from './stages/gale.js';
import { RAILYARD } from './stages/railyard.js';
import { extraMaterials } from './stages/kit.js';

const flipRise = { '+z': '-z', '-z': '+z', '+x': '-x', '-x': '+x' };

// Stage definitions (layouts + decor live in ./stages/) -----------------------
// Each layout entry: [kind, min, max, opts]; ramps need opts.rise. 'sym'
// entries are already symmetric and added once; 'mirrored' entries are added
// together with their point mirror.
const STAGES = {
  terminal: TERMINAL,
  skyline: SKYLINE,
  fizzwater: FIZZWATER,
  mesa: MESA,
  frostbite: FROSTBITE,
  pier: PIER,
  ruins: RUINS,
  gale: GALE,
  railyard: RAILYARD,
};
export const STAGE_IDS = Object.keys(STAGES);
export function stageInfo(id) { return STAGES[id]; }

function mirrorEntry([kind, min, max, opts]) {
  const nmin = [-max[0], min[1], -max[2]], nmax = [-min[0], max[1], -min[2]];
  const o = { ...opts };
  if (o.rise) o.rise = flipRise[o.rise];
  return [kind, nmin, nmax, o];
}

// Collision/paint geometry for a stage definition (no rendering). Also used by
// the node-side layout checks.
export function stageLevel(def, paint) {
  const level = new Level(paint);
  level.killY = def.killY ?? -1.3;
  const add = ([kind, min, max, opts]) => {
    const s = kind === 'ramp' ? level.ramp(min, max, opts.rise, opts) : level.box(min, max, opts);
    if (opts.base) s.isBase = true;
    if (opts.perch) s.perch = true; // climb-only perch (bots can't get up; that's intended)
    return s;
  };
  for (const e of def.sym) add(e);
  for (const e of def.mirrored) { add(e); add(mirrorEntry(e)); }
  level.build();
  return level;
}

export function buildStage(id, scene, renderer, env) {
  const def = STAGES[id];
  const paint = new PaintSystem({ size: 2048, tpm: 8 });
  paint.uniforms.uNoise.value = makeNoiseTexture(256);
  const level = stageLevel(def, paint);
  paint.finalize();
  paint.bakeAO((p) => level.sdf(p));
  const used = new Set([...def.sym, ...def.mirrored].flatMap((e) => [e[3].mat, e[3].topMat]));
  const mats = { ...levelMaterials(paint, level), ...extraMaterials(paint, used) };
  level.buildMeshes(mats, scene);

  // spawn points
  const spawns = { 1: [], 2: [] };
  for (let i = 0; i < 4; i++) {
    const x = -3.3 + i * 2.2;
    spawns[1].push(new THREE.Vector3(x, def.spawnY, -def.spawnZ));
    spawns[2].push(new THREE.Vector3(-x, def.spawnY, def.spawnZ));
  }
  const decor = def.decor(scene, def, env);
  env.shoreline(level); // foam where the sea meets the stage
  return { def, paint, level, mats, spawns, decor, name: def.name, bounds: def.half };
}
