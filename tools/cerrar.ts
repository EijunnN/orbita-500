// Cierra la «cinta libre» en 3D: retoca lo mínimo el borrador (largos y giros) hasta que el final cae en el principio
// con la misma orientación y sin que la cinta pase cerca de sí misma. Uso: bun tools/cerrar.ts [semilla] [intentos] [salida]  -> shared/pistas/infinita.cierre.ts
import { Track, type Seg, type TrackDef } from '../shared/track'
import { borrador } from '../shared/pistas/infinita'
const D: TrackDef = { id: 'x', free: true, defW: 20, start: { x: 0, y: 0, z: 0, heading: 0 }, segs: [] }
const nq = borrador.length, base = borrador.map(s => [s.len, s.turn ?? 0, s.pitch ?? 0, s.roll ?? 0])
// parámetros libres: [tramo, cuál, holgura]
const P: [number, number, number][] = []
borrador.forEach((s, q) => {
  const tras = borrador[q - 1]?.gap; P.push([q, 0, s.gap ? .5 : tras || s.zone === 'caida' ? 6 : s.zone === 'meta' ? 14 : s.pitch && Math.abs(s.pitch) > 100 ? 8 : 26])
  if (!s.gap && s.zone !== 'meta') { P.push([q, 1, s.turn ? 28 : 6]); P.push([q, 2, tras ? 2 : s.pitch ? 9 : 8]); P.push([q, 3, s.roll ? 22 : 9]) }
})
const segs = (x: number[]): Seg[] => { const v = base.map(b => [...b]); P.forEach(([q, k, h], i) => { v[q][k] += x[i] * h }); return borrador.map((s, q) => ({ ...s, len: Math.max(24, v[q][0]), turn: v[q][1], pitch: v[q][2], roll: v[q][3] })) }
const ZG = new Set(['gusano', 'tunel', 'abismo'])
function res(x: number[], info = false) {
  const w = Track.walk(D, segs(x)), M = w.M, e = w.n * 12, r: number[] = []
  for (let c = 0; c < 3; c++) r.push((M[e + c] - M[c]) * .6)
  for (let c = 3; c < 12; c++) r.push((M[e + c] - M[c]) * 40)
  // separación: ninguna parte de la cinta a menos de 34 m de otra (los agujeros de gusano piden más)
  const st = 12, m = Math.floor(w.n / st); let near: any[] = []
  for (let a = 0; a < m; a++) { let pen = 0; const za = ZG.has(borrador[w.segOf[a * st]].zone!); for (let b = 0; b < m; b++) { let ds = Math.abs(a - b) * st; ds = Math.min(ds, w.n - ds); if (ds < 90) continue; const i = a * st * 12, j = b * st * 12, d = Math.hypot(M[i] - M[j], M[i + 1] - M[j + 1], M[i + 2] - M[j + 2]), lim = za ? 52 : 36; if (d < lim) { pen += (lim - d) / 9; if (info && a < b) near.push([borrador[w.segOf[a * st]].zone, borrador[w.segOf[b * st]].zone, +d.toFixed(0)]) } } r.push(pen) }
  if (info) console.log('cerca:', JSON.stringify(near.slice(0, 14)), 'largo', w.n)
  for (const v of x) r.push(v * .5); return r
}
const sq = (r: number[]) => r.reduce((a, b) => a + b * b, 0)
function solve(A: number[][], b: number[]) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; if (!f) continue; for (let c = i; c < n; c++) A[k][c] -= f * A[i][c]; b[k] -= f * b[i] } } const x = Array(n).fill(0); for (let i = n; i--;) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i] } return x }
let sd = +(process.argv[2] ?? 1); const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647
let best: { x: number[]; c: number } | null = null; const t0 = performance.now()
for (let tr = 0; tr < +(process.argv[3] ?? 6) && performance.now() - t0 < 40000; tr++) {
  let x = P.map(() => tr ? (rnd() - .5) * 1.1 : 0), r = res(x), c = sq(r), lam = 1
  for (let it = 0; it < 70; it++) {
    const J = P.map((_, i) => { const y = [...x]; y[i] += 2e-3; const q = res(y); return q.map((v, k) => (v - r[k]) / 2e-3) })
    const JJ = P.map((_, a) => P.map((_, b) => { let s = 0; const A = J[a], B = J[b]; for (let k = 0; k < r.length; k++) s += A[k] * B[k]; return s })), g = P.map((_, a) => { let s = 0; for (let k = 0; k < r.length; k++) s -= J[a][k] * r[k]; return s })
    let ok = false; for (let q = 0; q < 7; q++) { const A = JJ.map((v, i) => v.map((u, j) => i === j ? u + lam : u)), d = solve(A, [...g]), m = Math.max(...d.map(Math.abs)), k = Math.min(1, .5 / m), y = x.map((v, i) => v + d[i] * k), r2 = res(y), c2 = sq(r2); if (c2 < c) { const e = (c - c2) / c; x = y; r = r2; c = c2; lam = Math.max(1e-3, lam * .3); ok = e > 1e-4; break } lam *= 4 } if (!ok) break
  }
  console.log('intento', tr, 'coste', c.toFixed(2), 'cierre', Math.hypot(r[0], r[1], r[2]).toFixed(3), 'giro', Math.hypot(...r.slice(3, 12)).toFixed(3)); if (!best || c < best.c) best = { x, c }
}
const x = best!.x; res(x, true); const S = segs(x).map(s => [+s.len.toFixed(3), +s.turn!.toFixed(4), +s.pitch!.toFixed(4), +s.roll!.toFixed(4)])
S.forEach((s, q) => console.log(String(q).padStart(2), borrador[q].zone!.padEnd(9), s.map((v, k) => v.toFixed(0).padStart(5) + (Math.abs(v - base[q][k]) > .5 ? '(' + (v - base[q][k]).toFixed(0) + ')' : '')).join(' ')))
await Bun.write(process.argv[4] ?? 'shared/pistas/infinita.cierre.ts', '// generado por tools/cerrar.ts: [largo, turn, pitch, roll] de cada tramo ya cerrado\nexport const cierre: number[][] = [\n' + S.map(s => '  [' + s.join(', ') + '],').join('\n') + '\n]\n')
