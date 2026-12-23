import { type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_GLASS, SURF_METAL } from '../track'
// Neón Kuiper: gran avenida, túnel de vidrio, salto entre rascacielos, azotea, espiral a la Torre 500, mercado, sacacorchos y salto del anillo
export const kuiper: TrackDef = {
  id: 'kuiper', atajos: [{ s0: 444, l0: 1, s1: 1510, l1: -1, alto: 16, junta: 94, tenso: .8, turbo: [.12, .22, .32, .42, .52, .62, .72, .82] }], defW: 17, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 100, w: 19, sl: 1, sr: 1, zone: 'meta', f: [{ t: 'nuts', at: 0.5, n: 6, lat: 3.5 }] },
    { len: 175, turn: 90, bank: 23, w: 19, zone: 'avenida', f: [{ t: 'items', at: 0.62, n: 5 }] },
    { len: 160, flex: true, zone: 'avenida', f: [{ t: 'boost', at: 0.2, lat: 4, w: 5 }, { t: 'nuts', at: 0.2, n: 7, lat: -4 }] },
    { len: 118, turn: 50, bank: 18, dy: -4, w: 18, sl: 1, sr: 1, zone: 'cruce', f: [{ t: 'nuts', at: 0.4, n: 6, lat: -4 }] },
    { len: 124, turn: -50, bank: 16, dy: -4, zone: 'tunel', f: [{ t: 'items', at: 0.5, n: 5 }] },
    { len: 54, dy: 9, g: 0.42, w: 17, sl: 0, sr: 0, zone: 'rampa', surf: SURF_METAL, f: [{ t: 'boost', at: 0.45, w: 13, len: 12 }] },
    { len: 102, gap: true, dy: -11.5, g: -0.4, el: O, er: O, grav: 0.74, zone: 'vacio' },
    { len: 200, dy: -13, w: 19, sl: 2, sr: 2, zone: 'azotea', f: [{ t: 'ramp', at: 0.7, w: 7, lat: 3.5, len: 10, h: 2 }, { t: 'boost', at: 0.46, lat: 0, w: 8 }, { t: 'nuts', at: 0.55, n: 8, lat: -3 }] },
    { len: 296, turn: 180, bank: 27, w: 20, sl: 1, sr: 1, dy: 7, zone: 'espiral', f: [{ t: 'items', at: 0.24, n: 5 }, { t: 'boost', at: 0.4, lat: -5, w: 5 }, { t: 'nuts', at: 0.52, n: 6, lat: 4.5 }, { t: 'boost', at: 0.74, lat: -5, w: 5 }] },
    { len: 134, turn: -70, bank: 15, dy: 3, w: 18, zone: 'mercado', f: [{ t: 'nuts', at: 0.5, n: 6, lat: 4 }] },
    { len: 60, flex: true, zone: 'mercado', f: [{ t: 'ramp', at: 0.4, w: 7, lat: -2.5, len: 10, h: 2 }, { t: 'boost', at: 0.4, lat: 4.5, w: 5 }] },
    { len: 134, turn: 70, bank: 15, dy: 3, zone: 'mercado', f: [{ t: 'hazard', at: 0.45, kind: 'carrito', amp: 5, period: 5.2, r: 1.5 }, { t: 'items', at: 0.8, n: 5 }] },
    { len: 30, sl: 0, sr: 0, zone: 'puerta', f: [{ t: 'boost', at: 0.3, w: 8 }] },
    { len: 176, roll: 360, w: 17, sl: 0, sr: 0, zone: 'sacacorchos', surf: SURF_GLASS, f: [{ t: 'nuts', at: 0.15, n: 9 }, { t: 'boost', at: 0.5, w: 7 }, { t: 'nuts', at: 0.62, n: 8, spread: 3 }] },
    { len: 58, dy: 8, g: 0.36, w: 17, sl: 0, sr: 0, zone: 'rampa2', surf: SURF_METAL, f: [{ t: 'boost', at: 0.4, w: 8, len: 10 }] },
    { len: 90, gap: true, dy: -6, g: -0.36, el: O, er: O, grav: 0.76, zone: 'anillo' },
    { len: 56, dy: -8, w: 20, sl: 1, sr: 1, el: X, er: X, zone: 'final' },
    { len: 140, w: 19, sl: 1, sr: 1, zone: 'final', f: [{ t: 'boost', at: 0.18, lat: -4, w: 6 }, { t: 'nuts', at: 0.3, n: 8, spread: 5 }, { t: 'boost', at: 0.64, lat: 4, w: 6 }] },
    { len: 175, turn: 90, bank: 24, dy: 4, w: 20, zone: 'final', f: [{ t: 'boost', at: 0.62, lat: -5, w: 5 }] },
    { len: 150, flex: true, w: 19, zone: 'meta', f: [{ t: 'boost', at: 0.1, lat: 0, w: 7 }, { t: 'ramp', at: 0.36, lat: 4.5, w: 6.5, len: 11, h: 2.1 }, { t: 'items', at: 0.66, n: 6 }] },
  ],
}
