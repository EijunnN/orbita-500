// Escultura por piezas para personajes y karts: cada pieza es un SDF (o un G) con pesos de hueso.
import { G, type Mesh, type V3, mixc, hex } from './builder'
import { cl, surfaceNets, type Paint, ss } from './sdf'
import { compact, simplify } from './pack'
import { MeshoptSimplifier } from 'meshoptimizer'
export type W = [number, number][]
export type WF = (p: V3) => W
export interface SkMesh extends Mesh { si: Uint8Array; sw: Uint8Array; uv: Float32Array }
/** ranura de pintura: 1 primario 2 secundario 3 acento */
/** códigos de material (aMat.w) del sombreador de personajes */
export const DK = { plain: 0, p1: 1, p2: 2, p3: 3, num: 4, rubber: 5, fur: 6, coat: 7, skin: 8, glass: 9, eye: 10, chrome: 11, cloth: 12, head: 13, tail: 14, exh: 15, screen: 16, name: 17 } as const
export class Model {
  parts: SkMesh[] = []
  private skin(m: Mesh, w: WF, uv?: (p: V3) => [number, number]): SkMesh {
    const n = m.pos.length / 3, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), u = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) { const p: V3 = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], l = w(p).filter(x => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0) || 1; let rem = 255; l.forEach((x, k) => { si[i * 4 + k] = x[0]; const v = k === l.length - 1 ? rem : Math.min(rem, Math.round(x[1] / t * 255)); sw[i * 4 + k] = v; rem -= v }); if (uv) { const q = uv(p); u[i * 2] = q[0]; u[i * 2 + 1] = q[1] } }
    return { ...m, si, sw, uv: u }
  }
  /** pieza SDF. tris = objetivo tras simplificar */
  sdf(f: (p: V3) => number, lo: V3, hi: V3, cell: number, tris: number, paint: Paint, w: WF | number, o: { colW?: number; err?: number } = {}) {
    const q: V3 = [0, 0, 0]; let m = surfaceNets((x, y, z) => { q[0] = x; q[1] = y; q[2] = z; return f(q) }, lo, hi, cell, paint, { project: 2 }); const t0 = m.idx.length / 3; if (!t0) { console.log('  pieza vacía', lo, hi); return this }
    m = cutPaint(m, paint)
    if (t0 > tris) m = simplify(m, tris / (m.idx.length / 3), o.err ?? 0.03, { colW: o.colW ?? 0.9, nW: 0.35 })
    this.parts.push(this.skin(m, typeof w === 'number' ? () => [[w, 1]] : w)); return this
  }
  geo(g: G, w: WF | number, uv?: (p: V3) => [number, number]) { this.parts.push(this.skin(g.mesh(), typeof w === 'number' ? () => [[w, 1]] : w, uv)); return this }
  raw(m: Mesh, w: WF | number, uv?: (p: V3) => [number, number]) { this.parts.push(this.skin(m, typeof w === 'number' ? () => [[w, 1]] : w, uv)); return this }
  merge(): SkMesh {
    let v = 0, n = 0; for (const m of this.parts) { v += m.pos.length / 3; n += m.idx.length }
    const o: SkMesh = { pos: new Float32Array(v * 3), nor: new Float32Array(v * 3), col: new Uint8Array(v * 4), mat: new Uint8Array(v * 4), idx: new Uint32Array(n), si: new Uint8Array(v * 4), sw: new Uint8Array(v * 4), uv: new Float32Array(v * 2) }; let a = 0, b = 0
    for (const m of this.parts) { o.pos.set(m.pos, a * 3); o.nor.set(m.nor, a * 3); o.col.set(m.col, a * 4); o.mat.set(m.mat, a * 4); o.si.set(m.si, a * 4); o.sw.set(m.sw, a * 4); o.uv.set(m.uv, a * 2); for (let i = 0; i < m.idx.length; i++) o.idx[b + i] = m.idx[i] + a; a += m.pos.length / 3; b += m.idx.length } return o
  }
}
/** corta los triángulos por las fronteras de pintura para que los bordes de color salgan nítidos */
export function cutPaint(m: Mesh, paint: Paint, th = 0.09): Mesh {
  const nv = m.pos.length / 3, pos = Array.from(m.pos), nor = Array.from(m.nor), col = Array.from(m.col), mat = Array.from(m.mat), idx: number[] = []
  type P = ReturnType<Paint>; const base: P[] = []; for (let i = 0; i < nv; i++) base.push(paint([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]))
  const df = (a: P, b: P) => Math.abs(a.c[0] - b.c[0]) + Math.abs(a.c[1] - b.c[1]) + Math.abs(a.c[2] - b.c[2]) + (a.det !== b.det ? 1 : 0) + Math.abs(a.me - b.me)
  const cache = new Map<number, [number, number] | null>()   // arista -> [vértice con pintura de a(min), de b(max)]
  const add = (p: V3, n: V3, q: P) => { const i = pos.length / 3; pos.push(...p); nor.push(...n); col.push(...q.c.map(v => Math.round(cl(v) * 255)), 255); mat.push(Math.round(q.ro * 255), Math.round(q.me * 255), Math.round(q.em * 255), q.det); return i }
  const edge = (a: number, b: number): [number, number] | null => {
    const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * 4194304 + hi; let r = cache.get(k)
    if (r === undefined) {
      r = null; if (df(base[lo], base[hi]) > th) {
        const A: V3 = [m.pos[lo * 3], m.pos[lo * 3 + 1], m.pos[lo * 3 + 2]], Bp: V3 = [m.pos[hi * 3], m.pos[hi * 3 + 1], m.pos[hi * 3 + 2]], Na: V3 = [m.nor[lo * 3], m.nor[lo * 3 + 1], m.nor[lo * 3 + 2]], Nb: V3 = [m.nor[hi * 3], m.nor[hi * 3 + 1], m.nor[hi * 3 + 2]], at = (t: number): [V3, V3] => { const n: V3 = [Na[0] + (Nb[0] - Na[0]) * t, Na[1] + (Nb[1] - Na[1]) * t, Na[2] + (Nb[2] - Na[2]) * t], l = Math.hypot(...n) || 1; return [[A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t, A[2] + (Bp[2] - A[2]) * t], [n[0] / l, n[1] / l, n[2] / l]] }
        let t0 = 0, t1 = 1, pa = base[lo], pb = base[hi]; for (let i = 0; i < 9; i++) { const t = (t0 + t1) / 2, q = paint(...at(t)); if (df(q, pa) <= df(q, pb)) { t0 = t; pa = q } else { t1 = t; pb = q } }
        if (df(pa, pb) > th) { const t = Math.max(.04, Math.min(.96, (t0 + t1) / 2)), [q, n] = at(t); r = [add(q, n, pa), add(q, n, pb)] }
      } cache.set(k, r)
    } return r && (a < b ? r : [r[1], r[0]])
  }
  for (let i = 0; i < m.idx.length; i += 3) {
    const a = m.idx[i], b = m.idx[i + 1], c = m.idx[i + 2], ab = edge(a, b), bc = edge(b, c), ca = edge(c, a), n = (ab ? 1 : 0) + (bc ? 1 : 0) + (ca ? 1 : 0)
    if (n < 2) { idx.push(a, b, c); continue }
    if (n === 2) { const f = (v: number, w: number, x: number, vw: [number, number], xv: [number, number]) => idx.push(v, vw[0], xv[1], vw[1], w, x, vw[1], x, xv[0]); if (!bc) f(a, b, c, ab!, ca!); else if (!ca) f(b, c, a, bc, ab!); else f(c, a, b, ca, bc); continue }
    const ctr = (q: number): number => { const p: V3 = [0, 0, 0], nn: V3 = [0, 0, 0]; for (const v of [a, b, c]) for (let k = 0; k < 3; k++) { p[k] += m.pos[v * 3 + k] / 3; nn[k] += m.nor[v * 3 + k] / 3 } return add(p, nn, base[q]) }, A = ctr(a), Bc = ctr(b), C = ctr(c)
    idx.push(a, ab![0], A, a, A, ca![1], b, bc![0], Bc, b, Bc, ab![1], c, ca![0], C, c, C, bc![1])
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(col), mat: new Uint8Array(mat), idx: new Uint32Array(idx) }
}
/** simplifica conservando huesos (elige por vértice superviviente) */
export function lod(m: SkMesh, ratio: number, err = 0.05): SkMesh {
  const nv = m.pos.length / 3, at = new Float32Array(nv * 6); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { at[i * 6 + k] = m.nor[i * 3 + k]; at[i * 6 + 3 + k] = m.col[i * 4 + k] / 255 }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, at, 6, [.4, .4, .4, .7, .7, .7], null, Math.floor(m.idx.length * ratio / 3) * 3, err, ['Prune' as any]); const map = new Map<number, number>(), id2 = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) { let q = map.get(idx[i]); if (q === undefined) map.set(idx[i], q = map.size); id2[i] = q }
  const vs = [...map.keys()], pk = <T extends Float32Array | Uint8Array>(A: T, s: number): T => { const o = new (A.constructor as any)(vs.length * s); vs.forEach((v, i) => { for (let c = 0; c < s; c++) o[i * s + c] = A[v * s + c] }); return o }
  return { pos: pk(m.pos, 3), nor: pk(m.nor, 3), col: pk(m.col, 4), mat: pk(m.mat, 4), si: pk(m.si, 4), sw: pk(m.sw, 4), uv: pk(m.uv, 2), idx: id2 }
}
export const pt = (c: string | V3, ro = 0.55, me = 0, em = 0, det = 0): ReturnType<Paint> => ({ c: typeof c === 'string' ? hex(c) : c, ro, me, em, det })
export const solid = (c: string | V3, ro = 0.55, me = 0, em = 0, det = 0): Paint => { const v = pt(c, ro, me, em, det); return () => v }
/** ojo: esfera con pupila/iris por ángulo, mirando a +Z */
export function eye(c: V3, r: number, iris: string, o: { pupil?: number; irisR?: number; white?: string; sq?: V3; dir?: V3; slit?: number } = {}): { g: Mesh } {
  const N = 26, M = 22, pos: number[] = [], nor: number[] = [], col: number[] = [], mat: number[] = [], idx: number[] = [], sq = o.sq ?? [1, 1, 1], d = o.dir ?? [0, 0, 1], pu = o.pupil ?? 0.3, ir = o.irisR ?? 0.62
  const z: V3 = d, l = Math.hypot(...z), zx = z[0] / l, zy = z[1] / l, zz = z[2] / l, ang = Math.atan2(zx, zz), pit = Math.asin(zy), W0 = hex(o.white ?? '#FFFDF6'), I0 = hex(iris), rings = [0, pu * 0.6, pu, pu * 1.06, ir * 0.8, ir, ir * 1.07]; for (let i = 1; i <= M - 6; i++) rings.push(ir * 1.07 + (Math.PI * 0.62 - ir * 1.07) * i / (M - 6))
  for (const a of rings) for (let j = 0; j <= N; j++) { const b = j / N * 6.28318, sl = a < ir * 0.98 && o.slit && a <= pu * 1.07 ? o.slit : 1; let x = Math.sin(a) * Math.cos(b) * sl, y = Math.sin(a) * Math.sin(b), q = Math.cos(a); const y2 = y * Math.cos(pit) + q * Math.sin(pit); q = q * Math.cos(pit) - y * Math.sin(pit); y = y2; const x2 = x * Math.cos(ang) + q * Math.sin(ang); q = q * Math.cos(ang) - x * Math.sin(ang); x = x2; pos.push(c[0] + x * r * sq[0], c[1] + y * r * sq[1], c[2] + q * r * sq[2]); const L = Math.hypot(x / sq[0], y / sq[1], q / sq[2]); nor.push(x / sq[0] / L, y / sq[1] / L, q / sq[2] / L); const cc: V3 = a <= pu * 1.01 ? [0.02, 0.02, 0.05] : a <= ir * 1.01 ? mixc(mixc(I0, [0, 0, 0], a > ir * 0.9 ? 0.45 : 0.0), [1, 1, 1], Math.max(0, -Math.sin(b)) * 0.28) : W0; col.push(...cc.map(v => Math.round(cl(v) * 255)), 255); mat.push(18, 0, 0, 10) }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; idx.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1) }
  return { g: { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(col), mat: new Uint8Array(mat), idx: new Uint32Array(idx) } }
}
/** párpado: casquete; en reposo cubre `open` (0 abierto .. 1 cerrado) */
export function lid(c: V3, r: number, col: string, o: { sq?: V3; a0?: number; a1?: number } = {}): G { const g = new G(); g.crease = 3; g.set({ c: hex(col), ro: 0.5, me: 0, em: 0, det: 0 }); const sq = o.sq ?? [1, 1, 1], N = 20, M = 8, a0 = o.a0 ?? 0.35, a1 = o.a1 ?? 2.3; const P = (i: number, j: number, k = 1): V3 => { const t = i / N * Math.PI, a = a0 + (a1 - a0) * j / M; const x = Math.cos(t), s = Math.sin(t); return [c[0] + x * r * sq[0] * k, c[1] + s * Math.sin(a) * r * sq[1] * k, c[2] + s * Math.cos(a) * r * sq[2] * k] }; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) g.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)); for (let i = 0; i < N; i++) g.quad(P(i, 0), P(i + 1, 0), P(i + 1, 0, 0.9), P(i, 0, 0.9)); return g }
/** pesos por segmentos: mezcla suave según distancia a huesos-cápsula */
export function capsW(list: { b: number; a: V3; e: V3; r?: number }[], pow = 4): WF { return p => { const w = list.map(l => { const bx = l.e[0] - l.a[0], by = l.e[1] - l.a[1], bz = l.e[2] - l.a[2], px = p[0] - l.a[0], py = p[1] - l.a[1], pz = p[2] - l.a[2], t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)), d = Math.max(0.004, Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (l.r ?? 0)); return [l.b, 1 / d ** pow] as [number, number] }); return w } }
export { ss, cl, mixc, hex, compact }
