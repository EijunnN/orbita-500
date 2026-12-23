// Cueva de Cometa Glacial: cáscara cerrada de facetas biseladas + manto exterior + chimeneas de luz. Nada de huecos sin querer:
// forro y manto son dos mallas cosidas entre sí en las bocas y en el labio de cada claraboya.
import { Track } from '../../shared/track'
import { at } from '../geo/road'
import { G, add, cross, dot, hex, len, mixc, nrm, sub, type Mesh, type V3 } from '../geo/builder'
import { cl, fbm, lerp, pn, rng, ss } from '../geo/sdf'

/** marca de material: hielo tallado (lo lee GL_F) */
export const FACETA = 40
export interface Clara { s: number; l: number; rs: number; rl: number }
export interface CuevaOpt {
  tr: Track; s0: number; s1: number; tunel: (s: number) => { c: number; a: number; b: number }; claras: Clara[]
  tinte: (p: V3, c: V3, em: number) => { c: V3; em: number }; nieve: V3
}
type P2 = [number, number]
/** malla con normales puestas a mano: caras planas de verdad y biseles redondeados */
export class Talla {
  p: number[] = []; n: number[] = []; c: number[] = []; m: number[] = []; i: number[] = []
  cara(P: V3[], N: V3[], c: V3[], em: number[], ro: number) { const o = this.p.length / 3; P.forEach((p, k) => { this.p.push(...p); this.n.push(...N[k]); this.c.push(...c[k], 1); this.m.push(ro, 1, em[k], FACETA / 255) }); for (let k = 1; k < P.length - 1; k++) this.i.push(o, o + k, o + k + 1) }
  mesh(): Mesh { const b = (a: number[]) => Uint8Array.from(a, v => Math.round(cl(v) * 255)); return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), col: b(this.c), mat: b(this.m), idx: new Uint32Array(this.i) } }
}
const newell = (P: V3[]): V3 => { const n: V3 = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]) } return nrm(n) }
/** Delaunay incremental (Bowyer-Watson); unos miles de puntos */
function delaunay(p: P2[]): [number, number, number][] {
  const n = p.length, q = [...p, [-1e4, -1e4], [1e4, -1e4], [0, 2e4]] as P2[]; type Tr = { v: [number, number, number]; x: number; y: number; r: number }
  const mk = (a: number, b: number, c: number): Tr => { const [ax, ay] = q[a], bx = q[b][0] - ax, by = q[b][1] - ay, cx = q[c][0] - ax, cy = q[c][1] - ay, d = 2 * (bx * cy - by * cx) || 1e-12, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, ux = (cy * b2 - by * c2) / d, uy = (bx * c2 - cx * b2) / d; return { v: [a, b, c], x: ax + ux, y: ay + uy, r: ux * ux + uy * uy } }
  let ts = [mk(n, n + 1, n + 2)]
  for (let i = 0; i < n; i++) {
    const [x, y] = q[i], ed = new Map<string, [number, number]>(), keep: Tr[] = []
    for (const t of ts) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy < t.r - 1e-9) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = t.v[a], w = t.v[b], rv = w + ',' + u; if (ed.has(rv)) ed.delete(rv); else ed.set(u + ',' + w, [u, w]) } else keep.push(t) }
    for (const [a, b] of ed.values()) keep.push(mk(a, b, i)); ts = keep
  }
  return ts.filter(t => t.v.every(v => v < n)).map(t => t.v)
}

export function cueva(o: CuevaOpt): { liso: G; talla: Talla; techo: (s: number, l: number) => number; claras: { p: V3; r: number }[] } {
  const { tr, tunel } = o, R = rng(91), KS = 3.1, KV = 3.9, PER = 50, N = 2.5, H0 = -3.4, L = o.s1 - o.s0, X1 = L / KS, Y1 = PER / KV
  // sección: u 0 = pie derecho, 1 = pie izquierdo; e = separación hacia fuera
  const sec = (s: number, u: number, e: number): [number, number] => {
    const q = tunel(s), t = Math.PI * u, C = Math.cos(t), S = Math.sin(t), r = (Math.abs(C) ** N + Math.abs(S) ** N) ** (-1 / N), a = q.a, b = q.b - H0
    const nx = Math.sign(C) * Math.abs(r * C) ** (N - 1) / a, ny = Math.abs(r * S) ** (N - 1) / b, l = Math.hypot(nx, ny) || 1
    return [q.c + a * r * C + nx / l * e, H0 + b * r * S + ny / l * e]
  }
  const uDe = (s: number, l: number) => { let b = 0, d = 1e9; for (let i = 20; i <= 80; i++) { const q = Math.abs(sec(s, i / 100, 0)[0] - l); if (q < d) { d = q; b = i / 100 } } return b }
  const W = (s: number, u: number, e: number): V3 => { const [l, h] = sec(s, u, e); return at(tr, s, l, h) }
  const ribs: number[] = []; for (let s = o.s0 + 15; s < o.s1 - 8; s += 23 + 5 * R()) if (o.claras.every(c => Math.abs(c.s - s) > c.rs + 3)) ribs.push(s)
  // ---------- claraboyas ----------
  const cla = o.claras.map(c => ({ ...c, u0: uDe(c.s, c.l), ring: [] as P2[], ids: [] as number[] }))
  const enCla = (s: number, u: number, m: number) => cla.some(c => Math.hypot((s - c.s) / (c.rs + m), (u - c.u0) * PER / (c.rl + m)) < 1)
  const X = (s: number) => (s - o.s0) / KS, Y = (u: number) => u * PER / KV, eje = (s: number): V3 => { const q = tunel(s); return at(tr, s, q.c, 3.5) }
  // ---------- semillas: cada una es una cara tallada con su propio plano ----------
  const sem: P2[] = [], cel = new Map<number, P2[]>(), key = (x: number, y: number) => Math.floor(x) * 1000 + Math.floor(y)
  for (let i = 0; i < 40000; i++) { const x = R() * X1, y = R() * Y1; if (x < 0.4 || x > X1 - 0.4 || y < 0.4 || y > Y1 - 0.4) continue; const r = 0.72 + 0.5 * ss(-0.35, 0.35, fbm(x * 0.17, y * 0.2, 3, 2)); let ok = true; for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) for (const q of cel.get(key(x + a, y + b)) ?? []) if (Math.hypot(q[0] - x, q[1] - y) < r) { ok = false; break } if (!ok) continue; const k = key(x, y); let l = cel.get(k); if (!l) cel.set(k, l = []); l.push([x, y]); sem.push([x, y]) }
  const nS = sem.length, plano = sem.map(([x, y]) => { const s = o.s0 + x * KS, u = y * KV / PER; let e = 1.3 * fbm(s * 0.05, u * 3, 4, 2) + (R() - 0.5) * 1.5; for (const r of ribs) e -= 1.8 * Math.exp(-(((s - r) / 2.4) ** 2)) * ss(0.02, 0.2, Math.min(u, 1 - u)); return { e, gx: (R() - 0.5) * 0.95, gy: (R() - 0.5) * 0.8 } })
  const eDe = (i: number, x: number, y: number) => { const p = plano[i], u = y * KV / PER, e = p.e + p.gx * (x - sem[i][0]) * 1.2 + p.gy * (y - sem[i][1]) * 1.4, [, h] = sec(o.s0 + x * KS, u, 0); return Math.max(e, h < 7 ? -1.05 : -2.3) }
  // reflejos en los bordes: las celdas acaban justo en ellos
  const todo = sem.slice(); for (const [x, y] of sem) { const xs = [x, ...(x < 3 ? [-x] : []), ...(x > X1 - 3 ? [2 * X1 - x] : [])], ys = [y, ...(y < 3 ? [-y] : []), ...(y > Y1 - 3 ? [2 * Y1 - y] : [])]; for (const a of xs) for (const b of ys) if (a !== x || b !== y) todo.push([a, b]) }
  const T1 = delaunay(todo.map(([x, y]) => [x + 1e-6 * R(), y + 1e-6 * R()])), cc = T1.map(([a, b, c]): P2 => { const [ax, ay] = todo[a], bx = todo[b][0] - ax, by = todo[b][1] - ay, cx = todo[c][0] - ax, cy = todo[c][1] - ay, d = 2 * (bx * cy - by * cx) || 1e-9, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy; return [ax + (cy * b2 - by * c2) / d, ay + (bx * c2 - cx * b2) / d] })
  // esquinas casi juntas se funden
  const pa = cc.map((_, i) => i), fi = (i: number): number => pa[i] === i ? i : pa[i] = fi(pa[i]), bin = new Map<number, number[]>(), borde = (q: P2) => (Math.abs(q[0]) < 1e-3 || Math.abs(q[0] - X1) < 1e-3 ? 1 : 0) + (Math.abs(q[1]) < 1e-3 || Math.abs(q[1] - Y1) < 1e-3 ? 2 : 0)
  cc.forEach((q, i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of bin.get(key(q[0] + a, q[1] + b)) ?? []) if (Math.hypot(cc[j][0] - q[0], cc[j][1] - q[1]) < 0.3) { const x = fi(i), y = fi(j); if (x !== y) { if (borde(cc[x]) > borde(cc[y])) pa[y] = x; else pa[x] = y } } const k = key(q[0], q[1]); let l = bin.get(k); if (!l) bin.set(k, l = []); l.push(i) })
  const celdas: number[][] = sem.map(() => []); T1.forEach((t2, i) => { for (const v of t2) if (v < nS && !celdas[v].includes(fi(i))) celdas[v].push(fi(i)) })
  celdas.forEach((c, i) => c.sort((a, b) => Math.atan2(cc[a][1] - sem[i][1], cc[a][0] - sem[i][0]) - Math.atan2(cc[b][1] - sem[i][1], cc[b][0] - sem[i][0])))
  const hueco = sem.map(([x, y]) => cla.findIndex(c => Math.hypot((o.s0 + x * KS - c.s) / c.rs, (y * KV / PER - c.u0) * PER / c.rl) < 1))
  const vec = new Map<number, Set<number>>(), us = new Map<number, number[]>(); celdas.forEach((c, i) => c.forEach((a, k) => { const b = c[(k + 1) % c.length]; for (const [p, q] of [[a, b], [b, a]]) { let l = vec.get(p); if (!l) vec.set(p, l = new Set()); l.add(q) } let u = us.get(a); if (!u) us.set(a, u = []); u.push(i) }))
  // ---------- grietas: caminos por las aristas; ahí las caras se separan y el fondo queda hondo y encendido ----------
  const ek = (a: number, b: number) => a < b ? a * 1e6 + b : b * 1e6 + a, gri = new Map<number, number>(), hond = new Map<number, number>()
  const NG = Math.round(L / 8.5); for (let g = 0; g < NG; g++) {
    const x0 = 1.5 + (g + 0.6 * R()) / NG * (X1 - 3), sd = g % 2 ? 1 : -1, y0 = sd > 0 ? 0.9 + R() * 2.4 : Y1 - 0.9 - R() * 2.4, a = 0.45 + R() * 0.8, dx = Math.cos(a) * (R() < 0.5 ? -1 : 1), dy = Math.sin(a) * sd, n = 5 + Math.floor(R() * 7), w0 = 0.24 + R() * 0.3
    let c = -1, bd = 9; for (const k of vec.keys()) { const d = Math.hypot(cc[k][0] - x0, cc[k][1] - y0); if (d < bd && !hond.has(k)) { bd = d; c = k } } const cam = [c]
    while (cam.length < n) { let m = -1, md = 0.1; for (const q of vec.get(c)!) { const vx = cc[q][0] - cc[c][0], vy = cc[q][1] - cc[c][1], l = Math.hypot(vx, vy) || 1, d = (vx * dx + vy * dy) / l; if (d > md && !hond.has(q) && !cam.includes(q) && !borde(cc[q]) && !enCla(o.s0 + cc[q][0] * KS, cc[q][1] * KV / PER, 2.5)) { md = d; m = q } } if (m < 0) break; cam.push(m); c = m }
    if (cam.length > 3) cam.forEach((q, i) => { const w = w0 * Math.sin(Math.PI * (i + 0.35) / cam.length) ** 0.6; hond.set(q, i && i < cam.length - 1 ? w : 0.05); if (i) gri.set(ek(cam[i - 1], q), w) })
  }
  // ---------- luz horneada: claraboyas y bocas ----------
  const boca = cla.map(c => { const [l, h] = sec(c.s, c.u0, 0); return { p: at(tr, c.s, l, h + 1), r: (c.rs + c.rl) / 2 } })
  const luz = (p: V3, n: V3) => { let e = 0; for (const b of boca) { const d = sub(b.p, p), l = len(d); e += (b.r * b.r) / (l * l + b.r * b.r * 0.8) * (0.3 + 0.7 * Math.max(0, dot(n, d) / l)) } return e }
  const talla = new Talla(), liso = new G()
  const A0 = hex('#0C4480'), A1 = hex('#1A7DB8'), A2 = hex('#5CC2DD'), A3 = hex('#BDF1F5'), V0 = hex('#3448B4'), FI = hex('#35D6F2'), GO = hex('#082A58')
  const eO = (k: number) => { const u = us.get(k)!; let e = 0; for (const i of u) e += eDe(i, cc[k][0], cc[k][1]) / u.length; return e + (hond.has(k) ? 0.45 + hond.get(k)! * 3 : 0) }
  const Oc = new Map<number, V3>(); for (const k of vec.keys()) Oc.set(k, W(o.s0 + cc[k][0] * KS, cc[k][1] * KV / PER, eO(k)))
  const metros = (q: P2): P2 => [q[0] * KS, q[1] * KV]
  celdas.forEach((c, i) => {
    if (hueco[i] >= 0 || c.length < 3) return; const P2s = c.map(k => metros(cc[k])), n = c.length, ce: P2 = [0, 0]; for (const p of P2s) { ce[0] += p[0] / n; ce[1] += p[1] / n }
    const di = c.map((k, j) => { const w = gri.get(ek(k, c[(j + 1) % n])); return w !== undefined ? w : 0.13 }), lin = P2s.map((p, j) => { const q = P2s[(j + 1) % n], vx = q[0] - p[0], vy = q[1] - p[1], l = Math.hypot(vx, vy) || 1; let nx = -vy / l, ny = vx / l; if ((ce[0] - p[0]) * nx + (ce[1] - p[1]) * ny < 0) { nx = -nx; ny = -ny } return { nx, ny, d: nx * p[0] + ny * p[1] + di[j] } })
    const Is = P2s.map((p, j): P2 => { const a = lin[(j + n - 1) % n], b = lin[j], dt = a.nx * b.ny - a.ny * b.nx; let q: P2 = Math.abs(dt) > 0.15 ? [(a.d * b.ny - b.d * a.ny) / dt, (a.nx * b.d - b.nx * a.d) / dt] : [p[0] + (a.nx + b.nx) * 0.5 * di[j], p[1] + (a.ny + b.ny) * 0.5 * di[j]]; const dx = q[0] - p[0], dy = q[1] - p[1], cx = ce[0] - p[0], cy = ce[1] - p[1], l = Math.hypot(dx, dy), m = Math.hypot(cx, cy) * 0.6; if (l > m) q = [p[0] + cx * 0.6, p[1] + cy * 0.6]; return q })
    let I = Is.map(q => W(o.s0 + q[0], q[1] / PER, eDe(i, q[0] / KS, q[1] / KV))), O = c.map(k => Oc.get(k)!), ids = c.slice(); const s = o.s0 + sem[i][0] * KS, cen: V3 = [0, 0, 0]; for (const p of I) for (let k = 0; k < 3; k++) cen[k] += p[k] / n
    let N = newell(I), rot = di; if (dot(N, sub(eje(s), cen)) < 0) { I = I.reverse(); O = O.slice().reverse(); ids = ids.reverse(); rot = ids.map((_, j) => di[(n - 2 - j + n) % n]); N = newell(I) }
    const r = R(), r2 = R(), al = Math.sin(Math.PI * sem[i][1] / Y1); let q = r < 0.55 ? mixc(A0, A1, r / 0.55) : mixc(A1, A2, (r - 0.55) * 1.5); q = mixc(q, V0, r2 < 0.2 ? 0.45 : 0); q = mixc(q, A3, ss(0.88, 1, r2) * 0.5); const L0 = luz(cen, N), bo = Math.exp(-Math.min(s - o.s0, o.s1 - s) / 9), em = 0.17 + 0.12 * r + 0.18 * cl(L0) + 0.1 * bo + 0.05 * al, t2 = o.tinte(cen, q, em); q = t2.c
    talla.cara(I, I.map(() => N), I.map((_, j) => mixc(q, A2, 0.1 * (j % 3))), I.map(() => t2.em), 0.08 + 0.2 * r2)
    const cb = mixc(q, A3, 0.2 + 0.3 * r); for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, P = [I[j], O[j], O[k], I[k]], g = rot[j] > 0.14 || gri.has(ek(ids[j], ids[k])), M = newell(P), sg = dot(M, N) < 0 && !g ? -1 : 1, m: V3 = [M[0] * sg, M[1] * sg, M[2] * sg], hj = hond.get(ids[j]) ?? 0, hk = hond.get(ids[k]) ?? 0, el = (h: number) => h > 0.06 ? 0.86 + 0.14 * cl(h / 0.35) : t2.em + 0.03
      if (g) { talla.cara(P, [m, m, m, m], [mixc(q, GO, 0.7), FI, FI, mixc(q, GO, 0.7)], [0.12, Math.max(el(hj), 0.55), Math.max(el(hk), 0.55), 0.12], 0.12); continue }
      const mo = nrm(add(m, N)); talla.cara(P, [N, mo, mo, N], [q, hj > 0.06 ? FI : cb, hk > 0.06 ? FI : cb, q], [t2.em, el(hj), el(hk), t2.em], 0.18)
    }
  })
  // contorno ordenado del hueco de cada claraboya
  cla.forEach((c, k) => { const ed = new Map<number, number>(); celdas.forEach((ce, i) => { if (hueco[i] !== k) return; ce.forEach((a, j) => { const b = ce[(j + 1) % ce.length], ot = us.get(a)!.some(q => q !== i && hueco[q] !== k && celdas[q].includes(b)); if (ot) ed.set(a, b) }) }); let a = [...ed.keys()][0]; const a0 = a; do { c.ids.push(a); c.ring.push([o.s0 + cc[a][0] * KS, cc[a][1] * KV / PER]); a = ed.get(a)! } while (a !== a0 && a !== undefined && c.ids.length < 60) })
  const emite = (P: V3[], c: V3[], em: number[], ro: number) => { const n = newell(P); talla.cara(P, P.map(() => n), c, em, ro) }
  const dentro = (s: number, u: number, k: number) => { let r = false; const g = cla[k].ring; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > u) !== (g[j][1] > u) && s < (g[j][0] - g[i][0]) * (u - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) r = !r; return r }
  // ---------- manto exterior: nieve lisa sobre costillas de hielo ----------
  const nx = Math.round(L / 3.4), ny = 22, ext: { s: number; u: number; k: 'n' | 'c' }[] = []; for (const c of cla) for (const [s, u] of c.ring) ext.push({ s, u, k: 'c' })
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const s = o.s0 + i / nx * L, u = j / ny; if (!enCla(s, u, 1.3)) ext.push({ s, u, k: 'n' }) }
  const Ee = (s: number, u: number) => 4.8 + 1.9 * fbm(s * 0.045, u * 2.5, 9, 3) + 1.1 * Math.sin(Math.PI * u) - 2.2 * Math.exp(-Math.min(s - o.s0, o.s1 - s) / 4), ex = ext.map(p => W(p.s, p.u, Ee(p.s, p.u) + (p.k === 'c' ? 1.1 : 0)))
  for (let i = 0; i < ex.length; i++) { const u = ext[i].u; if (u < 0.01 || u > 0.99) ex[i][1] -= 7 }
  const NV = o.nieve, HI: V3 = hex('#4FB4DC'); liso.crease = 1.3
  for (const t of delaunay(ext.map(p => [X(p.s) + 1e-4 * R(), Y(p.u) + 1e-4 * R()]))) {
    const s = (ext[t[0]].s + ext[t[1]].s + ext[t[2]].s) / 3, u = (ext[t[0]].u + ext[t[1]].u + ext[t[2]].u) / 3; if (cla.some((_, i) => dentro(s, u, i))) continue; let a = t; let n = cross(sub(ex[a[1]], ex[a[0]]), sub(ex[a[2]], ex[a[0]])); if (dot(n, sub(ex[a[0]], eje(s))) < 0) { a = [a[0], a[2], a[1]]; n = [-n[0], -n[1], -n[2]] } n = nrm(n)
    const f = ss(0.3, 0.55, n[1] + 0.2 * pn(s * 0.2, u * 9, 3)); liso.set({ c: mixc(HI, NV, f), ro: lerp(0.18, 0.6, f), me: 1 - f, em: 0.2 * (1 - f), det: 6 }); liso.tri(ex[a[0]], ex[a[1]], ex[a[2]])
  }
  // ---------- labio de las claraboyas: hielo grueso, estrechado a media altura, con reborde de nieve ----------
  cla.forEach((c, k) => {
    const NC = c.ids.length, o0 = cla.slice(0, k).reduce((a, q) => a + q.ids.length, 0), dn = c.ids.map(q => Oc.get(q)!), up = ex.slice(o0, o0 + NC), ce = (r: V3[]): V3 => { const q: V3 = [0, 0, 0]; for (const p of r) for (let i = 0; i < 3; i++) q[i] += p[i] / NC; return q }, C0 = ce(dn), C1 = ce(up)
    const ring = (t: number, w: number, j: number) => dn.map((p, i) => { const c0: V3 = [lerp(C0[0], C1[0], t), lerp(C0[1], C1[1], t), lerp(C0[2], C1[2], t)], q: V3 = [lerp(p[0], up[i][0], t), lerp(p[1], up[i][1], t), lerp(p[2], up[i][2], t)], z = w * (1 + 0.1 * pn(i * 1.7, j * 3.1, k * 5)); return [c0[0] + (q[0] - c0[0]) * z, c0[1] + (q[1] - c0[1]) * z, c0[2] + (q[2] - c0[2]) * z] as V3 })
    const rs = [dn, ring(0.16, 0.9, 1), ring(0.42, 0.8, 2), ring(0.75, 0.86, 3)], cs = [hex('#2FA4CF'), hex('#6FD6EA'), hex('#B8F1F4'), hex('#E6FAF6')], es = [0.34, 0.42, 0.46, 0.48]
    for (let j = 0; j < 3; j++) for (let i = 0; i < NC; i++) { const q = (i + 1) % NC, v = [rs[j][i], rs[j][q], rs[j + 1][q], rs[j + 1][i]]; for (const [a, b, d] of (i + j) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { let P = [v[a], v[b], v[d]], I = [a, b, d]; const n = cross(sub(P[1], P[0]), sub(P[2], P[0])), m: V3 = [lerp(C0[0], C1[0], j / 3), lerp(C0[1], C1[1], j / 3), lerp(C0[2], C1[2], j / 3)]; if (dot(n, sub(m, P[0])) < 0) { P = [P[0], P[2], P[1]]; I = [a, d, b] } const lv = I.map(x => x > 1 ? j + 1 : j); emite(P, lv.map(x => cs[x]), lv.map(x => es[x]), 0.12) } }
    // nieve amontonada en el borde de arriba
    const u1 = ring(1, 0.98, 4).map(p => add(p, [0, 0.7, 0])), sn = [rs[3], u1, up]; liso.set({ c: NV, ro: 0.6, me: 0, em: 0, det: 6 }); for (let j = 0; j < 2; j++) for (let i = 0; i < NC; i++) { const q = (i + 1) % NC, v = [sn[j][i], sn[j][q], sn[j + 1][q], sn[j + 1][i]], n = cross(sub(v[1], v[0]), sub(v[2], v[0])), ref = j ? [0, 1, 0] as V3 : sub(C1, v[0]); if (dot(n, ref) > 0) liso.quad(v[0], v[1], v[2], v[3]); else liso.quad(v[3], v[2], v[1], v[0]) }
  })
  // ---------- bocas: dovelas de hielo que cosen forro y manto ----------
  for (const k of [0, 1]) {
    const s = k ? o.s1 : o.s0, dr = k ? 1 : -1, b = [...vec.keys()].filter(q => Math.abs(cc[q][0] - (k ? X1 : 0)) < 1e-3).sort((x, y) => cc[x][1] - cc[y][1]).map(q => ({ q, u: cl(cc[q][1] / Y1) })), n = b.length - 1, f = (i: number, e: number, d: number): V3 => W(s + dr * d, b[i].u, e), d1 = b.map((_, i) => 1.1 + 1.3 * Math.abs(pn(i * 0.8, k * 7, 2)) + (i % 2) * 0.5)
    const r0 = b.map(q => Oc.get(q.q)!), r1 = b.map((_, i) => f(i, 0.5 - 0.5 * R(), d1[i])), r2 = b.map((_, i) => f(i, 2.1 + 0.4 * R(), d1[i] * 1.15)), r3 = b.map((q) => { const p = W(s, q.u, Ee(s, q.u)); if (q.u < 0.01 || q.u > 0.99) p[1] -= 7; return p }), rr = [r0, r1, r2, r3]
    const fw = nrm(sub(at(tr, s + dr, 0, 0), at(tr, s, 0, 0)))
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) for (const T of (i + j) % 2 ? [[[j, i], [j, i + 1], [j + 1, i + 1]], [[j, i], [j + 1, i + 1], [j + 1, i]]] : [[[j, i], [j, i + 1], [j + 1, i]], [[j, i + 1], [j + 1, i + 1], [j + 1, i]]]) {
      let P = T.map(([a, c]) => rr[a][c]); let nn = cross(sub(P[1], P[0]), sub(P[2], P[0])); const ref = j ? fw : sub(eje(s), P[0]); if (dot(nn, ref) < 0) { P = [P[0], P[2], P[1]]; nn = [-nn[0], -nn[1], -nn[2]] } nn = nrm(nn)
      if (j === 2 && nn[1] > 0.25) { liso.set({ c: NV, ro: 0.6, me: 0, em: 0, det: 6 }); liso.tri(P[0], P[1], P[2]); continue }
      const r = R(), c = mixc(mixc(A1, A2, r), A3, r > 0.75 ? 0.5 : 0.1); emite(P, [c, c, mixc(c, A3, 0.3)], [0.2 + r * 0.08, 0.24, 0.3], 0.12)
    }
    // remate de nieve: el manto liso acaba en r3; se cose con su última fila
    const ult = Array.from({ length: ny + 1 }, (_, j) => { const p = W(s, j / ny, Ee(s, j / ny)); if (j === 0 || j === ny) p[1] -= 7; return p })
    liso.set({ c: NV, ro: 0.6, me: 0, em: 0, det: 6 }); let a = 0, c = 0; while (a < n || c < ny) { const av = c >= ny || (a < n && b[a + 1].u <= (c + 1) / ny), P = av ? [r3[a], r3[a + 1], ult[c]] : [ult[c], ult[c + 1], r3[a]]; const nn = cross(sub(P[1], P[0]), sub(P[2], P[0])); if (len(nn) > 1e-5) { liso.tri(P[0], P[1], P[2]); liso.tri(P[0], P[2], P[1]) } if (av) a++; else c++ }
  }
  // ---------- columnas talladas de la galería ----------
  const techo = (s: number, l: number) => sec(s, uDe(s, l), 0)[1]
  return { liso, talla, techo, claras: boca }
}
/** columna de hielo de suelo a techo, estrecha a media altura */
export function columna(g: Talla, tr: Track, s: number, l: number, h0: number, h1: number, r: number, seed: number, tinte: CuevaOpt['tinte']) {
  const R = rng(seed * 13 + 5), n = 7, m = 6, c0 = hex('#1877B4'), c1 = hex('#8FE3EE'), P = Array.from({ length: m + 1 }, (_, j) => { const t = j / m, w = r * (0.72 + 2.6 * Math.abs(t - 0.45) ** 2.2 * 2); return Array.from({ length: n }, (_, i) => { const a = (i + (j % 2) * 0.5) / n * 6.2832, q = w * (0.82 + 0.36 * R()); return at(tr, s + Math.cos(a) * q, l + Math.sin(a) * q, lerp(h0, h1, t + (j && j < m ? (R() - 0.5) * 0.06 : 0))) }) })
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = (i + 1) % n, v = [P[j][i], P[j][q], P[j + 1][q], P[j + 1][i]]; for (const T of j % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { let p = T.map(x => v[x]); const ax = at(tr, s, l, lerp(h0, h1, (j + 0.5) / m)); if (dot(cross(sub(p[1], p[0]), sub(p[2], p[0])), sub(p[0], ax)) < 0) p = [p[0], p[2], p[1]]; const t = tinte(p[0], mixc(c0, c1, R() * 0.8), 0.22 + 0.12 * R()); const nn = newell(p); g.cara(p, [nn, nn, nn], [t.c, t.c, t.c], [t.em, t.em, t.em], 0.1 + 0.1 * R()) } }
}
