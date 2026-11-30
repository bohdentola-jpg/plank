// Plaza-side runtime for the hidden cove. The boat only waits at the dock once
// The Underside is finished (Baron Grisaille beaten and the ending seen), and the
// only prompt anywhere near it is the one you get standing right beside it.
import * as THREE from 'three';
import { COVE } from '../world/cove.js';
import { WATER_Y } from '../world/seaside.js';
import { readStory } from '../story/progress.js';

export function undersideFinished(profile) {
  const st = readStory(profile);
  return st.cleared.includes('l15') && !!st.flags.ending;
}

export class SecretCove {
  constructor(plaza) {
    this.plaza = plaza;
    this.app = plaza.app;
    this.decor = plaza.pz.decor.cove;
    this.present = undersideFinished(this.app.profile);
    this.decor.setBoat(this.present);
    this.lap = null;
    this.t = 0;
  }

  inside(p) { const a = COVE.area; return p.x > a.minX && p.x < a.maxX && p.z > a.minZ && p.z < a.maxZ; }

  nearest(p) {
    if (!this.present) return null;
    if (Math.hypot(p.x - COVE.dock.x, p.z - COVE.dock.z) < 2.4 && Math.abs(p.y - COVE.dock.y) < 1.4) return { kind: 'boat', label: 'Board the old <b>boat</b>' };
    return null;
  }

  interact() {
    const app = this.app, pl = this.plaza;
    app.input.unlock();
    pl.uiOpen = true;
    app.audio?.sfx('door', { volume: 0.5, pitch: 0.7 });
    app.menus.confirm({
      title: 'THE WAYFINDER',
      text: 'A weathered boat bobs at the end of the dock, its lantern lit. A hermit crab wearing a paint can peers out of the wheelhouse.<br><br><i>"There you are! Took your time. You\'re the one who brought the color back, yeah? Keeper Wick sent me. Hop in. It\'s a long way across."</i>',
      yes: 'CLIMB ABOARD', no: 'NOT YET',
      onYes: () => { pl.uiOpen = false; app.goIsland('ihub', { via: 'boat' }); },
      onNo: () => { pl.uiOpen = false; app.input.lock(); },
    });
  }

  update(dt) {
    this.t += dt;
    const p = this.plaza.player;
    const inside = this.inside(p.pos);
    // water slapping against the dock, only while you're back here
    if (inside && !this.lap) { this.lap = this.app.audio?.loop('fountain', { x: COVE.boat.x, y: WATER_Y + 0.5, z: COVE.boat.z }); this.lap?.setVolume(0.5); }
    else if (!inside && this.lap) { this.lap.stop(); this.lap = null; }
    // slipped off the dock into the cave water: haul them back up
    if (inside && p.alive && p.pos.y < WATER_Y - 0.4) {
      this.plaza.fx?.splash?.(p.pos.clone().setY(WATER_Y), new THREE.Vector3(0, 1, 0), 0xbfe8ff, 14, 4, 0.08);
      p.place(COVE.arrive.clone(), Math.PI);
      this.plaza.rig.snap(p, Math.PI);
      this.plaza.toast('Brrr. Back onto the dock.');
    }
  }

  dispose() { this.lap?.stop(); this.lap = null; }
}
