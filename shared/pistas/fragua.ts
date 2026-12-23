import { type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_METAL } from '../track'
export const fragua: TrackDef = {
  id: 'fragua', atajos: [{ s0: 94, l0: 1, s1: 754, l1: -1, alto: 14, turbo: [.18, .36, .5, .76], rampa: [.58] }], defW: 17, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 104, w: 18, sl: 2.5, sr: 1.5, zone: 'meta', f: [{ t: 'nuts', at: 0.42, n: 6, lat: 4 }] },
    { len: 118, turn: 95, bank: 24, w: 18, sl: 2, sr: 1, dy: 1, zone: 'horno', f: [{ t: 'items', at: 0.3, n: 5 }, { t: 'boost', at: 0.72, lat: -4.5, w: 5 }] },
    { len: 84, flex: true, dy: 2, w: 17, sl: 1, sr: 1, zone: 'prensas', f: [{ t: 'hazard', at: 0.36, kind: 'vagoneta', amp: 5.2, period: 4.6, r: 1.5 }, { t: 'ramp', at: 0.7, w: 7, len: 10, h: 2.1, lat: 3.4 }] },
    { len: 70, turn: -35, bank: 13, w: 16, zone: 'prensas', f: [{ t: 'nuts', at: 0.35, n: 6, lat: 3 }] },
    { len: 140, turn: 120, bank: 26, dy: 2, w: 18, sl: 2, zone: 'engranajes', f: [{ t: 'items', at: 0.3, n: 5 }, { t: 'nuts', at: 0.55, n: 6, lat: -4 }] },
    { len: 52, dy: 10, g: 0.44, w: 15, sl: 0, sr: 0, surf: SURF_METAL, zone: 'rampa', f: [{ t: 'boost', at: 0.02, w: 9, len: 13 }] },
    { len: 92, gap: true, dy: -10, g: -0.4, el: O, er: O, grav: 0.7, zone: 'crater' },
    { len: 72, dy: -10, w: 19, sl: 2, sr: 2, zone: 'basalto', f: [{ t: 'nuts', at: 0.6, n: 5 }] },
    { len: 104, turn: -88, bank: 21, w: 17, sl: 1.5, sr: 2.5, zone: 'basalto', f: [{ t: 'items', at: 0.55, n: 5 }] },
    { len: 250, turn: 232, bank: 29, dy: 6, w: 19, sl: 1, sr: 1, el: X, er: X, zone: 'crisol', f: [{ t: 'nuts', at: 0.2, n: 8, lat: 5 }, { t: 'boost', at: 0.4, lat: -5.5, w: 5 }, { t: 'items', at: 0.6, n: 5 }, { t: 'boost', at: 0.8, lat: 5, w: 5 }] },
    { len: 88, turn: -62, bank: 17, w: 17, dy: -1, zone: 'cinta', f: [{ t: 'nuts', at: 0.3, n: 5, lat: 3 }] },
    { len: 46, dy: 8.5, g: 0.4, w: 15, sl: 0, sr: 0, surf: SURF_METAL, zone: 'rampa2', f: [{ t: 'boost', at: 0.05, w: 6, len: 11 }] },
    { len: 74, gap: true, dy: -8, g: -0.4, el: O, er: O, grav: 0.8, zone: 'colada' },
    { len: 66, dy: -9.5, w: 18, sl: 2, sr: 2, zone: 'azufre', f: [{ t: 'nuts', at: 0.55, n: 5 }] },
    { len: 128, turn: 98, bank: 23, w: 18, sl: 3, zone: 'azufre', f: [{ t: 'items', at: 0.45, n: 5 }, { t: 'boost', at: 0.75, lat: -4.5, w: 5 }] },
    { len: 120, flex: true, w: 18, sl: 2.5, sr: 1.5, zone: 'meta', f: [{ t: 'ramp', at: 0.2, lat: -4.4, w: 6.5, len: 11, h: 2.2 }, { t: 'hazard', at: 0.52, kind: 'vagoneta', amp: 5.4, period: 5.4, phase: 0.3, r: 1.5 }, { t: 'nuts', at: 0.34, n: 5, lat: 4 }] },
  ],
}
