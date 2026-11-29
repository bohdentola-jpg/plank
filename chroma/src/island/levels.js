// Old Prism level registry: the hub and three acts of three levels.
// Builders live in hub.js and act1/2/3.js. +z is "forward" along each course.
import { ISKY, ISLE_ORDER } from './info.js';
import { buildIsleHub } from './hub.js';
import { buildI1, buildI2, buildI3 } from './act1.js';
import { buildI4, buildI5, buildI6 } from './act2.js';
import { buildI7, buildI8, buildI9 } from './act3.js';

export const ISLE_LEVELS = {
  ihub: { id: 'ihub', hub: true, sky: ISKY.ihub, build: buildIsleHub, tpm: 6, music: 'island_hub', center: [0, 0, 6] },
  // act 1: the Drowned Quarter
  i1: { id: 'i1', sky: ISKY.i1, build: buildI1, music: 'island_level', tpm: 7, desat: 0.22 },
  i2: { id: 'i2', sky: ISKY.i2, build: buildI2, music: 'lobby', tpm: 7, desat: 0.26 },
  i3: { id: 'i3', sky: ISKY.i3, build: buildI3, music: 'battle_b', tpm: 7, desat: 0.18 },
  // act 2: the Old Heights
  i4: { id: 'i4', sky: ISKY.i4, build: buildI4, music: 'island_level', tpm: 7, desat: 0.2, sealText: (need) => need.some((f) => f.startsWith('lock:')) ? 'Lower the water to reach the <b>Arcade Prism</b>' : 'Break the seal on the <b>prism</b>' },
  i5: { id: 'i5', sky: ISKY.i5, build: buildI5, music: 'battle_c', tpm: 7, desat: 0.16 },
  i6: { id: 'i6', sky: ISKY.i6, build: buildI6, music: 'lobby', tpm: 7, desat: 0.08, dark: true, glowInk: 0.85, sealText: (need, M) => `Paint the studio <b>breakers</b> to restore power: <b>${['b1', 'b2', 'b3'].filter((b) => M.flag('switch:' + b)).length}/3</b>` },
  // act 3: the Pale Tide
  i7: { id: 'i7', sky: ISKY.i7, build: buildI7, music: 'island_level', tpm: 7, desat: 0.16 },
  i8: { id: 'i8', sky: ISKY.i8, build: buildI8, music: 'battle_c', tpm: 7, desat: 0.22 },
  i9: { id: 'i9', sky: ISKY.i9, build: buildI9, music: 'story_level', tpm: 7, desat: 0.25, boss: 'pallor', bossSpawn: [0, 0, -15], bossSpawnYaw: 0 },
};
for (const id of ISLE_ORDER) if (!ISLE_LEVELS[id]) throw new Error('missing island level ' + id);
