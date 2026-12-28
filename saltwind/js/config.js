// Quality presets and the car catalogue.
export const QUALITY = {
  low: { scale: .75, msaa: 2, ao: false, shadow: 1024, clouds: [1024, 256], cloudTiles: 16, trees: 60, grass: .3, cube: 64, traffic: 4 },
  medium: { scale: .85, msaa: 2, ao: true, shadow: 1536, clouds: [2048, 512], cloudTiles: 32, trees: 85, grass: .7, cube: 96, traffic: 6 },
  high: { scale: 1, msaa: 4, ao: true, shadow: 2048, clouds: [3072, 640], cloudTiles: 48, trees: 120, grass: 1, cube: 128, traffic: 8 },
  ultra: { scale: 1.25, msaa: 4, ao: true, shadow: 4096, clouds: [4096, 1024], cloudTiles: 80, trees: 170, grass: 1.6, cube: 256, traffic: 10 },
};
// power kW, torque curve peak Nm, mass kg, drive split to the rear, grip multiplier, drag, gear ratios
export const CARS = {
  strale: { make: 'Tessaro', name: 'Strale V10', year: 2026, cls: 'S', price: 185000, mass: 1390, nm: 620, kw: 478, red: 8800, idle: 1100, rear: .72, grip: 1.42, cda: .66, df: 1.3, gears: [3.13, 2.19, 1.63, 1.29, 1.03, .84, .70], fd: 3.9, cg: .43, bias: .42, cyl: 10, rim: 0, paint: '#c8300f', wing: 1, stiff: 1.25 },
  marauder: { make: 'Corvane', name: 'Marauder 427', year: 2024, cls: 'A', price: 72000, mass: 1720, nm: 735, kw: 392, red: 6700, idle: 750, rear: 1, grip: 1.16, cda: .80, df: .5, gears: [2.97, 2.07, 1.43, 1.0, .80, .64], fd: 3.55, cg: .50, bias: .54, cyl: 8, rim: 1, paint: '#143d8f', wing: 2, stiff: .95 },
  kite: { make: 'Aurel', name: 'Kite RS', year: 2025, cls: 'A', price: 48000, mass: 1290, nm: 475, kw: 268, red: 7200, idle: 900, rear: .5, grip: 1.24, cda: .74, df: .6, gears: [3.42, 2.2, 1.56, 1.18, .94, .76], fd: 4.1, cg: .48, bias: .58, cyl: 4, turbo: 1, rim: 2, paint: '#e8e4da', wing: 3, stiff: 1.05, dirt: 1.25 },
  ridge: { make: 'Nordhavn', name: 'Ridge 90', year: 2023, cls: 'B', price: 56000, mass: 2180, nm: 700, kw: 300, red: 6000, idle: 700, rear: .5, grip: 1.02, cda: 1.15, df: 0, gears: [4.2, 2.6, 1.75, 1.3, 1.0, .78], fd: 3.7, cg: .68, bias: .52, cyl: 6, turbo: 1, rim: 3, paint: '#6d7a5c', wing: 0, stiff: .7, dirt: 1.5 },
  cento: { make: 'Miravel', name: 'Cento GT', year: 1964, cls: 'B', price: 120000, mass: 1080, nm: 330, kw: 210, red: 7600, idle: 950, rear: 1, grip: 1.04, cda: .60, df: .1, gears: [2.8, 1.95, 1.42, 1.12, .92], fd: 4.1, cg: .46, bias: .50, cyl: 12, rim: 4, paint: '#7c1420', wing: 0, stiff: .75 },
  // --- the wider market: everyday, classic, tuner, supercar, off-road and endurance machinery
  pip: { make: 'Aurel', name: 'Pip 1.1', year: 1997, cls: 'D', price: 4500, mass: 830, nm: 96, kw: 52, red: 6400, idle: 850, rear: 0, grip: .92, cda: .62, df: 0, gears: [3.55, 1.95, 1.28, .95, .77], fd: 4.1, cg: .50, bias: .61, cyl: 4, paint: '#2f7f8c', stiff: .75, dirt: 1.05 },
  mule: { make: 'Nordhavn', name: 'Mule 2.0', year: 1988, cls: 'D', price: 7500, mass: 1240, nm: 172, kw: 76, red: 5400, idle: 800, rear: 1, grip: .90, cda: .92, df: 0, gears: [3.9, 2.2, 1.42, 1, .84], fd: 4.1, cg: .60, bias: .56, cyl: 4, paint: '#c9b37a', stiff: .8, dirt: 1.3 },
  brik: { make: 'Halden', name: 'Brik Turbo', year: 1989, cls: 'D', price: 11500, mass: 1390, nm: 290, kw: 121, red: 6200, idle: 800, rear: 1, grip: .98, cda: .78, df: 0, gears: [3.7, 2.15, 1.38, 1, .8], fd: 3.73, cg: .54, bias: .54, cyl: 4, turbo: 1, paint: '#7c1420', stiff: .85 },
  lido: { make: 'Miravel', name: 'Lido 1600', year: 1971, cls: 'C', price: 19000, mass: 910, nm: 158, kw: 92, red: 7000, idle: 900, rear: 1, grip: 1.0, cda: .60, df: 0, gears: [3.3, 2.0, 1.4, 1.08, .88], fd: 4.1, cg: .46, bias: .53, cyl: 4, paint: '#e0a90c', stiff: .85, dirt: 1.05 },
  kurier: { make: 'Halden', name: 'Kurier Sport', year: 2021, cls: 'C', price: 28000, mass: 1880, nm: 480, kw: 172, red: 5000, idle: 750, rear: .35, grip: 1.02, cda: 1.12, df: 0, gears: [4.1, 2.35, 1.55, 1.12, .87, .7], fd: 3.6, cg: .66, bias: .57, cyl: 4, turbo: 1, paint: '#d9541e', stiff: .95 },
  tora: { make: 'Ishida', name: 'Tora S', year: 1994, cls: 'C', price: 34000, mass: 1230, nm: 330, kw: 168, red: 7500, idle: 900, rear: 1, grip: 1.08, cda: .64, df: .25, gears: [3.32, 1.9, 1.31, 1, .76], fd: 4.08, cg: .46, bias: .53, cyl: 4, turbo: 1, paint: '#5b2a86', stiff: 1.05 },
  sabre: { make: 'Corvane', name: 'Sabre 440', year: 1970, cls: 'B', price: 64000, mass: 1690, nm: 650, kw: 295, red: 6000, idle: 700, rear: 1, grip: 1.02, cda: .84, df: 0, gears: [2.66, 1.78, 1.3, 1], fd: 3.54, cg: .52, bias: .55, cyl: 8, paint: '#1d5c3a', stiff: .8 },
  kestrel: { make: 'Aurel', name: 'Kestrel Evo', year: 1986, cls: 'A', price: 98000, mass: 1090, nm: 490, kw: 330, red: 8000, idle: 1100, rear: .6, grip: 1.18, cda: .82, df: .7, gears: [3.5, 2.33, 1.68, 1.28, 1.0], fd: 4.1, cg: .48, bias: .51, cyl: 5, turbo: 1, paint: '#e8e4da', stiff: 1, dirt: 1.42 },
  merid: { make: 'Halden', name: 'Meridian GT', year: 2024, cls: 'A', price: 115000, mass: 1890, nm: 850, kw: 430, red: 7000, idle: 700, rear: .65, grip: 1.23, cda: .72, df: .4, gears: [4.7, 3.1, 2.1, 1.65, 1.28, 1.0, .82, .67], fd: 3.2, cg: .50, bias: .54, cyl: 8, turbo: 1, paint: '#6e7479', stiff: 1.05 },
  kaze: { make: 'Ishida', name: 'Kaze R', year: 2014, cls: 'A', price: 138000, mass: 1660, nm: 630, kw: 405, red: 7200, idle: 850, rear: .58, grip: 1.27, cda: .66, df: .75, gears: [4.05, 2.3, 1.6, 1.25, 1.0, .8], fd: 3.7, cg: .47, bias: .54, cyl: 6, turbo: 1, paint: '#0d0f12', stiff: 1.15 },
  cuneo: { make: 'Tessaro', name: 'Cuneo 12', year: 1986, cls: 'S', price: 240000, mass: 1420, nm: 580, kw: 425, red: 7800, idle: 950, rear: 1, grip: 1.38, cda: .72, df: 0.9, gears: [2.75, 1.9, 1.42, 1.13, .9], fd: 3.9, cg: .43, bias: .42, cyl: 12, paint: '#e8e4da', stiff: 1.05 },
  arc: { make: 'Ohmen', name: 'Arc E', year: 2026, cls: 'S', price: 175000, mass: 1980, nm: 1150, kw: 640, red: 18000, idle: 400, rear: .62, grip: 1.44, cda: .54, df: .5, gears: [1], fd: 9.4, cg: .40, bias: .49, cyl: 0, paint: '#0f7f86', stiff: 1.15 },
  dunefang: { make: 'Nordhavn', name: 'Dunefang T1', year: 2025, cls: 'S', price: 260000, mass: 2050, nm: 1000, kw: 610, red: 7200, idle: 850, rear: .62, grip: 1.16, cda: 1.25, df: .1, gears: [3.0, 1.95, 1.42, 1.08, .86, .7], fd: 4.4, cg: .72, bias: .50, cyl: 8, paint: '#d9541e', stiff: .72, dirt: 1.72 },
  talon: { make: 'Corvane', name: 'Talon GTR', year: 2025, cls: 'X', price: 420000, mass: 1260, nm: 700, kw: 500, red: 8200, idle: 1200, rear: 1, grip: 1.6, cda: .86, df: 2.6, gears: [2.9, 2.1, 1.65, 1.35, 1.13, .96], fd: 3.75, cg: .40, bias: .47, cyl: 8, paint: '#1d5c3a', stiff: 1.5 },
  zenit: { make: 'Tessaro', name: 'Zenit', year: 2027, cls: 'X', price: 950000, mass: 1480, nm: 1250, kw: 860, red: 9200, idle: 1100, rear: .68, grip: 1.58, cda: .64, df: 1.9, gears: [3.2, 2.3, 1.75, 1.38, 1.12, .92, .76], fd: 3.35, cg: .40, bias: .42, cyl: 12, turbo: 1, paint: '#0e7c7b', stiff: 1.4 },
  proto: { make: 'Miravel', name: 'Prototipo 9', year: 2026, cls: 'X', price: 1400000, mass: 1000, nm: 780, kw: 545, red: 8800, idle: 1300, rear: .85, grip: 1.72, cda: .74, df: 3.6, gears: [2.85, 2.12, 1.68, 1.38, 1.16, .99, .86], fd: 3.45, cg: .34, bias: .46, cyl: 6, turbo: 1, paint: '#0d0f12', stiff: 1.7 },
};
export const PAINTS = ['#c8300f', '#e8e4da', '#0d0f12', '#143d8f', '#7c1420', '#e0a90c', '#1d5c3a', '#6e7479', '#0f7f86', '#d9541e', '#5b2a86', '#6d7a5c'];
export const CLASSES = ['D', 'C', 'B', 'A', 'S', 'X'];
/** workshop parts: three stages each; cost is a share of the car's price */
export const PARTS = {
  eng: { name: 'Engine', icon: 'bolt', cost: [.08, .15, .26], note: ['Intake, exhaust and map', 'Cams, cooling, bigger injectors', 'Fully rebuilt, everything forged'], ev: ['Inverter software', 'Cooled motor windings', 'High-voltage race pack'] },
  tyr: { name: 'Tyres', icon: 'drift', cost: [.05, .10, .18], note: ['Sticky road tyres', 'Semi-slicks', 'Competition compound'] },
  wgt: { name: 'Weight', icon: 'fame', cost: [.06, .12, .20], note: ['Spare seats out', 'Light panels, thin glass', 'Stripped to the shell'] },
  aer: { name: 'Aero', icon: 'route', cost: [.05, .10, .16], note: ['Lip and undertray', 'Splitter and wing angle', 'Wind-tunnel package'] },
};
const POW = [1, 1.09, 1.18, 1.30], GRIP = [1, 1.04, 1.08, 1.13], MASS = [1, .965, .93, .88], AERO = [0, .25, .55, .95];
export const partCost = (id, k, n) => Math.max(250, Math.round(CARS[id].price * PARTS[k].cost[n - 1] / 50) * 50);
/** the car's figures with its workshop parts fitted */
export function tune(id, up) {
  const c = CARS[id]; if (!up || !(up.eng || up.tyr || up.wgt || up.aer)) return c; const e = up.eng || 0, a = up.aer || 0;
  return { ...c, kw: c.kw * POW[e], nm: Math.round(c.nm * POW[e]), grip: c.grip * GRIP[up.tyr || 0], mass: Math.round(c.mass * MASS[up.wgt || 0]), df: c.df + AERO[a], cda: c.cda * (1 + a * .012) };
}
/** cars that belong together on a grid, by class; rally grids want something happy on gravel */
export const GRID = {
  road: { D: ['pip', 'mule', 'brik'], C: ['lido', 'tora', 'kurier', 'brik'], B: ['sabre', 'cento', 'ridge', 'tora'], A: ['marauder', 'kite', 'merid', 'kaze'], S: ['strale', 'cuneo', 'arc', 'kaze'], X: ['talon', 'zenit', 'proto'] },
  rally: { D: ['mule', 'pip', 'brik'], C: ['kurier', 'lido', 'mule'], B: ['ridge', 'sabre', 'cento'], A: ['kestrel', 'kite'], S: ['dunefang', 'kestrel', 'strale'], X: ['dunefang', 'zenit', 'kestrel'] },
};
export const TRAFFIC = ['pip', 'brik', 'kurier', 'mule', 'kite', 'merid'];

/** what a car can pull at each m/s, best gear, tyres allowing: rivals use this so that a slow car is slow for everybody */
export function pull(c, R = .33) {
  const g = 9.81, cl = (v, a, b) => Math.min(b, Math.max(a, v)), share = c.rear === 0 ? .55 : c.rear < 1 ? 1 : .6, out = new Float32Array(140);
  const tq = (n) => { const x = n / c.red, sh = c.turbo ? cl((x - .12) / .26, .32, 1) * (1 - .22 * cl((x - .75) / .25, 0, 1)) : .66 + .34 * Math.sin(cl(x, .1, 1) * 2.25) - .2 * cl((x - .86) / .14, 0, 1); return Math.min(c.nm * sh, c.kw * 1000 / (n * .10472)); };
  for (let v = 0; v < 140; v++) { let f = 0; for (const k of c.gears) { const n = Math.max(c.idle * 2, v / R * k * c.fd * 9.549); if (n < c.red) f = Math.max(f, tq(n) * k * c.fd / R * .8); } out[v] = (Math.min(f * (c.kw / c.mass < .13 ? .9 : .95), (c.grip * c.mass * g + .6 * c.df * v * v) * share * .93) - .6 * c.cda * v * v) / c.mass - .147; }
  return out;
}
