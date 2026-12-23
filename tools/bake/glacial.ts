// Cometa Glacial -> public/gen/glacial.o5     bun tools/bake/glacial.ts [--quick] [--isla (recalcula isla y cueva)]
import { existsSync, mkdirSync } from 'fs'
import { getTrack } from '../../shared/tracks'
import { buildRoad, buildFence, wallDecals, Decals, frameAt, uprightAt, at, type RoadStyle } from '../geo/road'
import { G, mt, hex, mixc, T, S, RY, RX, RZ, mul, xf, nrm, cross, basis, type V3, type M4, type Mesh, mergeMesh, I4 } from '../geo/builder'
import * as K from '../geo/kit'
import { C, P, PANEL, METAL, CONC, GLOW } from '../geo/kit'
import { cap, cl, fbm, lerp, pn, rng, ss, surfaceNets, vor, smax, smin, sph, ell } from '../geo/sdf'
import { bakeAO, bakeAOP, simplify, split, writeWorld, type Part } from '../geo/pack'
import { DET } from '../../client/render/textures'
import { sample } from './terrain'
import { GL, NIEVE, COL, almohada, campo, calzada, carambano, cascadaHielo, lejana, casquete, cercha, letras, cristal, isla, racimo, xmesh } from './glacial_util'

const quick = process.argv.includes('--quick'), t0 = performance.now(), log = (s: string) => console.log(((performance.now() - t0) / 1000).toFixed(1) + 's', s)
const tr = getTrack(1), R = rng(41)
const Z = (n: string) => tr.zones.filter(z => z.name === n), z1 = (n: string) => Z(n)[0]
const zEnd = (n: string) => { const l = Z(n); return l[l.length - 1].s1 }
const inZ = (i: number, n: string) => { const s = i * tr.ds; return Z(n).some(z => s >= z.s0 && s < z.s1) }
const gA = tr.gaps[0], gB = tr.gaps[1], L = tr.length
const xz = (s: number, l: number): [number, number] => { const p = at(tr, s, l, 0); return [p[0], p[2]] }
const plan = (s: number): [number, number] => { const m = frameAt(tr, s), l = Math.hypot(m[0], m[8]); return [m[0] / l, m[8] / l] }   // derecha en planta

// ---------- grieta: parte el cometa de salto a salto ----------
const pA = at(tr, (gA.s0 + gA.s1) / 2, 0, 0), pB = at(tr, (gB.s0 + gB.s1) / 2, 0, 0), dA = plan((gA.s0 + gA.s1) / 2), dB = plan((gB.s0 + gB.s1) / 2)
const flat = (a: number, b: number) => { const p = at(tr, a, 0, 0), q = at(tr, b, 0, 0); return Math.hypot(p[0] - q[0], p[2] - q[2]) }
const wA = flat(gA.s0, gA.s1) / 2 - 7, wB = flat(gB.s0, gB.s1) / 2 - 7
const CAN: [number, number, number][] = [[pA[0] + dA[0] * 260, pA[2] + dA[1] * 260, wA + 60], [pA[0] + dA[0] * 40, pA[2] + dA[1] * 40, wA + 4], [pA[0], pA[2], wA], [pA[0] - dA[0] * 48, pA[2] - dA[1] * 48, wA - 4], [120, -318, 23], [50, -262, 17], [-20, -232, 18], [pB[0] - dB[0] * 62, pB[2] - dB[1] * 62, 25], [pB[0] - dB[0] * 34, pB[2] - dB[1] * 34, wB - 2], [pB[0], pB[2], wB], [pB[0] + dB[0] * 40, pB[2] + dB[1] * 40, wB + 4], [pB[0] + dB[0] * 240, pB[2] + dB[1] * 240, wB + 60]]
const canyon = (x: number, z: number) => {
  let d = 1e9; for (let i = 0; i < CAN.length - 1; i++) { const a = CAN[i], b = CAN[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - lerp(a[2], b[2], t)) }
  const far = Math.min(Math.hypot(x - pA[0], z - pA[2]), Math.hypot(x - pB[0], z - pB[2]))
  return d + fbm(x * 0.028, 3, z * 0.028, 3) * 9 * ss(22, 48, far)
}
// ---------- cueva ----------
const cS0 = z1('cueva').s0 + 16, cS1 = zEnd('cueva') - 14
const bump = (s: number, c: number, w: number) => Math.exp(-(((s - c) / w) ** 2))
const VEN = [330, 349, 368, 387].map(s => ({ s, l: 6.6, h: 6.2 })), GRI = [{ s: 226, l: -4, a: 0.5 }, { s: 262, l: 5, a: -0.4 }, { s: 300, l: -2, a: 0.3 }]
const GAL = 246                                    // galería ancha a la izquierda
const tunel = (s: number) => { const i = tr.idx(s), aL = tr.limL(i) + 2.6 + 13 * bump(s, GAL, 24), aR = tr.limR(i) + 2.6 + 3 * bump(s, 215, 14); return { c: (aR - aL) / 2, a: (aL + aR) / 2, b: 10.2 + 1.6 * Math.sin(s * 0.09) + 4.5 * bump(s, GAL, 26) } }
const fr = { px: 0, py: 0, pz: 0, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, w: 10 }
const cueva = (F: any, x: number, y: number, z: number) => { let s = cl(sample(F, F.S, x, z), cS0 - 30, cS1 + 30); tr.at(s, fr); s += (x - fr.px) * fr.fx + (y - fr.py) * fr.fy + (z - fr.pz) * fr.fz; tr.at(s, fr); const dx = x - fr.px, dy = y - fr.py, dz = z - fr.pz; s += cl(dx * fr.fx + dy * fr.fy + dz * fr.fz, -4, 4); return [s, dx * fr.rx + dy * fr.ry + dz * fr.rz, dx * fr.ux + dy * fr.uy + dz * fr.uz] }

// ---------- terreno ----------
const rs0 = Math.floor(z1('rampa').s0), rs2 = Math.floor(z1('rampa2').s0)
log('campo'); const PIC: [number, number, number, number][] = [[42, -128, 52, 44], [92, -150, 30, 30], [-24, -96, 24, 30], [150, -470 + 60, 13, 26]]
const RIO: [number, number, number][] = [[10, -92, 15], [-40, -118, 15], [-88, -128, 13], [-128, -146, 15]]
const rio = (x: number, z: number) => { let d = 1e9; for (let i = 0; i < RIO.length - 1; i++) { const a = RIO[i], b = RIO[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - lerp(a[2], b[2], t)) } return d + fbm(x * 0.04, 9, z * 0.04, 2) * 7 }
const F = campo(tr, {
  margin: 96, cell: 2.5, blend: 40, skip: i => !tr.solid[i], override: i => inZ(i, 'rampa') ? tr.P[rs0 * 3 + 1] - 0.6 : inZ(i, 'rampa2') ? tr.P[rs2 * 3 + 1] - 0.6 : null,
  hills: (x, z, d, ins) => { let h = 1.5 + fbm(x * 0.014, 1, z * 0.014, 3) * (ins ? 11 : 9) + Math.max(0, fbm(x * 0.03, 5, z * 0.03, 2)) * 5; if (ins) for (const p of PIC) { const q = Math.hypot(x - p[0], z - p[1]) / p[3]; h += p[2] * Math.exp(-q * q * 1.1) * (1 + 0.28 * fbm(x * 0.045, 2, z * 0.045, 3)) } return h },
})
const Hf = new Float32Array(F.H.length); const sMeta0 = Z('meta')[Z('meta').length - 1].s0, STAND: [number, number][] = [[sMeta0 + 30, L + 62]]
const RIOY = (() => { let a = 0, n = 0; for (const p of RIO.slice(1)) { a += sample(F, F.H, p[0], p[1]); n++ } return a / n - 2 })()
for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) {
  const q = i + j * F.nx, x = F.x0 + i * F.c, z = F.z0 + j * F.c, d = F.D[q], s = F.S[q], ins = F.In[q] > 0.5; let h = F.H[q] + (pn(x * 0.11 + 5, 1, z * 0.06) * 1.1 + pn(x * 0.05, 8, z * 0.1) * 1.3) * ss(2, 8, F.D[q])
  const k = tr.idx(s), lomo = 0.5 + 0.5 * pn(x * 0.09, 4, z * 0.09)
  // lomos de nieve apartada junto al muro
  if (!inZ(k, 'cueva') && !inZ(k, 'rampa') && !inZ(k, 'rampa2')) h += (0.55 + 1.0 * lomo) * ss(0.6, 2.6, d) * ss(9, 3.5, d)
  // cañón nevado del descenso
  if (s > z1('descenso').s0 - 12 && s < z1('descenso').s1 + 24) h += (5 + 5 * lomo) * ss(3, 15, d) * ss(z1('descenso').s0 - 12, z1('descenso').s0 + 30, s) * ss(46, 26, d)
  // cueva: baja fuera por la derecha para que las ventanas den al vacío
  if (s > cS0 + 95 && s < cS1 + 40 && !ins) h -= 16 * ss(4, 16, d) * ss(cS0 + 95, cS0 + 120, s)
  // explanada de la grada
  const ds = tr.delta(sMeta0, s); if (!ins && (s > STAND[0][0] - 16 || s < STAND[0][1] - L + 10)) h = lerp(h, tr.P[1] - 0.7, ss(44, 30, d) * ss(0, 3, d)); void ds
  const r = rio(x, z); if (ins) h = lerp(h, RIOY + ss(-1, 0, 0), ss(7, -2, r)) 
  Hf[q] = h
}
// explanada de la estación
const EST = (() => { const s = (z1('estacion').s0 + z1('estacion').s1) / 2 - 4, l = -tr.limL(tr.idx(s)) - 29; const p = xz(s, l); return { s, x: p[0], z: p[1], y: sample(F, Hf, p[0], p[1]) + 0.4, r: 27 } })()
for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) { const q = i + j * F.nx, x = F.x0 + i * F.c, z = F.z0 + j * F.c, d = Math.hypot(x - EST.x, z - EST.z); Hf[q] = lerp(Hf[q], EST.y, ss(EST.r + 14, EST.r - 4, d) * ss(1, 5, F.D[q])) }
const H = (x: number, z: number) => sample(F, Hf, x, z)
const mask = (x: number, z: number) => { const d = sample(F, F.D, x, z), ins = sample(F, F.In, x, z), s = sample(F, F.S, x, z), n = fbm(x * 0.017, 4, z * 0.017, 3) * 15; const w = lerp(50, 19, ss(cS0 + 95, cS0 + 125, s) * ss(cS1 + 60, cS1 + 20, s)); const o = lerp(d - w + n, -22 - Math.max(0, d) * 0.3, ss(0.35, 0.65, ins)); return smax(o, -canyon(x, z), 5) }

// ---------- colores ----------
const N0 = hex('#DDE6F2'), N1 = hex('#C4D3EA'), N2 = hex('#E6E0E8'), H0 = hex('#3FC3DE'), H1 = hex('#1C6FC4'), H2 = hex('#A9ECF6'), H3 = hex('#3B3AA8'), H4 = hex('#5A2F8C')
type Luz = { x: number; y: number; z: number; r: number; c: V3; e: number }; const luces: Luz[] = []
const tinte = (p: V3, c: V3, em: number): { c: V3; em: number } => { for (const l of luces) { const d = Math.hypot(p[0] - l.x, p[1] - l.y, p[2] - l.z) / l.r; if (d < 1) { const w = (1 - d) ** 2; c = mixc(c, mixc(l.c, [1, 1, 1], 0.5), Math.sqrt(w) * 0.42); em = Math.max(em, Math.sqrt(w) * l.e) } } return { c, em } }
const paint = (p: V3, n: V3) => {
  const [x, y, z] = p, dep = H(x, z) - y, v = fbm(x * 0.04, 7, z * 0.04, 3), v2 = pn(x * 0.17, 3, z * 0.17)
  let nv = mixc(N0, N1, cl(0.4 + v * 1.5)); nv = mixc(nv, N2, cl(v2 * 0.6))
  const r = rio(x, z), ri = ss(1.5, -1.5, r + v2) * ss(0.8, 0.95, n[1]) * ss(3, 1, dep)
  // hielo de los cortes: vetas inclinadas, más oscuro y violeta hacia abajo
  const u = y / 4.2 + pn(x * 0.02, y * 0.03, z * 0.02) * 2 + x * 0.02, st = 0.5 + 0.5 * Math.sin(u * 2.6 + pn(x * 0.09, y * 0.2, z * 0.09) * 2)
  let hi = mixc(H0, H1, cl(st * 0.8 + v * 0.7)); hi = mixc(hi, H2, ss(0.62, 0.95, st + v2 * 0.3) * 0.8); hi = mixc(hi, H3, ss(10, 34, dep) * 0.8); hi = mixc(hi, H4, ss(32, 64, dep) * 0.8)
  const snow = ss(0.42, 0.62, n[1] + v2 * 0.12) * ss(26, 12, dep) * (1 - ri), ice = 1 - snow
  const q = tinte(p, mixc(mixc(hi, H1, ri * 0.55), nv, snow), 0)
  return { c: q.c, ro: lerp(0.18, 0.62, snow), me: ice, em: Math.max(q.em, ice * lerp(0.2, 0.29, ss(6, 40, dep)) * (1 - ri)), det: DET.SNOW }
}

// ---------- cristales (se colocan antes para teñir la nieve) ----------
const g3 = new G()                                // todo lo de nieve y hielo colocado a mano
const txt = new Map<string, G>(), gT = () => { const k = `${Math.round(g.M[3] / 24)},${Math.round(g.M[11] / 24)}`; let q = txt.get(k); if (!q) txt.set(k, q = new G()); return q }   // letras: una pieza por cartel, sin simplificar
const colN = ['magenta', 'cian', 'ambar', 'violeta'], ocup: V3[] = []
const luzCr = (x: number, y: number, z: number, r: number, c: string, e = 0.42) => c !== 'ambar' && luces.push({ x, y, z, r, c: COL[c][0], e })
{
  const a = z1('cristales').s0 - 6, b = zEnd('cristales') + 8; let n = 0
  for (let s = a; s < b; s += 9.5) for (const sd of [-1, 1]) { n++; const k = tr.idx(s), sc = 0.9 + R() * 1.5, l = sd * ((sd > 0 ? tr.limR(k) : tr.limL(k)) + 3.6 + sc * 1.7 + R() * 5), [x, z] = xz(s + R() * 5, l), c = colN[(Math.floor(s / 34) + (R() < 0.3 ? 1 : 0) + (sd > 0 ? 1 : 0)) % 3], y = H(x, z); racimo(g3, [x, y, z], sc, c, n, 6); luzCr(x, y, z, 5 + sc * 5, c); ocup.push([x, sc * 2.6, z]) }
  for (let i = 0; i < 16; i++) { n++; const s = lerp(a, b, R()), k = tr.idx(s), sd = R() < 0.6 ? -1 : 1, sc = 2.4 + R() * 2.2, l = sd * ((sd > 0 ? tr.limR(k) : tr.limL(k)) + 19 + R() * 19), [x, z] = xz(s, l); if (mask(x, z) > -4 || sample(F, F.D, x, z) < 14) continue; const c = colN[Math.floor(R() * 4)], y = H(x, z); racimo(g3, [x, y - 0.4, z], sc, c, n, 7); luzCr(x, y, z, 7 + sc * 5, c); ocup.push([x, sc * 2.6, z]) }
  // portal: dos gigantes que se cruzan sobre la calzada
  for (const [q, c1, c2] of [[0.36, 'magenta', 'cian'], [0.72, 'ambar', 'magenta']] as [number, string, string][]) { const s = lerp(a, b, q), k = tr.idx(s); for (const sd of [-1, 1]) { const lim = sd > 0 ? tr.limR(k) : tr.limL(k), p = at(tr, s + sd * 1.4, sd * (lim + 9), -4), top = at(tr, s + sd * 1.4, -sd * 5.5, 19 + sd), c = sd > 0 ? c1 : c2, d: V3 = [top[0] - p[0], top[1] - p[1], top[2] - p[2]]; cristal(g3, p, d, 36, 2.6, COL[c][0], COL[c][1], 0.66, 5 + sd); for (let i = 0; i < 5; i++) cristal(g3, [p[0] + R() * 4 - 2, p[1], p[2] + R() * 4 - 2], [d[0] * (0.1 + R() * 0.8) + R() * 8 - 4, d[1], d[2] * (0.1 + R() * 0.8) + R() * 8 - 4], 8 + R() * 9, 1 + R() * 0.8, COL[c][0], COL[c][1], 0.62, i * 7 + sd); luzCr(p[0], p[1] + 4, p[2], 17, c, 0.5); ocup.push([p[0], 7, p[2]]) } }
  // galería de la cueva
  for (const [s, l, sc, c] of [[232, -25, 1.5, 'magenta'], [244, -28, 2.1, 'violeta'], [257, -25, 1.4, 'ambar'], [214, 15, 0.9, 'cian'], [283, -14.4, 0.7, 'magenta'], [318, -14.6, 0.8, 'ambar']] as [number, number, number, string][]) { const p = at(tr, s, l, 0), y = Math.min(H(p[0], p[2]), p[1] + 1); racimo(g3, [p[0], y, p[2]], sc, c, s, 6, 0.7); luzCr(p[0], y + 2, p[2], 9 + sc * 5, c, 0.5) }
}

// ---------- isla y cueva ----------
const ck = `.cap/glacial/isla_${quick ? 'q' : 'f'}.bin`; mkdirSync('.cap/glacial', { recursive: true })
const save = async (ms: Mesh[]) => { const b: Uint8Array[] = []; for (const m of ms) { const h = new Uint32Array([m.pos.length / 3, m.idx.length]); for (const a of [h, m.pos, m.nor, m.col, m.mat, m.idx]) b.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice()) } await Bun.write(ck, new Blob(b as any)) }
const load = async () => { const b = await Bun.file(ck).arrayBuffer(), o: Mesh[] = []; let p = 0; while (p < b.byteLength) { const [v, n] = new Uint32Array(b, p, 2); p += 8; const t = (q: number) => { const r = b.slice(p, p + q); p += q; return r }; o.push({ pos: new Float32Array(t(v * 12)), nor: new Float32Array(t(v * 12)), col: new Uint8Array(t(v * 4)), mat: new Uint8Array(t(v * 4)), idx: new Uint32Array(t(n * 4)) }) } return o }
let isl: Mesh, cue: Mesh
if (quick && !process.argv.includes('--isla') && existsSync(ck)) [isl, cue] = await load()
else {
  log('isla SDF'); isl = isla(F, { pared: (x, z) => ss(34, 14, canyon(x, z)) * ss(30, 16, Math.min(Math.hypot(x - pA[0], z - pA[2]), Math.hypot(x - pB[0], z - pB[2])) / 4.5), cell: quick ? 4 : 2.3, yLo: -108, yHi: 58, mask, H, thick: (x, z, ind) => 24 + 48 * (1 - Math.exp(-Math.max(0, ind) / 38)) * (0.75 + 0.6 * fbm(x * 0.02, 2, z * 0.02, 4)) + Math.max(0, fbm(x * 0.06, 8, z * 0.06, 2)) * 26 * ss(6, 30, ind) + 20 * ss(40, 12, canyon(x, z)), strata: 5.2, ledge: 3.2, paint })
  log('isla tris ' + isl.idx.length / 3); isl = simplify(isl, (quick ? 62000 : 84000) / (isl.idx.length / 3), 0.004, { colW: 0.3, nW: 0.4 }); log('simplif. ' + isl.idx.length / 3)
  const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9]; for (let s = cS0 - 6; s < cS1 + 6; s += 3) for (const [l, h] of [[-46, -4], [28, -4], [0, 26]]) { const p = at(tr, s, l, h); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]) } }
  let fest = 1, part = 0                                    // última evaluación: 0 fuera, 1 dentro
  const f = (x: number, y: number, z: number) => {
    const [s, la, h] = cueva(F, x, y, z), q = tunel(s), nb = fbm(x * 0.05, y * 0.05, z * 0.05, 3), nf = pn(x * 0.24, y * 0.17, z * 0.24)
    const e = (u: number, v: number, n: number) => (Math.abs(u) ** n + Math.abs(v) ** n) ** (1 / n)
    let din = (e((la - q.c) / q.a, h < -1 ? 0 : (h + 1) / (q.b + 1), 2.7) - 1) * Math.min(q.a, q.b) + nb * 2.4 + nf * 0.5
    const oa = q.a + 6.5, ob = q.b + 5.2; let dout = (e((la - q.c) / oa, h < -1 ? 0 : (h + 1) / (ob + 1), 2.1) - 1) * Math.min(oa, ob) + nb * 5 + nf * 0.4
    dout = smax(dout, Math.max(cS0 - s, s - cS1) + nb * 4 + nf * 0.6, 3)
    for (const w of VEN) { const u = (s - w.s) / w.l, v = (h - 4.6) / w.h, l = (la - 22) / 15; din = Math.min(din, (Math.hypot(u, v, l) - 1) * w.h * 0.8 + nf * 0.5) }
    for (const w of GRI) { const c = Math.cos(w.a), sn = Math.sin(w.a), a = s - w.s, b = la - w.l, u = (a * c + b * sn) / 9, v = (b * c - a * sn) / (1.7 + nf), t = (h - q.b - 5) / 10; din = Math.min(din, (Math.hypot(u, v, t) - 1) * 1.7) }
    if (din > -3 && din < 3) { const vo = vor(x * 0.25, y * 0.25 + 7, z * 0.25); fest = vo[1] - vo[0]; din -= Math.max(0, 0.66 - vo[0]) * 1.9 - 0.25 }
    let d = smax(dout, -din, 0.9); part = din < 1.2 && dout < 1 ? 1 : 0
    // columnas entre ventanas y en la galería
    const lr = tr.limR(tr.idx(s)); const col = (cs: number, cl0: number, r0: number) => { const t = (h - 4.5) / 6; return Math.hypot(s - cs, la - cl0) - r0 * (0.75 + 0.85 * Math.min(1.6, t * t)) + nf * 0.45 }
    if (Math.abs(la) > 6 && h < q.b + 4 && h > -3) { let c = 1e9; for (const w of [320.5, 339.5, 358.5, 377.5, 396.5]) if (Math.abs(s - w) < 9) c = Math.min(c, col(w, lr + 3.1, 1.25)); for (const [a, b, r] of [[226, -20.5, 1.5], [238, -17, 1.2], [252, -18, 1.6], [264, -20, 1.2], [246, -31, 1.9]]) if (Math.abs(s - a) < 10) c = Math.min(c, col(a, b, r)); if (c < 8) { d = smin(d, c, 2.4); if (c < 1.5) part = 1 } }
    return Math.max(d, -h - 3.2)
  }
  log('cueva'); cue = surfaceNets(f, lo, hi, quick ? 1.15 : 0.85, (p, n) => {
    f(p[0], p[1], p[2]); const [s, la, h] = cueva(F, p[0], p[1], p[2]), v = fbm(p[0] * 0.09, p[1] * 0.12, p[2] * 0.09, 3), v2 = pn(p[0] * 0.35, p[1] * 0.35, p[2] * 0.35), q = tunel(s)
    const dentro = part && (h < q.b + 2.5), nieve = dentro ? 0 : ss(0.1, 0.45, n[1] + v2 * 0.2)
    let c = mixc(hex('#1CC6CE'), hex('#1E7FD8'), cl(0.35 + v * 1.8)); c = mixc(c, hex('#9FF7EA'), ss(0.0, 0.35, v2 * 0.6 + v * 0.6) * 0.75)
    const ar = ss(0.2, 0, fest); c = mixc(c, hex('#B6FFF2'), ar * 0.6)
    let em = dentro ? 0.36 + 0.1 * v + 0.13 * ar + 0.12 * ss(q.b * 0.5, q.b, h) : 0.12; for (const w of GRI) em = Math.max(em, 0.62 * Math.exp(-(((s - w.s) / 9) ** 2)) * ss(q.b * 0.45, q.b, h)); for (const w of VEN) em = Math.max(em, 0.46 * Math.exp(-(((s - w.s) / 8) ** 2)) * ss(6, 14, la)); em = Math.max(em, 0.5 * Math.max(bump(s, cS0, 9), bump(s, cS1, 9)) * (dentro ? 1 : 0))
    const t = tinte(p, mixc(c, mixc(N0, N1, cl(0.4 + v)), nieve), em * (1 - nieve)); return { c: t.c, ro: lerp(0.14, 0.62, nieve), me: 1 - nieve, em: t.em, det: DET.SNOW }
  }, { project: 1 })
  log('cueva tris ' + cue.idx.length / 3); cue = simplify(cue, (quick ? 27000 : 33000) / (cue.idx.length / 3), 0.004, { colW: 0.4, nW: 0.5 }); log('simplif. ' + cue.idx.length / 3); await save([isl, cue])
}

// ---------- calzada ----------
log('calzada'); const st: RoadStyle = { slab: CONC('#AFC2DA'), under: PANEL('#3B4A86', 0.45), wall: P('#EEF2F7', 0.45), wallTop: P('#F0432A', 0.4), stripe: P(C.blue, 0.42), wallH: 0.98, thick: 1.6, rib: METAL('#8C97A6') }
const rd = buildRoad(tr, st), g = rd.solid, dec = new Decals()
// nieve amontonada sobre los muros
const bar = (i: number) => { const k = ((i % tr.n) + tr.n) % tr.n; return !!tr.solid[k] && !tr.EL[k] && !inZ(k, 'cueva') && !inZ(k, 'rampa') && !inZ(k, 'rampa2') }
{
  g3.crease = 1.5
  for (const sd of [-1, 1]) { let prev: V3[] | null = null, seed = sd * 40; const st2 = quick ? 2 : 1.4
    for (let s = 0; s <= L; s += st2) {
      const k = tr.idx(s), n = pn(s * 0.085, seed, 1) + 0.45 * pn(s * 0.31, seed, 5), a = bar(k) && bar(k + 3) && bar(k - 3) ? ss(-0.5, 0.15, n) : 0, lim = (sd > 0 ? tr.limR(k) : tr.limL(k)), hh = 0.06 + 0.4 * a * (0.75 + 0.6 * Math.max(0, n)), wi = 0.24 + 0.13 * a, cur: V3[] = []
      for (let j = 0; j <= 6; j++) { const t = j / 6 * 2 - 1, e = Math.sqrt(Math.max(0, 1 - t * t)); cur.push(at(tr, s, sd * (lim + 0.29 + t * wi + 0.04 * a), 0.9 + e * hh - (1 - e) * 0.12 * a * (0.6 + n))) }
      if (prev && a > 0.02) { g3.set(NIEVE); for (let j = 0; j < 6; j++) sd > 0 ? g3.quad(prev[j], prev[j + 1], cur[j + 1], cur[j]) : g3.quad(cur[j], cur[j + 1], prev[j + 1], prev[j]) } prev = a > 0.02 ? cur : null
    } }
}
const crowd: number[] = [], NSN = (M: M4, w: number, d: number, h: number, seed = 1) => { g3.at(M, () => almohada(g3, w, d, h, seed)) }
const fence = buildFence(tr, g, [{ s0: sMeta0 + 20, s1: L + 78, side: 1 }, { s0: z1('final').s1 + 20, s1: zEnd('final') - 10, side: 1 }], 3.6, '#E4EAF4')
{ const wd: { s: number; side: number; id: number; len: number }[] = []; let id = 0; for (let s = 0; s < L; s += 9.2) { const k = tr.idx(s); if (!bar(k) || !bar(k + 7) || !bar(k - 7)) continue; for (const side of [-1, 1]) if ((id * 7 + side) % 5 < 3) wd.push({ s, side, id: (id * 5 + (side > 0 ? 3 : 0)) % 12, len: 6.6 }); id++ } dec.merge(wallDecals(tr, wd)) }

// ---------- arcos ----------
const arco = (s: number, o: { t: string; c1: string; c2: string; cr: [string, string]; big?: boolean }) => {
  const k = tr.idx(s), wL = tr.limL(k) + 3.4, wR = tr.limR(k) + 3.4, W = wL + wR, M = uprightAt(tr, s, (wR - wL) / 2, null, 'back'), HH = o.big ? 11.6 : 9
  const both = (f: () => void) => { g.at(M, f) }
  both(() => {
    for (const sd of [-1, 1]) g.at(T(sd * W / 2, -1.5, 0), () => { g.set(CONC('#AFC2DA')); g.box(3.4, 2.2, 4.4, 0.25); for (let i = 0; i < 6; i++) { g.set(P(i % 2 ? C.white : o.c1, 0.35)); g.at(T(0, 2.2 + i * HH / 6, 0), () => g.box(2 - i * 0.06, HH / 6 + 0.02, 2.6 - i * 0.08, 0.14, 2)) } g.set(GLOW('#FFDFA0', 0.75)); for (let i = 0; i < 4; i++) g.at(T(0, 3.3 + i * HH / 5, 1.36), () => g.box(0.8, 0.2, 0.1, 0.03)); K.flag(g, [0, HH + 2.2, 0], 3.2, sd < 0 ? C.mango : C.pink) })
    const N = 14, pts: V3[] = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push([(t - 0.5) * W, HH + 0.3 + Math.sin(t * Math.PI) * 2.4, 0]) }
    g.set(METAL('#DDE6F2', 0.35)); for (let i = 0; i < N; i++) cercha(g, pts[i], pts[i + 1], 1.6, 0.13, 2)
    const bw = Math.min(W - 6, o.big ? 23 : 16), bh = o.big ? 4 : 2.9
    g.at(T(0, HH + 0.4, 1.25), () => { g.set(P(C.ink, 0.35)); g.box(bw + 0.8, bh + 0.8, 0.5, 0.22); g.set(P(o.c1, 0.3)); g.at(T(0, 0.35, 0.22), () => g.box(bw, bh, 0.2, 0.08)); g.set(P(o.c2)); for (const y of [0.35, bh + 0.1]) g.at(T(0, y, 0.33), () => g.box(bw, 0.24, 0.1, 0.02)); g.set(mt('#F4FAFF', 0.35, 0, 0.42, DET.PAINT)); g.at(T(0, bh * 0.27, 0.5), () => letras(gT(), g, o.t, bh * 0.66, 0.32, { shear: 0.18, bev: 0.045, width: bw * 0.9 })); for (let i = 0; i < 18; i++) { g.set(GLOW(i % 2 ? '#FFD24A' : '#7AE8FF', 0.8)); for (const y of [0.02, bh + 0.68]) g.at(T((i / 17 - 0.5) * (bw + 0.3), y, 0.3), () => g.sphere(0.13, 0.13, 0.13, 6, 4)) } })
    g.at(mul(T(0, HH + 0.6, -1.1), RY(Math.PI)), () => { g.set(P(C.ink, 0.4)); g.box(bw, bh * 0.8, 0.3, 0.12) })
  })
  g3.at(M, () => {                                 // nieve encima, carámbanos debajo, cristales al pie
    const bw = Math.min(W - 6, o.big ? 23 : 16), bh = o.big ? 4 : 2.9; g3.at(T(0, HH + 0.4 + bh + 0.78, 1.2), () => almohada(g3, bw + 0.9, 1.0, 0.62, s | 0)); for (let i = 0; i < 24; i++) { const x = (i / 23 - 0.5) * bw; carambano(g3, [x + R() * 0.3, HH + 0.42, 1.2 + R() * 0.3], 0.5 + R() * 1.3, 0.11 + R() * 0.07, i) }
    for (const sd of [-1, 1]) { g3.at(T(sd * W / 2, HH + 0.66, 0), () => almohada(g3, 2.1, 2.7, 0.5, s + sd)); g3.at(T(sd * W / 2, 0.68, 0), () => almohada(g3, 4, 5, 0.8, s + sd + 9)); for (let i = 0; i < 5; i++) cristal(g3, [sd * (W / 2 + 0.6 + R() * 1.4), -0.8, R() * 4 - 2], [sd * (0.2 + R() * 0.6), 1, R() * 0.8 - 0.4], 3 + R() * 4.6, 0.5 + R() * 0.35, ...COL[o.cr[sd > 0 ? 1 : 0]], 0.6, i + sd * 3) }
  })
}
arco(1.5, { t: 'COMETA GLACIAL', c1: C.blue, c2: C.mango, cr: ['magenta', 'cian'], big: true })
arco(z1('rampa').s0 + 3, { t: 'SALTO DE LA GRIETA', c1: C.red, c2: C.mango, cr: ['cian', 'cian'] })
arco(z1('rampa2').s0 - 3, { t: 'AGÁRRATE EL GORRO', c1: C.teal, c2: C.mango, cr: ['ambar', 'magenta'] })
g.at(uprightAt(tr, 12, 0, null, 'back'), () => { g.set(METAL('#DDE6F2')); K.beam(g, [-tr.limL(0) - 1.6, 8.2, 0], [tr.limR(0) + 1.6, 8.2, 0], 0.34); for (const s of [-1, 1]) g.at(T(s < 0 ? -tr.limL(0) - 1.6 : tr.limR(0) + 1.6, -1, 0), () => g.box(0.6, 9.6, 0.6, 0.08, 3)); g.set(P(C.ink)); g.at(T(0, 7.1, 0.1), () => g.box(5.4, 1.5, 0.7, 0.18)) })
NSN(mul(uprightAt(tr, 12, 0, null, 'back'), T(0, 8.62, 0.1)), 5.6, 0.8, 0.45, 3)

// ---------- gradas ----------
log('gradas'); const cols: [string, string][] = [[C.blue, C.cream], [C.red, C.cream], [C.teal, C.mango], [C.pink, C.cream], [C.mango, C.red]]; let si = 0
const asientos = (M: M4, seats: V3[]) => { const yaw = Math.atan2(M[2], M[10]); for (const p of seats) { const q = xf(M, p); crowd.push(+q[0].toFixed(2), +q[1].toFixed(2), +q[2].toFixed(2), +yaw.toFixed(2)) } }
const grada = (s: number, w: number, ti: number, roof: boolean, off: number, dy: number) => { const M = uprightAt(tr, s, tr.limR(tr.idx(s)) + off, at(tr, s, tr.limR(tr.idx(s)), 0)[1] + dy, 'left'), c = cols[si % cols.length], base = 2.7; g.at(M, () => { asientos(M, K.stand(g, w, ti, { c1: c[0], c2: c[1], roof, base, seed: si + 3 })); g.set(CONC('#AFC2DA')); g.at(T(0, -7, -ti * 0.5), () => g.box(w, 7, ti * 0.95, 0.1)) })
  const D = ti * 0.95, HH = base + ti * 0.52
  if (roof) { const yr = HH + 6, zr = -D - 0.4, sec = (t: number): V3 => [0, yr + 0.92 + Math.sin(t * Math.PI * 0.62) * 1.7, zr - 1 + t * (D + 3.4)], nx = 14, nz = 8; g3.at(M, () => { g3.set(NIEVE); g3.crease = 1.5; const Pn = (i: number, j: number): V3 => { const u = i / nx, v = j / nz, q = sec(v), e = Math.min(1, Math.min(u, 1 - u) * 14, Math.min(v, 1 - v) * 9), n = 0.75 + 0.55 * pn(u * 7 + si * 3, 2, v * 3); return [(u - 0.5) * (w + 0.7), q[1] - 0.1 + Math.sqrt(e) * 0.75 * n, q[2] + (j === nz ? 0.2 : 0)] }; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) g3.quad(Pn(i, j), Pn(i, j + 1), Pn(i + 1, j + 1), Pn(i + 1, j)); const e = sec(1); for (let i = 0; i < 34; i++) carambano(g3, [(i / 33 - 0.5) * w + R() * 0.4, e[1] - 0.7, e[2] + 0.05], 0.4 + R() * 1.2, 0.1 + R() * 0.06, i + si) }) } else NSN(mul(M, T(0, HH + 1.2, -D - 1)), w + 0.6, 0.9, 0.5, si)
  NSN(mul(M, T(0, 0, 0.5)), w, 1.6, 0.8, si + 20); si++ }
for (let s = sMeta0 + 46, i = 0; s < L + 66; s += 43, i++) grada(s, 40, 12, i % 2 === 0, 5.6, -0.7)
{ const z = Z('final')[1]; for (let i = 0; i < 3; i++) grada(z.s0 + 40 + i * 33, 25, 7, false, 7, -2.2) }

// ---------- cascadas congeladas ----------
log('cascadas'); const hielo: Mesh[] = []
const enPared = (x: number, z: number, dx: number, dz: number) => { for (let t = 0; t < 160; t += 0.5) if (canyon(x + dx * t, z + dz * t) < 0.5) return [x + dx * t, z + dz * t]; return [x, z] }
const casc = (x: number, z: number, dx: number, dz: number, W: number, HH: number, seed: number, _y: number) => {
  const l = Math.hypot(dx, dz), Zv: V3 = [dx / l, 0, dz / l], X = cross([0, 1, 0], Zv); let m = cascadaHielo(W, HH, seed, quick ? 0.95 : 0.52); m = simplify(m, W * 105 / (m.idx.length / 3), 0.01, { colW: 0.2 })
  // perfil de la pared y del labio a lo ancho, suavizados: la lámina se dobla con el corte
  const n = 25, st = (W + 12) / (n - 1), x0 = -W / 2 - 6; let of = Array.from({ length: n }, (_, i) => { const a = x0 + i * st, px = x + X[0] * a - Zv[0] * 14, pz = z + X[2] * a - Zv[2] * 14; let t = 0; while (t < 34 && canyon(px + Zv[0] * t, pz + Zv[2] * t) > 0.5) t += 0.5; return cl(t - 14, -13, 13) }); for (let k = 0; k < 2; k++) of = of.map((v, i) => (of[Math.max(0, i - 1)] + 2 * v + of[Math.min(n - 1, i + 1)]) / 4)
  const li = of.map((o, i) => { const a = x0 + i * st; return H(x + X[0] * a + Zv[0] * (o - 5), z + X[2] * a + Zv[2] * (o - 5)) + 0.5 }), ev = (A: number[], a: number) => { const u = cl((a - x0) / st, 0, n - 1.001), k = Math.floor(u); return lerp(A[k], A[k + 1], u - k) }
  for (let i = 0; i < m.pos.length; i += 3) { const a = m.pos[i], d = (ev(of, a + 1) - ev(of, a - 1)) / 2; m.pos[i + 2] += ev(of, a); m.pos[i + 1] += ev(li, a); const q = nrm([m.nor[i] - d * m.nor[i + 2], m.nor[i + 1], m.nor[i + 2]]); m.nor.set(q, i) }
  hielo.push(xmesh(m, basis(X, [0, 1, 0], Zv, [x - Zv[0] * 1.2, 0, z - Zv[2] * 1.2]))); log(`cascada ${x | 0},${z | 0} tris ${m.idx.length / 3} vuelo ${of.map(v => v.toFixed(0)).join(' ')}`)
}
const fB = plan(gB.s1 + 4), fwdB: V3 = nrm([frameAt(tr, gB.s1, 0, 0, 'fwd')[2], 0, frameAt(tr, gB.s1, 0, 0, 'fwd')[10]]), fwdA: V3 = nrm([frameAt(tr, gA.s1, 0, 0, 'fwd')[2], 0, frameAt(tr, gA.s1, 0, 0, 'fwd')[10]]), fA = plan(gA.s1 + 4)
const cas: { x: number; y: number; z: number }[] = []
{ const p = xz(gB.s1 + 26, -47), e = enPared(p[0], p[1], -fwdB[0], -fwdB[2]); casc(e[0], e[1], -fwdB[0], -fwdB[2], 52, 46, 5, H(e[0] + fwdB[0] * 5, e[1] + fwdB[2] * 5) + 0.7); cas.push({ x: e[0], y: H(...e as [number, number]), z: e[1] }) }
{ const p = xz(gA.s1 + 26, -43), e = enPared(p[0], p[1], -fwdA[0], -fwdA[2]); casc(e[0], e[1], -fwdA[0], -fwdA[2], 46, 42, 8, H(e[0] + fwdA[0] * 5, e[1] + fwdA[2] * 5) + 0.7) }
{ const p = xz(gA.s0 - 26, -36), e = enPared(p[0], p[1], fwdA[0], fwdA[2]); casc(e[0], e[1], fwdA[0], fwdA[2], 26, 44, 11, H(e[0] - fwdA[0] * 5, e[1] - fwdA[2] * 5) + 0.7) }
{ const p = xz(gA.s1 + 26, 34), e = enPared(p[0], p[1], -fwdA[0], -fwdA[2]); casc(e[0], e[1], -fwdA[0], -fwdA[2], 20, 34, 14, H(e[0] + fwdA[0] * 5, e[1] + fwdA[2] * 5) + 0.7) }

// ---------- agujas de hielo flotantes ----------
log('agujas'); const aguja = (seed: number, HH: number, r: number): Mesh => {
  const hi = HH * 0.36, lo = -HH * 0.64, R2 = rng(seed * 19 + 3), sat = Array.from({ length: 4 }, (_, i) => { const a = i * 1.57 + R2(); return { x: Math.cos(a) * r * 0.85, z: Math.sin(a) * r * 0.85, h: hi * (0.3 + R2() * 0.45), l: lo * (0.3 + R2() * 0.5), r: r * (0.35 + R2() * 0.25) } })
  const huso = (x: number, y: number, z: number, h: number, l: number, q: number) => { const t = y > 0 ? y / h : y / l, w = q * (y > 0 ? (1 - Math.min(1, t) ** 1.7) * 0.92 + 0.08 : (1 - Math.min(1, t)) ** 0.8); const a = Math.atan2(z, x), fac = 1 + 0.13 * Math.cos(a * 5 + seed + y * 0.05) + 0.06 * Math.cos(a * 9 + seed * 2); return Math.max(Math.hypot(x, z) - w * fac, y - h, l - y) }
  const m = surfaceNets((x, y, z) => { let d = huso(x, y, z, hi, lo, r); for (const s of sat) d = smin(d, huso(x - s.x, y, z - s.z, s.h, s.l, s.r), r * 0.18); return d * 0.8 + pn(x * 0.9 / r * 2, y * 0.25, z * 0.9 / r * 2) * r * 0.1 }, [-r * 2.1, lo - 1, -r * 2.1], [r * 2.1, hi + 1, r * 2.1], r / (quick ? 5 : 9), (p, n) => { const v = pn(p[0] * 0.3, p[1] * 0.12, p[2] * 0.3), t = ss(hi * 0.2, lo * 0.8, p[1]), top = ss(0.5, 0.75, n[1]) * ss(-r, 0, p[1]); let c = mixc(H2, H0, cl(0.5 + v)); c = mixc(c, H1, t); c = mixc(c, H4, ss(0.5, 1, t) * 0.7); return { c: mixc(c, N0, top), ro: lerp(0.13, 0.6, top), me: 1 - top, em: 0.3 * (1 - top), det: DET.SNOW } }, { project: 1 })
  return simplify(m, 1250 / (m.idx.length / 3), 0.02, { colW: 0.3 })
}
const AG = [0, 1, 2, 3].map(i => aguja(i + 1, 46 + i * 9, 3.6 + i * 0.9)); console.log('agujas tris', AG.map(m => m.idx.length / 3).join())
const ponAg = (i: number, x: number, y: number, z: number, s: number, yaw: number, tilt = 0) => hielo.push(xmesh(AG[i % 4], mul(mul(mul(T(x, y, z), RY(yaw)), RZ(tilt)), S(s))))
for (const [gp, n] of [[gA, 9], [gB, 7]] as [typeof gA, number][]) for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const s = lerp(gp.s0 + 6, gp.s1 - 6, (i + 0.5) / n), l = sd * (19 + (i % 3) * 13 + R() * 7); if (sd < 0 && i > n * 0.42) continue; const p = at(tr, s, l, 0); if (canyon(p[0], p[2]) > -5) continue; ponAg(i + (sd > 0 ? 2 : 0), p[0], lerp(at(tr, gp.s0, 0, 0)[1], at(tr, gp.s1, 0, 0)[1], (i + .5) / n) - 6 + (i % 3) * 3 + R() * 5, p[2], 0.62 + (i % 3) * 0.24 + R() * 0.3, R() * 6, (R() - 0.5) * 0.16) }
for (let i = 1; i < CAN.length - 2; i++) for (let q = 0; q < 2; q++) { const a = CAN[i], b = CAN[i + 1], t = R(), x = lerp(a[0], b[0], t) + R() * 14 - 7, z = lerp(a[1], b[1], t) + R() * 14 - 7; if (canyon(x, z) > -6 || Math.min(Math.hypot(x - pA[0], z - pA[2]), Math.hypot(x - pB[0], z - pB[2])) < 58) continue; ponAg(i + q, x, H(x, z) - 14 - R() * 12, z, 0.5 + R() * 0.45, R() * 6, 0.1 * R()) }
// fragmentos del cometa a la deriva
const frag: Part[] = []; { const ms: Mesh[] = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * 0.2, d = 330 + R() * 190, x = 25 + Math.cos(a) * d * 0.92, z = -265 + Math.sin(a) * d; ms.push(xmesh(AG[i % 4], mul(mul(mul(T(x, -34 + (R() - 0.4) * 90, z), RY(R() * 6)), RZ((R() - 0.5) * 0.7)), S(0.7 + R() * 1.4, 0.45 + R() * 0.7, 0.9 + R() * 1.8)))) } frag.push({ name: 'frag', mesh: lejana(mergeMesh(ms), 0.16, 0.01), mat: 'lejos' }) }

// ---------- estación de investigación ----------
log('estación'); const geis: number[] = []
{
  const M = mul(uprightAt(tr, EST.s, -tr.limL(tr.idx(EST.s)) - 29, EST.y, 'right'), I4)   // +Z mira a la pista
  const cup = (x: number, z: number, r: number, c: string, door: number, sd: number) => {
    g.at(T(x, 0, z), () => { g.set(CONC('#AFC2DA')); g.cyl(r + 0.7, r + 0.5, 1.2, 28, 0.15); g.set(P(c, 0.35)); g.at(T(0, 1.2, 0), () => g.lathe([[r + 0.25, 0], [r + 0.25, 1.1], [r, 1.3]], 28)); g.set(PANEL('#EDF2F8', 0.35)); g.at(T(0, 2.4, 0), () => { const pr: [number, number][] = []; for (let i = 0; i <= 9; i++) { const a = i / 9 * Math.PI / 2; pr.push([Math.cos(a) * r, Math.sin(a) * r * 0.86]) } g.lathe(pr, 28) }); g.set(P(c, 0.35)); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.2; const pts: V3[] = []; for (let j = 0; j <= 7; j++) { const b = j / 7 * 1.35; pts.push([Math.cos(a) * Math.cos(b) * (r + 0.06), 2.4 + Math.sin(b) * r * 0.86 + 0.05, Math.sin(a) * Math.cos(b) * (r + 0.06)]) } g.tube(pts, 0.16, 5) } for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.13; g.at(mul(RY(a), T(0, 3.1, r * 0.985)), () => { g.set(P(C.ink, 0.4)); g.at(RX(-0.16), () => g.box(1.5, 1.35, 0.3, 0.25, 0, true)); g.set(GLOW(i % 3 ? '#FFC96B' : '#8DF0FF', 0.62)); g.at(mul(RX(-0.16), T(0, 0, 0.12)), () => g.box(1.1, 0.95, 0.2, 0.2, 0, true)) }) }
      g.at(mul(RY(door), T(0, 0, r)), () => { g.set(P(c, 0.35)); g.at(T(0, 1, 0.6), () => g.box(3.4, 3.6, 3, 0.6)); g.set(P(C.ink)); g.at(T(0, 1.1, 2.1), () => g.box(2.3, 2.7, 0.2, 0.4)); g.set(GLOW('#FFDFA0', 0.7)); g.at(T(0, 4.1, 2.12), () => g.box(2.2, 0.22, 0.14, 0.04)) }) })
    g3.at(mul(M, T(x, 2.4, z)), () => g3.at(S(1, 0.86, 1), () => casquete(g3, r + 0.04, 0.55, sd, 0.95, 26))); g3.at(mul(M, mul(T(x, 0, z), mul(RY(door), T(0, 4.65, r + 0.6)))), () => almohada(g3, 3.6, 3, 0.45, sd)); luces.push()
  }
  g.at(M, () => {
    cup(0, -4, 10.5, C.red, 0, 1); cup(19, 2, 6.6, C.blue, 0.2, 2); cup(-18, 0, 7.4, C.mango, -0.2, 3)
    for (const [a, b] of [[[9, 1.9, -3], [14, 1.9, 0]], [[-9, 1.9, -3], [-12, 1.9, -1]]] as [V3, V3][]) { g.set(PANEL('#C9D6E6')); g.tube([a, b], 1.7, 14); g.set(P(C.blue)); g.tube([[lerp(a[0], b[0], .4), 1.9, lerp(a[2], b[2], .4)], [lerp(a[0], b[0], .6), 1.9, lerp(a[2], b[2], .6)]], 1.85, 14) }
    // gran antena
    g.at(T(10, 0, -19), () => { g.set(CONC('#AFC2DA')); g.cyl(3.6, 2.8, 2.4, 18, 0.2); g.set(PANEL('#EDF2F8')); g.at(T(0, 2.4, 0), () => g.lathe([[1.7, 0], [1.2, 5], [1.5, 7.4], [1.5, 8.4], [0, 8.4]], 16)); g.at(mul(mul(T(0, 11.5, 0), RY(-0.5)), RX(0.85)), () => { const pr: [number, number][] = []; for (let i = 0; i <= 8; i++) { const q = i / 8 * 7.6; pr.push([q, q * q * 0.045]) } g.set(PANEL('#F4F7FB')); g.lathe([...pr].reverse(), 32); g.set(P(C.red)); g.lathe(pr.map(p => [p[0], p[1] - 0.18] as [number, number]), 32); g.set(P(C.red)); g.at(T(0, 7.6 * 7.6 * 0.045, 0), () => g.torus(7.6, 0.2, 32, 6)); g.set(METAL('#DDE6F2')); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.beam(g, [Math.cos(a) * 6, 1.7, Math.sin(a) * 6], [0, 6.4, 0], 0.16) } g.set(GLOW('#FF5A3A', 0.95)); g.at(T(0, 6.5, 0), () => g.sphere(0.55, 0.55, 0.55, 10, 8)) }) })
    // mástil de radio
    g.at(T(-10, 0, -20), () => { g.set(METAL('#F0432A', 0.4)); for (let i = 0; i < 5; i++) { g.set(i % 2 ? P(C.white) : P(C.red)); cercha(g, [0, i * 5.4, 0], [0, (i + 1) * 5.4, 0], 1.5 - i * 0.22, 0.13, 3) } g.set(GLOW('#FF4A2A', 1)); g.at(T(0, 27.6, 0), () => g.sphere(0.4, 0.4, 0.4, 8, 6)); g.set(PANEL('#EDF2F8')); for (const [y, a] of [[17, 0.4], [21, 2.6], [13, 4.4]]) g.at(mul(mul(T(0, y, 0), RY(a)), T(0, 0, 1.1)), () => g.at(RX(Math.PI / 2), () => g.lathe([[0, 0], [0.9, 0.12], [1.25, 0.5]], 14))) })
    // vehículo oruga y cajas
    g.at(mul(T(11, 0.2, 14), RY(-0.7)), () => { g.set(P(C.mango, 0.35)); g.at(T(0, 1.3, 0), () => g.box(3.2, 1.5, 5.4, 0.4)); g.at(T(0, 2.6, 0.9), () => g.box(2.7, 1.5, 2.6, 0.45)); g.set(K.GLASS('#1D4A66')); g.at(T(0, 2.9, 2.1), () => g.box(2.3, 0.95, 0.35, 0.15)); for (const s of [-1, 1]) { g.set(K.RUB()); g.at(T(s * 1.75, 0, 0), () => g.box(1, 1.5, 5.8, 0.6)); g.set(P(C.cream)); for (const z of [-1.8, 0, 1.8]) g.at(mul(T(s * 2.27, 0.75, z), RZ(Math.PI / 2)), () => g.cyl(0.5, 0.5, 0.12, 10)) } g.set(GLOW('#FFF1CF', 0.9)); for (const s of [-1, 1]) g.at(T(s * 0.9, 4.2, 1.6), () => g.sphere(0.24, 0.24, 0.24, 8, 6)) })
    for (const [x, z, c, r] of [[-7, 15, C.teal, 0.3], [-9, 13.6, C.red, 1], [-7.6, 12.2, C.blue, 0.1]] as [number, number, string, number][]) g.at(mul(T(x, 0, z), RY(r)), () => { g.set(PANEL(c)); g.box(2.1, 1.7, 1.7, 0.16); g.set(P(C.cream)); g.at(T(0, 0.7, 0), () => g.box(2.14, 0.3, 1.74, 0.05)) })
    g.at(T(-3, 0, 17.5), () => { K.board(g, 9, 2.6, 1.6, C.ink); g.set(mt('#F4FAFF', 0.4, 0, 0.35, DET.PAINT)); g.at(T(0, 3.1, 0.12), () => letras(gT(), g, 'BASE PINGÜINO', 0.8, 0.12, { bev: 0.02, width: 7.8 })); g.set(P(C.mango)); g.at(T(0, 2, 0.12), () => letras(gT(), g, 'PROHIBIDO LAMER EL HIELO', 0.5, 0.1, { bev: 0.01, width: 7.8 })) })
  })
  g3.at(M, () => { g3.at(T(-3, 4.3, 17.5), () => almohada(g3, 9.4, 0.6, 0.4, 4)); g3.at(mul(T(11, 4.28, 14), RY(-0.7)), () => g3.at(T(0, 0, 0.9), () => almohada(g3, 2.7, 2.6, 0.4, 6))); for (const [x, z] of [[-7, 15], [-9, 13.6], [-7.6, 12.2]]) g3.at(T(x, 1.7, z), () => almohada(g3, 2.1, 1.7, 0.35, x)) })
  for (const [x, z, r] of [[0, -4, 17], [19, 2, 12], [-18, 0, 13]]) { const p = xf(M, [x, 1.5, z]); luces.push({ x: p[0], y: p[1], z: p[2], r, c: hex('#FFC27A'), e: 0.2 }) }
  // sonda estrellada al otro lado, con su zanja
  const s = EST.s + 6, k = tr.idx(s), [x, z] = xz(s, tr.limR(k) + 19), y = H(x, z), Q = mul(mul(uprightAt(tr, s, tr.limR(k) + 19, y + 1.6, 'left'), RY(0.7)), mul(RZ(0.5), RX(-0.35)))
  g.at(mul(Q, S(1.35)), () => { g.set(METAL('#E8C66A', 0.35)); g.sphere(3, 3, 3, 24, 16); g.set(METAL('#C9D2DE', 0.3)); g.torus(3.05, 0.28, 28, 8); g.set(P(C.red, 0.35)); g.at(T(0, 1.9, 0), () => g.lathe([[2.5, 0], [1.6, 1], [1.4, 2], [0, 2.2]], 20)); g.set(GLOW('#7AE8FF', 0.9)); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.at(T(Math.cos(a) * 2.72, 1.1, Math.sin(a) * 2.72), () => g.sphere(0.3, 0.3, 0.3, 8, 6)) } g.set(METAL('#DDE6F2')); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; g.tube([[Math.cos(a) * 1.4, 3.4, Math.sin(a) * 1.4], [Math.cos(a) * 4, 6 + i * .5, Math.sin(a) * 4], [Math.cos(a) * 7.5, 7.5 + i, Math.sin(a) * 7.5]], 0.1, 5) } for (const sd of [-1, 1]) g.at(T(sd * 3, 0, 0), () => g.at(RZ(sd * (sd > 0 ? 0.35 : -0.2)), () => { g.set(METAL('#DDE6F2')); K.beam(g, [0, 0, 0], [sd * 2, 0, 0], 0.3); for (let i = 0; i < 3; i++) { g.set(mt('#2B4BD8', 0.2, 0.3, 0.1, DET.PANEL)); g.at(T(sd * (3.2 + i * 2.5), -0.08, 0), () => g.box(2.3, 0.16, 3.6, 0.04)) } })) })
  g3.at(mul(Q, S(1.35)), () => casquete(g3, 3.02, 0.35, 8, 0.5, 18)); luces.push({ x, y: y + 1, z, r: 10, c: hex('#7AE8FF'), e: 0.25 }); geis.push(x + 2, y + 5, z, 0.5)
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g3.at(T(x + Math.cos(a) * 6.4, y - 0.3, z + Math.sin(a) * 6.4), () => { g3.set(NIEVE); g3.crease = 1.5; g3.sphere(1.9 + R(), 1.1 + R() * 0.8, 1.9 + R(), 10, 7) }) }
}
// ---------- carteles, flechas y farolas ----------
const rotulo = (s: number, side: number, off: number, l1: string, l2: string, c: string, w = 10) => { const k = tr.idx(s), l = side * ((side > 0 ? tr.limR(k) : tr.limL(k)) + off), [x, z] = xz(s, l), M = mul(uprightAt(tr, s, l, H(x, z) - 0.2, 'back'), RY(side > 0 ? -0.45 : 0.45)); for (const d of [0, 9, 18, 27]) { const q = xz(s - d, l); ocup.push([q[0], d ? 3.6 : 5.5, q[1]]) } g.at(M, () => { K.board(g, w, 3.4, 2.4, c); g.set(mt('#F4FAFF', 0.4, 0, 0.3, DET.PAINT)); g.at(T(0, 4.1, 0.12), () => letras(gT(), g, l1, 1.1, 0.14, { bev: 0.02, width: w * 0.86 })); g.set(P(C.mango)); g.at(T(0, 2.8, 0.12), () => letras(gT(), g, l2, 0.7, 0.12, { bev: 0.015, width: w * 0.86 })) }); NSN(mul(M, T(0, 5.9, 0)), w + 0.4, 0.7, 0.45, s | 0) }
rotulo(z1('descenso').s0 + 68, 1, 6, 'HIELO FINO', 'EGO GRUESO', C.blue)
rotulo(z1('nieve').s0 + 56, 1, 5, 'CUIDADO: YETIS', 'NO DAR CARAMELOS', C.red)
rotulo(z1('nieve').s1 + 118, -1, 5, 'SOPA DE COMETA', 'A 200 M · CASI TIBIA', C.teal)
rotulo(Z('final')[0].s1 + 20, -1, 6, 'BUEN VUELO', 'RECOJA SUS DIENTES', C.blue)
for (const zn of ['descenso', 'nieve', 'cristales', 'final']) for (const z of Z(zn)) { if (Math.abs(tr.K[tr.idx((z.s0 + z.s1) / 2)]) < 0.004) continue; for (let i = 0; i < 4; i++) { const s = z.s0 + (z.s1 - z.s0) * (0.1 + i * 0.13), k = tr.idx(s), sg = tr.K[k] > 0 ? 1 : -1; if (zn === 'final' && i > 0) continue; const l = sg > 0 ? tr.limR(k) + 1.5 : -tr.limL(k) - 1.5, M = frameAt(tr, s, l, 1.1, sg > 0 ? 'left' : 'right'); g.at(M, () => K.board(g, 4.4, 1.5, 0.5, C.ink)); dec.add(mul(M, T(0, 0.5, 0.1)), 4.4, 1.5, sg > 0 ? 12 : 13); NSN(mul(M, T(0, 2.08, 0)), 4.8, 0.6, 0.34, i) } }
// balizas-farol: poste a rayas con globo cálido
const farol = (M: M4) => { g.at(M, () => { g.set(CONC('#AFC2DA')); g.cyl(0.6, 0.45, 0.8, 10); for (let i = 0; i < 5; i++) { g.set(P(i % 2 ? C.white : C.red)); g.at(T(0, 0.8 + i * 1.15, 0), () => g.cyl(0.2, 0.2, 1.16, 9, 0)) } g.set(METAL('#DDE6F2')); g.at(T(0, 6.5, 0), () => g.tube([[0, 0, 0], [0, 0.7, 0.3], [0, 0.8, 1.2]], 0.1, 6)); g.set(P(C.ink)); g.at(T(0, 7, 1.3), () => g.lathe([[0.62, -0.1], [0.5, 0.15], [0, 0.45]], 12)); g.set(GLOW('#FFC46A', 0.78)); g.at(T(0, 6.72, 1.3), () => g.sphere(0.46, 0.5, 0.46, 12, 8)) }); g3.at(mul(M, T(0, 7.14, 1.3)), () => { g3.set(NIEVE); g3.crease = 1.5; g3.sphere(0.6, 0.34, 0.6, 10, 6) }) }
for (let s = 24; s < L; s += 38) { const k = tr.idx(s); if (!bar(k) || !bar(k + 9) || !bar(k - 9)) continue; const sd = inZ(k, 'cristales') ? 1 : -1, l = sd * ((sd > 0 ? tr.limR(k) : tr.limL(k)) + 2), [x, z] = xz(s, l); farol(uprightAt(tr, s, l, Math.min(H(x, z), at(tr, s, l, 0)[1] + 0.6) - 0.3, sd > 0 ? 'left' : 'right')) }
// guirnaldas de luces y linternas en la cueva
for (let s = cS0 + 6; s < cS1 - 4; s += 13) { const k = tr.idx(s), l = -tr.limL(k) - 0.9, M = frameAt(tr, s, l, 0.7, 'right'); g.at(M, () => { g.set(P(C.ink)); g.box(0.5, 1.4, 0.5, 0.1); g.set(GLOW('#FFC46A', 0.85)); g.at(T(0, 1.75, 0), () => g.sphere(0.36, 0.4, 0.36, 10, 7)); g.set(P(C.red)); g.at(T(0, 2.1, 0), () => g.cyl(0.4, 0.1, 0.25, 10)) }) }
// carámbanos del techo de la cueva
{ const R3 = rng(8), pone = (s: number, u: number, L0: number) => { const q = tunel(s), la = q.c + u * q.a, h = (1 - Math.abs(u) ** 2.7) ** (1 / 2.7) * (q.b + 1) - 0.4; if (h < 5.5) return; if (GRI.some(w => Math.abs(s - w.s) < 9 && Math.abs(la - w.l) < 5)) return; const n = 3 + Math.floor(R3() * 4); for (let i = 0; i < n; i++) { const a = R3() * 6.3, d = i ? 0.5 + R3() * 1.3 : 0, l = L0 * (i ? 0.25 + R3() * 0.4 : 1); carambano(g3, at(tr, s + Math.cos(a) * d, la + Math.sin(a) * d, h + 1.5), l + 1, 0.16 + l * 0.085, i * 7 + (s | 0), 0.42, i ? 5 : 7) } }
  for (let i = 0; i < 62; i++) { const u = (R3() * 2 - 1) * 0.86; pone(lerp(cS0 + 3, cS1 - 3, R3()), u, (1.6 + R3() * 2.6) * (Math.abs(u) > 0.5 ? 1.35 : 0.9)) }
  for (let i = 0; i < 9; i++) for (const s of [cS0 + 1.5, cS1 - 1.5]) pone(s + R3(), (i / 8 * 2 - 1) * 0.82, 1.8 + R3() * 2.4) }
// estructura bajo las rampas y labio con luces
for (const zn of ['rampa', 'rampa2']) { const z = z1(zn); for (let s = z.s0 + 10; s < z.s1 - 2; s += 9) { const k = tr.idx(s); for (const sd of [-1, 1]) { const a = at(tr, s, sd * (tr.W[k] / 2 - 1.2), -1.4), y = Math.min(H(a[0], a[2]), a[1] - 1) - 5; g.set(P(C.red, 0.4)); cercha(g, [a[0], y, a[2]], a, 1.1, 0.16) } g.set(METAL('#DDE6F2')); cercha(g, at(tr, s, -tr.W[k] / 2 + 1.2, -1.9), at(tr, s, tr.W[k] / 2 - 1.2, -1.9), 0.9, 0.12) } const e = z.s1 - 0.6, k = tr.idx(e - 1); for (let i = 0; i < 9; i++) { const l = (i / 8 - 0.5) * (tr.W[k] - 1); g.set(GLOW(i % 2 ? '#FFB01F' : '#7AE8FF', 0.95)); g.at(frameAt(tr, e, l, -0.55), () => g.at(T(0, 0, -0.7), () => g.box(0.9, 0.35, 0.3, 0.06))) } for (const sd of [-1, 1]) for (let i = 0; i < 16; i++) carambano(g3, at(tr, e - 1 - i * 2.4, sd * (tr.W[k] / 2 + 0.3), -0.5), 0.6 + R() * 1.6, 0.16, i) }
const hoops: number[] = []; for (const gp of [gA, gB]) for (const t of gp === gA ? [0.16, 0.42, 0.68] : [0.24, 0.56]) { const s = lerp(gp.s0, gp.s1, t), p = at(tr, s, 0, 2.8 + Math.sin(t * 3.1) * 2.6), f = frameAt(tr, s); hoops.push(...[p[0], p[1], p[2], f[2], f[6], f[10], gp === gA ? 10 : 9.4].map(v => +v.toFixed(3))) }

// ---------- géiseres ----------
const montes: [number, number, number][] = [[Z('nieve')[1].s0 + 40, 1, 14], [Z('nieve')[1].s0 + 92, 1, 17], [Z('nieve')[1].s0 + 70, -1, 20], [z1('descenso').s0 + 74, 1, 22], [z1('estacion').s0 + 96, 1, 15], [Z('final')[1].s0 + 60, -1, 18], [Z('final')[1].s0 + 104, -1, 26]]
for (const [s, sd, off] of montes) { const k = tr.idx(s), [x, z] = xz(s, sd * ((sd > 0 ? tr.limR(k) : tr.limL(k)) + off)), y = H(x, z); g3.crease = 1.2; g3.at(T(x, y - 0.8, z), () => { const pr: [number, number][] = [[4.4, 0], [3.2, 0.9], [2.1, 2.2], [1.5, 3.1], [1.15, 3.3], [0.85, 3], [0.7, 1.8]]; const n = 16; for (let i = 0; i < n; i++) for (let j = 0; j < pr.length - 1; j++) { const q = (a: number, b: number): V3 => { const an = (a % n) / n * 6.283, w = 1 + 0.16 * Math.sin(an * 3 + s) + 0.08 * Math.sin(an * 7); return [Math.cos(an) * pr[b][0] * w, pr[b][1], Math.sin(an) * pr[b][0] * w] }; const c = (b: number): V3 => mixc(hex('#DDEAF8'), hex('#22B4C8'), ss(2, 5, b)); g3.set(GL('#fff', j > 2 ? 1 : 0.15, j > 2 ? 0.5 : 0, 0.4)); g3.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), [c(j), c(j + 1), c(j + 1), c(j)]) } }); geis.push(x, y + 2, z, 1); ocup.push([x, 5, z]); luces.push({ x, y: y + 1, z, r: 9, c: hex('#35C8DC'), e: 0.2 }) }

// ---------- vegetación e instancias ----------
log('vegetación'); const inst: Record<string, number[]> = {}, put = (t: string, x: number, y: number, z: number, yaw: number, s: number, tint = 1) => { (inst[t] ??= []).push(+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +yaw.toFixed(2), +s.toFixed(2), +tint.toFixed(2)) }
const pend = (x: number, z: number) => Math.hypot(H(x + 1, z) - H(x - 1, z), H(x, z + 1) - H(x, z - 1)) / 2
const placed: V3[] = ocup.slice(), space = (x: number, z: number, r: number) => { for (const p of placed) if (Math.hypot(p[0] - x, p[2] - z) < p[1] + r) return false; placed.push([x, r, z]); return true }
const libre = (x: number, z: number, r: number) => {
  const d = sample(F, F.D, x, z); if (d < r || mask(x, z) > -r * 0.8 - 3) return false; const s = sample(F, F.S, x, z), ins = sample(F, F.In, x, z) > 0.5, k = tr.idx(s)
  if (!ins && (s > sMeta0 + 14 || s < 78) && d < 30) return false; if (!ins && inZ(k, 'final') && d < 17) return false
  if (s > cS0 - 6 && s < cS1 + 6 && d < 38) return false; if (Math.hypot(x - EST.x, z - EST.z) < EST.r + 2) return false; if (ins && d < 24 && Math.abs(s - EST.s) < 34) return false; if (ins && rio(x, z) < 2) return false; return true
}
const tryN = (n: number, f: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) f(F.x0 + R() * F.nx * F.c, F.z0 + R() * F.nz * F.c) }
// muñecos de nieve en grupitos, mirando a la pista
const muneco = (s: number, sd: number, off: number, t: number, sc = 1) => { const k = tr.idx(s), l = sd * ((sd > 0 ? tr.limR(k) : tr.limL(k)) + off), [x, z] = xz(s, l), [a, b] = xz(s - 7, 0); if (mask(x, z) > -2) return; placed.push([x, 1.5, z]); put('mun' + t, x, H(x, z) - 0.15, z, Math.atan2(a - x, b - z), sc) }
for (const [s, sd, n] of [[24, -1, 3], [z1('descenso').s0 + 50, -1, 3], [z1('nieve').s0 + 44, -1, 3], [Z('nieve')[1].s0 + 28, 1, 2], [Z('nieve')[1].s0 + 78, 1, 3], [Z('nieve')[1].s0 + 118, -1, 2], [z1('estacion').s0 + 16, 1, 3], [z1('estacion').s0 + 100, -1, 2], [Z('final')[1].s0 + 30, -1, 3], [Z('final')[1].s0 + 96, -1, 3], [sMeta0 + 40, -1, 3], [sMeta0 + 92, -1, 2]] as [number, number, number][]) for (let i = 0; i < n; i++) muneco(s + i * 3.1, sd, 3.4 + (i % 2) * 1.5 + R(), R() < 0.5 ? 0 : 1, 0.85 + R() * 0.55)
tryN(16000, (x, z) => { if (!libre(x, z, 3.6)) return; const s = sample(F, F.S, x, z), d = sample(F, F.D, x, z), k = tr.idx(s); if (inZ(k, 'cristales') && d < 46) return; if (fbm(x * .022, 6, z * .022, 3) < (d < 26 ? -0.16 : 0.02) || pend(x, z) > 0.75) return; if (d > 60 && R() < 0.5) return; const sc = 0.75 + R() * 0.75; if (!space(x, z, 2.3 * sc)) return; put('pino' + (R() < 0.55 ? 0 : 1), x, H(x, z) - 0.35, z, R() * 6.28, sc, 0.9 + R() * 0.18) })
tryN(5000, (x, z) => { if (!libre(x, z, 2) || pend(x, z) > 1.2) return; const d = sample(F, F.D, x, z); if (d > 40 && R() < 0.7) return; if (!space(x, z, 1.3)) return; if (inst.roca && inst.roca.length > 260 * 6) return; put('roca', x, H(x, z) - 0.4, z, R() * 6.28, 0.6 + R() * R() * 2, 0.95 + R() * 0.1) })
tryN(2600, (x, z) => { if (!libre(x, z, 2.2) || pend(x, z) > 1.1) return; const d = sample(F, F.D, x, z), s = sample(F, F.S, x, z); if (d > 62 || fbm(x * 0.03, 11, z * 0.03, 2) < 0.04) return; const cr = inZ(tr.idx(s), 'cristales'); if (!cr && R() < 0.35) return; if (!space(x, z, 0.8)) return; put('cri', x, H(x, z) - 0.1, z, R() * 6.28, 0.7 + R() * R() * 1.6, 1) })
tryN(quick ? 40000 : 70000, (x, z) => { const d = sample(F, F.D, x, z), s = sample(F, F.S, x, z); if (d < 0.9 || d > 24 || mask(x, z) > -3 || (s > cS0 && s < cS1)) return; if (R() > 1.05 - d / 26 || pend(x, z) > 0.9) return; if (fbm(x * .06, 3, z * .06, 2) < 0.02) return; if (Math.hypot(x - EST.x, z - EST.z) < EST.r) return; put(R() < 0.12 ? 'flower' : 'tuft', x, H(x, z) - 0.06, z, R() * 6.28, 0.7 + R() * 0.7, 0.85 + R() * 0.3) })

// ---------- prototipos ----------
log('prototipos'); const protos: Part[] = [], pushP = (n: string, m: Mesh, mat: string) => protos.push({ name: 'proto:' + n, mesh: m, mat, unit: true })
const pino = (seed: number, h: number, r: number, c0: string, c1: string) => {
  const A = hex(c0), B = hex(c1), hace = (seg: number, nt: number, lv: number) => { const low = lv > 0
    const q = new G(); q.crease = 1.25; q.set(GL('#6B4A52', 0, 0, 0.8)); if (lv < 2) q.cyl(0.3, 0.24, h * 0.22, low ? 5 : 8, 0); else q.tri([-0.3, 0, 0], [0.3, 0, 0], [0, h * 0.3, 0]); const Rn = rng(seed * 7 + 5)
    for (let k = 0; k < nt; k++) {
      const t = k / nt, y0 = h * (0.15 + 0.66 * t), ht = h * (0.4 - 0.1 * t), rr = r * (1 - 0.72 * t), ph = Rn() * 6, lo = 5, last = k === nt - 1
      const w = (a: number) => Math.cos(a * lo + ph), rad = (a: number, u: number) => rr * (1 - u) ** 0.8 * (1 + 0.11 * w(a) * (1 - u)), Y = (a: number, u: number) => y0 + u * ht - 0.13 * rr * w(a) * (1 - u) ** 2
      const Pq = (i: number, u: number, o = 0): V3 => { const a = (i % seg) / seg * 6.2832; return [Math.cos(a) * (rad(a, u) + o), Y(a, u) + o * 0.55, Math.sin(a) * (rad(a, u) + o)] }
      const dk = mixc(A, [0, 0, 0], 0.35), us = lv > 1 ? [0, 0.4] : low ? [0, 0.42] : [0, 0.3, 0.72]
      for (let i = 0; i < seg; i++) { q.set(GL(c0)); const c: V3 = [0, y0 + 0.22 * ht, 0]; if (lv < 2) q.tri(Pq(i, 0), Pq(i + 1, 0), c, [dk, dk, dk]); for (let j = 0; j < us.length - 1; j++) q.quad(Pq(i, us[j]), Pq(i, us[j + 1]), Pq(i + 1, us[j + 1]), Pq(i + 1, us[j]), [B, A, A, B]) }
      // manto de nieve: borde ondulado y panzudo
      const bo = (i: number) => { const a = (i % seg) / seg * 6.2832; return 0.2 + 0.13 * w(a + 0.35) + 0.08 * Math.sin(a * 3 + ph * 2) }, n = lv > 1 ? 1 : low ? 2 : 4
      const Sn = (i: number, j: number): V3 => { const b = bo(i), v = j / n, u = b + (1 - b) * v, bul = j === 0 ? (low ? 0.07 : -0.03) : 0.17 * Math.sqrt(1 - v * 0.75) * (0.8 + 0.3 * Math.sin((i % seg) * 2.1 + k)); return j === n ? [0, y0 + ht + (last ? 0.16 : 0.05), 0] : Pq(i, u, bul * (r / 2.4)) }
      q.set(NIEVE); for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) q.quad(Sn(i, j), Sn(i, j + 1), Sn(i + 1, j + 1), Sn(i + 1, j))
    } return q.mesh()
  }
  const a = hace(22, 4, 0), b = hace(10, 4, 1), c = hace(5, 3, 2); for (const m of [a, b, c]) bakeAO([m], [m], { rays: 24, dist: 2, pow: 0.8, bias: 0.1 }); if (!seed) console.log('pino', a.idx.length / 3, b.idx.length / 3, c.idx.length / 3); pushP('pino' + seed + ':n', a, 'glinst'); pushP('pino' + seed + ':n1', b, 'glinst'); pushP('pino' + seed + ':n2', c, 'glinst')
}
pino(0, 7.4, 2.5, '#17605E', '#2F9A86'); pino(1, 5.6, 2.3, '#1D5570', '#3D93B0');
{ // muñecos con casco
  const V: [string, string][] = [[C.red, C.mango], [C.blue, C.red]]
  V.forEach(([c1, c2], i) => {
    const m = surfaceNets((x, y, z) => { const p: V3 = [x, y, z]; let d = smin(ell(p, [0, 0.62, 0], [0.88, 0.76, 0.86]), ell(p, [0, 1.62, 0], [0.62, 0.58, 0.6]), 0.14); d = smin(d, sph(p, [0, 2.48, 0], 0.5), 0.1); return d + pn(x * 2.2 + i * 9, y * 2.2, z * 2.2) * 0.05 }, [-1.2, -0.3, -1.2], [1.2, 3.2, 1.2], 0.085, () => ({ c: N0, ro: 0.6, me: 0, em: 0, det: DET.SNOW }), { project: 1 }), sn = simplify(m, 700 / (m.idx.length / 3), 0.05)
    const h = new G(); h.crease = 0.8
    h.set(P(c1, 0.3)); h.at(mul(T(0, 2.52, -0.05), RX(-0.35)), () => { h.lathe([[0.66, -0.12], [0.68, 0], [0.64, 0.24], [0.5, 0.46], [0.27, 0.6], [0, 0.65]], 16) }); h.set(P(c2, 0.3)); h.at(mul(T(0, 2.52, -0.05), RX(-0.35)), () => { h.at(T(0, -0.02, 0), () => h.torus(0.66, 0.07, 18, 6)); h.box(0.2, 0.7, 1.24, 0.09) }); h.at(T(0, 3.2, 0.2), () => { h.set(METAL('#DDE6F2')); h.cyl(0.03, 0.03, 0.4, 5, 0); h.set(GLOW('#FF5A3A', 0.9)); h.at(T(0, 0.42, 0), () => h.sphere(0.08, 0.08, 0.08, 8, 6)) })
    h.set(P(C.ink, 0.25)); for (const s of [-1, 1]) h.at(T(s * 0.18, 2.5, 0.455), () => h.sphere(0.075, 0.095, 0.05, 8, 6)); for (let q = 0; q < 5; q++) { const a = (q - 2) * 0.26; h.at(T(Math.sin(a) * 0.3, 2.28 - Math.cos(a) * 0.06 + Math.abs(a) * 0.08, 0.44 - Math.abs(a) * 0.05), () => h.sphere(0.035, 0.035, 0.03, 6, 4)) } for (const y of [1.4, 1.72]) h.at(T(0, y, 0.6), () => h.sphere(0.075, 0.075, 0.05, 8, 5))
    h.set(P('#F58A2A', 0.5)); h.at(mul(T(0, 2.4, 0.46), RX(Math.PI / 2)), () => h.cyl(0.095, 0.02, 0.5, 8, 0.01))
    h.set(P(c2, 0.7)); h.at(T(0, 2.07, 0), () => h.torus(0.47, 0.13, 18, 7)); h.at(mul(T(0.3, 1.98, 0.44), RZ(0.2)), () => h.at(T(0, -0.7, 0.08), () => h.box(0.26, 0.72, 0.1, 0.04)))
    h.set(mt('#5B3F3A', 0.8, 0, 0, DET.BARK)); for (const s of [-1, 1]) { const u = (i + s) % 2 ? 0.7 : 0.15; h.tube([[s * 0.52, 1.7, 0.05], [s * 1.0, 1.75 + u * 0.4, 0.15], [s * 1.35, 1.8 + u, 0.2]], 0.05, 5); h.tube([[s * 1.18, 1.78 + u * 0.7, 0.18], [s * 1.42, 1.75 + u * 0.6, 0.3]], 0.03, 4); h.set(P(c1, 0.7)); h.at(T(s * 1.37, 1.84 + u, 0.21), () => h.sphere(0.15, 0.17, 0.13, 8, 6)); h.set(mt('#5B3F3A', 0.8, 0, 0, DET.BARK)) }
    const hm = h.mesh(); bakeAO([sn, hm], [sn, hm], { rays: 32, dist: 1.2, bias: 0.03 }); // todo en un material: metal/cristal pasan a mate para el de nieve
    for (let k = 0; k < hm.mat.length; k += 4) hm.mat[k + 1] = 0; const um = mergeMesh([sn, hm]), u1 = lejana(um, 0.2, 0.04), u2 = lejana(um, 0.07, 0.15); pushP('mun' + i + ':n', um, 'glinst'); pushP('mun' + i + ':n1', u1, 'glinst'); pushP('mun' + i + ':n2', u2, 'glinst'); if (!i) console.log('muñeco', um.idx.length / 3, u1.idx.length / 3, u2.idx.length / 3)
  })
}
{ const m = surfaceNets((x, y, z) => { const v = vor(x * 0.8 + 3, y * 0.9, z * 0.8); return Math.hypot(x / 1.2, y / 0.95, z) - 1.1 + (v[2] - 0.5) * 0.5 - Math.min(0.14, v[1] - v[0]) * 1.2 + fbm(x * 1.6, y * 1.6, z * 1.6, 2) * 0.14 }, [-2.2, -1.6, -2.2], [2.2, 2.2, 2.2], 0.11, (p, n) => { const s = ss(0.35, 0.65, n[1] + pn(p[0] * 2, 1, p[2] * 2) * .2); return { c: mixc(mixc(H0, H1, cl(0.5 + pn(p[0], p[1] * 2, p[2]) * 1.4)), N0, s), ro: lerp(0.15, 0.6, s), me: 1 - s, em: 0.16 * (1 - s), det: DET.SNOW } }, { project: 1 }), a = simplify(m, 320 / (m.idx.length / 3), 0.1, { colW: 0.5 }); bakeAO([a], [a], { rays: 24, dist: 1.2 }); pushP('roca:n', a, 'glinst'); pushP('roca:n1', lejana(a, 0.36, 0.1), 'glinst'); pushP('roca:n2', lejana(a, 0.12, 0.4), 'glinst') }
{ const q = new G(), cs = ['cian', 'cian', 'magenta', 'violeta', 'cian']; for (let i = 0; i < 5; i++) { const a = i * 1.35, t = i ? 0.75 : 0.1, c = cs[i]; cristal(q, [Math.cos(a) * (i ? 0.32 : 0), -0.25, Math.sin(a) * (i ? 0.32 : 0)], [Math.cos(a) * t, 1, Math.sin(a) * t], i ? 0.9 + (i * 37 % 5) * 0.16 : 2.1, i ? 0.19 : 0.33, COL[c][0], COL[c][1], 0.6, i + 3) } const m = q.mesh(); bakeAO([m], [m], { rays: 24, dist: 1 }); pushP('cri:n', m, 'glinst') }
pushP('tuft', K.tuft(4, ['#6C86C8', '#E8F4FF'], 6, 0.62).mesh(), 'grass')
{ const f = K.tuft(9, ['#4F8FA8', '#CFE9F4'], 3, 0.45); for (let i = 0; i < 3; i++) { const a = i * 2.1, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, h = 0.42 + i * 0.1; f.set(mt('#5FA8A0', 0.6, 0, 1)); f.tri([x - 0.015, 0, z], [x + 0.015, 0, z], [x, h, z]); const col = ['#FF8FD0', '#8FE8FF', '#FFD27A'][i]; for (let k = 0; k < 5; k++) { const b = k * 1.257, b2 = b + 0.55; f.set(mt(col, 0.5, 0, 1)); f.tri([x, h, z], [x + Math.cos(b2) * 0.17, h + 0.06, z + Math.sin(b2) * 0.17], [x + Math.cos(b) * 0.17, h + 0.06, z + Math.sin(b) * 0.17]) } } pushP('flower', f.mesh(), 'grass') }

// ---------- horneado ----------
log('sólidos'); const solid = simplify(g.mesh(), 0.2, 0.00003, { colW: 1, nW: 0.025 }), tx = [...txt.values()].map(q => q.mesh()), ramps = rd.ramps.mesh(), nh = simplify(g3.mesh(), 0.55, 0.00006, { colW: 0.3, nW: 0.05 }); log(`sólidos ${solid.idx.length / 3} nieve/hielo ${nh.idx.length / 3} cascadas+agujas ${hielo.reduce((a, m) => a + m.idx.length / 3, 0)}`)
const ice = mergeMesh([isl, cue, nh, ...hielo]), roadM = rd.road.mesh
log('AO'); await bakeAOP([ice, solid, ramps, roadM], [ice, solid, ramps, roadM], { rays: quick ? 6 : 40, dist: 15, pow: 1.1, bias: 0.06 }); log('AO listo')
/** trozos con gemelo simplificado `~1` de borde bloqueado: sin rendijas entre niveles */
function conLod(p: Part, cell: number, ratio: number, err: number): Part[] { return split(p, cell).flatMap(q => { let r = 0; for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (let i = k; i < q.mesh.pos.length; i += 3) { a = Math.min(a, q.mesh.pos[i]); b = Math.max(b, q.mesh.pos[i]) } r = Math.max(r, b - a) } const m = lejana(q.mesh, ratio, err / Math.max(r, 1)); return m.idx.length < q.mesh.idx.length * 0.8 ? [q, { ...q, name: q.name + '~1', mesh: m, far: false }] : [q] }) }
function splitX(p: Part, cell: number): Part[] { const m = p.mesh, e = p.extra!, g2 = new Map<string, number[]>(); for (let i = 0; i < m.idx.length; i += 3) { const a = m.idx[i], k = Math.floor(m.pos[a * 3] / cell) + ',' + Math.floor(m.pos[a * 3 + 2] / cell); let l = g2.get(k); if (!l) g2.set(k, l = []); l.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]) } return [...g2].map(([k, l]) => { const map = new Map<number, number>(), idx = new Uint32Array(l.map(v => { let q = map.get(v); if (q === undefined) { q = map.size; map.set(v, q) } return q })), vs = [...map.keys()], pick = (A: any, s: number, T2: any) => { const o = new T2(vs.length * s); vs.forEach((v, i) => { for (let c = 0; c < s; c++) o[i * s + c] = A[v * s + c] }); return o }; return { ...p, name: p.name + ':' + k, mesh: { pos: pick(m.pos, 3, Float32Array), nor: pick(m.nor, 3, Float32Array), col: pick(m.col, 4, Uint8Array), mat: pick(m.mat, 4, Uint8Array), idx }, extra: { ...e, data: pick(e.data, e.size, Float32Array) } } }) }
const rq = calzada(roadM, rd.road.extra!.data as Float32Array, rd.road.extra!.size, 0.03), rs: Part = { ...rd.road, mesh: rq.mesh, extra: { ...rd.road.extra!, data: rq.data } }; console.log('letras', tx.length, tx.reduce((a, m) => a + m.idx.length / 3, 0), 'calzada', roadM.idx.length / 3, rq.mesh.idx.length / 3)
const parts: Part[] = [...conLod({ name: 'island', mesh: ice, mat: 'terrain', far: true }, 140, 0.11, 1.1), ...conLod({ name: 'solid', mesh: solid, mat: 'world', far: true }, 112, 0.12, 0.4), { name: 'ramps', mesh: ramps, mat: 'world' }, ...tx.map((m, i) => ({ name: 'txt:' + i, mesh: m, mat: 'world' })), ...splitX(rs, 200), rd.pads, fence, dec.part(), ...frag, ...protos]
console.log('tris por grupo', Object.entries(parts.reduce((o, p) => { const k = p.name.split(':')[0] + (p.name.endsWith('~1') ? '~' : ''); o[k] = (o[k] ?? 0) + p.mesh.idx.length / 3; return o }, {} as Record<string, number>)).map(e => e.join('=')).join(' '))
const r2 = (a: number[]) => a.map(v => +v.toFixed(2))
// haces de luz: grietas del techo y ventanas de la cueva
const rayos: number[] = []; const sun = nrm([0.3, 0.38, -1]); for (const w of GRI) { const p = at(tr, w.s, w.l, tunel(w.s).b + 2); rayos.push(...p, -sun[0] * 0.55, -0.95, -sun[2] * 0.55, 17, 5.5) } for (const w of VEN) { const p = at(tr, w.s, tr.limR(tr.idx(w.s)) + 7, 8.5); rayos.push(...p, -sun[0], -sun[1], -sun[2], 27, 6.5) }
const niebla: number[] = []; for (let i = 0; i < CAN.length - 1; i++) for (let q = 0; q < 5; q++) { const a = CAN[i], b = CAN[i + 1], t = (q + R()) / 5, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); if (Math.hypot(x - 25, z + 265) > 330) continue; niebla.push(x + R() * 20 - 10, -62 - R() * 22, z + R() * 20 - 10, 30 + R() * 22) }
await writeWorld('public/gen/glacial.o5', parts, { inst, crowd, hoops, flags: K.flagsOut.map(f => { const p = xf(f.M, [f.x, f.y, f.z]); return [...r2(p), f.c] }), geis: r2(geis), rayos: r2(rayos), niebla: r2(niebla), pA: r2(pA), pB: r2(pB) })
log(JSON.stringify(Object.fromEntries(Object.entries(inst).map(([k, v]) => [k, v.length / 6]))) + ' público ' + crowd.length / 4)
void [T, ramps, cap, xf]
