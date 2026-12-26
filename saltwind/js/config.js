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
};
export const PAINTS = ['#c8300f', '#e8e4da', '#0d0f12', '#143d8f', '#7c1420', '#e0a90c', '#1d5c3a', '#6e7479', '#0f7f86', '#d9541e', '#5b2a86', '#6d7a5c'];
