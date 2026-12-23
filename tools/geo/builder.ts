// Constructor de geometría: emite polígonos con color+material; al final calcula normales suavizadas por ángulo.
export type V3 = [number, number, number]
export type M4 = number[] // 3x4 por filas: [xx,xy,xz,tx, yx,yy,yz,ty, zx,zy,zz,tz]
export const I4: M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
export const mul = (a: M4, b: M4): M4 => { const o: M4 = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)); return o }
export const T = (x: number, y: number, z: number): M4 => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]
export const S = (x: number, y = x, z = x): M4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]
export const RX = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0] }
export const RY = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0] }
export const RZ = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0] }
/** base ortonormal: columnas X,Y,Z + origen */
export const basis = (x: V3, y: V3, z: V3, o: V3): M4 => [x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2]]
export const xf = (m: M4, p: V3): V3 => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const hex = (h: string): V3 => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]
export const mixc = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

export interface Mt { c: V3; ro: number; me: number; em: number; det: number }
export const mt = (c: string | V3, ro = 0.6, me = 0, em = 0, det = 13): Mt => ({ c: typeof c === 'string' ? hex(c) : c, ro, me, em, det })

export interface Mesh { pos: Float32Array; nor: Float32Array; col: Uint8Array; mat: Uint8Array; idx: Uint32Array }

export class G {
  p: number[] = []            // posiciones por vértice de polígono (triángulos sueltos)
  c: number[] = []            // rgb a (ao)
  m: number[] = []            // ro me em det
  sg: number[] = []           // grupo de suavizado (ángulo de arista en rad)
  M: M4 = I4; stack: M4[] = []
  mt: Mt = mt('#888888'); crease = 0.6
  push(m: M4) { this.stack.push(this.M); this.M = mul(this.M, m); return this }
  pop() { this.M = this.stack.pop()!; return this }
  at(m: M4, f: () => void) { this.push(m); f(); this.pop(); return this }
  set(m: Mt) { this.mt = m; return this }
  tri(a: V3, b: V3, c: V3, col?: [V3, V3, V3]) {
    const A = xf(this.M, a), B = xf(this.M, b), C = xf(this.M, c), t = this.mt
    // degenerados fuera
    const n = cross(sub(B, A), sub(C, A)); if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-14) return
    this.p.push(...A, ...B, ...C)
    for (let i = 0; i < 3; i++) { const q = col ? col[i] : t.c; this.c.push(q[0], q[1], q[2], 1); this.m.push(t.ro, t.me, t.em, t.det) }
    this.sg.push(this.crease)
  }
  quad(a: V3, b: V3, c: V3, d: V3, col?: [V3, V3, V3, V3]) { this.tri(a, b, c, col && [col[0], col[1], col[2]]); this.tri(a, c, d, col && [col[0], col[2], col[3]]) }
  poly(v: V3[]) { for (let i = 1; i < v.length - 1; i++) this.tri(v[0], v[i], v[i + 1]) }
  /** caja centrada en xz, con y desde y0; biselada y subdividida */
  box(w: number, h: number, d: number, bev = 0.04, sub = 0, centerY = false) {
    const y0 = centerY ? -h / 2 : 0; bev = Math.min(bev, w * 0.49, h * 0.49, d * 0.49)
    const X = w / 2, Z = d / 2, b = bev, n = sub || 0
    const face = (o: V3, u: V3, v: V3, lu: number, lv: number) => {
      const nu = n ? Math.max(1, Math.ceil(lu / n)) : 1, nv = n ? Math.max(1, Math.ceil(lv / n)) : 1
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = (a: number, e: number): V3 => [o[0] + u[0] * lu * a + v[0] * lv * e, o[1] + u[1] * lu * a + v[1] * lv * e, o[2] + u[2] * lu * a + v[2] * lv * e]; this.quad(q(i / nu, j / nv), q((i + 1) / nu, j / nv), q((i + 1) / nu, (j + 1) / nv), q(i / nu, (j + 1) / nv)) }
    }
    const W = w - 2 * b, H = h - 2 * b, D = d - 2 * b
    face([-X + b, y0 + b, Z], [1, 0, 0], [0, 1, 0], W, H); face([X - b, y0 + b, -Z], [-1, 0, 0], [0, 1, 0], W, H)
    face([X, y0 + b, Z - b], [0, 0, -1], [0, 1, 0], D, H); face([-X, y0 + b, -Z + b], [0, 0, 1], [0, 1, 0], D, H)
    face([-X + b, y0 + h, Z - b], [1, 0, 0], [0, 0, -1], W, D); face([-X + b, y0, -Z + b], [1, 0, 0], [0, 0, 1], W, D)
    if (b > 0) {
      const c = (sx: number, sy: number, sz: number, ax: number): V3 => [sx * (ax === 0 ? X : X - b), y0 + h / 2 + sy * (ax === 1 ? h / 2 : h / 2 - b), sz * (ax === 2 ? Z : Z - b)]
      const o = (a: V3, b2: V3, c2: V3, d2: V3) => { const n2 = cross([b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]]); const ce: V3 = [a[0] + c2[0], a[1] + c2[1] - 2 * (y0 + h / 2), a[2] + c2[2]]; if (dot(n2, ce) > 0) this.quad(a, b2, c2, d2); else this.quad(d2, c2, b2, a) }
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        o(c(s, -1, t, 0), c(s, 1, t, 0), c(s, 1, t, 2), c(s, -1, t, 2))
        o(c(-1, s, t, 1), c(1, s, t, 1), c(1, s, t, 2), c(-1, s, t, 2))
        o(c(s, t, -1, 0), c(s, t, 1, 0), c(s, t, 1, 1), c(s, t, -1, 1))
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const a = c(sx, sy, sz, 0), b2 = c(sx, sy, sz, 1), d2 = c(sx, sy, sz, 2); if (sx * sy * sz > 0) this.tri(a, b2, d2); else this.tri(a, d2, b2) }
    }
    return this
  }
  /** revolución alrededor de Y; perfil [r,y] de abajo arriba */
  lathe(pr: [number, number][], seg = 16, a0 = 0, a1 = Math.PI * 2) {
    for (let i = 0; i < seg; i++) {
      const A = a0 + (a1 - a0) * i / seg, B = a0 + (a1 - a0) * (i + 1) / seg, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B)
      for (let j = 0; j < pr.length - 1; j++) { const [r0, y0] = pr[j], [r1, y1] = pr[j + 1]; this.quad([r0 * ca, y0, r0 * sa], [r1 * ca, y1, r1 * sa], [r1 * cb, y1, r1 * sb], [r0 * cb, y0, r0 * sb]) }
    }
    return this
  }
  cyl(r0: number, r1: number, h: number, seg = 14, bev = 0.02) { const b = Math.min(bev, h * 0.4, r0 * 0.5 || 1); return this.lathe([[0, 0], [Math.max(0, r0 - b), 0], [r0, b], [r1, h - b], [Math.max(0, r1 - b), h], [0, h]], seg) }
  sphere(rx: number, ry = rx, rz = rx, seg = 16, rings = 10) {
    const P = (i: number, j: number): V3 => { const a = i / seg * Math.PI * 2, b = j / rings * Math.PI; return [Math.cos(a) * Math.sin(b) * rx, Math.cos(b) * ry, Math.sin(a) * Math.sin(b) * rz] }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); return this
  }
  torus(R: number, r: number, seg = 24, rs = 8, a0 = 0, a1 = Math.PI * 2) {
    const P = (i: number, j: number): V3 => { const a = a0 + (a1 - a0) * i / seg, b = j / rs * Math.PI * 2, q = R + r * Math.cos(b); return [Math.cos(a) * q, r * Math.sin(b), Math.sin(a) * q] }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) this.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); return this
  }
  /** barre un perfil cerrado [x,y] (antihorario visto con z hacia ti) por marcos */
  sweep(pr: [number, number][], fr: M4[], closed = false, caps = true, open = false) {
    const n = pr.length, m = open ? n - 1 : n
    const cnt = closed ? fr.length : fr.length - 1
    for (let i = 0; i < cnt; i++) { const A = fr[i], B = fr[(i + 1) % fr.length]; for (let j = 0; j < m; j++) { const p = pr[j], q = pr[(j + 1) % n]; this.quad(xf(A, [p[0], p[1], 0]), xf(A, [q[0], q[1], 0]), xf(B, [q[0], q[1], 0]), xf(B, [p[0], p[1], 0])) } }
    if (caps && !closed && !open) { this.poly(pr.map(p => xf(fr[0], [p[0], p[1], 0])).reverse()); this.poly(pr.map(p => xf(fr[fr.length - 1], [p[0], p[1], 0]))) }
    return this
  }
  tube(pts: V3[], r: number | ((t: number) => number), seg = 8, closed = false) {
    const fr: M4[] = []; let up: V3 = [0, 1, 0]; const n = pts.length
    for (let i = 0; i < n; i++) { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], f = nrm(sub(b, a)); if (Math.abs(dot(f, up)) > 0.98) up = [f[1], f[2], f[0]]; const x = nrm(cross(up, f)), y = cross(f, x); up = y; const R = typeof r === 'number' ? r : r(i / (n - 1)); fr.push(basis([x[0] * R, x[1] * R, x[2] * R], [y[0] * R, y[1] * R, y[2] * R], f, pts[i])) }
    const pr: [number, number][] = []; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; pr.push([Math.cos(a), Math.sin(a)]) }
    return this.sweep(pr, fr, closed)
  }
  /** contorno 2D (antihorario) extruido en z [-d/2,d/2] con bisel */
  extrude(sh: [number, number][], d: number, bev = 0.03, holes: [number, number][][] = [], tris?: number[], all?: [number, number][]) {
    const z = d / 2, off = (pts: [number, number][], k: number) => pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; let e1x = p[0] - a[0], e1y = p[1] - a[1], e2x = b[0] - p[0], e2y = b[1] - p[1]; const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1; const nx = -(e1y / l1 + e2y / l2), ny = e1x / l1 + e2x / l2, q = Math.hypot(nx, ny) || 1, cs = Math.max(0.4, q / 2); return [p[0] + nx / q * k / cs, p[1] + ny / q * k / cs] as [number, number] })
    const rings = [sh, ...holes]
    const inn = rings.map(r => off(r, bev))
    for (let k = 0; k < rings.length; k++) { const r = rings[k], q = inn[k], n = r.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad([r[i][0], r[i][1], -z + bev], [r[j][0], r[j][1], -z + bev], [r[j][0], r[j][1], z - bev], [r[i][0], r[i][1], z - bev]); if (bev > 0) { this.quad([r[i][0], r[i][1], z - bev], [r[j][0], r[j][1], z - bev], [q[j][0], q[j][1], z], [q[i][0], q[i][1], z]); this.quad([q[i][0], q[i][1], -z], [q[j][0], q[j][1], -z], [r[j][0], r[j][1], -z + bev], [r[i][0], r[i][1], -z + bev]) } } }
    const flat = inn.flat(); const T3 = tris ?? earclip(inn[0], inn.slice(1))
    for (let i = 0; i < T3.length; i += 3) { const a = flat[T3[i]], b = flat[T3[i + 1]], c = flat[T3[i + 2]]; this.tri([a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z]); this.tri([c[0], c[1], -z], [b[0], b[1], -z], [a[0], a[1], -z]) }
    return this
  }
  merge(g: G, m: M4 = I4) { const M = mul(this.M, m); for (let i = 0; i < g.p.length; i += 3) { const q = xf(M, [g.p[i], g.p[i + 1], g.p[i + 2]]); this.p.push(q[0], q[1], q[2]) } const flip = det3(M) < 0; for (const v of g.c) this.c.push(v); for (const v of g.m) this.m.push(v); for (const v of g.sg) this.sg.push(v); if (flip) this.flipFrom(this.sg.length - g.sg.length); return this }
  private flipFrom(t0: number) { for (let t = t0; t < this.sg.length; t++) { const a = t * 9; for (let k = 0; k < 3; k++) { const v = this.p[a + 3 + k]; this.p[a + 3 + k] = this.p[a + 6 + k]; this.p[a + 6 + k] = v } const b = t * 12; for (let k = 0; k < 4; k++) { let v = this.c[b + 4 + k]; this.c[b + 4 + k] = this.c[b + 8 + k]; this.c[b + 8 + k] = v; v = this.m[b + 4 + k]; this.m[b + 4 + k] = this.m[b + 8 + k]; this.m[b + 8 + k] = v } } }
  get tris() { return this.sg.length }

  /** normales por ángulo + soldado de vértices */
  mesh(): Mesh {
    const nt = this.sg.length, P = this.p
    const fn = new Float32Array(nt * 3), key = new Map<string, number[]>(), kid = new Int32Array(nt * 3)
    const ids: number[][] = []
    for (let t = 0; t < nt; t++) {
      const a = t * 9, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2]
      fn[t * 3] = uy * vz - uz * vy; fn[t * 3 + 1] = uz * vx - ux * vz; fn[t * 3 + 2] = ux * vy - uy * vx
      for (let k = 0; k < 3; k++) { const q = a + k * 3, s = Math.round(P[q] * 500) + ',' + Math.round(P[q + 1] * 500) + ',' + Math.round(P[q + 2] * 500); let l = key.get(s); if (!l) { l = []; key.set(s, l); ids.push(l); (l as any).id = ids.length - 1 } l.push(t); kid[t * 3 + k] = (l as any).id }
    }
    const pos: number[] = [], nor: number[] = [], col: number[] = [], mat: number[] = [], idx = new Uint32Array(nt * 3), weld = new Map<string, number>()
    for (let t = 0; t < nt; t++) {
      const l0 = Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1, cs = Math.cos(this.sg[t]), ax = fn[t * 3] / l0, ay = fn[t * 3 + 1] / l0, az = fn[t * 3 + 2] / l0
      for (let k = 0; k < 3; k++) {
        let nx = 0, ny = 0, nz = 0; const li = ids[kid[t * 3 + k]]
        for (const o of li) { const bx = fn[o * 3], by = fn[o * 3 + 1], bz = fn[o * 3 + 2], lb = Math.hypot(bx, by, bz) || 1; if ((bx * ax + by * ay + bz * az) / lb >= cs - 1e-4) { nx += bx; ny += by; nz += bz } }
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
        const q = t * 9 + k * 3, c = (t * 3 + k) * 4
        const C = [this.c[c], this.c[c + 1], this.c[c + 2], this.c[c + 3]].map(v => Math.max(0, Math.min(255, Math.round(v * 255)))), M = [Math.round(this.m[c] * 255), Math.round(this.m[c + 1] * 255), Math.round(this.m[c + 2] * 255), this.m[c + 3]]
        const s = kid[t * 3 + k] + '|' + Math.round(nx * 60) + ',' + Math.round(ny * 60) + ',' + Math.round(nz * 60) + '|' + C.join() + '|' + M.join()
        let v = weld.get(s); if (v === undefined) { v = pos.length / 3; weld.set(s, v); pos.push(P[q], P[q + 1], P[q + 2]); nor.push(nx, ny, nz); col.push(...C); mat.push(...M) }
        idx[t * 3 + k] = v
      }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(col), mat: new Uint8Array(mat), idx }
  }
}
const det3 = (m: M4) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8])

import { ShapeUtils, Vector2 } from 'three'
export function earclip(o: [number, number][], holes: [number, number][][]): number[] {
  return ShapeUtils.triangulateShape(o.map(p => new Vector2(p[0], p[1])), holes.map(h => h.map(p => new Vector2(p[0], p[1])))).flat()
}
export function mergeMesh(ms: Mesh[]): Mesh {
  let v = 0, n = 0; for (const m of ms) { v += m.pos.length / 3; n += m.idx.length }
  const o: Mesh = { pos: new Float32Array(v * 3), nor: new Float32Array(v * 3), col: new Uint8Array(v * 4), mat: new Uint8Array(v * 4), idx: new Uint32Array(n) }; let a = 0, b = 0
  for (const m of ms) { o.pos.set(m.pos, a * 3); o.nor.set(m.nor, a * 3); o.col.set(m.col, a * 4); o.mat.set(m.mat, a * 4); for (let i = 0; i < m.idx.length; i++) o.idx[b + i] = m.idx[i] + a; a += m.pos.length / 3; b += m.idx.length } return o
}
