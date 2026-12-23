import type { Input } from './types'
import { type Kart, ROMPE } from './kart'
import { Track, type Frame } from './track'
import type { Ruina } from './ruina'
const f: Frame = Track.frame()
export interface Brain { skill: number; laneOff: number; laneT: number; itemT: number; driftOn: boolean; phase: number; stuck: number; at: number; va: boolean }
export const newBrain = (skill: number, seed: number): Brain => ({ skill, laneOff: ((seed * 7919) % 100) / 100 * 5 - 2.5, laneT: 1 + seed % 3, itemT: 2, driftOn: false, phase: seed * 1.7, stuck: 0, at: -1, va: false })
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v

/** Conduce un kart hacia la línea de carrera. `avoid`: otros karts (esquiva suave). `rubber`: -1..1 ventaja. */
export function drive(k: Kart, b: Brain, main: Track, inp: Input, others: Kart[], t: number, dt: number, ru?: Ruina) {
  const ra = k.rama < 0 ? null : main.atajos[k.rama] ?? null, tr: Track = ra ?? main, ks = ra ? k.rs : k.s
  b.laneT -= dt; if (b.laneT <= 0) { b.laneT = 1.6 + ((Math.sin(t * 3.1 + b.phase * 9) + 1) * 1.6); b.laneOff = Math.sin(t * 1.3 + b.phase * 5) * 4 * (1.15 - b.skill) + Math.sin(b.phase * 3) * 1.4 }
  const look = clamp(9 + k.speed * 0.42, 10, 30), s = ks + look, i = tr.idx(s)
  let lane = tr.line[i] + b.laneOff
  // plataformas y cajas cercanas atraen a los buenos
  for (const p of tr.boosts) { const d = tr.delta(ks, p.s); if (d > 4 && d < 45) lane += (p.lat - lane) * 0.75 * b.skill }
  for (const p of tr.ramps) { const d = tr.delta(ks, p.s0); if (d > 4 && d < 45) lane += (p.lat - lane) * 0.8 * b.skill }
  for (const h of tr.hazards) { const d = tr.delta(ks, h.s); if (d > 0 && d < 34) { const hl = tr.hazardLat(h, t + d / 40); if (Math.abs(hl - lane) < h.r + 1.8) lane = hl + (lane > hl ? 1 : -1) * (h.r + 2.4) } }
  for (const o of others) { if (o === k || o.rama !== k.rama) continue; const d = tr.delta(ks, ra ? o.rs : o.s); if (d > 0.5 && d < 9 && Math.abs(o.lat - k.lat) < 2.1 && o.speed < k.speed + 1.5) lane += (k.lat >= o.lat ? 1 : -1) * 2.8 }
  const hw = tr.W[i] * 0.5 - 1.5; lane = clamp(lane, -hw, hw)
  // atajos: a veces va a por el muro; si llega con turbo (o ya está abierto) entra, si no sigue por la pista
  let apunta = false
  if (!ra) for (const a of main.atajos) {
    const d = main.delta(ks, a.s0), J = a.a.junta ?? 78; if (d > 130 || d < -J) { if (b.at === a.i) b.at = -1; continue }
    if (b.at !== a.i) { b.at = a.i; const q = Math.sin(b.phase * 71.3 + t * 3.7 + a.i * 9) * 4375.85; b.va = q - Math.floor(q) < 0.12 + 0.42 * b.skill }
    if (b.va && d < 100) { const sd = a.a.l0, e = k.boostT > 0.05 || k.cometT > 0 || k.speed > ROMPE - 1; if (d > -J * 0.3 + 14 ? d < 40 + 50 * b.skill : e || !k.ground) { const u = main.idx(s); lane = sd * ((sd < 0 ? main.limL(u) : main.limR(u)) + (d > -J * 0.3 + 14 ? -2 : 3.5)); apunta = d < 30 } }
  }
  // agujeros: busca el carril entero más cercano; si no lo hay, salta
  let salta = false
  if (ru?.zonas.length && ru.cerca(k.x + k.dx * 22, k.y + k.dy * 22, k.z + k.dz * 22, 26)) {
    const ve = (la: number) => { for (let d = 3; d < 38; d += 2.4) { const a = k.lat + (la - k.lat) * Math.min(1, d / 20); tr.at(ks + d, f); const h = tr.surfH(ks + d, a) - 0.06; if (tr.solid[tr.idx(ks + d)]) for (const e of [-0.8, 0.8]) if (ru.hueco(f.px + f.rx * (a + e) + f.ux * h, f.py + f.ry * (a + e) + f.uy * h, f.pz + f.rz * (a + e) + f.uz * h)) return d } return 99 }
    let mejor = ve(lane) - 0.01, la = lane; if (mejor < 90) for (const o of [2.4, -2.4, 4.8, -4.8, 7.2, -7.2, 9.6, -9.6, 12, -12]) { const l = lane + o; if (Math.abs(l) > hw + 0.4) continue; const d = ve(l) - Math.abs(o) * 0.35; if (d > mejor + 1) { mejor = d; la = l } if (d > 80) break }
    lane = la; salta = mejor < 7 && k.speed > 18
  }
  tr.at(s, f)
  const tx = f.px + f.rx * lane - k.x, ty = f.py + f.ry * lane - k.y, tz = f.pz + f.rz * lane - k.z
  // derecha del kart = d x u
  const rx = k.dy * k.uz - k.dz * k.uy, ry = k.dz * k.ux - k.dx * k.uz, rz = k.dx * k.uy - k.dy * k.ux
  const a = Math.atan2(tx * rx + ty * ry + tz * rz, tx * k.dx + ty * k.dy + tz * k.dz)
  // curvatura próxima
  let kk = 0; for (let q = 4; q <= 40; q += 6) kk += tr.K[tr.idx(ks + q)]; kk /= 7
  inp.gas = 1; inp.brake = 0; inp.item = false; inp.itemBack = false; inp.lookBack = false; inp.flipX = inp.flipY = 0
  inp.steer = clamp(a * 3.1, -1, 1)
  // derrape
  const want = Math.abs(kk) > 0.0085 && k.speed > 22
  if (k.ground) {
    if (!k.drift && want && !b.driftOn && b.skill > 0.35 && Math.sign(inp.steer) === -Math.sign(kk) && Math.abs(k.lat) < hw) b.driftOn = true
    if (k.drift) { const err = a * k.drift; inp.steer = clamp(err * 4.2 - 0.25, -1, 1) * k.drift; if (!want && Math.abs(kk) < 0.005 || Math.abs(k.lat) > hw + 1.2 || err < -0.5) b.driftOn = false; if (k.driftLv >= (b.skill > 0.75 ? 3 : 2) && Math.abs(kk) < 0.012) b.driftOn = false }
    else if (b.driftOn && k.driftHeld) { if (k.air === 0 && k.hopBuf <= 0) b.driftOn = false }
    if (b.driftOn && !k.drift) inp.steer = -Math.sign(kk) * Math.max(0.5, Math.abs(inp.steer))
  }
  if (apunta && (b.driftOn || k.drift)) { b.driftOn = false; inp.steer = clamp(a * 3.1, -1, 1) }     // al muro se va recto, no de lado
  inp.drift = b.driftOn
  if (salta && k.ground && !k.drift && !k.driftHeld) { inp.drift = true; inp.steer *= 0.3 }
  // en el aire: mantiene el giro mientras hay altura, cambia de dirección cada vuelta más o menos y suelta con tiempo de caer derecho
  if (!k.ground && k.drift === 0 && b.skill > 0.3 && k.air > 0.12 && !b.driftOn) {
    const over = !tr.solid[tr.idx(ks)], q = Math.sin(Math.floor((t + b.phase) * 1.7) * 91.7 + b.phase * 37) * 4375.85, a = Math.floor((q - Math.floor(q)) * 8) * Math.PI / 4
    inp.drift = (over && k.air < 0.7 || k.h > 3.2) && k.flA < 6.2832 * (1 + (b.phase * 7 % 1 + b.skill) * 1.8); inp.flipX = Math.round(Math.sin(a)); inp.flipY = Math.round(Math.cos(a))
  }
  if (k.speed > 30 && Math.abs(a) > 0.75) inp.brake = 0.5
  if (k.speed < 3 && !k.locked && k.respT <= 0 && k.spinT <= 0) b.stuck += dt; else b.stuck = 0
}
