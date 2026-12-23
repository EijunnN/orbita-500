import type { Mesh, V3 } from './builder'
export const cl = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v
export const ss = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)
// ---- ruido con semilla ----
const PERM = new Uint8Array(512); { const p = Array.from({ length: 256 }, (_, i) => i); let s = 1337; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1);[p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255] }
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const gr = (h: number, x: number, y: number, z: number) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v) }
/** Perlin -1..1 */
export function pn(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const xi = X & 255, yi = Y & 255, zi = Z & 255, u = fade(x), v = fade(y), w = fade(z)
  const A = PERM[xi] + yi, AA = PERM[A & 511] + zi, AB = PERM[(A + 1) & 511] + zi, B = PERM[xi + 1] + yi, BA = PERM[B & 511] + zi, BB = PERM[(B + 1) & 511] + zi, P = (i: number) => PERM[i & 511]
  return lerp(lerp(lerp(gr(P(AA), x, y, z), gr(P(BA), x - 1, y, z), u), lerp(gr(P(AB), x, y - 1, z), gr(P(BB), x - 1, y - 1, z), u), v), lerp(lerp(gr(P(AA + 1), x, y, z - 1), gr(P(BA + 1), x - 1, y, z - 1), u), lerp(gr(P(AB + 1), x, y - 1, z - 1), gr(P(BB + 1), x - 1, y - 1, z - 1), u), v), w)
}
export function fbm(x: number, y: number, z: number, o = 4) { let a = 0.5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * pn(x, y, z); t += a; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 8.1; a *= 0.5 } return s / t }
export const ridge = (x: number, y: number, z: number, o = 4) => { let a = 0.5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(pn(x, y, z)) * 2); t += a; x = x * 2.1 + 3; y = y * 2.1 + 9; z = z * 2.1 + 1; a *= 0.5 } return s / t }
/** Voronoi 3D: [d1, d2, id] */
export function vor(x: number, y: number, z: number): [number, number, number] {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = 9, b = 9, id = 0
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const h = PERM[(PERM[(PERM[(X + i) & 255] + Y + j) & 255] + Z + k) & 255], h2 = PERM[h + 1], h3 = PERM[h + 2]; const dx = X + i + h / 255 - x, dy = Y + j + h2 / 255 - y, dz = Z + k + h3 / 255 - z, d = dx * dx + dy * dy + dz * dz; if (d < a) { b = a; a = d; id = h / 255 } else if (d < b) b = d }
  return [Math.sqrt(a), Math.sqrt(b), id]
}
export const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
// ---- primitivas ----
export const sph = (p: V3, c: V3, r: number) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r
export const ell = (p: V3, c: V3, r: V3) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1 }
export const cap = (p: V3, a: V3, b: V3, ra: number, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h) }
export const rbox = (p: V3, c: V3, b: V3, r: number) => { const x = Math.abs(p[0] - c[0]) - b[0] + r, y = Math.abs(p[1] - c[1]) - b[1] + r, z = Math.abs(p[2] - c[2]) - b[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r }
export const tor = (p: V3, c: V3, R: number, r: number, ax: 0 | 1 | 2 = 1) => { const q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], h = q[ax], a = q[(ax + 1) % 3], b = q[(ax + 2) % 3]; return Math.hypot(Math.hypot(a, b) - R, h) - r }
export const rotY = (p: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c] }
export const rotX = (p: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c] }
export const rotZ = (p: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]] }

export type Paint = (p: V3, n: V3) => { c: V3; ro: number; me: number; em: number; det: number }
/** Surface nets con normales del gradiente. `f` devuelve distancia con signo. */
export function surfaceNets(f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, cell: number, paint: Paint, o: { grad?: number; project?: number } = {}): Mesh {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1
  const D = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  // muestreo jerárquico: bloques lejanos a la superficie se rellenan de golpe
  const B = 4
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = f(lo[0] + (i0 + 1.5) * cell, lo[1] + (j0 + 1.5) * cell, lo[2] + (k0 + 1.5) * cell), far = Math.abs(c) > cell * B * 2.2
    for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) D[id(i, j, k)] = far ? c : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell)
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = []
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = [D[id(i, j, k)], D[id(i + 1, j, k)], D[id(i, j + 1, k)], D[id(i + 1, j + 1, k)], D[id(i, j, k + 1)], D[id(i + 1, j, k + 1)], D[id(i, j + 1, k + 1)], D[id(i + 1, j + 1, k + 1)]]
    for (let q = 0; q < 8; q++) if (v[q] < 0) m++; if (m === 0 || m === 8) continue
    let x = 0, y = 0, z = 0, n = 0
    const E = (a: number, b: number) => { if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++ } }
    E(0, 1); E(2, 3); E(4, 5); E(6, 7); E(0, 2); E(1, 3); E(4, 6); E(5, 7); E(0, 4); E(1, 5); E(2, 6); E(3, 7)
    vid[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell)
  }
  const idx: number[] = [], q = (a: number, b: number, c: number, d: number, fl: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[id(i, j, k)] < 0
    if (s !== D[id(i + 1, j, k)] < 0) q(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s)
    if (s !== D[id(i, j + 1, k)] < 0) q(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s)
    if (s !== D[id(i, j, k + 1)] < 0) q(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s)
  }
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), col = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4), e = o.grad ?? cell * 0.5, P = new Float32Array(pos)
  for (let i = 0; i < nv; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]
    for (let it = 0; it < (o.project ?? 1); it++) { const d = f(x, y, z), gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1, m = cl(d, -cell * 0.6, cell * 0.6); x -= gx / l * m; y -= gy / l * m; z -= gz / l * m }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1, n: V3 = [gx / l, gy / l, gz / l]
    nor.set(n, i * 3); const p = paint([x, y, z], n); col.set([p.c[0] * 255, p.c[1] * 255, p.c[2] * 255, 255].map(v => cl(Math.round(v), 0, 255)), i * 4); mat.set([p.ro * 255, p.me * 255, p.em * 255, p.det], i * 4)
  }
  return { pos: P, nor, col, mat, idx: new Uint32Array(idx) }
}
