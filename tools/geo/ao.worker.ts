import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
declare const self: Worker
let bvh: MeshBVH
self.onmessage = (e: MessageEvent) => {
  const d = e.data
  if (d.P) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.P, 3)); g.setIndex(new THREE.BufferAttribute(d.I, 1)); bvh = new MeshBVH(g, { maxLeafSize: 8 } as any); postMessage({ ready: 1 }); return }
  const { pos, nor, rays, dist, bias, pow, id, i0 } = d, n = pos.length / 3, out = new Uint8Array(n), dirs: number[][] = []
  for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, r = Math.sqrt(u), t = i * 2.39996; dirs.push([r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - u)]) }
  const ray = new THREE.Ray()
  for (let i = 0; i < n; i++) {
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2], s = nz >= 0 ? 1 : -1, q = -1 / (s + nz), w = nx * ny * q, tx = 1 + s * nx * nx * q, ty = s * w, tz = -s * nx, bx = w, by = s + ny * ny * q, bz = -ny
    ray.origin.set(pos[i * 3] + nx * bias, pos[i * 3 + 1] + ny * bias, pos[i * 3 + 2] + nz * bias); let oc = 0
    const rot = ((i + i0) * 0.618034 % 1) * 6.2831, cr = Math.cos(rot), sr = Math.sin(rot)
    for (const v of dirs) { const dx = v[0] * cr - v[1] * sr, dy = v[0] * sr + v[1] * cr; ray.direction.set(tx * dx + bx * dy + nx * v[2], ty * dx + by * dy + ny * v[2], tz * dx + bz * dy + nz * v[2]); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, dist); if (h) oc += 1 - (h.distance / dist) ** 0.7 }
    out[i] = Math.round(Math.max(0, 1 - oc / rays) ** pow * 255)
  }
  postMessage({ id, out }, [out.buffer] as any)
}
