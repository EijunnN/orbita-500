import { type Seg, type TrackDef, EDGE_OPEN as O, EDGE_WALL as X, SURF_GLASS as V } from '../track'
import { cierre } from './infinita.cierre'
// Cinta Infinita: no hay suelo, ni gente, ni arriba. Una cinta suelta en el espacio que cruza dos universos.
// Universo negro (agujero negro) -> salto por el agujero de gusano -> universo de nácar -> túnel sacacorchos -> salto con media vuelta sobre el agujero negro.
// Tras tocar este borrador hay que volver a cerrar la cinta: bun tools/cerrar.ts
export const borrador: Seg[] = [
  { len: 110, w: 21, sl: 0, sr: 0, surf: V, zone: 'meta', f: [{ t: 'nuts', at: .62, n: 6, lat: 4 }] },
  { len: 92, pitch: -64, w: 20, surf: V, zone: 'borde', f: [{ t: 'items', at: .3, n: 5 }] },
  { len: 112, w: 20, surf: V, zone: 'caida', f: [{ t: 'boost', at: .2, lat: 0, w: 7 }, { t: 'nuts', at: .4, n: 8, spread: 5 }] },
  { len: 112, pitch: 76, w: 20, surf: V, zone: 'fondo' },
  { len: 120, roll: 172, w: 19, surf: V, zone: 'vuelco', f: [{ t: 'nuts', at: .2, n: 9 }, { t: 'boost', at: .6, lat: 3, w: 6 }] },
  { len: 250, turn: 164, bank: 26, w: 20, surf: V, zone: 'reverso', f: [{ t: 'items', at: .3, n: 5 }, { t: 'boost', at: .72, lat: -5, w: 5 }] },
  { len: 50, pitch: 21, w: 18, surf: V, zone: 'rampa', f: [{ t: 'boost', at: .35, w: 12, len: 12 }] },
  { len: 138, pitch: -52, gap: true, el: O, er: O, grav: .8, surf: V, zone: 'gusano' },
  { len: 80, pitch: 22, w: 21, el: X, er: X, surf: V, zone: 'nacar' },
  { len: 170, w: 20, surf: V, zone: 'nacar', f: [{ t: 'boost', at: .12, lat: -4, w: 6 }, { t: 'nuts', at: .25, n: 9, spread: 5 }, { t: 'boost', at: .6, lat: 4, w: 6 }] },
  { len: 250, turn: -166, bank: 28, w: 20, surf: V, zone: 'nacar', f: [{ t: 'items', at: .45, n: 5 }, { t: 'nuts', at: .7, n: 6, lat: 4 }] },
  { len: 44, w: 19, surf: V, zone: 'nacar', f: [{ t: 'boost', at: .2, w: 8 }] },
  { len: 136, pitch: 178, turn: 24, w: 19, surf: V, zone: 'rizo', f: [{ t: 'nuts', at: .3, n: 9 }] },
  { len: 136, pitch: 179, turn: -24, w: 19, surf: V, zone: 'rizo' },
  { len: 120, w: 20, surf: V, zone: 'puente', f: [{ t: 'boost', at: .1, lat: 4, w: 5 }, { t: 'ramp', at: .4, w: 7, lat: -3.5, len: 10, h: 2 }, { t: 'nuts', at: .75, n: 5, lat: 4 }] },
  { len: 440, turn: 296, bank: 28, roll: -44, w: 20, surf: V, zone: 'helice', f: [{ t: 'items', at: .16, n: 5 }, { t: 'nuts', at: .34, n: 6, lat: -4 }, { t: 'boost', at: .48, lat: -5, w: 5 }, { t: 'nuts', at: .66, n: 6, lat: 4 }, { t: 'boost', at: .84, lat: -5, w: 5 }] },
  { len: 90, w: 19, surf: V, zone: 'puente2', f: [{ t: 'hazard', at: .5, kind: 'fragmento', amp: 5, period: 4.6, r: 1.6 }] },
  { len: 172, roll: 342, w: 18, surf: V, zone: 'tunel', f: [{ t: 'nuts', at: .15, n: 9 }, { t: 'boost', at: .4, w: 7 }, { t: 'nuts', at: .6, n: 7, spread: 3 }] },
  { len: 170, turn: -72, bank: 22, w: 20, surf: V, zone: 'orilla', f: [{ t: 'items', at: .4, n: 5 }] },
  { len: 74, pitch: 28, w: 18, surf: V, zone: 'rampa2', f: [{ t: 'boost', at: .35, w: 12, len: 12 }] },
  { len: 130, pitch: -57, roll: 180, gap: true, el: O, er: O, grav: .66, surf: V, zone: 'abismo' },
  { len: 76, pitch: 23, w: 21, el: X, er: X, surf: V, zone: 'regreso' },
  { len: 180, w: 21, surf: V, zone: 'regreso', f: [{ t: 'boost', at: .1, lat: 4, w: 6 }, { t: 'nuts', at: .22, n: 9, spread: 5 }, { t: 'boost', at: .56, lat: -4, w: 6 }] },
  { len: 250, turn: 160, bank: 26, w: 21, surf: V, zone: 'regreso', f: [{ t: 'items', at: .5, n: 6 }, { t: 'boost', at: .8, lat: -5, w: 5 }] },
  { len: 60, w: 21, surf: V, zone: 'meta' },
]
export const infinita: TrackDef = {
  id: 'infinita', atajos: [{ s0: 402, l0: 1, s1: 1202, l1: -1, junta: 94, tenso: .8, turbo: [.12, .22, .32, .42, .52, .62, .72, .82], abierto: [.4, .6] }, { s0: 2194, l0: 1, s1: 3288, l1: -1, junta: 94, tenso: .8, turbo: [.12, .22, .32, .42, .52, .62, .72, .82] }], free: true, defW: 20, start: { x: 0, y: 0, z: 0, heading: 0 },
  segs: borrador.map((s, i) => { const c = cierre[i]; return c ? { ...s, len: c[0], turn: c[1], pitch: c[2], roll: c[3] } : s }),
}
