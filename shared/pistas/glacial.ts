import { type TrackDef, EDGE_OPEN as O, SURF_ICE, SURF_METAL } from '../track'
export const glacial: TrackDef = {
  id: 'glacial', atajos: [{ s0: 752, l0: 1, s1: 1412, l1: -1, alto: 13, junta: 94, tenso: .8, turbo: [.12, .22, .32, .42, .52, .62, .72, .82] }], defW: 15, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 84, w: 18, sl: 3, sr: 2, zone: 'meta', f: [{ t: 'nuts', at: 0.55, n: 5, lat: -3 }] },
    { len: 103, turn: 83, bank: 21, dy: -4, w: 18, sl: 2, zone: 'descenso', f: [{ t: 'items', at: 0.55, n: 5 }] },
    { len: 103, turn: -51, bank: 22, dy: -5, w: 19, surf: SURF_ICE, zone: 'cueva', f: [{ t: 'nuts', at: 0.3, n: 6, lat: 3 }] },
    { len: 134, turn: 73, bank: 24, dy: -4, w: 19, surf: SURF_ICE, zone: 'cueva' },
    { len: 68, dy: 14, g: 0.46, w: 17, sl: 0, sr: 0, surf: SURF_METAL, zone: 'rampa', f: [{ t: 'boost', at: 0.1, w: 9, len: 12 }] },
    { len: 100, gap: true, dy: -22, g: -0.5, el: O, er: O, grav: 0.74, zone: 'grieta' },
    { len: 74, dy: -15, w: 20, sl: 2, sr: 2, zone: 'nieve', f: [{ t: 'items', at: 0.86, n: 5 }] },
    { len: 149, turn: 141, bank: 26, dy: 4, w: 18, zone: 'nieve', f: [{ t: 'nuts', at: 0.35, n: 7, lat: 4 }, { t: 'boost', at: 0.78, lat: -4, w: 5 }] },
    { len: 90, flex: true, dy: 7, w: 16, sl: 2, sr: 2, zone: 'estacion', f: [{ t: 'ramp', at: 0.4, lat: 0, w: 7, len: 11, h: 2.2 }, { t: 'nuts', at: 0.55, n: 5, lat: 0 }] },
    { len: 89, turn: -75, bank: 23, dy: 7, w: 18, zone: 'cristales', f: [{ t: 'items', at: 0.3, n: 4 }] },
    { len: 86, turn: 75, bank: 22, dy: 7, w: 18, zone: 'cristales', f: [{ t: 'nuts', at: 0.3, n: 6, lat: -3 }] },
    { len: 50, flex: true, dy: 1.5, w: 18, sl: 2, sr: 2, zone: 'cristales' },
    { len: 58, dy: 11, g: 0.4, w: 17, sl: 0, sr: 0, surf: SURF_METAL, zone: 'rampa2', f: [{ t: 'boost', at: 0.12, lat: 0, w: 8, len: 11 }] },
    { len: 80, gap: true, dy: -13, g: -0.42, el: O, er: O, grav: 0.78, zone: 'salto2' },
    { len: 44, dy: -7, w: 20, sl: 2, sr: 1, zone: 'final' },
    { len: 136, turn: 114, bank: 27, dy: 19, w: 19, zone: 'final', f: [{ t: 'items', at: 0.42, n: 5 }, { t: 'nuts', at: 0.62, n: 6, lat: -4 }] },
    { len: 90, flex: true, zone: 'meta', w: 18, sl: 3, sr: 2, f: [{ t: 'ramp', at: 0.3, lat: 4, w: 6.5, len: 11, h: 2.1 }, { t: 'boost', at: 0.78, lat: -4.5, w: 5 }] },
  ],
}
