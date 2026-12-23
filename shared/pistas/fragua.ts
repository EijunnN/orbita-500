import { type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_METAL } from '../track'
export const fragua: TrackDef = {
  id: 'fragua', defW: 16, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 90, w: 17, sl: 1.5, sr: 1.5, surf: SURF_METAL, zone: 'meta', f: [{ t: 'nuts', at: 0.5, n: 5, lat: 3 }] },
    { len: 80, turn: 90, bank: 16, zone: 'nave', surf: SURF_METAL, f: [{ t: 'items', at: 0.6, n: 5 }] },
    { len: 60, flex: true, dy: 10, g: 0.4, w: 14, zone: 'rampa', f: [{ t: 'boost', at: 0.35, w: 7, len: 12 }] },
    { len: 78, gap: true, dy: -6, g: -0.36, el: O, er: O, grav: 0.85, zone: 'crater' },
    { len: 56, dy: -8, w: 17, sl: 2, sr: 2, zone: 'basalto' },
    { len: 100, turn: -110, bank: 20, w: 15, zone: 'basalto', f: [{ t: 'nuts', at: 0.4, n: 6, lat: -3 }, { t: 'items', at: 0.8, n: 5 }] },
    { len: 46, w: 13, sl: 0, sr: 0, el: O, er: O, surf: SURF_METAL, zone: 'pasarela', f: [{ t: 'boost', at: 0.4, lat: -2.5, w: 4 }] },
    { len: 170, turn: 190, bank: 26, dy: 9, w: 17, sl: 1, sr: 1, el: X, er: X, zone: 'crisol', f: [{ t: 'nuts', at: 0.3, n: 7, lat: 5 }, { t: 'boost', at: 0.7, lat: -4, w: 5 }] },
    { len: 40, dy: 4, g: 0.34, w: 15, zone: 'rampa2' },
    { len: 54, gap: true, dy: -8, g: -0.4, el: O, er: O, grav: 0.85, zone: 'salto2' },
    { len: 50, dy: -6, w: 16, zone: 'cinta', f: [{ t: 'items', at: 0.6, n: 5 }] },
    { len: 70, turn: -60, bank: 12, zone: 'cinta', f: [{ t: 'ramp', at: 0.6, w: 6 }] },
    { len: 150, turn: 160, bank: 25, dy: 5, w: 17, zone: 'colada', f: [{ t: 'nuts', at: 0.5, n: 6, lat: 4 }] },
    { len: 60, turn: 90, bank: 16, zone: 'final', surf: SURF_METAL },
    { len: 60, flex: true, zone: 'meta', surf: SURF_METAL, w: 17 },
  ],
}
