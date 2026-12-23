// Horneado de AO, simplificación, troceado y empaquetado.
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import type { Mesh, V3 } from './builder'
await MeshoptEncoder.ready; await MeshoptSimplifier.ready

export function simplify(m: Mesh, ratio: number, err = 0.02, o: { colW?: number; nW?: number; lock?: boolean } = {}): Mesh {
  const nv = m.pos.length / 3, at = new Float32Array(nv * 6), cw = o.colW ?? 0.6, nw = o.nW ?? 0.5
  for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { at[i * 6 + k] = m.nor[i * 3 + k]; at[i * 6 + 3 + k] = m.col[i * 4 + k] / 255 } }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, at, 6, [nw, nw, nw, cw, cw, cw], null, Math.max(3, Math.floor(m.idx.length * ratio / 3) * 3), err, o.lock ? ['LockBorder'] : [])
  return compact({ ...m, idx })
}
export function compact(m: Mesh): Mesh {
  const nv = m.pos.length / 3, map = new Int32Array(nv).fill(-1); let n = 0; const idx = new Uint32Array(m.idx.length)
  for (let i = 0; i < m.idx.length; i++) { const v = m.idx[i]; if (map[v] < 0) map[v] = n++; idx[i] = map[v] }
  const o: Mesh = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), col: new Uint8Array(n * 4), mat: new Uint8Array(n * 4), idx }
  for (let i = 0; i < nv; i++) { const t = map[i]; if (t < 0) continue; for (let k = 0; k < 3; k++) { o.pos[t * 3 + k] = m.pos[i * 3 + k]; o.nor[t * 3 + k] = m.nor[i * 3 + k] } for (let k = 0; k < 4; k++) { o.col[t * 4 + k] = m.col[i * 4 + k]; o.mat[t * 4 + k] = m.mat[i * 4 + k] } }
  return o
}
/** AO por vértice (cielo + suelo reflejado), escribe en col.a */
export function bakeAO(ms: Mesh[], occl: Mesh[], o: { rays?: number; dist?: number; pow?: number; bias?: number; range?: [number, number] } = {}) {
  const rays = o.rays ?? 48, dist = o.dist ?? 14, bias = o.bias ?? 0.04
  let nv = 0, ni = 0; for (const m of occl) { nv += m.pos.length / 3; ni += m.idx.length }
  const P = new Float32Array(nv * 3), I = new Uint32Array(ni); let a = 0, b = 0; for (const m of occl) { P.set(m.pos, a * 3); for (let i = 0; i < m.idx.length; i++) I[b + i] = m.idx[i] + a; a += m.pos.length / 3; b += m.idx.length }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); const bvh = new MeshBVH(g, { maxLeafSize: 8 } as any)
  const dirs: V3[] = []; for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, r = Math.sqrt(u), t = i * 2.39996; dirs.push([r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - u)]) }
  const ray = new THREE.Ray()
  for (const m of ms) {
    const n = m.pos.length / 3
    for (let i = 0; i < n; i++) {
      const nx = m.nor[i * 3], ny = m.nor[i * 3 + 1], nz = m.nor[i * 3 + 2]
      const s = nz >= 0 ? 1 : -1, q = -1 / (s + nz), w = nx * ny * q, tx = 1 + s * nx * nx * q, ty = s * w, tz = -s * nx, bx = w, by = s + ny * ny * q, bz = -ny
      ray.origin.set(m.pos[i * 3] + nx * bias, m.pos[i * 3 + 1] + ny * bias, m.pos[i * 3 + 2] + nz * bias); let oc = 0
      const rot = (i * 0.618034 % 1) * 6.2831, cr = Math.cos(rot), sr = Math.sin(rot)
      for (const d of dirs) { const dx = d[0] * cr - d[1] * sr, dy = d[0] * sr + d[1] * cr; ray.direction.set(tx * dx + bx * dy + nx * d[2], ty * dx + by * dy + ny * d[2], tz * dx + bz * dy + nz * d[2]); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, dist); if (h) oc += 1 - (h.distance / dist) ** 0.7 }
      const ao = Math.max(0, 1 - oc / rays) ** (o.pow ?? 1.25); m.col[i * 4 + 3] = Math.round(ao * 255)
    }
  }
}
const oct = (n: number[]) => { const s = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) || 1; let x = n[0] / s, y = n[1] / s; if (n[2] < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), b = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b } return [Math.round(x * 127), Math.round(y * 127)] }
export const POS_Q = 256
export interface Part { name: string; mesh: Mesh; mat: string; far?: boolean; extra?: { name: string; size: number; data: Float32Array }; meta?: any; unit?: boolean }
/** trocea por celdas */
export function split(p: Part, cell: number): Part[] {
  const m = p.mesh, g = new Map<string, number[]>()
  for (let i = 0; i < m.idx.length; i += 3) { const a = m.idx[i], b = m.idx[i + 1], c = m.idx[i + 2], x = (m.pos[a * 3] + m.pos[b * 3] + m.pos[c * 3]) / 3, z = (m.pos[a * 3 + 2] + m.pos[b * 3 + 2] + m.pos[c * 3 + 2]) / 3, k = Math.floor(x / cell) + ',' + Math.floor(z / cell); let l = g.get(k); if (!l) g.set(k, l = []); l.push(a, b, c) }
  return [...g].map(([k, l]) => ({ ...p, name: p.name + ':' + k, mesh: compact({ ...m, idx: new Uint32Array(l) }) }))
}
/** Como split, pero cada trozo lleva una versión simplificada `~1` que world.ts usa de lejos. `err` en metros. */
export function splitLod(p: Part, cell: number, ratio = 0.3, err = 0.22): Part[] { return split(p, cell).flatMap(q => { let r = 0; for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (let i = k; i < q.mesh.pos.length; i += 3) { a = Math.min(a, q.mesh.pos[i]); b = Math.max(b, q.mesh.pos[i]) } r = Math.max(r, b - a) } const m = simplify(q.mesh, ratio, err / Math.max(r, 1), { colW: 0.12, nW: 0.08 }); return m.idx.length < q.mesh.idx.length * 0.8 ? [q, { ...q, name: q.name + '~1', mesh: m, far: false }] : [q] }) }
/** Formato .o5: 'O5W1' + u32 len JSON + JSON + bloques meshopt */
export async function writeWorld(file: string, parts: Part[], meta: any) {
  const blobs: Uint8Array[] = []; let off = 0; const add = (b: Uint8Array) => { const pad = (4 - b.length % 4) % 4; blobs.push(b); if (pad) blobs.push(new Uint8Array(pad)); const o = off; off += b.length + pad; return [o, b.length] }
  const head: any[] = []; let tv = 0, tt = 0
  for (const p of parts) {
    let m = p.mesh; const nv0 = m.pos.length / 3; if (!nv0) continue
    const [remap, nv] = MeshoptEncoder.reorderMesh(m.idx.slice(), true, true) as any as [Uint32Array, number]
    const idx = new Uint32Array(m.idx.length); for (let i = 0; i < idx.length; i++) idx[i] = remap[m.idx[i]]
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < nv0; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pos[i * 3 + k]); hi[k] = Math.max(hi[k], m.pos[i * 3 + k]) }
    const c = lo.map((l, k) => Math.round((l + hi[k]) / 2)), ext = Math.max(...lo.map((l, k) => Math.max(hi[k] - c[k], c[k] - l))), Q = Math.min(p.unit ? 8192 : POS_Q, Math.floor(32000 / Math.max(ext, 0.01)))
    const VS = 16, vb = new Uint8Array(nv * VS), dv = new DataView(vb.buffer)
    for (let i = 0; i < nv0; i++) { const t = remap[i]; if (t === 0xffffffff) continue; const o = t * VS; for (let k = 0; k < 3; k++) dv.setInt16(o + k * 2, Math.round((m.pos[i * 3 + k] - c[k]) * Q), true); const q = oct([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]); dv.setInt8(o + 6, q[0]); dv.setInt8(o + 7, q[1]); for (let k = 0; k < 4; k++) { vb[o + 8 + k] = m.col[i * 4 + k]; vb[o + 12 + k] = m.mat[i * 4 + k] } }
    const V = add(MeshoptEncoder.encodeVertexBuffer(vb, nv, VS)), X = add(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer), idx.length, 4))
    const h: any = { n: p.name, m: p.mat, v: nv, i: idx.length, c, q: Q, V, X }; if (p.far) h.f = 1; if (p.meta) h.x = p.meta
    if (p.extra) { const s = p.extra.size, e = new Float32Array(nv * s); for (let i = 0; i < nv0; i++) { const t = remap[i]; if (t !== 0xffffffff) for (let k = 0; k < s; k++) e[t * s + k] = p.extra.data[i * s + k] } h.e = [p.extra.name, s, ...add(new Uint8Array(e.buffer))] }
    head.push(h); tv += nv; tt += idx.length / 3
  }
  const js = new TextEncoder().encode(JSON.stringify({ parts: head, meta })), jp = (4 - js.length % 4) % 4, out = new Uint8Array(8 + js.length + jp + off); out.set([79, 53, 87, 49]); new DataView(out.buffer).setUint32(4, js.length + jp, true); out.set(js, 8); out.fill(32, 8 + js.length, 8 + js.length + jp); let o = 8 + js.length + jp; for (const b of blobs) { out.set(b, o); o += b.length }
  await Bun.write(file, out); const z = Bun.gzipSync(out); console.log(file, 'partes', head.length, 'vért', tv, 'tris', tt, 'bytes', (out.length / 1e6).toFixed(2) + 'MB', 'gz', (z.length / 1e6).toFixed(2) + 'MB')
}
/** Igual que bakeAO pero en varios hilos */
export async function bakeAOP(ms: Mesh[], occl: Mesh[], o: { rays?: number; dist?: number; pow?: number; bias?: number; threads?: number } = {}) {
  let nv = 0, ni = 0; for (const m of occl) { nv += m.pos.length / 3; ni += m.idx.length }
  const P = new Float32Array(new SharedArrayBuffer(nv * 12)), I = new Uint32Array(new SharedArrayBuffer(ni * 4)); let a = 0, b = 0; for (const m of occl) { P.set(m.pos, a * 3); for (let i = 0; i < m.idx.length; i++) I[b + i] = m.idx[i] + a; a += m.pos.length / 3; b += m.idx.length }
  const jobs: { m: Mesh; i0: number; i1: number }[] = []; for (const m of ms) for (let i = 0; i < m.pos.length / 3; i += 6000) jobs.push({ m, i0: i, i1: Math.min(m.pos.length / 3, i + 6000) })
  let next = 0; const T = Math.min(o.threads ?? 11, jobs.length)
  await Promise.all(Array.from({ length: T }, () => new Promise<void>(res => {
    const w = new Worker(new URL('./ao.worker.ts', import.meta.url).href); const go = () => { if (next >= jobs.length) { w.terminate(); res(); return } const id = next++, j = jobs[id]; w.postMessage({ id, i0: j.i0, pos: j.m.pos.slice(j.i0 * 3, j.i1 * 3), nor: j.m.nor.slice(j.i0 * 3, j.i1 * 3), rays: o.rays ?? 48, dist: o.dist ?? 14, bias: o.bias ?? 0.04, pow: o.pow ?? 1.25 }) }
    w.onmessage = e => { if (e.data.out) { const j = jobs[e.data.id]; for (let i = 0; i < e.data.out.length; i++) j.m.col[(j.i0 + i) * 4 + 3] = e.data.out[i] } go() }
    w.postMessage({ P, I: new Uint32Array(I) })
  })))
}
