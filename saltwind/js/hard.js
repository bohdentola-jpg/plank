// Package hard points shared by the body bake, the cabins and the wheels.  Metres; x forward (0 = mid wheelbase-ish), y up (0 = ground), z right.
// xf/xr axle x, tz wheel centre z, rf/rr tyre radius, wf/wr tyre width, L [nose, tail], H overall height,
// cowl [x,y] base of the windscreen at the centre line, header [x,y] top of the windscreen, back [[x,y],[x,y]] top and base of the rear screen, belt window sill height,
// hw half width of the cabin interior at the sill, rw half width of the roof interior, hip [x,y,z] driver hip, floor y, rows of seats
export const HARD = {
  strale: { xf: 1.33, xr: -1.30, tz: .80, rf: .345, rr: .36, wf: .255, wr: .315, L: [2.26, -2.16], H: 1.16, cowl: [1.00, .80], header: [.16, 1.115], back: [[-.62, 1.10], [-1.45, .90]], belt: .80, hw: .70, rw: .50, hip: [-.34, .27, .36], floor: .16, rows: 1 },
  marauder: { xf: 1.42, xr: -1.38, tz: .80, rf: .355, rr: .365, wf: .275, wr: .305, L: [2.36, -2.42], H: 1.38, cowl: [.80, 1.00], header: [.06, 1.335], back: [[-1.02, 1.30], [-1.78, 1.04]], belt: .96, hw: .74, rw: .56, hip: [-.40, .44, .38], floor: .24, rows: 2 },
  kite: { xf: 1.28, xr: -1.27, tz: .775, rf: .33, rr: .33, wf: .235, wr: .235, L: [2.06, -1.98], H: 1.45, cowl: [.88, 1.00], header: [.18, 1.40], back: [[-1.62, 1.37], [-1.86, 1.03]], belt: .97, hw: .72, rw: .57, hip: [-.16, .50, .36], floor: .25, rows: 2 },
  ridge: { xf: 1.42, xr: -1.38, tz: .81, rf: .42, rr: .42, wf: .27, wr: .27, L: [2.16, -2.28], H: 1.86, cowl: [.82, 1.20], header: [.40, 1.78], back: [[-2.12, 1.74], [-2.20, 1.22]], belt: 1.16, hw: .80, rw: .69, hip: [-.12, .80, .38], floor: .52, rows: 2 },
  cento: { xf: 1.22, xr: -1.20, tz: .70, rf: .33, rr: .33, wf: .205, wr: .215, L: [2.14, -2.10], H: 1.235, cowl: [.62, .86], header: [.02, 1.19], back: [[-.72, 1.18], [-1.42, .95]], belt: .85, hw: .62, rw: .45, hip: [-.46, .34, .31], floor: .20, rows: 1 },
};
