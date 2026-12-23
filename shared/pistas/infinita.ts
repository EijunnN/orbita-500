import { type Seg, type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_GLASS as V } from '../track'
import { cierre } from './infinita.cierre'
// Cinta Infinita: no hay suelo, ni gente, ni arriba. Una cinta suelta en el espacio que cruza dos universos.
// Universo negro (agujero negro) -> salto por el agujero de gusano -> universo de nácar -> túnel sacacorchos -> salto con media vuelta sobre el agujero negro.
// Tras tocar este borrador hay que volver a cerrar la cinta: bun tools/cerrar.ts
export const borrador: Seg[] = [
  { len: 96, w: 21, sl: 0, sr: 0, surf: V, zone: 'meta', f: [{ t: 'nuts', at: .62, n: 6, lat: 4 }] },
  { len: 100, pitch: -72, w: 20, surf: V, zone: 'borde', f: [{ t: 'items', at: .3, n: 5 }] },
  { len: 84, w: 20, surf: V, zone: 'caida', f: [{ t: 'boost', at: .2, lat: 0, w: 7 }, { t: 'nuts', at: .4, n: 7, spread: 5 }] },
  { len: 104, pitch: 72, w: 20, surf: V, zone: 'fondo' },
  { len: 84, roll: 180, w: 19, surf: V, zone: 'vuelco', f: [{ t: 'nuts', at: .2, n: 8 }] },
  { len: 176, turn: 130, bank: 26, w: 20, surf: V, zone: 'reverso', f: [{ t: 'items', at: .3, n: 5 }, { t: 'boost', at: .72, lat: -5, w: 5 }] },
  { len: 50, pitch: 22, w: 18, surf: V, zone: 'rampa', f: [{ t: 'boost', at: .35, w: 12, len: 12 }] },
  { len: 138, pitch: -52, gap: true, el: O, er: O, grav: .8, surf: V, zone: 'gusano' },
  { len: 80, pitch: 22, w: 21, el: X, er: X, surf: V, zone: 'nacar' },
  { len: 150, turn: -115, bank: 28, w: 20, surf: V, zone: 'nacar', f: [{ t: 'items', at: .45, n: 5 }, { t: 'nuts', at: .7, n: 6, lat: 4 }] },
  { len: 26, w: 19, surf: V, zone: 'nacar', f: [{ t: 'boost', at: .2, w: 8 }] },
  { len: 118, pitch: 180, turn: 12, w: 19, surf: V, zone: 'rizo', f: [{ t: 'nuts', at: .3, n: 9 }] },
  { len: 118, pitch: 180, turn: -12, w: 19, surf: V, zone: 'rizo' },
  { len: 60, w: 20, surf: V, zone: 'puente', f: [{ t: 'ramp', at: .3, w: 7, lat: -3.5, len: 10, h: 2 }, { t: 'nuts', at: .75, n: 5, lat: 4 }] },
  { len: 230, turn: 300, bank: 30, roll: -40, w: 20, surf: V, zone: 'helice', f: [{ t: 'items', at: .22, n: 5 }, { t: 'nuts', at: .45, n: 6, lat: -4 }, { t: 'boost', at: .66, lat: -5, w: 5 }] },
  { len: 60, w: 19, surf: V, zone: 'puente2', f: [{ t: 'hazard', at: .5, kind: 'fragmento', amp: 5, period: 4.6, r: 1.6 }] },
  { len: 140, roll: 360, w: 18, surf: V, zone: 'tunel', f: [{ t: 'nuts', at: .15, n: 9 }, { t: 'nuts', at: .6, n: 7, spread: 3 }] },
  { len: 120, turn: -80, bank: 26, w: 20, surf: V, zone: 'orilla', f: [{ t: 'items', at: .4, n: 5 }] },
  { len: 52, pitch: 24, w: 18, surf: V, zone: 'rampa2', f: [{ t: 'boost', at: .35, w: 12, len: 12 }] },
  { len: 130, pitch: -57, roll: 180, gap: true, el: O, er: O, grav: .66, surf: V, zone: 'abismo' },
  { len: 72, pitch: 24, w: 21, el: X, er: X, surf: V, zone: 'regreso' },
  { len: 170, turn: 120, bank: 26, w: 21, surf: V, zone: 'regreso', f: [{ t: 'ramp', at: .3, lat: 4.5, w: 6.5, len: 11, h: 2.1 }, { t: 'items', at: .62, n: 6 }, { t: 'boost', at: .8, lat: -5, w: 5 }] },
  { len: 50, w: 21, surf: V, zone: 'meta' },
]
export const infinita: TrackDef = {
  id: 'infinita', atajos: [{ s0: 464, l0: 1, s1: 1100, l1: -1, junta: 94, tenso: 1.2, turbo: [.2, .33, .46, .6, .76], abierto: [.4, .6] }, { s0: 1616, l0: -1, s1: 2384, l1: -1, junta: 94, tenso: .8, turbo: [.12, .22, .32, .42, .52, .62, .72, .82] }], free: true, defW: 20, start: { x: 0, y: 0, z: 0, heading: 0 },
  segs: borrador.map((s, i) => { const c = cierre[i]; return c ? { ...s, len: c[0], turn: c[1], pitch: c[2], roll: c[3] } : s }),
}
