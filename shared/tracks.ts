import { Track, type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_METAL, SURF_ICE, SURF_GLASS } from './track'

// 0 · Superóvalo Saturno: tri-óvalo con peraltes, gran salto sobre la cascada, calzada sobre el lago y bosque.
const saturno: TrackDef = {
  id: 'saturno', defW: 17, start: { x: 0, y: 0, z: 0, heading: 90 },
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

// 1 · Cometa Glacial (provisional: se afina con su entorno)
const glacial: TrackDef = {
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
// 2 · Fragua de Ío
const fragua: TrackDef = {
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
// 3 · Neón Kuiper
const kuiper: TrackDef = {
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
export const TRACK_DEFS: TrackDef[] = [saturno, glacial, fragua, kuiper]
const cache: (Track | null)[] = [null, null, null, null]
export function getTrack(i: number): Track { return cache[i] ??= new Track(TRACK_DEFS[i]) }
