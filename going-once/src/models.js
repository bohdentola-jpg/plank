import * as THREE from 'three';
import { PROPS } from './models-props.js';
import { ITEMS } from './models-items.js';
import { RARE } from './models-rare.js';
import { RNG } from './util.js';
import { shadows } from './kit.js';
import { buildCar } from './carcore.js';

export const MODELS = { ...PROPS, ...ITEMS, ...RARE, mfcar: (p) => buildCar(p.car, { shadow: false }).group };

// Build a model by key. Always returns a Group, base on y=0.
export function buildModel(key, params = {}) {
  const fn = MODELS[key] || ITEMS.scrap;
  const rng = new RNG(params.seed ?? 1);
  let g;
  try {
    g = fn(params, rng);
  } catch (e) {
    console.warn('model failed', key, e);
    g = ITEMS.scrap({}, rng);
  }
  shadows(g, true, true);
  const wrap = new THREE.Group();
  wrap.add(g);
  wrap.userData.open = g.userData.open;
  wrap.userData.sound = g.userData.sound;
  wrap.userData.reveal = g.userData.reveal;
  wrap.userData.key = key;
  return wrap;
}
