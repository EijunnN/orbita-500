// Hornea pilotos y chasis -> public/gen/c0..7.rig, k0..3.rig.  bun tools/bake/models.ts [c0 k1 ...]
import { MeshoptEncoder } from 'meshoptimizer'
import { bakeAO } from '../geo/pack'
import { lod, type SkMesh } from '../geo/sculpt'
await MeshoptEncoder.ready
const root = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'), args = process.argv.slice(2)
const all = [...Array.from({ length: 8 }, (_, i) => 'c' + i), ...Array.from({ length: 4 }, (_, i) => 'k' + i)]
if (args.length !== 1 && !args.includes('--one')) { // un proceso por modelo
  const l = args.length ? args : all; await Promise.all(l.map(async a => { const p = Bun.spawn(['bun', import.meta.path, a], { stdout: 'pipe', stderr: 'pipe' }); const o = await new Response(p.stdout).text(), e = await new Response(p.stderr).text(); console.log((o + e.slice(0, 900)).trim()) })); process.exit(0)
}
const S = 28, POS = 8192
function pack(ms: SkMesh[], head: any): Uint8Array {
  const chunks: Uint8Array[] = []; let off = 0; const add = (u: Uint8Array) => { const p = (4 - u.length % 4) % 4; chunks.push(u); if (p) chunks.push(new Uint8Array(p)); const r = [off, u.length]; off += u.length + p; return r }
  head.lods = ms.map(m => {
    const [remap, nv] = MeshoptEncoder.reorderMesh(m.idx.slice(), true, true) as any as [Uint32Array, number]; const idx = new Uint32Array(m.idx.length); for (let i = 0; i < idx.length; i++) idx[i] = remap[m.idx[i]]
    const b = new Uint8Array(nv * S), i16 = new Int16Array(b.buffer), u16 = new Uint16Array(b.buffer), n0 = m.pos.length / 3
    for (let v = 0; v < n0; v++) { const t = remap[v]; if (t === 0xffffffff) continue; const o = t * S; for (let k = 0; k < 3; k++) i16[o / 2 + k] = Math.round(m.pos[v * 3 + k] * POS); let x = m.nor[v * 3], y = m.nor[v * 3 + 1], z = m.nor[v * 3 + 2]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a } b[o + 6] = Math.round(x * 127) & 255; b[o + 7] = Math.round(y * 127) & 255; for (let k = 0; k < 4; k++) { b[o + 8 + k] = m.col[v * 4 + k]; b[o + 12 + k] = m.mat[v * 4 + k]; b[o + 16 + k] = m.si[v * 4 + k]; b[o + 20 + k] = m.sw[v * 4 + k] } u16[o / 2 + 12] = m.uv[v * 2] * 65535; u16[o / 2 + 13] = m.uv[v * 2 + 1] * 65535 }
    return { v: nv, i: idx.length, V: add(MeshoptEncoder.encodeVertexBuffer(b, nv, S)), X: add(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer), idx.length, 4)) }
  })
  let js = JSON.stringify(head); while (js.length % 4) js += ' '; const h = new TextEncoder().encode(js), out = new Uint8Array(8 + h.length + off), dv = new DataView(out.buffer); dv.setUint32(0, 0x4749524f, true); dv.setUint32(4, h.length, true); out.set(h, 8); let p = 8 + h.length; for (const c of chunks) { out.set(c, p); p += c.length } return out
}
const t0 = Date.now(), id = args[0], n = +id[1]
const d: any = id[0] === 'c' ? (await import('./chars')).CHAR_FN[n]() : (await import('./karts')).KART_FN[n](), m = d.m.merge() as SkMesh, t1 = Date.now()
bakeAO([m], [m], { rays: 64, dist: .55, pow: 1.15, bias: .006 }); const t2 = Date.now()
const T = m.idx.length / 3, tgt = id[0] === 'c' ? [1, 5200 / T, 1500 / T] : [1, 7000 / T, 2000 / T], L = [m, lod(m, tgt[1], .06), lod(m, tgt[2], .2)]
const r = (a: number[]) => a.map(v => Math.round(v * 1e4) / 1e4)
const out = pack(L, { kind: id[0], j: d.j.map(r), steer: d.steer, ex: d.ex, exR: d.exR, wr: d.wr }); await Bun.write(root + `public/gen/${id}.rig`, out)
console.log(id, 'tris', L.map(x => x.idx.length / 3).join('/'), 'verts', L.map(x => x.pos.length / 3).join('/'), (out.length / 1024).toFixed(0) + ' KB', `sdf ${t1 - t0} ms, ao ${t2 - t1} ms`)
