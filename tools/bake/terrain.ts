// Campo de alturas y máscaras alrededor del circuito, y malla de isla volumétrica por SDF.
import { Track } from '../../shared/track'
import { cl, fbm, lerp, pn, ridge, smax, smin, ss, surfaceNets, vor, type Paint } from '../geo/sdf'
import type { Mesh, V3 } from '../geo/builder'

export interface Field { x0: number; z0: number; nx: number; nz: number; c: number; H: Float32Array; D: Float32Array; E: Float32Array; In: Float32Array; S: Float32Array; Lat: Float32Array; Hw: Float32Array }
export const sample = (F: Field, A: Float32Array, x: number, z: number) => { const u = cl((x - F.x0) / F.c, 0, F.nx - 1.001), v = cl((z - F.z0) / F.c, 0, F.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = i + j * F.nx; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + F.nx] * (1 - a) + A[o + F.nx + 1] * a) * b }
export interface TerrOpt { margin: number; cell?: number; hills: (x: number, z: number, d: number, inside: boolean) => number; blend: number; skip: (i: number) => boolean; override?: (i: number) => number | null; drop?: number; pow?: number }

/** H: altura del terreno; D: distancia fuera del borde de pista (neg = dentro); In: 1 dentro del bucle; S: s más cercana */
export function field(tr: Track, o: TerrOpt): Field {
  const c = o.cell ?? 2; let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9
  for (let i = 0; i < tr.n; i++) { ax = Math.min(ax, tr.P[i * 3]); bx = Math.max(bx, tr.P[i * 3]); az = Math.min(az, tr.P[i * 3 + 2]); bz = Math.max(bz, tr.P[i * 3 + 2]) }
  const x0 = Math.floor(ax - o.margin), z0 = Math.floor(az - o.margin), nx = Math.ceil((bx + o.margin - x0) / c) + 1, nz = Math.ceil((bz + o.margin - z0) / c) + 1, N = nx * nz
  const F: Field = { x0, z0, nx, nz, c, H: new Float32Array(N), D: new Float32Array(N), E: new Float32Array(N), In: new Float32Array(N), S: new Float32Array(N), Lat: new Float32Array(N), Hw: new Float32Array(N) }
  const B = 24, bins = new Map<number, number[]>(), key = (x: number, z: number) => Math.floor(x / B) * 10007 + Math.floor(z / B)
  for (let i = 0; i < tr.n; i++) { const k = key(tr.P[i * 3], tr.P[i * 3 + 2]); let l = bins.get(k); if (!l) bins.set(k, l = []); l.push(i) }
  const poly: [number, number][] = []; for (let i = 0; i < tr.n; i += 3) poly.push([tr.P[i * 3], tr.P[i * 3 + 2]])
  const inside = (x: number, z: number) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < (poly[j][0] - poly[i][0]) * (z - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) r = !r; return r }
  const pw = o.pow ?? 3
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * c, z = z0 + j * c, q = i + j * nx; let bd = 1e9, bs = 0, bl = 0, bh = 0, sw = 0, sh = 0, bw = 8
    for (let r = 0; r <= 4; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue
        const l = bins.get(key(x + a * B, z + b * B)); if (!l) continue
        for (const k of l) {
          const p = k * 3, dx = x - tr.P[p], dz = z - tr.P[p + 2], rl = Math.hypot(tr.R[p], tr.R[p + 2]) || 1, d2 = Math.hypot(dx, dz), side = dx * tr.R[p] + dz * tr.R[p + 2]
          const lim = (side > 0 ? tr.limR(k) : tr.limL(k)) * rl, e = d2 - lim
          const solid = tr.solid[k] === 1
          if (e < bd && solid) { bd = e; bs = k * tr.ds; bl = side; bw = lim }
          if (o.skip(k)) continue
          const ov = o.override?.(k), la = cl(side / rl, -tr.limL(k) - 0.4, tr.limR(k) + 0.4), h = ov ?? tr.P[p + 1] + tr.R[p + 1] * la, w = 1 / (Math.max(e, 0) + 0.8) ** pw / (1 + Math.max(0, d2 - lim) * 0.0); sw += w; sh += w * h
        }
      }
      if (bd < (r - 0.5) * B) break
    }
    const ins = inside(x, z), near = sw > 0 ? sh / sw : 0, t = ss(1.5, o.blend, bd); F.In[q] = ins ? 1 : 0; F.S[q] = bs; F.Lat[q] = bl; F.Hw[q] = bw
    F.D[q] = bd > 1e8 ? 200 : bd; F.H[q] = lerp(near - (o.drop ?? 0.5) - 0.5 * ss(-1, -4, bd), o.hills(x, z, bd, ins) + near * 0.35, t)
  }
  return F
}

/** Baja el terreno donde se metería en la calzada: junto a un peralte, el suelo va siempre por debajo del borde de la pista. */
export function capRoad(tr: Track, F: Field, H: Float32Array, m0 = 0.6) {
  for (let q = 0; q < H.length; q++) {
    const d = F.D[q]; if (d > 7) continue
    const x = F.x0 + (q % F.nx) * F.c, z = F.z0 + Math.floor(q / F.nx) * F.c; let cap = 1e9
    // todos los puntos de pista a mano, no solo el más cercano: en curvas cerradas el de al lado puede ir más bajo
    for (let a = -9; a <= 9; a++) {
      const k = tr.idx(F.S[q] + a), p = k * 3; if (!tr.solid[k]) continue
      const dx = x - tr.P[p], dz = z - tr.P[p + 2], fl = Math.hypot(tr.F[p], tr.F[p + 2]) || 1, al = Math.abs((dx * tr.F[p] + dz * tr.F[p + 2]) / fl); if (al > 3) continue
      const rl2 = tr.R[p] ** 2 + tr.R[p + 2] ** 2 || 1, la = (dx * tr.R[p] + dz * tr.R[p + 2]) / rl2, lim = la > 0 ? tr.limR(k) : tr.limL(k), out = Math.max(0, Math.abs(la) - lim), e = la > 0 ? Math.min(la, lim + 0.5) : Math.max(la, -lim - 0.5)
      cap = Math.min(cap, tr.P[p + 1] + tr.R[p + 1] * e - m0 - Math.abs(tr.R[p + 1]) * 1.7 + Math.max(0, out - 1.4) * 0.95)
    }
    if (H[q] > cap) H[q] = cap
  }
}

export interface IslandOpt { cell: number; yLo: number; yHi: number; /** <0 = tierra */ mask: (x: number, z: number) => number; H: (x: number, z: number) => number; thick: (x: number, z: number, ind: number) => number; strata: number; ledge: number; paint: Paint; rough?: number }
export function island(F: Field, o: IslandOpt): Mesh {
  const lay = new Map<number, number>(); const h1 = (k: number) => { let v = lay.get(k); if (v === undefined) { const s = Math.sin(k * 127.1 + 3.7) * 43758.5453; v = s - Math.floor(s); lay.set(k, v) } return v }
  const M = new Float32Array(F.nx * F.nz), HH = new Float32Array(F.nx * F.nz), TH = new Float32Array(F.nx * F.nz)
  for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) { const x = F.x0 + i * F.c, z = F.z0 + j * F.c, q = i + j * F.nx; M[q] = o.mask(x, z); HH[q] = o.H(x, z); TH[q] = o.thick(x, z, -M[q]) }
  const f = (x: number, y: number, z: number) => {
    const m = sample(F, M, x, z); if (m > 24) return m - 14
    const h = sample(F, HH, x, z), t = sample(F, TH, x, z), dep = h - y
    let side = m
    if (m > -26) {
      const w = pn(x * 0.02, y * 0.03, z * 0.02) * 1.4, u = y / o.strata + w, k = Math.floor(u), fr = u - k, a = h1(k), b = h1(k + 1), off = lerp(a, b, ss(0.78, 1, fr)) - 0.14 * Math.sin(fr * Math.PI)
      const v = vor(x * 0.085, y * 0.05, z * 0.085), g = ss(0.4, 3.5, dep)
      side += g * ((off - 0.35) * o.ledge + fbm(x * 0.06, y * 0.05, z * 0.06, 3) * 4.2 * (o.rough ?? 1) - (0.14 - Math.min(0.14, v[1] - v[0])) * -9 - v[2] * 1.7) + Math.max(0, dep) * 0.24 - g * 1.2
    }
    const bot = (h - t) - y
    return smax(smax((y - h) * 0.85, side, 1.1), bot, 5)
  }
  return surfaceNets(f, [F.x0, o.yLo, F.z0], [F.x0 + (F.nx - 1) * F.c, o.yHi, F.z0 + (F.nz - 1) * F.c], o.cell, o.paint, { project: 2, grad: o.cell * 0.42 })
}
export { ridge, smin }
