import { type TrackDef, EDGE_OPEN as O, SURF_ICE } from '../track'
export const glacial: TrackDef = {
  id: 'glacial', defW: 15, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 90, w: 17, sl: 3, sr: 3, zone: 'meta', f: [{ t: 'nuts', at: 0.5, n: 5, lat: -3 }] },
    { len: 95, turn: 84, bank: 14, dy: -6, w: 15, zone: 'descenso', f: [{ t: 'items', at: 0.5, n: 5 }] },
    { len: 70, turn: -55, bank: 14, dy: -8, surf: SURF_ICE, zone: 'cueva', f: [{ t: 'nuts', at: 0.3, n: 5, lat: 2 }] },
    { len: 90, turn: 70, bank: 18, dy: -4, surf: SURF_ICE, zone: 'cueva', f: [{ t: 'boost', at: 0.7, lat: 3, w: 5 }] },
    { len: 44, dy: 8, g: 0.45, w: 14, sl: 0, sr: 0, zone: 'rampa', f: [{ t: 'boost', at: 0.02, w: 8, len: 12 }] },
    { len: 92, gap: true, dy: -8, g: -0.4, el: O, er: O, grav: 0.75, zone: 'grieta' },
    { len: 60, dy: -9, w: 17, sl: 2, sr: 2, zone: 'nieve', f: [{ t: 'items', at: 0.6, n: 5 }] },
    { len: 120, turn: 128, bank: 24, dy: 3, zone: 'nieve', f: [{ t: 'nuts', at: 0.4, n: 7, lat: 4 }, { t: 'boost', at: 0.75, lat: -4, w: 5 }] },
    { len: 60, flex: true, w: 13, sl: 0, sr: 0, el: O, er: O, surf: SURF_ICE, zone: 'cresta', f: [{ t: 'nuts', at: 0.3, n: 6, spread: 3 }] },
    { len: 90, turn: -88, bank: 16, dy: 6, w: 15, sl: 2, sr: 2, zone: 'cristales', f: [{ t: 'items', at: 0.5, n: 4 }] },
    { len: 80, turn: 96, bank: 18, dy: 6, zone: 'cristales', f: [{ t: 'ramp', at: 0.75, w: 6, h: 1.9 }] },
    { len: 70, flex: true, dy: 6, g: 0.3, w: 14, zone: 'rampa2', f: [{ t: 'boost', at: 0.5, lat: 0, w: 6 }] },
    { len: 50, gap: true, dy: -2, g: -0.3, el: O, er: O, grav: 0.8, zone: 'salto2' },
    { len: 150, turn: 125, bank: 22, dy: 8, w: 17, sl: 2, sr: 2, zone: 'final', f: [{ t: 'nuts', at: 0.5, n: 6, lat: -4 }] },
    { len: 60, flex: true, zone: 'meta', w: 17 },
  ],
}
