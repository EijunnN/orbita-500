import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
export interface RawPart { name: string; mat: string; far: boolean; geo: THREE.BufferGeometry; c: number[]; q: number; meta?: any }
export interface World { parts: RawPart[]; meta: any }
/** Descomprime un .o5. `float` deja posiciones en metros (para instancias). */
export async function loadO5(url: string, onP?: (p: number) => void): Promise<World> {
  await MeshoptDecoder.ready
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status)
  const total = +(res.headers.get('x-size') ?? 0); let buf: Uint8Array
  if (onP && res.body && total) { const rd = res.body.getReader(), ch: Uint8Array[] = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; onP(Math.min(1, n / total)) } buf = new Uint8Array(n); let o = 0; for (const c of ch) { buf.set(c, o); o += c.length } } else buf = new Uint8Array(await res.arrayBuffer())
  const jl = new DataView(buf.buffer, buf.byteOffset).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(8, 8 + jl))), b0 = 8 + jl, parts: RawPart[] = []
  let t = performance.now()
  for (const h of head.parts) {
    const vb = new Uint8Array(h.v * 16), ib = new Uint8Array(h.i * 4); MeshoptDecoder.decodeVertexBuffer(vb, h.v, 16, buf.subarray(b0 + h.V[0], b0 + h.V[0] + h.V[1])); MeshoptDecoder.decodeIndexBuffer(ib, h.i, 4, buf.subarray(b0 + h.X[0], b0 + h.X[0] + h.X[1]))
    const n = h.v, unit = h.n.startsWith('proto:'), s16 = new Int16Array(vb.buffer), s8 = new Int8Array(vb.buffer), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), pos = unit ? new Float32Array(n * 3) : new Int16Array(n * 4)
    for (let i = 0; i < n; i++) {
      const o = i * 16; if (unit) for (let k = 0; k < 3; k++) pos[i * 3 + k] = s16[i * 8 + k] / h.q + h.c[k]; else { pos[i * 4] = s16[i * 8]; pos[i * 4 + 1] = s16[i * 8 + 1]; pos[i * 4 + 2] = s16[i * 8 + 2] }
      let x = s8[o + 6] / 127, y = s8[o + 7] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a } const l = 127 / Math.hypot(x, y, z); nor[i * 4] = x * l; nor[i * 4 + 1] = y * l; nor[i * 4 + 2] = z * l
      for (let k = 0; k < 4; k++) { col[i * 4 + k] = vb[o + 8 + k]; mat[i * 4 + k] = vb[o + 12 + k] }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, unit ? 3 : 4)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, true))
    const i32 = new Uint32Array(ib.buffer); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(i32) : i32, 1))
    if (h.e) { const [nm, sz, o, l] = h.e; g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(buf.slice(b0 + o, b0 + o + l).buffer), sz)) }
    // esfera envolvente (tres ignora w)
    let r = 0; const st = unit ? 3 : 4, c = new THREE.Vector3(); g.computeBoundingBox(); if (!unit) { const bb = g.boundingBox!; bb.min.set(1e9, 1e9, 1e9); bb.max.set(-1e9, -1e9, -1e9); for (let i = 0; i < n; i++) { bb.min.x = Math.min(bb.min.x, pos[i * 4]); bb.max.x = Math.max(bb.max.x, pos[i * 4]); bb.min.y = Math.min(bb.min.y, pos[i * 4 + 1]); bb.max.y = Math.max(bb.max.y, pos[i * 4 + 1]); bb.min.z = Math.min(bb.min.z, pos[i * 4 + 2]); bb.max.z = Math.max(bb.max.z, pos[i * 4 + 2]) } }
    g.boundingBox!.getCenter(c); for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(pos[i * st] - c.x, pos[i * st + 1] - c.y, pos[i * st + 2] - c.z)); g.boundingSphere = new THREE.Sphere(c, r)
    parts.push({ name: h.n, mat: h.m, far: !!h.f, geo: g, c: h.c, q: h.q, meta: h.x })
    if (performance.now() - t > 12) { await new Promise(r2 => setTimeout(r2)); t = performance.now() }
  }
  return { parts, meta: head.meta }
}
