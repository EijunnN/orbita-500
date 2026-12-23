import { type TrackDef, EDGE_OPEN as O, SURF_METAL } from '../track'
export const saturno: TrackDef = {
  id: 'saturno', atajos: [{ s0: 272, l0: -1, s1: 896, l1: 1, alto: 7, junta: 94, tenso: 1.2, turbo: [.2, .33, .46, .6, .76] }], defW: 17, start: { x: 0, y: 0, z: 0, heading: 90 },
  segs: [
    { len: 60, w: 18, sl: 5, sr: 1.5, bank: 5, turn: 7, zone: "meta", f: [{ t: "nuts", at: 0.5, n: 5, lat: 3 }] },
    { len: 50, bank: 7, turn: 7, zone: "meta" },
    { len: 206, turn: 166, bank: 27, dy: 7, w: 19, sl: 3, zone: "curva1", f: [{ t: "items", at: 0.26, n: 5 }, { t: "boost", at: 0.6, lat: -5.5, w: 5 }, { t: "nuts", at: 0.7, n: 6, lat: 4.5 }] },
    { len: 34, w: 17, sl: 1, sr: 1, zone: "puente" },
    { len: 42, dy: 7.5, g: 0.42, w: 15, sl: 0, sr: 0, zone: "rampa", f: [{ t: "boost", at: 0.02, lat: 0, w: 9, len: 12 }], surf: SURF_METAL },
    { len: 88, gap: true, dy: -9, g: -0.36, el: O, er: O, zone: "cascada", grav: 0.82 },
    { len: 50, dy: -8, w: 18, sl: 2, sr: 2, zone: "aterrizaje", f: [{ t: "nuts", at: 0.6, n: 5 }] },
    { len: 84, turn: 96, bank: 17, w: 16, sl: 4, sr: 3, zone: "bosque", f: [{ t: "items", at: 0.62, n: 4 }] },
    { len: 56, flex: true, w: 13, sl: 0, sr: 0, dy: -1.5, zone: "lago", f: [{ t: "ramp", at: 0.52, lat: 0, w: 7, len: 10, h: 2.1 }, { t: "boost", at: 0.1, lat: 3, w: 4 }] },
    { len: 124, turn: -176, bank: 18, w: 15, sl: 1, sr: 1, zone: "lago", f: [{ t: "nuts", at: 0.35, n: 7, lat: 3.5 }, { t: "boost", at: 0.86, lat: 3, w: 4.5 }] },
    { len: 48, dy: 3, flex: true, sl: 3, sr: 3, zone: "bosque2", f: [{ t: "items", at: 0.6, n: 5 }] },
    { len: 88, turn: 104, bank: 17, dy: 4, zone: "bosque2", f: [{ t: "nuts", at: 0.3, n: 6, lat: -3 }] },
    { len: 40, dy: 5, g: 0.3, w: 15, sl: 1, sr: 1, zone: "rampa2", f: [{ t: "boost", at: 0.1, lat: -3, w: 5 }], surf: SURF_METAL },
    { len: 48, gap: true, dy: -3.5, g: -0.3, el: O, er: O, zone: "salto2", grav: 0.85 },
    { len: 178, turn: 156, bank: 29, dy: -4.5, w: 19, sl: 3, sr: 1, zone: "curva3", f: [{ t: "items", at: 0.4, n: 5 }, { t: "boost", at: 0.62, lat: 5, w: 5 }, { t: "nuts", at: 0.74, n: 6, lat: -5 }] },
    { len: 100, w: 18, flex: true, sl: 5, sr: 1.5, bank: 5, zone: "meta", f: [{ t: "ramp", at: 0.34, lat: 4.2, w: 6.5, len: 11, h: 2.2 }, { t: "items", at: 0.62, n: 6 }, { t: "boost", at: 0.82, lat: -4.5, w: 5 }, { t: "nuts", at: 0.4, n: 5, lat: -4 }] },
  ],
}
