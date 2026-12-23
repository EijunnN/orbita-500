import { type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_GLASS } from '../track'
export const kuiper: TrackDef = {
  id: 'kuiper', defW: 16, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 100, w: 18, sl: 1, sr: 1, zone: 'meta', f: [{ t: 'nuts', at: 0.5, n: 6, lat: 3 }] },
    { len: 90, turn: 90, bank: 20, zone: 'avenida', f: [{ t: 'items', at: 0.6, n: 5 }] },
    { len: 130, roll: 360, w: 16, sl: 0, sr: 0, zone: 'sacacorchos', surf: SURF_GLASS, f: [{ t: 'boost', at: 0.02, w: 8 }, { t: 'nuts', at: 0.3, n: 8 }] },
    { len: 80, turn: 60, bank: 16, dy: -6, zone: 'avenida', f: [{ t: 'items', at: 0.6, n: 5 }] },
    { len: 90, turn: -70, bank: 18, dy: -6, zone: 'tunel', f: [{ t: 'nuts', at: 0.5, n: 5, lat: -3 }] },
    { len: 50, flex: true, dy: 9, g: 0.42, w: 15, zone: 'rampa', f: [{ t: 'boost', at: 0.2, w: 8, len: 12 }] },
    { len: 100, gap: true, dy: -10, g: -0.4, el: O, er: O, grav: 0.72, zone: 'vacio' },
    { len: 60, dy: -10, w: 18, zone: 'azotea', f: [{ t: 'nuts', at: 0.5, n: 5 }] },
    { len: 150, turn: 150, bank: 28, w: 18, dy: 6, zone: 'espiral', f: [{ t: 'items', at: 0.4, n: 5 }, { t: 'boost', at: 0.7, lat: -4, w: 5 }] },
    { len: 90, turn: -80, bank: 18, dy: 5, w: 15, zone: 'mercado', f: [{ t: 'ramp', at: 0.6, w: 6 }] },
    { len: 100, turn: 100, bank: 22, dy: 6, zone: 'mercado', f: [{ t: 'nuts', at: 0.4, n: 6, lat: 4 }] },
    { len: 60, flex: true, el: O, er: O, sl: 0, sr: 0, w: 14, surf: SURF_GLASS, zone: 'cristal', f: [{ t: 'nuts', at: 0.2, n: 6, spread: 3 }] },
    { len: 130, turn: 110, bank: 24, dy: 6, w: 17, zone: 'final', el: X, er: X, f: [{ t: 'boost', at: 0.6, lat: 4, w: 5 }] },
    { len: 60, flex: true, w: 18, sl: 1, sr: 1, zone: 'meta' },
  ],
}
