// Calzada y estructura para cualquier circuito
import { Track, EDGE_WALL } from '../../shared/track'
import { G, mt, type Mesh, type V3, type M4, basis, nrm, add, cross, sub, hex, type Mt } from './builder'
import { C, CONC, METAL, P, PANEL, GLOW, beam } from './kit'
import { DET } from '../../client/render/textures'
import type { Part } from './pack'

export interface RoadStyle { slab: Mt; under: Mt; wall: Mt; wallTop: Mt; stripe: Mt; wallH: number; thick: number; rib: Mt }
const fr = Track.frame()
export const at = (tr: Track, s: number, lat: number, h: number): V3 => { tr.at(s, fr); return [fr.px + fr.rx * lat + fr.ux * h, fr.py + fr.ry * lat + fr.uy * h, fr.pz + fr.rz * lat + fr.uz * h] }
/** marco en la pista: x=derecha, y=arriba, z=hacia atrás (para que +Z mire al que llega) */
export const frameAt = (tr: Track, s: number, lat = 0, h = 0, yaw: 'back' | 'fwd' | 'left' | 'right' = 'back'): M4 => { tr.at(s, fr); const R: V3 = [fr.rx, fr.ry, fr.rz], U: V3 = [fr.ux, fr.uy, fr.uz], F: V3 = [fr.fx, fr.fy, fr.fz], B: V3 = [-F[0], -F[1], -F[2]], L: V3 = [-R[0], -R[1], -R[2]], o = at(tr, s, lat, h); return yaw === 'back' ? basis(R, U, B, o) : yaw === 'fwd' ? basis(L, U, F, o) : yaw === 'left' ? basis(B, U, L, o) : basis(F, U, R, o) }
/** marco vertical (arriba = mundo) */
export const uprightAt = (tr: Track, s: number, lat: number, y: number | null, face: 'back' | 'fwd' | 'left' | 'right'): M4 => { const m = frameAt(tr, s, lat, 0, face), z = nrm([m[2], 0, m[10]]), x = cross([0, 1, 0], z); return basis(x, [0, 1, 0], z, [m[3], y ?? m[7], m[11]]) }

export function buildRoad(tr: Track, st: RoadStyle): { road: Part; solid: G; fence: Part | null; pads: Part; ramps: G } {
  const n = tr.n, cols = 13, pos: number[] = [], nor: number[] = [], ex: number[] = [], idx: number[] = []
  const LAT = (i: number, c: number) => { const hw = tr.W[i] / 2, L = tr.limL(i), R = tr.limR(i); if (c === 0) return -L; if (c === cols - 1) return R; if (c === 1) return -hw - Math.min(0.02, tr.SL[i]); if (c === cols - 2) return hw + Math.min(0.02, tr.SR[i]); return -hw + (c - 1) / (cols - 3) * 2 * hw }
  const row: number[] = []
  for (let i = 0; i <= n; i++) {
    const k = i % n, s = i * tr.ds; row.push(pos.length / 3)
    for (let c = 0; c < cols; c++) { const la = LAT(k, c), p = at(tr, k * tr.ds, la, 0); pos.push(...p); nor.push(fr.ux, fr.uy, fr.uz); ex.push(la, s, tr.W[k] / 2, tr.line[k] + (tr.surf[k]) * 100) }
    if (i > 0 && tr.solid[(i - 1) % n]) for (let c = 0; c < cols - 1; c++) { const a = row[i - 1] + c, b = row[i] + c; idx.push(a, a + 1, b + 1, a, b + 1, b) }
  }
  const nv = pos.length / 3
  const road: Part = { name: 'road', mat: 'road', mesh: { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(nv * 4).fill(255), mat: new Uint8Array(nv * 4), idx: new Uint32Array(idx) }, extra: { name: 'aRoad', size: 4, data: new Float32Array(ex) }, far: true }

  const g = new G(); g.crease = 0.7
  // tramos sólidos contiguos
  const runs: [number, number][] = []; { let i0 = -1; for (let i = 0; i < n; i++) { if (tr.solid[i] && i0 < 0) i0 = i; if (!tr.solid[i] && i0 >= 0) { runs.push([i0, i]); i0 = -1 } } if (i0 >= 0) { if (runs.length && runs[0][0] === 0) runs[0][0] = i0 - n; else runs.push([i0, n]) } }
  if (runs.length === 1 && runs[0][1] - runs[0][0] >= n) runs[0] = [0, n]
  const step = 2, W = (i: number) => ((i % n) + n) % n
  for (const [a, b] of runs) {
    const is: number[] = []; for (let i = a; i < b; i += step) is.push(i); is.push(b)
    const ring = (i: number): V3[] => { const k = W(i === b && !tr.solid[W(i)] ? i - 1 : i), s = i * tr.ds, L = tr.limL(k) + 0.42, R = tr.limR(k) + 0.42, t = st.thick; return [at(tr, s, -L, 0.02), at(tr, s, -L, -0.35), at(tr, s, -L + 0.25, -0.5), at(tr, s, -L + 0.5, -t), at(tr, s, 0, -t * 1.15), at(tr, s, R - 0.5, -t), at(tr, s, R - 0.25, -0.5), at(tr, s, R, -0.35), at(tr, s, R, 0.02)] }
    let prev = ring(is[0]); const ms = [st.stripe, st.slab, st.slab, st.under, st.under, st.slab, st.slab, st.stripe]
    const capF = (r: V3[], rev: boolean) => { g.set(st.stripe); const v = rev ? [...r].reverse() : r; g.poly(v) }
    capF(prev, true)
    for (let q = 1; q < is.length; q++) { const cur = ring(is[q]); for (let j = 0; j < 8; j++) { g.set(ms[j]); g.quad(prev[j], cur[j], cur[j + 1], prev[j + 1]) } prev = cur }
    capF(prev, false)
    // bordes: muro o bordillo luminoso
    for (const sd of [-1, 1]) {
      const E = sd < 0 ? tr.EL : tr.ER
      let q = a; while (q < b) {
        const k0 = W(q), wall = E[k0] === EDGE_WALL; let e = q; while (e < b && (E[W(e)] === EDGE_WALL) === wall) e++
        const js: number[] = []; for (let i = q; i < e; i += step) js.push(i); js.push(e)
        const lim = (i: number) => sd < 0 ? -tr.limL(W(Math.min(i, b - 1))) : tr.limR(W(Math.min(i, b - 1)))
        const H = st.wallH, pr: [number, number][] = wall ? [[0, 0], [0.1, 0.26], [0.13, H - 0.08], [0.2, H], [0.36, H], [0.42, H - 0.08], [0.42, 0]] : [[0, 0], [0.05, 0.13], [0.36, 0.13], [0.42, 0]]
        let pv: V3[] | null = null
        for (const i of js) {
          const l = lim(i), s = i * tr.ds, cur = pr.map(p => at(tr, s, l + sd * p[0], p[1])) as V3[]
          if (pv) for (let j = 0; j < pr.length - 1; j++) { const seg = Math.floor(i / 6) % 2; if (wall) g.set(j === 1 || j === pr.length - 2 ? st.wall : j === 0 ? st.stripe : st.wallTop); else g.set(j === 1 ? (seg ? P(C.red, 0.4) : P(C.white, 0.4)) : st.stripe); if (sd > 0) g.quad(pv[j], pv[j + 1], cur[j + 1], cur[j]); else g.quad(cur[j], cur[j + 1], pv[j + 1], pv[j]) }
          pv = cur
        }
        for (const [i, r] of [[js[0], sd > 0], [e, sd < 0]] as [number, boolean][]) { const l = lim(i), v = pr.map(p => at(tr, i * tr.ds, l + sd * p[0], p[1])); g.set(st.stripe); g.poly(r ? v : v.reverse()) }
        q = e
      }
    }
  }
  // rampas pequeñas
  const rg = new G(); rg.crease = 0.5
  for (const r of tr.ramps) {
    const N = 8, L: V3[] = [], R2: V3[] = [], LB: V3[] = [], RB: V3[] = []
    for (let i = 0; i <= N; i++) { const s = r.s0 + r.len * i / N - (i === N ? 0.02 : 0), h = tr.surfH(s, r.lat); L.push(at(tr, s, r.lat - r.hw, h + 0.03)); R2.push(at(tr, s, r.lat + r.hw, h + 0.03)); LB.push(at(tr, s, r.lat - r.hw - 0.22, 0)); RB.push(at(tr, s, r.lat + r.hw + 0.22, 0)) }
    for (let i = 0; i < N; i++) {
      const m = 8; for (let q = 0; q < m; q++) { const a = q / m, b = (q + 1) / m, mx = (u: V3, v: V3, t: number): V3 => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t], v = Math.abs(q - 3.5) - 0.5; const ch = (i + (3 - v) + 8) % 4 < 2; rg.set(ch ? mt(C.mango, 0.45, 0, 0.18, DET.PANEL) : mt(C.ink, 0.5, 0.2, 0, DET.PANEL)); rg.quad(mx(L[i], R2[i], a), mx(L[i], R2[i], b), mx(L[i + 1], R2[i + 1], b), mx(L[i + 1], R2[i + 1], a)) }
      rg.set(METAL('#C8C2B8')); rg.quad(LB[i], L[i], L[i + 1], LB[i + 1]); rg.quad(RB[i + 1], R2[i + 1], R2[i], RB[i])
    }
    rg.set(METAL('#5A6072')); rg.quad(RB[N], LB[N], L[N], R2[N])
  }
  // plataformas de turbo
  const pp: number[] = [], pn: number[] = [], pe: number[] = [], pi: number[] = []
  for (const b of tr.boosts) { const N = 10, M = 4, o = pp.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const s = b.s + b.len * i / N, la = b.lat + b.hw * (j / M * 2 - 1); pp.push(...at(tr, s, la, 0.045 + tr.surfH(s, la))); pn.push(fr.ux, fr.uy, fr.uz); pe.push(j / M, i / N, b.len, b.hw * 2) } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = o + i * (M + 1) + j; pi.push(a, a + 1, a + M + 2, a, a + M + 2, a + M + 1) } }
  const pm: Mesh = { pos: new Float32Array(pp), nor: new Float32Array(pn), col: new Uint8Array(pp.length / 3 * 4).fill(255), mat: new Uint8Array(pp.length / 3 * 4), idx: new Uint32Array(pi) }
  return { road, solid: g, fence: null, pads: { name: 'pads', mat: 'pad', mesh: pm, extra: { name: 'aPad', size: 4, data: new Float32Array(pe) } }, ramps: rg }
}
/** Rampas sueltas: chapa de color con galones que apuntan hacia arriba y cantos rayados. (A cuadros amarillos y negros parecían una barrera.) */
export function chapaRampas(tr: Track, plate: string, chev: string): G {
  const q = new G(); q.crease = 0.5
  for (const r of tr.ramps) {
    const N = 14, pt = (t: number, l: number, h = 0): V3 => { const s = r.s0 + r.len * t - (t >= 1 ? 0.02 : 0); return at(tr, s, r.lat + l * r.hw, tr.surfH(s, r.lat) + h) }
    const strip = (a: number, b: number, h: number) => { for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N; q.quad(pt(t, a, h), pt(t, b, h), pt(u, b, h), pt(u, a, h)) } }
    q.set(PANEL(plate, 0.4)); strip(-1, 1, 0.03); q.set(P(C.cream, 0.4)); strip(-1, -0.93, 0.045); strip(0.93, 1, 0.045)
    q.set(mt(chev, 0.45, 0, 0.3, DET.PAINT)); for (let k = 0; k < 4; k++) { const t0 = 0.1 + k * 0.22, w = 0.1, dp = 0.09, M = 4; for (const s of [-1, 1]) for (let j = 0; j < M; j++) { const a = j / M * 0.64, b = (j + 1) / M * 0.64, y = (l: number) => t0 + dp * (1 - l / 0.64), v = [pt(y(a), s * a, 0.055), pt(y(b), s * b, 0.055), pt(y(b) + w, s * b, 0.055), pt(y(a) + w, s * a, 0.055)]; if (s > 0) q.quad(v[0], v[1], v[2], v[3]); else q.quad(v[1], v[0], v[3], v[2]) } }
    // costados: aquí sí, rayas de peligro, porque son pared
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N, bs = (k: number): V3 => at(tr, r.s0 + r.len * k, r.lat + s * (r.hw + 0.12), 0), v: V3[] = [bs(t), pt(t, s, 0.03), pt(u, s, 0.03), bs(u)]; q.set(i % 2 ? P(C.ink, 0.45) : P(C.mango, 0.45)); q.poly(s < 0 ? v : v.reverse()) }
    q.set(PANEL(C.ink)); const e = r.s0 + r.len, A = at(tr, e, r.lat - r.hw, 0), B = at(tr, e, r.lat + r.hw, 0); q.quad(B, A, pt(1, -1, 0.03), pt(1, 1, 0.03))
  }
  return q
}
/** malla de seguridad curva por fuera del muro: postes al sólido y malla a un parche con alfa */
export function buildFence(tr: Track, g: G, ranges: { s0: number; s1: number; side: number }[], H = 4.2, c = '#DAD6CC'): Part {
  const pos: number[] = [], nor: number[] = [], ex: number[] = [], idx: number[] = []
  const prof = (t: number): [number, number] => { const y = 0.95 + t * H; return [0.3 - Math.max(0, t - 0.55) ** 2 * 7.5, y] }
  for (const r of ranges) {
    const L = r.s1 - r.s0, n = Math.round(L / 2), m = 7; const o = pos.length / 3
    for (let i = 0; i <= n; i++) {
      const s = r.s0 + L * i / n, k = tr.idx(s), lim = r.side > 0 ? tr.limR(k) : -tr.limL(k)
      for (let j = 0; j <= m; j++) { const [x, y] = prof(j / m); pos.push(...at(tr, s, lim + r.side * x, y)); nor.push(-fr.rx * r.side, -fr.ry * r.side, -fr.rz * r.side); ex.push(L * i / n, j / m * H) }
      if (i % 2 === 0) { g.set(METAL(c)); for (let j = 0; j < m; j++) { const a = prof(j / m), b = prof((j + 1) / m); beam(g, at(tr, s, lim + r.side * (a[0] + 0.1), a[1]), at(tr, s, lim + r.side * (b[0] + 0.1), b[1]), 0.13, 0.17, 0) } }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j; idx.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1) }
    g.set(METAL('#C9C5BC')); for (const j of [2, 4, 7]) for (let i = 0; i < n; i++) { const [x, y] = prof(j / m); const s0 = r.s0 + L * i / n, s1 = r.s0 + L * (i + 1) / n, l0 = r.side > 0 ? tr.limR(tr.idx(s0)) : -tr.limL(tr.idx(s0)), l1 = r.side > 0 ? tr.limR(tr.idx(s1)) : -tr.limL(tr.idx(s1)); beam(g, at(tr, s0, l0 + r.side * x, y), at(tr, s1, l1 + r.side * x, y), 0.05, 0.05, 0) }
  }
  const nv = pos.length / 3
  return { name: 'fence', mat: 'fence', mesh: { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(nv * 4).fill(255), mat: new Uint8Array(nv * 4), idx: new Uint32Array(idx) }, extra: { name: 'aUv', size: 2, data: new Float32Array(ex) } }
}
/** carteles pegados al muro (decal) */
export function wallDecals(tr: Track, list: { s: number; side: number; id: number; len: number }[], y0 = 0.3, y1 = 0.92): Part {
  const pos: number[] = [], nor: number[] = [], ex: number[] = [], idx: number[] = []
  for (const d of list) { const n = Math.max(2, Math.ceil(d.len / 1.5)), o = pos.length / 3; for (let i = 0; i <= n; i++) { const s = d.s + d.len * (i / n - 0.5), k = tr.idx(s), l = d.side > 0 ? tr.limR(k) + 0.1 : -tr.limL(k) - 0.1; for (const j of [0, 1]) { const y = j ? y1 : y0; pos.push(...at(tr, s, l - d.side * 0.012 + d.side * 0.03 * (y - 0.26), y)); nor.push(-fr.rx * d.side, -fr.ry * d.side, -fr.rz * d.side); ex.push(d.side > 0 ? 1 - i / n : i / n, j, d.id) } } for (let i = 0; i < n; i++) { const a = o + i * 2; if (d.side > 0) idx.push(a, a + 3, a + 2, a, a + 1, a + 3); else idx.push(a, a + 2, a + 3, a, a + 3, a + 1) } }
  const nv = pos.length / 3
  return { name: 'decals', mat: 'decal', mesh: { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(nv * 4).fill(255), mat: new Uint8Array(nv * 4), idx: new Uint32Array(idx) }, extra: { name: 'aDec', size: 3, data: new Float32Array(ex) } }
}
export class Decals { pos: number[] = []; nor: number[] = []; ex: number[] = []; idx: number[] = []
  add(m: M4, w: number, h: number, id: number, y = 0, z = 0) { const o = this.pos.length / 3, q = (x: number, yy: number): V3 => [m[0] * x + m[1] * yy + m[2] * z + m[3], m[4] * x + m[5] * yy + m[6] * z + m[7], m[8] * x + m[9] * yy + m[10] * z + m[11]]; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { this.pos.push(...q((u - 0.5) * w, y + v * h)); this.nor.push(m[2], m[6], m[10]); this.ex.push(u, v, id) } this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  merge(p: Part) { const o = this.pos.length / 3; this.pos.push(...p.mesh.pos); this.nor.push(...p.mesh.nor); this.ex.push(...p.extra!.data); for (const i of p.mesh.idx) this.idx.push(i + o) }
  part(): Part { const nv = this.pos.length / 3; return { name: 'decals', mat: 'decal', mesh: { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), col: new Uint8Array(nv * 4).fill(255), mat: new Uint8Array(nv * 4), idx: new Uint32Array(this.idx) }, extra: { name: 'aDec', size: 3, data: new Float32Array(this.ex) } } }
}
