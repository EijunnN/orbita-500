// Campo de terreno, nieve y piezas de hielo propias de Cometa Glacial.
import { Track } from '../../shared/track'
import { G, mixc, mul, T, xf, nrm, add, sub, cross, basis, hex, type M4, type Mesh, type Mt, type V3 } from '../geo/builder'
import { cl, fbm, lerp, pn, rng, smax, smin, ss, surfaceNets, vor, type Paint } from '../geo/sdf'
import { sample, type Field } from './terrain'

/** material nieve/hielo: me = cuánto es hielo, em = luz interior */
export const GL = (c: string | V3, ice = 0, em = 0, ro = 0.6): Mt => ({ c: typeof c === 'string' ? hex(c) : c, ro, me: ice, em, det: 6 })
export const NIEVE = GL('#E9F0FA')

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
    F.H[q] = lerp(nr - 0.5 - 0.5 * ss(-1, -4, bd), 0, 0) * (1 - t) + (base + o.hills(x, z, bd, ins, base)) * t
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
/** carámbano que cuelga */
export function carambano(g: G, p: V3, L: number, r: number, seed = 1) { const R = rng(seed), k = 5, cr = g.crease, c0 = hex('#BFEFFA'), c1 = hex('#5CC7E6'); g.crease = 1.2; g.set(GL('#9FE3F4', 1, 0.22, 0.1)); const N = 4, a0 = R() * 6, P = (i: number, j: number): V3 => { const t = j / N, a = a0 + (i % k) / k * 6.283, q = r * (1 - t) ** 0.8 * (1 + 0.18 * Math.sin(j * 2.3 + seed)); return [p[0] + Math.cos(a) * q, p[1] - t * L, p[2] + Math.sin(a) * q] }; for (let j = 0; j < N; j++) for (let i = 0; i < k; i++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [mixc(c1, c0, j / N), mixc(c1, c0, j / N), mixc(c1, c0, (j + 1) / N), mixc(c1, c0, (j + 1) / N)]); g.crease = cr }

/** cascada congelada en local: x a lo ancho, y arriba (0 = labio), z hacia fuera */
export function cascadaHielo(W: number, H: number, seed: number, cell: number): Mesh {
  const R = rng(seed), caps: { x: number; z: number; r: number; l: number }[] = []
  for (let x = -W / 2; x <= W / 2; x += 1.15 + R() * 0.8) { const e = 1 - Math.abs(x / (W / 2)) ** 3; caps.push({ x, z: 0.6 + R() * 2.3 + e * 1.8, r: 0.75 + R() * 1.05, l: H * (0.42 + 0.58 * R() * e + 0.22 * e) }) }
  const n = 26, bin = new Map<number, typeof caps>(); for (const c of caps) for (let b = Math.floor((c.x - 5) / 4); b <= Math.floor((c.x + 5) / 4); b++) { let l = bin.get(b); if (!l) bin.set(b, l = []); l.push(c) }
  const f = (x: number, y: number, z: number) => {
    let d = 9; const wx = x + fbm(x * 0.2, y * 0.06, seed, 2) * 1.6
    for (const c of bin.get(Math.floor(x / 4)) ?? []) { const t = cl(-y / c.l), r = c.r * (1 - t ** 2.2) * (1 + 0.18 * Math.sin(y * 0.9 + c.x * 5) + 0.12 * Math.sin(y * 2.1 + c.x)), cz = c.z * ss(-0.02, 0.12, t) * (1 + t * 0.5) - 1; const dd = Math.hypot(wx - c.x, z - cz, Math.max(0, -y - c.l, y + 0.2)) - r; d = smin(d, dd, 0.9) }
    // manto trasero y labio
    const back = Math.max(Math.abs(x) - W * 0.5, -y - H * 0.62 - fbm(x * 0.3, seed, 0, 2) * 6, y + 0.1, Math.abs(z + 0.8) - 1.5 - fbm(x * .4, y * .1, seed, 2) * 0.8); d = smin(d, back, 1)
    return d + pn(x * 1.1, y * 0.35, z * 1.1) * 0.16
  }
  void n
  const a = hex('#2FA6D6'), b = hex('#B9F2FA'), c = hex('#3C6FE0')
  return surfaceNets(f, [-W / 2 - 3, -H * 1.25, -3.4], [W / 2 + 3, 1.6, 9], cell, (p, nn) => { const v = fbm(p[0] * 0.35, p[1] * 0.07, seed + 2, 3), t = cl(-p[1] / H); const top = ss(0.55, 0.8, nn[1]); return { c: mixc(mixc(mixc(a, b, cl(0.45 + v * 1.4)), c, ss(0.45, 1, t) * 0.7), hex('#E9F0FA'), top), ro: 0.16, me: 1 - top, em: lerp(0.3, 0.16, t) * (1 - top), det: 6 } }, { project: 1 })
}
export const xmesh = (m: Mesh, M: M4): Mesh => { const o = { ...m, pos: m.pos.slice(), nor: m.nor.slice() }; for (let i = 0; i < m.pos.length; i += 3) { const p = xf(M, [m.pos[i], m.pos[i + 1], m.pos[i + 2]]); o.pos.set(p, i); const n = nrm([M[0] * m.nor[i] + M[1] * m.nor[i + 1] + M[2] * m.nor[i + 2], M[4] * m.nor[i] + M[5] * m.nor[i + 1] + M[6] * m.nor[i + 2], M[8] * m.nor[i] + M[9] * m.nor[i + 1] + M[10] * m.nor[i + 2]]); o.nor.set(n, i) } return o }
export { sample, sub, basis, mul, T, vor, smax, lerp }
export type { Paint }
