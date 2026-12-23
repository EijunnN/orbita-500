// Campo de terreno, nieve y piezas de hielo propias de Cometa Glacial.
import { Track } from '../../shared/track'
import { G, mixc, mul, T, xf, nrm, add, sub, cross, basis, hex, type M4, type Mesh, type Mt, type V3 } from '../geo/builder'
import * as K from '../geo/kit'
import { MeshoptSimplifier } from 'meshoptimizer'
import { compact } from '../geo/pack'
import { cl, fbm, lerp, pn, rng, smax, smin, ss, surfaceNets, vor, type Paint } from '../geo/sdf'
import { sample, type Field } from './terrain'

/** material nieve/hielo: me = cuánto es hielo, em = luz interior */
export const GL = (c: string | V3, ice = 0, em = 0, ro = 0.6): Mt => ({ c: typeof c === 'string' ? hex(c) : c, ro, me: ice, em, det: 6 })
export const NIEVE = GL('#DCE5F1')

export interface CampoOpt { margin: number; cell: number; blend: number; hills: (x: number, z: number, d: number, ins: boolean, base: number) => number; skip: (i: number) => boolean; override: (i: number) => number | null }
/** como terrain.field, pero la altura lejana interpola la de toda la pista (aquí hay 40 m de desnivel) */
export function campo(tr: Track, o: CampoOpt): Field {
  const c = o.cell; let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9
  for (let i = 0; i < tr.n; i++) { ax = Math.min(ax, tr.P[i * 3]); bx = Math.max(bx, tr.P[i * 3]); az = Math.min(az, tr.P[i * 3 + 2]); bz = Math.max(bz, tr.P[i * 3 + 2]) }
  const x0 = Math.floor(ax - o.margin), z0 = Math.floor(az - o.margin), nx = Math.ceil((bx + o.margin - x0) / c) + 1, nz = Math.ceil((bz + o.margin - z0) / c) + 1, N = nx * nz
  const A = () => new Float32Array(N), F: Field = { x0, z0, nx, nz, c, H: A(), D: A(), E: A(), In: A(), S: A(), Lat: A(), Hw: A() }
  const poly: [number, number][] = []; for (let i = 0; i < tr.n; i += 4) poly.push([tr.P[i * 3], tr.P[i * 3 + 2]])
  const inside = (x: number, z: number) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < (poly[j][0] - poly[i][0]) * (z - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) r = !r; return r }
  const hAt = (i: number) => o.override(i) ?? tr.P[i * 3 + 1]
  const ks: number[] = []; for (let i = 0; i < tr.n; i += 9) if (!o.skip(i)) ks.push(i)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * c, z = z0 + j * c, q = i + j * nx
    // base suave por distancia inversa
    let sb = 0, wb = 0, k0 = 0, d0 = 1e9; for (const k of ks) { const dx = x - tr.P[k * 3], dz = z - tr.P[k * 3 + 2], d = dx * dx + dz * dz, w = 1 / (d + 500) ** 1.6; sb += w * hAt(k); wb += w }
    for (let k = 0; k < tr.n; k += 6) { const dx = x - tr.P[k * 3], dz = z - tr.P[k * 3 + 2], d = dx * dx + dz * dz; if (d < d0) { d0 = d; k0 = k } }
    const base = sb / wb; let bd = 1e9, bs = 0, bl = 0, bw = 8, sw = 0, sh = 0
    const near = d0 < 80 * 80
    if (near) for (let a = 0; a < tr.n; a += 1) {
      const p = a * 3, dx = x - tr.P[p], dz = z - tr.P[p + 2], d2 = dx * dx + dz * dz; if (d2 > d0 + 2800 && d2 > 1400) continue
      const rl = Math.hypot(tr.R[p], tr.R[p + 2]) || 1, d = Math.sqrt(d2), side = dx * tr.R[p] + dz * tr.R[p + 2], lim = (side > 0 ? tr.limR(a) : tr.limL(a)) * rl, e = d - lim
      if (e < bd && tr.solid[a]) { bd = e; bs = a * tr.ds; bl = side; bw = lim }
      if (o.skip(a)) continue
      const la = cl(side / rl, -tr.limL(a) - 0.4, tr.limR(a) + 0.4), h = o.override(a) ?? tr.P[p + 1] + tr.R[p + 1] * la, w = 1 / (Math.max(e, 0) + 0.8) ** 3; sw += w; sh += w * h
    }
    if (bd > 1e8) { const k = k0; bd = Math.sqrt(d0) - tr.limL(k); bs = k * tr.ds }
    const ins = inside(x, z), nr = sw > 0 ? sh / sw : base, t = ss(1.2, o.blend, bd)
    F.In[q] = ins ? 1 : 0; F.S[q] = bs; F.Lat[q] = bl; F.Hw[q] = bw; F.D[q] = bd
    F.H[q] = (nr - 0.5 - 0.5 * ss(-1, -4, bd)) * (1 - t) + (base + o.hills(x, z, bd, ins, base)) * t
  }
  return F
}

/** almohada de nieve sobre un rectángulo w×d centrado, apoyada en y=0 */
export function almohada(g: G, w: number, d: number, h: number, seed = 1, nx = 0, nz = 0) {
  nx ||= Math.max(4, Math.min(16, Math.round(w / 0.9))); nz ||= Math.max(3, Math.min(8, Math.round(d / 0.9)))
  const P = (i: number, j: number): V3 => { const u = i / nx * 2 - 1, v = j / nz * 2 - 1, e = Math.pow(Math.max(0, (1 - Math.abs(u) ** 6) * (1 - Math.abs(v) ** 4)), 0.4), n = 1 + pn(i * 0.55 + seed * 3.1, seed, j * 0.6) * 0.6; const ov = 1.04 + 0.03 * pn(i * .7, seed + 4, j * .7); return [u * w / 2 * ov, e * h * n - (1 - e) * h * 0.45, v * d / 2 * ov] }
  g.set(NIEVE); const cr = g.crease; g.crease = 1.4; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) g.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); g.crease = cr
}
/** casquete de nieve sobre una cúpula de radio r */
export function casquete(g: G, r: number, h: number, seed = 1, cover = 0.75, seg = 20) {
  const M = 6, P = (i: number, j: number): V3 => { const a = i / seg * Math.PI * 2, wv = 1 + 0.22 * pn(Math.cos(a) * 1.7 + seed, seed, Math.sin(a) * 1.7), b = j / M * cover * wv, k = r + h * Math.sqrt(Math.max(0, 1 - (j / M) ** 3)) - (j === M ? 0.12 * h : 0); return [Math.cos(a) * Math.sin(b) * k, Math.cos(b) * k, Math.sin(a) * Math.sin(b) * k] }
  g.set(NIEVE); const cr = g.crease; g.crease = 1.4; for (let j = 0; j < M; j++) for (let i = 0; i < seg; i++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); g.crease = cr
}
/** prisma hexagonal con punta, de la base p hacia dir */
export function cristal(g: G, p: V3, dir: V3, L: number, r: number, c0: V3, c1: V3, em: number, seed = 1) {
  const R = rng(seed * 97 + 13), f = nrm(dir), up: V3 = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], x = nrm(cross(up, f)), y = cross(f, x), n = 6, a0 = R() * 6, tp = 0.68 + R() * 0.14
  const jr = Array.from({ length: n }, () => 0.82 + R() * 0.34), P = (i: number, t: number, k: number): V3 => { const a = a0 + (i % n) / n * 6.2832, q = r * k * jr[i % n]; return add(add(add(p, f, t * L), x, Math.cos(a) * q), y, Math.sin(a) * q) }
  const th = Array.from({ length: n }, () => tp + (R() - 0.5) * 0.12), tip = add(add(add(p, f, L), x, (R() - .5) * r * 0.7), y, (R() - .5) * r * 0.7), cm = mixc(c0, c1, 0.55), cr = g.crease; g.crease = 0.15
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.set(GL(c0, 1, em, 0.12)); g.quad(P(i, 0, 0.78), P(j, 0, 0.78), P(j, th[j], 1), P(i, th[i], 1), [c0, c0, cm, cm]); g.set(GL(c1, 1, em * 0.85, 0.1)); g.tri(P(i, th[i], 1), P(j, th[j], 1), tip, [cm, cm, c1]) }
  g.crease = cr
}
export const COL: Record<string, [V3, V3]> = { magenta: [hex('#D81E8C'), hex('#FF9BD6')], cian: [hex('#0FA6D8'), hex('#A6F4FF')], ambar: [hex('#F08A14'), hex('#FFE08A')], violeta: [hex('#6A35E0'), hex('#C6B0FF')] }
/** racimo: uno grande y varios alrededor */
export function racimo(g: G, at: V3, s: number, col: string, seed: number, n = 6, em = 0.62) {
  const R = rng(seed * 31 + 7), [a, b] = COL[col]
  cristal(g, add(at, [0, -0.8 * s, 0]), [R() * 0.4 - 0.2, 1, R() * 0.4 - 0.2], s * (4.6 + R() * 1.6), s * 0.82, a, b, em, seed)
  for (let i = 0; i < n; i++) { const an = i / n * 6.283 + R() * 0.7, t = 0.5 + R() * 0.75, l = s * (1.5 + R() * 2.3); cristal(g, add(at, [Math.cos(an) * s * 0.75, -0.6 * s, Math.sin(an) * s * 0.75]), [Math.cos(an) * t, 1, Math.sin(an) * t], l, s * (0.3 + R() * 0.26), a, b, em, seed * 7 + i) }
}
/** carámbano que cuelga: raíz acampanada que se funde con el techo; luz propia opcional */
export function carambano(g: G, p: V3, L: number, r: number, seed = 1, em = 0.42, k = 5) {
  const R = rng(seed + 3), cr = g.crease, c0 = hex('#B4F6F4'), c1 = hex('#25B7D8'), N = k > 5 ? 6 : 4, a0 = R() * 6, dx = (R() - 0.5) * 0.12 * L, dz = (R() - 0.5) * 0.12 * L; g.crease = 1.5; g.set(GL('#7FE3EE', 1, em, 0.1))
  const P = (i: number, j: number): V3 => { const t = (j / N) ** 1.35, a = a0 + (i % k) / k * 6.283, q = r * ((1 - t) ** 0.75 * (1 + 0.14 * Math.sin(j * 2.7 + seed)) + (k > 5 ? 1.5 : 0.35) * Math.exp(-t * 13)) * (1 + 0.16 * Math.sin(i * 2.4 + seed)); return [p[0] + Math.cos(a) * q + dx * t * t, p[1] - t * L, p[2] + Math.sin(a) * q + dz * t * t] }
  for (let j = 0; j < N; j++) { const a = mixc(c1, c0, (j / N) ** 1.5), b = mixc(c1, c0, ((j + 1) / N) ** 1.5); for (let i = 0; i < k; i++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [a, a, b, b]) } g.crease = cr
}

/** cascada congelada en local: x a lo ancho, y arriba (0 = labio), z hacia fuera */
export function cascadaHielo(W: number, H: number, seed: number, cell: number): Mesh {
  const R = rng(seed), caps: { x: number; z: number; r: number; l: number }[] = []
  for (let x = -W / 2; x <= W / 2; x += 1.15 + R() * 0.8) { const e = 1 - Math.abs(x / (W / 2)) ** 3; caps.push({ x, z: 0.6 + R() * 2.3 + e * 1.8, r: 0.8 + R() * 1.3, l: H * (0.5 + 0.45 * R() * e + 0.2 * e) }) }
  const n = 26, bin = new Map<number, typeof caps>(); for (const c of caps) for (let b = Math.floor((c.x - 5) / 4); b <= Math.floor((c.x + 5) / 4); b++) { let l = bin.get(b); if (!l) bin.set(b, l = []); l.push(c) }
  const f = (x: number, y: number, z: number) => {
    let d = 9; const wx = x + fbm(x * 0.2, y * 0.06, seed, 2) * 1.6
    for (const c of bin.get(Math.floor(x / 4)) ?? []) { const t = cl(-y / c.l), r = c.r * Math.sqrt(1 - t ** 3) * (1 + 0.18 * Math.sin(y * 0.9 + c.x * 5) + 0.12 * Math.sin(y * 2.1 + c.x)), cz = c.z * ss(-0.02, 0.12, t) * (1 + t * 0.5) - 1; const dd = Math.hypot(wx - c.x, z - cz, Math.max(0, -y - c.l, y + 0.2)) - r; d = smin(d, dd, 0.9) }
    // manto trasero y labio
    const back = Math.max(Math.abs(x) - W * 0.5 + fbm(y * 0.1, seed, x > 0 ? 1 : 5, 2) * 3, -y - H * 0.86 - fbm(x * 0.16, seed, 0, 2) * 14, y + 0.1, Math.abs(z + 1.4) - 2.3 - fbm(x * .4, y * .1, seed, 2) * 1.2 - Math.abs(pn(x * 0.5, y * 0.03, seed)) * 1.6); d = smin(d, back, 1.6)
    return d + pn(x * 1.1, y * 0.35, z * 1.1) * 0.16
  }
  void n
  const a = hex('#58C4E8'), b = hex('#D6F8FC'), c = hex('#4C82EA')
  return surfaceNets(f, [-W / 2 - 3, -H * 1.25, -3.4], [W / 2 + 3, 1.6, 9], cell, (p, nn) => { const v = fbm(p[0] * 0.35, p[1] * 0.07, seed + 2, 3), t = cl(-p[1] / H); const top = ss(0.55, 0.8, nn[1]); return { c: mixc(mixc(mixc(a, b, cl(0.45 + v * 1.4)), c, ss(0.45, 1, t) * 0.7), hex('#DCE5F1'), top), ro: 0.16, me: 1 - top, em: lerp(0.42, 0.26, t) * (1 - top), det: 6 } }, { project: 1 })
}
export interface IslaOpt { cell: number; yLo: number; yHi: number; mask: (x: number, z: number) => number; H: (x: number, z: number) => number; thick: (x: number, z: number, ind: number) => number; pared: (x: number, z: number) => number; strata: number; ledge: number; paint: Paint }
/** como terrain.island, pero junto a la grieta (pared = 1) el corte cae a plomo y acanalado, como un frente de glaciar */
export function isla(F: Field, o: IslaOpt): Mesh {
  const lay = new Map<number, number>(), h1 = (k: number) => { let v = lay.get(k); if (v === undefined) { const q = Math.sin(k * 127.1 + 3.7) * 43758.5453; v = q - Math.floor(q); lay.set(k, v) } return v }
  const n = F.nx * F.nz, M = new Float32Array(n), HH = new Float32Array(n), TH = new Float32Array(n), PA = new Float32Array(n)
  for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) { const x = F.x0 + i * F.c, z = F.z0 + j * F.c, q = i + j * F.nx; M[q] = o.mask(x, z); HH[q] = o.H(x, z); PA[q] = o.pared(x, z); TH[q] = o.thick(x, z, -M[q]) }
  const f = (x: number, y: number, z: number) => {
    const m = sample(F, M, x, z); if (m > 24) return m - 14
    const h = sample(F, HH, x, z), t = sample(F, TH, x, z), dep = h - y; let side = m
    if (m > -26) {
      const pa = sample(F, PA, x, z), w = pn(x * 0.02, y * 0.03, z * 0.02) * 1.4, u = y / o.strata + w, k = Math.floor(u), fr = u - k, off = lerp(h1(k), h1(k + 1), ss(0.78, 1, fr)) - 0.14 * Math.sin(fr * Math.PI), g = ss(0.4, 3.5, dep)
      const v = vor(x * 0.085, y * lerp(0.05, 0.022, pa), z * 0.085)
      const roca = (off - 0.35) * o.ledge + fbm(x * 0.06, y * 0.05, z * 0.06, 3) * 3.4 - (0.14 - Math.min(0.14, v[1] - v[0])) * -9 - v[2] * 1.7
      const fl = pn(x * 0.15 + 3, y * 0.012, z * 0.15), tub = (Math.abs(fl) * 4.2 - 1.5) + Math.abs(pn(x * 0.4, y * 0.025, z * 0.4)) * 1.3 + (off - 0.35) * 1.1 - v[2] * 1.5
      side += g * lerp(roca, tub, pa) + Math.max(0, dep) * lerp(0.24, 0.075, pa) - g * 1.2
    }
    return smax(smax((y - h) * 0.85, side, 1.1), (h - t) - y, 5)
  }
  return surfaceNets(f, [F.x0, o.yLo, F.z0], [F.x0 + (F.nx - 1) * F.c, o.yHi, F.z0 + (F.nz - 1) * F.c], o.cell, o.paint, { project: 2, grad: o.cell * 0.42 })
}
/** quita puntos casi alineados de un contorno cerrado (Douglas-Peucker) */
const poda = (p: [number, number][], tol: number): [number, number][] => {
  const n = p.length; let b = 0, bd = -1; for (let i = 1; i < n; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > bd) { bd = d; b = i } }
  const q = [...p, p[0]], keep = new Set([0, b]), rec = (a: number, c: number) => { let m = -1, md = tol; const [x0, y0] = q[a], dx = q[c][0] - x0, dy = q[c][1] - y0, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < c; i++) { const d = Math.abs((q[i][0] - x0) * dy - (q[i][1] - y0) * dx) / l; if (d > md) { md = d; m = i } } if (m > 0) { keep.add(m); rec(a, m); rec(m, c) } }
  rec(0, b); rec(b, n); const o = [...keep].sort((x, y) => x - y).map(i => p[i]); return o.length > 2 ? o : p
}
/** texto 3D ligero: contorno podado (con los puntos tan juntos del tipo de letra el bisel se cruza y rellena las esquinas), sin caras traseras y, si es pequeño, sin bisel */
export function letras(out: G, g: G, t: string, size: number, depth: number, o: { shear?: number; bev?: number; width?: number } = {}) {
  const q = new G(), ex = q.extrude; q.extrude = function (sh, d, bev, holes = []) { return ex.call(q, poda(sh, size * 0.011), d, bev, holes.map(h => poda(h, size * 0.011))) }
  q.set(g.mt); K.text(q, t, size, depth, { ...o, bev: (o.bev ?? 0) < 0.03 ? 0 : o.bev }); const p = q.p; out.set(g.mt); out.M = g.M
  for (let i = 0; i < p.length; i += 9) { const l = nrm(cross([p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]])); if (l[2] < -0.2) continue; out.tri([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]) }
}
/** celosía de perfiles cuadrados sin tapas ni bisel (8 triángulos por barra) */
export function cercha(g: G, a: V3, b: V3, s: number, th = 0.12, bays = 0) {
  const d = sub(b, a), l = Math.hypot(d[0], d[1], d[2]), z = nrm(d), u: V3 = Math.abs(z[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], x = nrm(cross(u, z)), y = cross(z, x), n = bays || Math.max(2, Math.round(l / (s * 1.3))), h = s / 2
  const q = (i: number, t: number): V3 => { const c = [[-h, -h], [h, -h], [h, h], [-h, h]][i & 3]; return [a[0] + d[0] * t + x[0] * c[0] + y[0] * c[1], a[1] + d[1] * t + x[1] * c[0] + y[1] * c[1], a[2] + d[2] * t + x[2] * c[0] + y[2] * c[1]] }
  const bar = (p: V3, r: V3, w: number) => { const f = nrm(sub(r, p)), v: V3 = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], X = nrm(cross(v, f)), Y = cross(f, X), c = (o: V3, i: number): V3 => { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i & 3]; return add(add(o, X, e[0] * w / 2), Y, e[1] * w / 2) }; for (let i = 0; i < 4; i++) g.quad(c(p, i), c(p, i + 1), c(r, i + 1), c(r, i)) }
  for (let i = 0; i < 4; i++) bar(q(i, 0), q(i, 1), th * 1.35)
  for (let k = 0; k <= n; k++) for (let i = 0; i < 4; i++) { if (k < n) bar(q(i + (k & 1), k / n), q(i + 1 - (k & 1), (k + 1) / n), th * 0.75); if (k % 2 === 0) bar(q(i, k / n), q(i + 1, k / n), th * 0.75) }
}
/** versión lejana: borde bloqueado, cruza costuras de normales y poda piezas sueltas diminutas */
export function lejana(m: Mesh, ratio: number, err: number): Mesh {
  const nv = m.pos.length / 3, at = new Float32Array(nv * 6); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { at[i * 6 + k] = m.nor[i * 3 + k]; at[i * 6 + 3 + k] = m.col[i * 4 + k] / 255 }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, at, 6, [0.03, 0.03, 0.03, 0.25, 0.25, 0.25], null, Math.floor(m.idx.length * ratio / 3) * 3, err, ['LockBorder', 'Prune', 'Permissive'] as any); return compact({ ...m, idx })
}
/** calzada: funde tramos casi planos conservando los datos por vértice (carril, distancia, ancho, superficie) */
export function calzada(m: Mesh, ex: Float32Array, n: number, err: number): { mesh: Mesh; data: Float32Array } {
  const nv = m.pos.length / 3; let ext = 0; for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (let i = k; i < m.pos.length; i += 3) { a = Math.min(a, m.pos[i]); b = Math.max(b, m.pos[i]) } ext = Math.max(ext, b - a) }
  const at = new Float32Array(nv * 7), w = 1 / ext; for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) at[i * 7 + k] = m.nor[i * 3 + k]; at[i * 7 + 3] = ex[i * n]; at[i * 7 + 4] = ex[i * n + 2]; at[i * 7 + 5] = ex[i * n + 3]; at[i * 7 + 6] = m.col[i * 4 + 3] / 255 }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, at, 7, [w * 1.5, w * 1.5, w * 1.5, w, w, w * 0.6, w * 0.6], null, 3000, err / ext, ['LockBorder']); const map = new Map<number, number>(), out = new Uint32Array(idx.length); idx.forEach((v, i) => { let q = map.get(v); if (q === undefined) map.set(v, q = map.size); out[i] = q })
  const vs = [...map.keys()], pk = <A extends Float32Array | Uint8Array>(a: A, s: number): A => { const o = new (a.constructor as any)(vs.length * s) as A; vs.forEach((v, i) => { for (let c = 0; c < s; c++) o[i * s + c] = a[v * s + c] }); return o }
  return { mesh: { pos: pk(m.pos, 3), nor: pk(m.nor, 3), col: pk(m.col as Uint8Array, 4), mat: pk(m.mat as Uint8Array, 4), idx: out }, data: pk(ex, n) }
}
export const xmesh = (m: Mesh, M: M4): Mesh => { const o = { ...m, pos: m.pos.slice(), nor: m.nor.slice() }; for (let i = 0; i < m.pos.length; i += 3) { const p = xf(M, [m.pos[i], m.pos[i + 1], m.pos[i + 2]]); o.pos.set(p, i); const n = nrm([M[0] * m.nor[i] + M[1] * m.nor[i + 1] + M[2] * m.nor[i + 2], M[4] * m.nor[i] + M[5] * m.nor[i + 1] + M[6] * m.nor[i + 2], M[8] * m.nor[i] + M[9] * m.nor[i + 1] + M[10] * m.nor[i + 2]]); o.nor.set(n, i) } return o }
export { sample, sub, basis, mul, T, vor, smax, lerp }
export type { Paint }
