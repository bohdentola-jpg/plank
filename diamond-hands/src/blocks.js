// Block registry. `tiles` names textures painted in textures.js: [top, side, bottom].
// hard = seconds to break with a level-0 pickaxe; light = 0..15 emitted.
export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, LOG: 6, LEAVES: 7, PLANKS: 8, BEDROCK: 9,
  COAL: 10, IRON: 11, GOLD: 12, EMERALD: 13, DIAMOND: 14, LUCKY: 15, TORCH: 16, TNT: 17, LAVA: 18,
  GLASS: 19, GOLDBLOCK: 20, CARPET: 21, CARPET2: 22, MARBLE: 23, DARKWOOD: 24, WALL: 25,
  NEONPINK: 26, NEONCYAN: 27, NEONGOLD: 28, LAMP: 29, BARRIER: 30, TRACK: 31, SLATE: 32, COBBLE: 33,
  RAIL: 34, HEDGE: 35,
};

const def = (name, tiles, o = {}) => ({
  name,
  tiles: Array.isArray(tiles) ? tiles : [tiles, tiles, tiles],
  solid: true, opaque: true, light: 0, hard: 0.6, drop: undefined, ...o,
});

export const BLOCKS = [];
BLOCKS[B.AIR] = def('Air', 'stone', { solid: false, opaque: false });
BLOCKS[B.GRASS] = def('Grass', ['grass', 'grass_side', 'dirt'], { hard: 0.35, drop: B.DIRT });
BLOCKS[B.DIRT] = def('Dirt', 'dirt', { hard: 0.3 });
BLOCKS[B.STONE] = def('Stone', 'stone', { hard: 0.85, drop: B.COBBLE });
BLOCKS[B.SAND] = def('Sand', 'sand', { hard: 0.3 });
BLOCKS[B.WATER] = def('Water', 'water', { solid: false, opaque: false, liquid: true, hard: Infinity });
BLOCKS[B.LOG] = def('Log', ['log_top', 'log', 'log_top'], { hard: 0.7 });
BLOCKS[B.LEAVES] = def('Leaves', 'leaves', { hard: 0.15, opaque: false, cutout: true, drop: 0 });
BLOCKS[B.PLANKS] = def('Planks', 'planks', { hard: 0.6 });
BLOCKS[B.BEDROCK] = def('Bedrock', 'bedrock', { hard: Infinity });
BLOCKS[B.COAL] = def('Coal', 'coal', { hard: 1.0, ore: true });
BLOCKS[B.IRON] = def('Iron', 'iron', { hard: 1.2, ore: true });
BLOCKS[B.GOLD] = def('Gold', 'gold', { hard: 1.4, ore: true });
BLOCKS[B.EMERALD] = def('Emerald', 'emerald', { hard: 1.7, ore: true });
BLOCKS[B.DIAMOND] = def('Diamond', 'diamond', { hard: 2.2, ore: true });
BLOCKS[B.LUCKY] = def('Lucky block', 'lucky', { hard: 0.5, light: 9 });
BLOCKS[B.TORCH] = def('Torch', 'torch', { solid: false, opaque: false, light: 14, hard: 0.05, torch: true });
BLOCKS[B.TNT] = def('TNT', ['tnt_top', 'tnt', 'tnt_top'], { hard: 0.3 });
BLOCKS[B.LAVA] = def('Lava', 'lava', { solid: false, light: 13, hard: Infinity, lava: true });
BLOCKS[B.GLASS] = def('Glass', 'glass', { hard: 0.25, opaque: false, cutout: true });
BLOCKS[B.GOLDBLOCK] = def('Gold brick', 'goldblock', { hard: 1.0 });
BLOCKS[B.CARPET] = def('Carpet', 'carpet');
BLOCKS[B.CARPET2] = def('Carpet', 'carpet2');
BLOCKS[B.MARBLE] = def('Marble', 'marble');
BLOCKS[B.DARKWOOD] = def('Panelling', 'darkwood');
BLOCKS[B.WALL] = def('Casino wall', 'wall');
BLOCKS[B.NEONPINK] = def('Pink neon', 'neonpink', { light: 11, hard: 0.3 });
BLOCKS[B.NEONCYAN] = def('Cyan neon', 'neoncyan', { light: 11, hard: 0.3 });
BLOCKS[B.NEONGOLD] = def('Gold neon', 'neongold', { light: 12, hard: 0.3 });
BLOCKS[B.LAMP] = def('Lamp', 'lamp', { light: 15 });
BLOCKS[B.BARRIER] = def('Barrier', 'stone', { opaque: false, hard: Infinity, invisible: true });
BLOCKS[B.TRACK] = def('Track', 'track');
BLOCKS[B.SLATE] = def('Slate', 'slate', { hard: 1.15, drop: B.COBBLE });
BLOCKS[B.COBBLE] = def('Cobble', 'cobble', { hard: 0.7 });
BLOCKS[B.RAIL] = def('Rail', 'rail');
BLOCKS[B.HEDGE] = def('Hedge', 'hedge');

export const ORES = [B.COAL, B.IRON, B.GOLD, B.EMERALD, B.DIAMOND];
export const BASE_PRICE = { [B.COAL]: 4, [B.IRON]: 11, [B.GOLD]: 32, [B.EMERALD]: 85, [B.DIAMOND]: 210 };
export const PLACEABLE = [B.DIRT, B.COBBLE, B.SAND, B.LOG, B.PLANKS, B.TORCH, B.TNT, B.GLASS,
  B.GOLDBLOCK, B.NEONPINK, B.NEONCYAN, B.NEONGOLD];

export const SOLID = new Uint8Array(256), OPAQUE = new Uint8Array(256), LIGHT = new Uint8Array(256);
BLOCKS.forEach((b, i) => { SOLID[i] = +b.solid; OPAQUE[i] = +b.opaque; LIGHT[i] = b.light; });
