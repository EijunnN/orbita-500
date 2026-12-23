// Física arcade del kart. Pura, determinista, sin asignaciones por tick. La usan cliente (kart propio) y sala (bots).
import { CHARS, KARTS, type Input, type Loadout } from './types'
import { Track, type Frame, EDGE_WALL, SURF_ICE } from './track'
import type { Atajo } from './atajo'
import { type Golpe, golpe, type Ruina } from './ruina'

export const DT = 1 / 60
export const GRAV = 24
export const BASE_SPEED = 41
export const HOP = 3.7
/** velocidad de giro en el aire (rad/s): una vuelta cada 0,55 s. trickId = tipo | nº de vuelta << 4. Tipos: 1..8 cada 45° desde adelante en sentido horario (1 adelante, 3 derecha, 5 atrás, 7 izquierda; pares, diagonales); 9, direcciones mezcladas */
export const FLIP_W = 11.4
export const DRIFT_T = [0.85, 1.75, 2.9]            // s de carga por nivel
const DRIFT_BOOST = [0.65, 1.15, 1.9]
export const RAD = 1.05

/** Eventos locales (sonido, partículas, HUD) */
export const EV = { HOP: 1, LAND: 2, TRICK: 3, TRICK_LAND: 4, BOOST: 5, PAD: 6, CHARGE: 7, WALL: 8, FALL: 9, RESPAWN: 10, NUT: 11, BOX: 12, DRIFT_START: 13, DRIFT_END: 14, JUMP: 15, BUMP: 16, HIT: 17, LAP: 18, HAZARD: 19, ATAJO: 20 } as const
export const BK = { DRIFT1: 1, DRIFT2: 2, DRIFT3: 3, TRICK: 4, PAD: 5, DRAFT: 6, NITRO: 7, START: 8, COMET: 9 } as const

export interface Kart {
  slot: number; load: Loadout
  // posición y movimiento
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  dx: number; dy: number; dz: number          // rumbo unitario
  ux: number; uy: number; uz: number          // arriba suavizado
  s: number; lat: number; h: number
  prog: number                                // distancia total recorrida (vueltas*L + s)
  ground: boolean; air: number; airPeak: number
  steer: number
  drift: number                               // -1/0/1
  driftT: number; driftLv: number; driftYaw: number
  boostT: number; boostPow: number; boostKind: number
  trick: number; trickT: number; trickId: number   // trick>0: truco hecho en este salto
  spinT: number; spinKind: number             // 1 trompo, 2 voltereta, 3 aplastado
  invT: number; shrinkT: number
  shield: number                              // s restantes
  cometT: number
  nuts: number
  fallT: number; respT: number
  draft: number
  locked: boolean                             // salida / fin
  hopBuf: number; driftHeld: boolean
  flipBuf: number; flipX: number; flipY: number   // truco pulsado un poco antes de poder hacerlo
  qx: number; qy: number; qz: number; qw: number  // orientación acrobática sobre la normal (x izquierda, y arriba, z adelante)
  wx: number; wy: number; wz: number; flA: number // velocidad de giro y ángulo total dado en este salto
  speed: number                               // velocidad hacia delante
  scrape: number                              // rozando muro (0..1), signo en scrapeSide
  scrapeSide: number
  offroad: boolean
  // derivados del piloto
  vmax: number; acc: number; turn: number; mass: number
  padCd: number; wrongT: number
  pullX: number; pullY: number; pullZ: number
  rama: number; rs: number                    // atajo en el que está (-1: la pista) y su posición en él
  atajoT: number
  firmeT: number                              // recién reaparecido: los agujeros lo sostienen
  fuera: boolean                              // salió por un muro roto: los muros ya no lo retienen
}

export function statsOf(l: Loadout) {
  const c = CHARS[l.char] ?? CHARS[0], k = KARTS[l.kart] ?? KARTS[0]
  const v = (n: number) => Math.max(0, Math.min(6, n)) - 3
  return {
    vmax: BASE_SPEED * (1 + 0.012 * v(c.stats.speed + k.mod.speed)),
    acc: 1 + 0.085 * v(c.stats.accel + k.mod.accel),
    turn: 1 + 0.045 * v(c.stats.handling + k.mod.handling),
    mass: 1 + 0.13 * v(c.stats.weight + k.mod.weight),
  }
}

export function makeKart(slot: number, load: Loadout): Kart {
  const st = statsOf(load)
  return {
    slot, load, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dx: 0, dy: 0, dz: 1, ux: 0, uy: 1, uz: 0, s: 0, lat: 0, h: 0, prog: 0,
    ground: true, air: 0, airPeak: 0, steer: 0, drift: 0, driftT: 0, driftLv: 0, driftYaw: 0, boostT: 0, boostPow: 0, boostKind: 0,
    trick: 0, trickT: 0, trickId: 0, spinT: 0, spinKind: 0, invT: 0, shrinkT: 0, shield: 0, cometT: 0, nuts: 0, fallT: 0, respT: 0, draft: 0,
    locked: true, hopBuf: 0, driftHeld: false, flipBuf: 0, flipX: 0, flipY: 0, qx: 0, qy: 0, qz: 0, qw: 1, wx: 0, wy: 0, wz: 0, flA: 0, speed: 0, scrape: 0, scrapeSide: 0, offroad: false,
    vmax: st.vmax, acc: st.acc, turn: st.turn, mass: st.mass, padCd: 0, wrongT: 0, pullX: 0, pullY: 0, pullZ: 0, fuera: false, firmeT: 0, rama: -1, rs: 0, atajoT: 0,
  }
}

const f: Frame = Track.frame()

export function placeKart(k: Kart, tr: Track, s: number, lat: number, h = 0) {
  tr.at(s, f); h += tr.surfH(s, lat)
  k.x = f.px + f.rx * lat + f.ux * h; k.y = f.py + f.ry * lat + f.uy * h; k.z = f.pz + f.rz * lat + f.uz * h
  k.dx = f.fx; k.dy = f.fy; k.dz = f.fz; k.ux = f.ux; k.uy = f.uy; k.uz = f.uz
  k.vx = k.vy = k.vz = 0; k.s = tr.wrap(s); k.lat = lat; k.h = h; k.ground = h < 0.01; k.air = 0; k.rama = -1
}
/** parrilla: 2 filas escalonadas detrás de la línea */
export function gridSlot(tr: Track, i: number) { return { s: tr.length - 7 - i * 5.2, lat: (i % 2 ? 1 : -1) * 3.4 } }

export function addBoost(k: Kart, t: number, pow: number, kind: number, on: Listener) {
  if (t > k.boostT) k.boostT = t
  k.boostPow = Math.max(k.boostT > 0 ? k.boostPow : 0, pow); k.boostKind = kind
  const add = 7 * pow; if (k.speed < k.vmax * 1.2) { k.vx += k.dx * add; k.vy += k.dy * add; k.vz += k.dz * add }
  on(EV.BOOST, k, kind)
}
export function hitKart(k: Kart, kind: number, on: Listener): boolean {
  if (k.invT > 0 || k.cometT > 0 || k.respT > 0 || k.fallT > 0) return false
  const air = !k.ground && k.air > 0.12 && kind !== 3; if (air) kind = 2   // en pleno vuelo: a dar vueltas de campana
  k.spinKind = kind; k.spinT = kind === 2 ? 1.55 : kind === 3 ? 0.5 : 1.15; k.invT = k.spinT + 1.6
  k.drift = 0; k.driftT = 0; k.driftLv = 0; k.boostT = 0
  const m = air ? 0.82 : kind === 2 ? 0.25 : kind === 3 ? 0.7 : 0.35; k.vx *= m; k.vy *= m; k.vz *= m
  if (kind === 2) { const j = air ? 5 : 9.5; k.vx += k.ux * j; k.vy += k.uy * j; k.vz += k.uz * j; k.ground = false; k.trick = 0; k.trickId = 0 }
  if (kind === 3) k.shrinkT = 4.5
  k.nuts = Math.max(0, k.nuts - 3)
  on(EV.HIT, k, kind); return true
}

export type Listener = (ev: number, k: Kart, a: number) => void
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v

export function stepKart(k: Kart, inp: Input, main: Track, on: Listener, dt = DT, ru?: Ruina) {
  // temporizadores
  if (k.invT > 0) k.invT -= dt; if (k.shrinkT > 0) k.shrinkT -= dt; if (k.shield > 0) k.shield -= dt; if (k.padCd > 0) k.padCd -= dt
  if (k.cometT > 0) k.cometT -= dt
  if (k.boostT > 0) { k.boostT -= dt; if (k.boostT <= 0) k.boostPow = 0 }
  if (k.respT > 0) {                                                      // reaparición: baja suave
    k.respT -= dt; main.at(k.s, f); const h = Math.max(0, k.respT - 0.35) * 5
    k.x = f.px + f.rx * k.lat + f.ux * h; k.y = f.py + f.ry * k.lat + f.uy * h; k.z = f.pz + f.rz * k.lat + f.uz * h
    k.vx = k.vy = k.vz = 0; k.speed = 0; k.h = h; k.ground = k.respT <= 0
    k.ux = f.ux; k.uy = f.uy; k.uz = f.uz; k.dx = f.fx; k.dy = f.fy; k.dz = f.fz
    if (k.respT <= 0) { k.vx = f.fx * 14; k.vy = f.fy * 14; k.vz = f.fz * 14; k.invT = 1.5 }
    return
  }
  const spin = k.spinT > 0; if (spin) k.spinT -= dt
  if (k.firmeT > 0) k.firmeT -= dt
  const comet = k.cometT > 0

  // sobre la pista o sobre un atajo: el resto de la física no distingue
  let ra: Atajo | null = k.rama < 0 ? null : main.atajos[k.rama] ?? null, tr: Track = ra ?? main, ns = tr.project(k.x, k.y, k.z, ra ? k.rs : k.s), i = 0, lat = 0, hc = 0
  const situa = () => {
    const ms = ra ? main.wrap(ra.principal(ns)) : ns; k.prog += main.delta(k.s, ms); k.s = ms; if (ra) k.rs = ns
    tr.at(ns, f); i = tr.idx(ns); const x = k.x - f.px, y = k.y - f.py, z = k.z - f.pz; lat = x * f.rx + y * f.ry + z * f.rz; hc = x * f.ux + y * f.uy + z * f.uz
  }
  situa()
  if (k.atajoT > 0) k.atajoT -= dt
  if (ra) {                                                                 // vuelta a la pista: por la junta de salida (o arrepintiéndose en la de entrada)
    const j = ra.junta(ns); if (j >= 0) {
      const ms = main.project(k.x, k.y, k.z, k.s), sd = ra.lado(j), q = main.idx(ms); main.at(ms, f2); const l = ((k.x - f2.px) * f2.rx + (k.y - f2.py) * f2.ry + (k.z - f2.pz) * f2.rz) * sd - (sd < 0 ? main.limL(q) : main.limR(q)), h = (k.x - f2.px) * f2.ux + (k.y - f2.py) * f2.uy + (k.z - f2.pz) * f2.uz
      if (Math.abs(h) < 5) {
        if (l < 2.9 && k.atajoT <= 0 && !hueco(ru, f2, sd * ((sd < 0 ? main.limL(q) : main.limR(q)) + 1.1), 0.95)) { k.atajoT = 0.45; on(EV.ATAJO, k, ra.i * 2 + j) }
        if (l < (j ? -1.7 : -2.5)) { ra = null; tr = main; k.rama = -1; k.firmeT = Math.max(k.firmeT, 0.5); ns = ms; situa() }
      }
    }
  } else if (main.atajos.length && hc < 16 && hc > -1 && k.fallT <= 0) for (const a of main.atajos) {      // entrada: contra el muro, en la junta
    let j = 0, rs = a.desde(ns, 0); if (rs < 0) { j = 1; rs = a.desde(ns, 1) } if (rs < 0 || j && hc >= 3.2) continue
    const sd = a.lado(j), lim = sd < 0 ? main.limL(i) : main.limR(i), falta = lim - 0.97 - lat * sd, lanzado = k.boostT > 0 || comet || k.speed > ROMPE, gira = (inp.steer || 0) * sd
    if (falta > 0) {                                                         // imán: lanzado y pegado al muro, sin volantear hacia fuera (seguir una curva suave no cuenta), el atajo tira del kart
      if (!j && falta < IMAN && (lanzado ? gira > -0.5 && (k.vx * f.rx + k.vy * f.ry + k.vz * f.rz) * sd > -4 : !k.ground && gira > 0.1) && !k.locked && k.spinT <= 0) { const m = Math.min(falta + 0.01, 7.5 * dt) * sd; k.x += f.rx * m; k.y += f.ry * m; k.z += f.rz * m; lat += m }
      if (lat * sd < lim - 0.97) continue
    }
    const abierto = !j && !k.ground && hc > 1.7 /* volando pasa por encima del muro */ || (hueco(ru, f, sd * (lim + 1.1), 0.95) || hueco(ru, f, sd * (lim + 1.1), 0.5))
    if (!abierto) { if (j || !lanzado) continue; on(EV.ATAJO, k, a.i * 2); addBoost(k, 1.15, 1.1, BK.PAD, on) }
    ra = a; tr = a; k.rama = a.i; k.fuera = false; k.firmeT = Math.max(k.firmeT, 0.7); k.atajoT = 0.6; ns = a.project(k.x, k.y, k.z, rs); k.drift = 0; k.driftLv = 0; k.driftT = 0; situa(); break
  }
  const solid = tr.solid[i] === 1, surf = tr.surf[i]
  const limL = tr.limL(i) - 0.95, limR = tr.limR(i) - 0.95
  let openL = !solid || tr.EL[i] !== EDGE_WALL, openR = !solid || tr.ER[i] !== EDGE_WALL, hoyo = false
  const roto = !!ru && ru.cerca(k.x, k.y, k.z, 3.5)                       // hay destrozos al lado
  if (roto && solid) {
    const pt = (la: number, h: number) => ru!.hueco(f.px + f.rx * la + f.ux * h, f.py + f.ry * la + f.uy * h, f.pz + f.rz * la + f.uz * h)
    hoyo = pt(lat, tr.surfH(ns, lat) - 0.06)
    if (k.firmeT > 0 && k.fallT <= 0) hoyo = false
    if (hc < 2.6 && lat < -limL && !openL && pt(-limL - 1.15, 0.5)) openL = k.fuera = true
    if (hc < 2.6 && lat > limR && !openR && pt(limR + 1.15, 0.5)) openR = k.fuera = true
  }
  if (k.fuera) { if (lat > -limL && lat < limR) k.fuera = false; else openL = openR = true }
  k.scrape *= 0.8

  // muros
  if (lat < -limL && !openL || lat > limR && !openR) {
    const right = lat > 0, lim = right ? limR : -limL, over = lat - lim, sg = right ? 1 : -1
    k.x -= f.rx * over; k.y -= f.ry * over; k.z -= f.rz * over; lat = lim
    const vn = k.vx * f.rx + k.vy * f.ry + k.vz * f.rz
    if (vn * sg > 0) {
      const b = vn * (Math.abs(vn) > 6 ? 1.35 : 1.02); k.vx -= f.rx * b; k.vy -= f.ry * b; k.vz -= f.rz * b
      const loss = clamp(Math.abs(vn) * 0.02, 0, 0.34); k.vx *= 1 - loss; k.vy *= 1 - loss; k.vz *= 1 - loss
      // el rumbo se endereza con el muro
      const dn = k.dx * f.rx + k.dy * f.ry + k.dz * f.rz
      if (dn * sg > 0) { const q = dn * (Math.abs(vn) > 6 ? 1.15 : 0.5); k.dx -= f.rx * q; k.dy -= f.ry * q; k.dz -= f.rz * q; norm(k) }
      if (Math.abs(vn) > 5) { on(EV.WALL, k, Math.abs(vn)); if (Math.abs(vn) > 11 && k.drift) endDrift(k, on, false) }
      k.scrape = 1; k.scrapeSide = sg
    }
  } else if (!solid) {                                                     // en un hueco: pasillo blando que se cierra hacia la recepción, para entrar siempre entre sus muros
    let g = tr.gaps[0], d = 1e9; for (const q of tr.gaps) { const e = tr.delta(ns, q.s1); if (e > -2 && e < d) { d = e; g = q } }
    const j = tr.idx(g.s1 + 1.5), free = d > 1e8 ? 5 : 5 * clamp((d - 5) / 32, 0, 1), right = lat > 0, lim = (right ? tr.limR(j) : tr.limL(j)) - 1.1 + free, over = Math.abs(lat) - lim
    if (over > 0) {
      const sg = right ? 1 : -1, m = Math.min(over, 11 * dt), vn = k.vx * f.rx + k.vy * f.ry + k.vz * f.rz
      k.x -= f.rx * m * sg; k.y -= f.ry * m * sg; k.z -= f.rz * m * sg; lat -= m * sg
      if (vn * sg > 0) { const b = vn * (1 - Math.exp(-dt * 14)); k.vx -= f.rx * b; k.vy -= f.ry * b; k.vz -= f.rz * b }
    }
    if (tr.def.free && k.fallT <= 0) { const vf = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz, b = Math.max(0, 36 - vf) * 2.6 * dt; k.vx += f.fx * b; k.vy += f.fy * b; k.vz += f.fz * b }   // y su corriente empuja hacia delante
    if (tr.def.free && hc < -1.5 && k.fallT <= 0) {                                                 // cinta libre: el vacío tira hacia el eje, el que va lento flota hasta la otra orilla
      const vu = k.vx * f.ux + k.vy * f.uy + k.vz * f.uz, b = ((-1.5 - hc) * 9 - Math.min(0, vu) * 3) * dt; k.vx += f.ux * b; k.vy += f.uy * b; k.vz += f.uz * b
    }
    if (d > 0 && d < 30 && hc < 0.5 && hc > -7 && k.fallT <= 0) {                                  // va corto por poco: un soplo lo sube hasta el canto, y así no lo atraviesa
      const vf = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz, vu = k.vx * f.ux + k.vy * f.uy + k.vz * f.uz, need = Math.min(15, (0.5 - hc) * Math.max(vf, 8) / Math.max(d, 1.5))
      if (vu < need) { const b = (need - vu) * (1 - Math.exp(-dt * 11)); k.vx += f.ux * b; k.vy += f.uy * b; k.vz += f.uz * b }
    }
  }
  if (solid && !k.ground && k.air > 0.12 && hc < -1.15 && hc > -9) for (const g of tr.gaps) {     // corto: choca con el frente de la plataforma, no la atraviesa
    const d = tr.delta(g.s1, ns); if (d < -0.5 || d > 4) continue
    const vf = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz, b = d + 0.9; k.x -= f.fx * b; k.y -= f.fy * b; k.z -= f.fz * b
    if (vf > 0) { on(EV.WALL, k, vf); const m = vf * 1.22; k.vx -= f.fx * m; k.vy -= f.fy * m; k.vz -= f.fz * m }
    if (ra) k.rs = ra.wrap(g.s1 - 0.9); else k.s = tr.wrap(g.s1 - 0.9); k.prog -= b; return
  }
  // costados y trasera de las rampas sueltas: son pared si se llega por debajo de su altura
  if (solid) for (const r of tr.ramps) {
    const d = tr.delta(r.s0, ns); if (d < 0 || d > r.len + 1) continue
    const t = Math.min(1, d / r.len), top = r.h * t * t * (1.6 - 0.6 * t); if (top < 0.4 || hc > top - 0.32) continue
    const dl = lat - r.lat, pen = r.hw + 0.85 - Math.abs(dl); if (pen <= 0) continue
    const vf = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz
    if (d > r.len - 0.6 && pen > 0.5) { if (vf < 0) { const b = r.len + 1 - d, m = vf * 1.3; k.x += f.fx * b; k.y += f.fy * b; k.z += f.fz * b; k.vx -= f.fx * m; k.vy -= f.fy * m; k.vz -= f.fz * m; if (vf < -5) on(EV.WALL, k, -vf) } continue }
    if (pen > 1.5) continue
    const sg = dl > 0 ? -1 : 1, vn = k.vx * f.rx + k.vy * f.ry + k.vz * f.rz                  // sg: hacia la rampa
    k.x -= f.rx * pen * sg; k.y -= f.ry * pen * sg; k.z -= f.rz * pen * sg; lat -= pen * sg
    if (vn * sg > 0) {
      const b = vn * (Math.abs(vn) > 6 ? 1.35 : 1.02); k.vx -= f.rx * b; k.vy -= f.ry * b; k.vz -= f.rz * b
      const dn = k.dx * f.rx + k.dy * f.ry + k.dz * f.rz; if (dn * sg > 0) { const q = dn * 0.6; k.dx -= f.rx * q; k.dy -= f.ry * q; k.dz -= f.rz * q; norm(k) }
      if (Math.abs(vn) > 5) on(EV.WALL, k, Math.abs(vn)); k.scrape = 1; k.scrapeSide = sg
    }
  }
  k.lat = lat

  const inside = lat > -limL - 1.4 && lat < limR + 1.4
  const rh = solid && inside ? tr.surfH(ns, lat) : 0
  const h = hc - rh
  k.h = h
  let grounded = false
  const vn0 = k.vx * f.ux + k.vy * f.uy + k.vz * f.uz
  if (solid && inside && !hoyo && !(roto && k.fallT > 0)) {
    if (roto && !k.ground && h < -1.2 && h > -3.5 && k.air > 0.15) {        // no llegó al otro lado del agujero: da contra el canto y cae
      const vf = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz, b = vf * 1.25; k.vx -= f.fx * b; k.vy -= f.fy * b; k.vz -= f.fz * b; k.fallT = 0.0001; on(EV.WALL, k, 7); on(EV.FALL, k, 0)
    } else if (h <= 0.02 && h > -3.5) grounded = true
    else if (k.ground && h > 0 && h < 0.42 && k.hopBuf <= 0) grounded = true  // pegado en cambios de rasante
  }
  // normal con pendiente de rampa
  let nx = f.ux, ny = f.uy, nz = f.uz
  if (rh > 0.001 || (grounded && tr.surfH(ns + 0.6, lat) > 0.001)) {
    let g = (tr.surfH(ns + 0.4, lat) - rh) / 0.4; if (g < -0.3) g = (rh - tr.surfH(ns - 0.4, lat)) / 0.4   // el labio lanza, no frena
    const gg = clamp(g, -0.2, 0.75)
    nx -= f.fx * gg; ny -= f.fy * gg; nz -= f.fz * gg; const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l
  }

  // dirección
  const steerIn = k.locked || spin ? 0 : inp.steer
  k.steer += clamp(steerIn - k.steer, -dt * 7.5, dt * 7.5)
  if (k.hopBuf > 0) k.hopBuf -= dt
  const press = inp.drift && !k.driftHeld; k.driftHeld = inp.drift

  if (grounded) {
    if (!k.ground) {                                                      // aterrizaje
      const vn = vn0
      if (k.air > 0.12) {
        on(EV.LAND, k, clamp(-vn / 14, 0, 1.4))
        // cuenta cada vuelta entera (se perdonan 50°); caer muy torcido resta un nivel
        if (k.trick > 0) { const c = Math.floor((k.flA + 0.9) / 6.2832), up = 1 - 2 * (k.qx * k.qx + k.qz * k.qz), lv = Math.min(3, Math.max(k.flA > 3.1 ? 1 : 0, up < 0.2 ? c - 1 : c)); if (lv) addBoost(k, [0, 0.7, 1.05, 1.45][lv], [0, 0.8, 0.95, 1.1][lv], BK.TRICK, on); if (lv) on(EV.TRICK_LAND, k, lv) }
      }
      const tricked = k.trick > 0; k.trick = 0; k.trickId = 0; k.trickT = 0; k.flA = 0; k.flipBuf = 0; k.airPeak = 0
      if (!tricked && inp.drift && Math.abs(k.steer) > 0.2 && k.speed > 14 && !spin && !k.locked) startDrift(k, Math.sign(k.steer), on)
    }
    k.ground = true; k.air = 0; settle(k, dt, true)
    // posar sobre la superficie
    { const b = roto && h < -0.12 ? h * 0.34 : h; k.x -= f.ux * b; k.y -= f.uy * b; k.z -= f.uz * b }
    const vn = k.vx * nx + k.vy * ny + k.vz * nz; k.vx -= nx * vn; k.vy -= ny * vn; k.vz -= nz * vn
    const e = 1 - Math.exp(-dt * 16); k.ux += (nx - k.ux) * e; k.uy += (ny - k.uy) * e; k.uz += (nz - k.uz) * e; normU(k)
    // rumbo en el plano
    let dn = k.dx * nx + k.dy * ny + k.dz * nz; k.dx -= nx * dn; k.dy -= ny * dn; k.dz -= nz * dn; norm(k)

    k.offroad = Math.abs(lat) > f.w * 0.5 + 0.3
    let vf = k.vx * k.dx + k.vy * k.dy + k.vz * k.dz

    if (press && !spin && !k.locked && !k.drift && k.speed > 6) {           // salto corto
      k.vx += nx * HOP; k.vy += ny * HOP; k.vz += nz * HOP; k.ground = false; k.hopBuf = 0.1; k.x += nx * 0.05; k.y += ny * 0.05; k.z += nz * 0.05
      on(EV.HOP, k, 0)
    }
    if (k.drift && (!inp.drift || vf < 11 || spin)) endDrift(k, on, !spin && vf >= 11)

    // giro
    const spd = Math.abs(vf), lowT = clamp(spd / 9, 0, 1), hiT = 1 - 0.42 * clamp((spd - 18) / 34, 0, 1)
    let yaw: number
    if (k.drift) {
      const into = k.steer * k.drift
      yaw = k.drift * (0.92 + 0.72 * into) * k.turn * (surf === SURF_ICE ? 0.94 : 1)
      if (!k.offroad) {
        const lv0 = k.driftLv; k.driftT += dt * (0.72 + 0.45 * Math.max(0, into))
        k.driftLv = k.driftT > DRIFT_T[2] ? 3 : k.driftT > DRIFT_T[1] ? 2 : k.driftT > DRIFT_T[0] ? 1 : 0
        if (k.driftLv > lv0) on(EV.CHARGE, k, k.driftLv)
      }
      k.driftYaw += (k.drift * (0.42 + 0.2 * into) - k.driftYaw) * (1 - Math.exp(-dt * 7))
    } else {
      yaw = k.steer * 1.62 * hiT * lowT * k.turn * Math.sign(vf || 1)
      k.driftYaw += (0 - k.driftYaw) * (1 - Math.exp(-dt * 8))
    }
    if (!k.locked) rotateDir(k, nx, ny, nz, -yaw * dt)     // steer + = derecha; giro alrededor de la normal
    // empuje
    const max = k.vmax * (1 + 0.008 * k.nuts) * (k.offroad && !comet && k.boostT <= 0 ? 0.62 : 1) * (k.shrinkT > 0 ? 0.78 : 1) * (1 + 0.1 * k.draft) * (comet ? 1.5 : 1)
    const target = k.boostT > 0 ? max * (1 + 0.32 * k.boostPow) : max
    vf = k.vx * k.dx + k.vy * k.dy + k.vz * k.dz
    let gas = k.locked || spin ? 0 : inp.gas
    if (k.boostT > 0 || comet) gas = Math.max(gas, 0.9)
    const brake = k.locked || spin ? 0 : inp.brake
    let a = 0
    if (vf > target) a = -(vf - target) * (k.offroad ? 3.4 : 1.35) - 1.5
    else if (gas > 0) { const r = clamp(vf / target, 0, 1); a = gas * (k.boostT > 0 ? 62 : 25 * k.acc * (1.08 - r * r * r)) }
    else a = -clamp(vf, -5, 5) * 1.7
    if (brake > 0) { if (vf > 1) a = -36 * brake; else if (vf > -11) a = -15 * brake }
    if (k.locked) a = -vf * 3
    if (spin) a = -vf * 1.1
    vf += a * dt
    // agarre: el vector velocidad persigue al rumbo
    let sx = k.vx - k.dx * (k.vx * k.dx + k.vy * k.dy + k.vz * k.dz), sy = k.vy - k.dy * (k.vx * k.dx + k.vy * k.dy + k.vz * k.dz), sz = k.vz - k.dz * (k.vx * k.dx + k.vy * k.dy + k.vz * k.dz)
    const grip = spin ? 2 : k.drift ? (surf === SURF_ICE ? 3 : 4.6) : surf === SURF_ICE ? 5 : 10
    const slip = Math.hypot(sx, sy, sz), g = Math.exp(-grip * dt); sx *= g; sy *= g; sz *= g
    if (!spin && vf > 5) vf += slip * (1 - g) * 0.45                          // parte del deslizamiento vuelve como avance
    k.vx = k.dx * vf + sx; k.vy = k.dy * vf + sy; k.vz = k.dz * vf + sz
    k.speed = vf
    // plataformas de turbo
    if (k.padCd <= 0) for (const b of tr.boosts) { const d = tr.delta(b.s, ns); if (d > 0 && d < b.len && Math.abs(lat - b.lat) < b.hw + 0.4) { k.padCd = 0.6; addBoost(k, 1.0, 1.05, BK.PAD, on); on(EV.PAD, k, 0); break } }
  } else {
    if (k.ground) {
      on(EV.JUMP, k, 0)
      if (!solid || rh > 0 || h > 0.4) {                                   // salida de rampa: ayuda para llegar al otro lado
        if (solid && k.speed > 20 && vn0 > 3) { const p = Math.min(4.2, k.speed * 0.085); k.vx += f.ux * p; k.vy += f.uy * p; k.vz += f.uz * p }   // rampa suelta: vuelo generoso
        let gap = 0; for (const q of tr.gaps) { const d = tr.delta(ns, q.s0); if (d > -14 && d < 4) gap = 1 }
        if (gap) { const vf = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz, min = Math.max(k.vmax, BASE_SPEED * 0.93) * 1.02; if (vf > 10 && vf < min) { const add = (min - vf) * 0.85; k.vx += f.fx * add; k.vy += f.fy * add; k.vz += f.fz * add } }
      }
    }
    k.ground = false; k.air += dt; if (h > k.airPeak && solid) k.airPeak = h
    const G = GRAV * tr.grav[i]
    k.vx -= f.ux * G * dt; k.vy -= f.uy * G * dt; k.vz -= f.uz * G * dt
    if (press) { k.flipBuf = 0.24; k.flipX = inp.flipX; k.flipY = inp.flipY }
    const flip = !spin && !k.locked && !k.drift && k.fallT <= 0 && k.air > 0.05 && (inp.drift || k.flipBuf > 0) && (k.trick > 0 || !solid || h > 1.3 || vn0 > HOP + 1.2)
    // control aéreo
    if (!k.locked && !spin) {
      const cs = flip && inp.flipX ? 0.3 : 1                                // volteando de lado, la dirección apenas desvía el vuelo
      rotateDir(k, k.ux, k.uy, k.uz, -k.steer * 0.62 * cs * dt)
      const vl = k.steer * 9 * cs * dt; k.vx += f.rx * vl; k.vy += f.ry * vl; k.vz += f.rz * vl
      const fw = k.vx * f.fx + k.vy * f.fy + k.vz * f.fz
      if (!solid && fw < Math.max(k.vmax, BASE_SPEED * 0.93) * 0.96 && fw > 8) { const p = 9 * dt; k.vx += f.fx * p; k.vy += f.fy * p; k.vz += f.fz * p }
    }
    // acrobacias a lo NASCAR Rumble: con el botón mantenido el kart gira libre hacia donde se apunte y suma vueltas; al soltarlo termina la vuelta y se endereza
    if (k.flipBuf > 0) k.flipBuf -= dt
    if (flip) {
      let r = inp.flipX, f = inp.flipY; if (!r && !f && k.flipBuf > 0) { r = k.flipX; f = k.flipY }
      if (!r && !f) { const w = Math.hypot(k.wx, k.wz); if (w > 2) { r = k.wz / w; f = k.wx / w } else f = 1 }        // sin apuntar: sigue como iba
      const l = FLIP_W / Math.hypot(r, f), e = 1 - Math.exp(-dt * 13); k.wx += (f * l - k.wx) * e; k.wy -= k.wy * e; k.wz += (r * l - k.wz) * e
      const n = Math.floor(k.flA / 6.2832 + 0.002) + 1, last = k.trickId >> 4, id = (Math.round(Math.atan2(r, f) / (Math.PI / 4)) + 8) % 8 + 1
      if (!k.trick || n > last) { const mix = last > 0 && (k.trickId & 15) !== id; k.trick = Math.min(3, n); k.trickId = (mix ? 9 : id) | Math.min(15, n) << 4; k.trickT = 0; on(EV.TRICK, k, n) }
      turn(k, dt); k.flA += Math.hypot(k.wx, k.wy, k.wz) * dt; k.flipBuf = 0
    } else if (k.qw < 0.99999 || k.wx || k.wz) {
      settle(k, dt, false); if (k.trick) { k.flA += Math.hypot(k.wx, k.wy, k.wz) * dt; if (k.qw === 1) k.flA = Math.round(k.flA / 6.2832) * 6.2832 }
    }
    if (k.trick) k.trickT += dt
    if (k.drift && k.air > 0.35) endDrift(k, on, false)
    // orientación: se alinea con el circuito y el cabeceo sigue a la velocidad
    const e = 1 - Math.exp(-dt * 3.2); k.ux += (f.ux - k.ux) * e; k.uy += (f.uy - k.uy) * e; k.uz += (f.uz - k.uz) * e; normU(k)
    const dn = k.dx * k.ux + k.dy * k.uy + k.dz * k.uz; k.dx -= k.ux * dn; k.dy -= k.uy * dn; k.dz -= k.uz * dn; norm(k)
    k.driftYaw *= Math.exp(-dt * 3)
    k.speed = k.vx * k.dx + k.vy * k.dy + k.vz * k.dz
    // caída
    if (hc < -9 || (hc < -2.5 && solid && !inside) || (hc < -2.6 && hoyo)) { if (k.fallT <= 0) { k.fallT = 0.0001; on(EV.FALL, k, 0) } }
    if (k.fallT > 0) { k.fallT += dt; if (k.fallT > 0.95 || hc < -60) respawn(k, main, on, ru) }
  }
  // singularidad
  if (k.pullX || k.pullY || k.pullZ) { k.vx += k.pullX * dt; k.vy += k.pullY * dt; k.vz += k.pullZ * dt; k.pullX = k.pullY = k.pullZ = 0 }
  k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt
  // contramano
  const along = k.dx * f.fx + k.dy * f.fy + k.dz * f.fz; k.wrongT = along < -0.35 && k.speed > 4 ? k.wrongT + dt : 0
  // tuercas del circuito: las recoge quien llama (depende de su estado local)
}

/** velocidad a la que un kart revienta el muro de un atajo sin necesidad de turbo */
export const ROMPE = 47
/** a esta distancia del muro (m) el atajo empieza a tirar del kart lanzado */
const IMAN = 4.4
const f2: Frame = Track.frame(), hueco = (ru: Ruina | undefined, f: Frame, la: number, h: number) => !!ru && ru.hueco(f.px + f.rx * la + f.ux * h, f.py + f.ry * la + f.uy * h, f.pz + f.rz * la + f.uz * h)
export function respawn(k: Kart, tr: Track, on: Listener, ru?: Ruina) {
  k.rama = -1
  // retrocede a suelo firme fuera de rampas y huecos
  let s = k.s; for (let n = 0; n < 400; n++) { const i = tr.idx(s), j = tr.idx(s + 10); if (tr.solid[i] && tr.solid[j] && (tr.def.free || Math.abs(tr.U[i * 3 + 1]) > 0.55) && !nearGap(tr, s)) { if (!ru?.zonas.length) break; const l = clamp(k.lat, -3, 3), c = [l, 0, -4.5, 4.5].find(q => firme(tr, ru, s, q)); if (c !== undefined) { k.lat = c; break } } s -= 2 }
  const d = tr.delta(k.s, s); k.prog += d; k.s = tr.wrap(s); k.lat = clamp(k.lat, -3, 3)
  k.fallT = 0; k.respT = 1.15; k.fuera = false; k.firmeT = 2.4; k.boostT = 0; k.drift = 0; k.driftT = 0; k.driftLv = 0; k.spinT = 0; k.trick = 0; k.trickId = 0; k.flA = 0; k.qx = k.qy = k.qz = k.wx = k.wy = k.wz = 0; k.qw = 1; k.nuts = Math.max(0, k.nuts - 2)
  on(EV.RESPAWN, k, 0)
}
/** ¿hay calzada entera aquí y en los metros siguientes? */
function firme(tr: Track, ru: Ruina, s: number, lat: number) { for (let d = -1; d < 13; d += 2) { tr.at(s + d, f); const h = tr.surfH(s + d, lat) - 0.06; if (ru.hueco(f.px + f.rx * lat + f.ux * h, f.py + f.ry * lat + f.uy * h, f.pz + f.rz * lat + f.uz * h)) return false } return true }
/** destrozo que hace un kart por sí mismo: reventar un muro de un golpe fuerte o agrietar el suelo al caer de muy alto */
export function golpeDe(ev: number, k: Kart, a: number, t: number): Golpe | null {
  if (ev === EV.WALL && a > 8 && k.h < 2.2) { const rx = k.dy * k.uz - k.dz * k.uy, ry = k.dz * k.ux - k.dx * k.uz, rz = k.dx * k.uy - k.dy * k.ux, d = 1.25 * (k.scrapeSide || 1); return golpe(k.x + rx * d + k.ux * 0.45, k.y + ry * d + k.uy * 0.45, k.z + rz * d + k.uz * 0.45, 1.8 + Math.min(0.8, (a - 8) * 0.07), a / 18, t, { k: 3 }) }
  if (ev === EV.LAND && a > 0.95 && k.air > 1) return golpe(k.x, k.y, k.z, 3.1, 0.55, t, { m: 0.9, k: 2 })
  return null
}
function nearGap(tr: Track, s: number) { for (const g of tr.gaps) { const d = tr.delta(s, g.s0); if (d > -2 && d < 46) return true; const e = tr.delta(g.s0, s); if (e >= 0 && e < g.s1 - g.s0 + 2) return true } return false }

/** gira la orientación acrobática con la velocidad angular actual (ejes del circuito, no del kart: adelante siempre es adelante) */
function turn(k: Kart, dt: number) {
  const w = Math.hypot(k.wx, k.wy, k.wz); if (w < 1e-4) return
  const a = w * dt / 2, s = Math.sin(a) / w, x = k.wx * s, y = k.wy * s, z = k.wz * s, c = Math.cos(a), { qx, qy, qz, qw } = k
  const X = c * qx + x * qw + y * qz - z * qy, Y = c * qy - x * qz + y * qw + z * qx, Z = c * qz + x * qy - y * qx + z * qw, W = c * qw - x * qx - y * qy - z * qz, l = (W < 0 ? -1 : 1) / Math.hypot(X, Y, Z, W)
  k.qx = X * l; k.qy = Y * l; k.qz = Z * l; k.qw = W * l
}
/** termina la vuelta con la inercia que lleva (o por el camino corto) hasta quedar derecho */
function settle(k: Kart, dt: number, short: boolean) {
  const s = Math.hypot(k.qx, k.qy, k.qz), th = 2 * Math.atan2(s, k.qw), v = Math.hypot(k.wx, k.wy, k.wz)
  const first = !short && k.trick > 0 && k.flA < 3.1                      // un toque corto también da la vuelta entera
  if (th < 0.05 && !first && (short || v < 3)) { if (s || v) { k.qx = k.qy = k.qz = k.wx = k.wy = k.wz = 0; k.qw = 1 } return }
  const ax = s > 1e-4 ? k.qx / s : 0, ay = s > 1e-4 ? k.qy / s : 0, az = s > 1e-4 ? k.qz / s : 0, long = !short && (first || th > 0.6) && ax * k.wx + ay * k.wy + az * k.wz > 0
  const rem = long ? 6.2832 - th : -th, sp = Math.sign(rem) * Math.min(short ? 20 : FLIP_W, Math.abs(rem) * (short ? 16 : 12)), e = 1 - Math.exp(-dt * (short ? 30 : 16))
  k.wx += (ax * sp - k.wx) * e; k.wy += (ay * sp - k.wy) * e; k.wz += (az * sp - k.wz) * e; turn(k, dt)
}

function startDrift(k: Kart, d: number, on: Listener) { k.drift = d; k.driftT = 0; k.driftLv = 0; on(EV.DRIFT_START, k, d) }
function endDrift(k: Kart, on: Listener, give: boolean) {
  const lv = k.driftLv; k.drift = 0; k.driftT = 0; k.driftLv = 0
  // el rumbo hereda parte del ángulo visual, así la salida apunta a donde miraba el kart
  on(EV.DRIFT_END, k, lv); if (give && lv > 0) addBoost(k, DRIFT_BOOST[lv - 1], [0.75, 0.95, 1.15][lv - 1], lv, on)
}
function norm(k: Kart) { const l = 1 / (Math.hypot(k.dx, k.dy, k.dz) || 1); k.dx *= l; k.dy *= l; k.dz *= l }
function normU(k: Kart) { const l = 1 / (Math.hypot(k.ux, k.uy, k.uz) || 1); k.ux *= l; k.uy *= l; k.uz *= l }
function rotateDir(k: Kart, nx: number, ny: number, nz: number, a: number) {
  const c = Math.cos(a), s = Math.sin(a), cx = ny * k.dz - nz * k.dy, cy = nz * k.dx - nx * k.dz, cz = nx * k.dy - ny * k.dx
  k.dx = k.dx * c + cx * s; k.dy = k.dy * c + cy * s; k.dz = k.dz * c + cz * s; norm(k)
}

/** Choque entre karts: mueve solo a `k` (cada autoridad mueve lo suyo). */
export function collide(k: Kart, x: number, y: number, z: number, vx: number, vy: number, vz: number, mass: number, on: Listener): boolean {
  const dx = k.x - x, dy = k.y - y, dz = k.z - z, d2 = dx * dx + dy * dy + dz * dz, R = RAD * 2
  if (d2 > R * R || d2 < 1e-6 || k.respT > 0) return false
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, sh = mass / (mass + k.mass), pen = R - d
  const up = nx * k.ux + ny * k.uy + nz * k.uz
  let tx = nx - k.ux * up * 0.9, ty = ny - k.uy * up * 0.9, tz = nz - k.uz * up * 0.9
  k.x += tx * pen * sh; k.y += ty * pen * sh; k.z += tz * pen * sh
  const rv = (k.vx - vx) * nx + (k.vy - vy) * ny + (k.vz - vz) * nz
  if (rv < 0) { const j = -rv * 1.25 * sh + 1.6 * sh; k.vx += tx * j; k.vy += ty * j; k.vz += tz * j; if (rv < -1.5) { on(EV.BUMP, k, -rv); return true } }
  return false
}
