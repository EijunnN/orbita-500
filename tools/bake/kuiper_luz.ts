// Luz de neón horneada por vértice y panorama lateral para el reflejo del suelo mojado.
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import type { Mesh, V3 } from '../geo/builder'
import type { Track } from '../../shared/track'
import { s2l, type Luz } from './kuiper_kit'
const C = 12, alc = (l: Luz) => Math.min(26, 5 + l.e * 1.6), E: V3 = [0, 0, 0]
export class Rejilla { g = new Map<string, Luz[]>()
  constructor(l0: Luz[]) { for (const l of l0) { const r = alc(l), a = l.p.map(v => Math.floor((v - r) / C)), b = l.p.map(v => Math.floor((v + r) / C)); for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) { const q = i + ',' + j + ',' + k; let s = this.g.get(q); if (!s) this.g.set(q, s = []); s.push(l) } } }
  en(x: number, y: number, z: number, nx: number, ny: number, nz: number): V3 {
    E[0] = E[1] = E[2] = 0; const s = this.g.get(Math.floor(x / C) + ',' + Math.floor(y / C) + ',' + Math.floor(z / C)); if (!s) return E
    for (const l of s) { const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz, r = alc(l); if (d2 > r * r) continue; const d = Math.sqrt(d2) + 1e-4, w = 1 - d2 / (r * r), k = l.e * w * w * Math.max(0, (dx * nx + dy * ny + dz * nz) / d * .8 + .2) / (1.5 + d2 * .4); E[0] += l.c[0] * k; E[1] += l.c[1] * k; E[2] += l.c[2] * k } return E } }
const q8 = (v: number) => Math.min(255, Math.round(Math.sqrt(v / 4) * 255)), enV = (m: Mesh, i: number, r: Rejilla) => r.en(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2])
/** mete la luz (rgb565 con raíz, máx. 4) en los bytes de metal y emisión cuando no hay emisión; det|32 lo marca y la rugosidad comparte byte con el metal (6+2 bits) */
export function luzPack(m: Mesh, r: Rejilla): Mesh { const n = m.pos.length / 3, mat = m.mat.slice(); for (let i = 0; i < n; i++) { const o = i * 4; if (mat[o + 3] >= 15 || mat[o + 2]) continue; const e = enV(m, i, r), q = q8(e[0]) >> 3 << 11 | q8(e[1]) >> 2 << 5 | q8(e[2]) >> 3, me = mat[o + 1]; mat[o] = mat[o] >> 2 << 2 | (me < 42 ? 0 : me < 118 ? 1 : me < 190 ? 2 : 3); mat[o + 1] = q >> 8; mat[o + 2] = q & 255; mat[o + 3] |= 32 } return { ...m, mat } }
export function luzBytes(m: Mesh, dst: Uint8Array, r: Rejilla) { const n = m.pos.length / 3; for (let i = 0; i < n; i++) { const e = enV(m, i, r); dst[i * 4] = q8(e[0]); dst[i * 4 + 1] = q8(e[1]); dst[i * 4 + 2] = q8(e[2]) } }

/** lo que se ve desde el eje de la pista hacia los lados y arriba: rgb = raíz(luz/8), a = distancia/90 */
export function panorama(tr: Track, ms: Mesh[], rj: Rejilla, W: number, step: number) {
  let nv = 0, ni = 0; for (const m of ms) { nv += m.pos.length / 3; ni += m.idx.length }
  const Pp = new Float32Array(nv * 3), I = new Uint32Array(ni), who = new Uint16Array(nv), loc = new Uint32Array(nv); let a = 0, b = 0; ms.forEach((m, q) => { Pp.set(m.pos, a * 3); const n = m.pos.length / 3; for (let i = 0; i < n; i++) { who[a + i] = q; loc[a + i] = i } for (let i = 0; i < m.idx.length; i++) I[b + i] = m.idx[i] + a; a += n; b += m.idx.length })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); const bvh = new MeshBVH(g, { maxLeafSize: 8 } as any)
  const H = Math.round(tr.length / step), out = new Uint8Array(W * H * 4), ray = new THREE.Ray(), f = (tr.constructor as typeof Track).frame()
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let r = 0, gg = 0, bb = 0, dd = 0, hit = 0; const SS = 4
    for (let k = 0; k < SS; k++) {
      tr.at((j + (k + .5) / SS) * step, f); const x = (i + ((k * .618) % 1)) / W, th = Math.PI * (.5 - .5 * Math.cos(Math.PI * x)), c = Math.cos(th), s = Math.sin(th)
      ray.origin.set(f.px + f.ux * .7, f.py + f.uy * .7, f.pz + f.uz * .7); ray.direction.set(f.rx * c + f.ux * s, f.ry * c + f.uy * s, f.rz * c + f.uz * s).normalize()
      const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, 88); if (!h) { dd += 88; continue }
      hit++; dd += h.distance; const v = I[h.faceIndex! * 3], o = loc[v], m = ms[who[v]], ty = m.mat[o * 4 + 3], cc = [m.col[o * 4], m.col[o * 4 + 1], m.col[o * 4 + 2]].map(q => s2l(q / 255))
      if (ty === 16) { r += cc[0] * 3.2; gg += cc[1] * 3.2; bb += cc[2] * 3.2 } else if (ty === 17) { const t = [[1, .25, .5], [.2, .7, 1], [1, .6, .2]][m.mat[o * 4 + 2] % 3]; r += t[0] * .9; gg += t[1] * .9; bb += t[2] * .9 }
      else if (ty === 15) { const y = f.py + ray.direction.y * h.distance, hs = Math.sin(Math.floor(y / 3.4) * 91.7 + Math.floor((j * step) / 3) * 37.3) * 4371.5, on = hs - Math.floor(hs) < .5 ? 1 : .12; r += .85 * on + cc[0] * .2; gg += .55 * on + cc[1] * .2; bb += .33 * on + cc[2] * .3 }
      else { const em = m.mat[o * 4 + 2] / 255, e = enV(m, o, rj), k2 = em * em * 7; r += cc[0] * (k2 + e[0] + .2); gg += cc[1] * (k2 + e[1] + .18); bb += cc[2] * (k2 + e[2] + .4) }
    }
    const o = (j * W + i) * 4, e = (v: number) => Math.min(255, Math.round(Math.sqrt(v / SS / 8) * 255)); out[o] = e(r); out[o + 1] = e(gg); out[o + 2] = e(bb); out[o + 3] = Math.min(255, Math.round(dd / SS / 90 * 255)); void hit
  }
  return { w: W, h: H, step, b64: Buffer.from(out).toString('base64') }
}
