import { getTrack } from '../../shared/tracks'
import { capRoad, field, island, sample } from './terrain'
import { buildRoad, chapaRampas, buildFence, wallDecals, Decals, frameAt, uprightAt, at, type RoadStyle } from '../geo/road'
import { G, mt, hex, mixc, T, S, RY, RX, RZ, mul, xf, type V3, type M4, type Mesh, mergeMesh, I4 } from '../geo/builder'
import * as K from '../geo/kit'
import { C, P, PANEL, METAL, CONC, GLOW } from '../geo/kit'
import { cl, fbm, lerp, pn, rng, ss, surfaceNets, vor, smax, smin } from '../geo/sdf'
import { bakeAO, bakeAOP, simplify, split, splitLod, writeWorld, type Part } from '../geo/pack'
import { DET } from '../../client/render/textures'
const quick = process.argv.includes('--quick'), t0 = performance.now(), log = (s: string) => console.log(((performance.now() - t0) / 1000).toFixed(1) + 's', s)
const tr = getTrack(0), R = rng(77)
const Z = (n: string) => tr.zones.filter(z => z.name === n)
const z1 = (n: string) => Z(n)[0]
const gapA = tr.gaps[0], gapB = tr.gaps[1]
const inZ = (i: number, n: string) => { const s = i * tr.ds; return Z(n).some(z => s >= z.s0 && s < z.s1) }

// ---------- lago, río y cañones (en planta) ----------
const lagoZ = Z('lago'), sMid = (lagoZ[lagoZ.length - 1].s0 + lagoZ[lagoZ.length - 1].s1) / 2
const lakeC = (() => { let x = 0, z = 0, n = 0; for (const q of lagoZ) for (let s = q.s0; s < q.s1; s += 4) { const p = at(tr, s, 0, 0); x += p[0]; z += p[2]; n++ } return [x / n, z / n] })()
const WY = -6.35
const pA = at(tr, (gapA.s0 + gapA.s1) / 2, 0, 0), fA = frameAt(tr, (gapA.s0 + gapA.s1) / 2), dirA = [fA[0], fA[8]]          // derecha en planta
const pB = at(tr, (gapB.s0 + gapB.s1) / 2, 0, 0), fB = frameAt(tr, (gapB.s0 + gapB.s1) / 2), dirB = [fB[0], fB[8]]
const seg2 = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, t = cl(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - ax - dx * t, z - az - dz * t), t] }
// interior = izquierda (curvas a izquierdas)
const headA: [number, number] = [pA[0] - dirA[0] * 50, pA[2] - dirA[1] * 50]
const canyon = (x: number, z: number) => {
  const w = fbm(x * 0.03, 3, z * 0.03, 2) * 9
  const [d1] = seg2(x, z, headA[0], headA[1], pA[0] + dirA[0] * 170, pA[2] + dirA[1] * 170); const out1 = Math.max(0, (x - pA[0]) * dirA[0] + (z - pA[2]) * dirA[1])
  const [d2] = seg2(x, z, pB[0] - dirB[0] * 26, pB[2] - dirB[1] * 26, pB[0] + dirB[0] * 150, pB[2] + dirB[1] * 150); const out2 = Math.max(0, (x - pB[0]) * dirB[0] + (z - pB[2]) * dirB[1])
  return Math.min(d1 - (gapA.s1 - gapA.s0) * 0.5 + 9 - out1 * 0.28 + w * ss(10, 30, Math.abs((x - pA[0]) * dirA[0] + (z - pA[2]) * dirA[1])), d2 - (gapB.s1 - gapB.s0) * 0.5 + 6 - out2 * 0.3 + w * 0.5)
}
const riverA: [number, number] = [lakeC[0] + 18, lakeC[1] + 6], riverB: [number, number] = [headA[0] - 2, headA[1] + 1]
const lakeSd = (x: number, z: number) => { const n = fbm(x * 0.022, 9, z * 0.022, 3) * 12; const l = Math.hypot((x - lakeC[0]) / 1.12, z - lakeC[1]) - 80 + n; const [r, t] = seg2(x, z, riverA[0], riverA[1], riverB[0], riverB[1]); const mz = Math.sin(t * 7) * 5 * (1 - t); return Math.min(l, r - 9 + mz * 0.3 + n * 0.15) }

log('campo'); const F = field(tr, {
  margin: 104, cell: 2, blend: 46, drop: 0.45,
  skip: i => !tr.solid[i], override: i => inZ(i, 'rampa') ? tr.P[Math.floor(z1('rampa').s0) * 3 + 1] - 0.5 : inZ(i, 'rampa2') ? tr.P[Math.floor(z1('rampa2').s0) * 3 + 1] - 0.5 : null,
  hills: (x, z, d, ins) => { const a = fbm(x * 0.013, 1, z * 0.013, 4); return ins ? 1.5 + a * 8 : 2.5 + a * 11 + ss(18, 60, d) * 5 * Math.max(0, fbm(x * 0.02, 5, z * 0.02, 2) + 0.3) },
})
// zona de tribuna: explanada llana
const sMeta0 = Z('meta').find(z => z.s1 - z.s0 > 120)!.s0, metaLen = tr.length - sMeta0 + z1('curva1').s0
// donde se aterriza tras cada vacío: punto del canto, avance y derecha en planta
const llegadas = [gapA, gapB].map(gp => { const s = gp.s1 + .03, p = at(tr, s, 0, 0), m = frameAt(tr, s, 0, 0, 'fwd'), l = Math.hypot(m[2], m[10]), k = tr.idx(s + .5); return { s, p, f: [m[2] / l, m[10] / l], r: [-m[10] / l, m[2] / l], w: Math.max(tr.limL(k), tr.limR(k)), L: tr.limL(k), R: tr.limR(k) } })
const Hf = new Float32Array(F.H.length)
for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) {
  const q = i + j * F.nx, x = F.x0 + i * F.c, z = F.z0 + j * F.c; let h = F.H[q]; const d = F.D[q], s = F.S[q]
  const ds = tr.delta(sMeta0, s); const inMeta = (ds > 0 || s < z1('curva1').s0) && (s > sMeta0 + 8 || s < z1('curva1').s0 + 10)
  if (inMeta) { const flat = lerp(1, 0, ss(F.In[q] ? 24 : 40, F.In[q] ? 40 : 56, d)); h = lerp(h, -0.55, flat * ss(0, 4, d)) }
  const l = lakeSd(x, z); const depth = WY - 4.2, shore = ss(9, -7, l); const keep = 1 - ss(0.2, 3.5, d)       // no subir al firme
  h = lerp(h, Math.min(h, depth + 0.4 * pn(x * 0.1, 2, z * 0.1)), shore)
  if (l > 0 && l < 26) h = Math.min(h, lerp(WY + 0.5, h, ss(0, 26, l)) + keep * 0)
  for (const e of llegadas) { const a = -((x - e.p[0]) * e.f[0] + (z - e.p[2]) * e.f[1]), b = Math.abs((x - e.p[0]) * e.r[0] + (z - e.p[2]) * e.r[1]); if (a > -3 && a < 26 && b < e.w + 12) h = Math.min(h, lerp(h, e.p[1] - 7.2 - a * .22 + fbm(x * .16, 8, z * .16, 2) * .9, ss(-1, 1.6, a) * ss(e.w + 10, e.w + 2, b))) }
  Hf[q] = h
}
capRoad(tr, F, Hf)
const H = (x: number, z: number) => sample(F, Hf, x, z)
const mask = (x: number, z: number) => { const d = sample(F, F.D, x, z), ins = sample(F, F.In, x, z); const n = fbm(x * 0.017, 4, z * 0.017, 3) * 15; const o = lerp(d - 54 + n, -20 - d * 0.3, ss(0.35, 0.65, ins)); return smax(o, -canyon(x, z), 6) }

// ---------- isla ----------
const GR = ['#558C38', '#79A244', '#AEB855', '#3E7A3E'].map(hex), ST = ['#C46A48', '#E0966A', '#F0C294', '#B4573F', '#D98058', '#8E4648'].map(hex), SAND = hex('#EBC98A'), DIRT = hex('#B98556'), UN = hex('#5B3A5E')
const paint = (p: V3, n: V3) => {
  const [x, y, z] = p, h = H(x, z), dep = h - y, d = sample(F, F.D, x, z), l = lakeSd(x, z)
  const v = fbm(x * 0.05, 7, z * 0.05, 3), v2 = pn(x * 0.21, 3, z * 0.21)
  let g = mixc(GR[0], GR[1], cl(0.5 + v * 1.3)); g = mixc(g, GR[2], cl(v2 * 0.9 + v * 0.7)); g = mixc(g, GR[2], cl(fbm(x * 0.018, 21, z * 0.018, 3) * 1.5)); g = mixc(g, GR[3], cl(-v * 1.6 - 0.1))
  const sand = ss(5.5, 1.2, l + v2 * 2) ; g = mixc(g, SAND, sand); const corte = ss(17, 7, canyon(x, z)), dirt = ss(3.2, 0.6, d + v2 * 1.6) * (1 - sand) * (1 - corte); g = mixc(g, DIRT, dirt * 0.75); let pie = 0; for (const e of llegadas) { const o = -((x - e.p[0]) * e.f[0] + (z - e.p[2]) * e.f[1]), b = Math.abs((x - e.p[0]) * e.r[0] + (z - e.p[2]) * e.r[1]); pie = Math.max(pie, ss(-1, .5, o) * ss(15, 7, o + v2 * 4) * ss(e.w + 7, e.w + 3, b + v2 * 3)) } g = mixc(g, mixc(DIRT, ST[1], cl(.5 + v)), pie * .85)
  const u = y / 3.4 + pn(x * 0.02, y * 0.03, z * 0.02) * 1.4 + pn(x * 0.13, y * 0.1, z * 0.13) * 0.16, k = Math.floor(u), hs = (q: number) => { const s = Math.sin(q * 91.7) * 4371.3; return Math.floor((s - Math.floor(s)) * 5) }
  let r = mixc(ST[hs(k)], ST[hs(k + 1)], ss(0.82, 0.98, u - k)); r = mixc(r, ST[5], cl(vor(x * 0.085, y * 0.05, z * 0.085)[2] * 0.35)); r = mixc(r, UN, ss(16, 52, dep) * 0.85)
  const top = ss(0.52 + corte * .16, 0.72 + corte * .14, n[1] + pn(x * .4, y * .4, z * .4) * 0.1) * ss(3.2, 1.2, dep), lip = ss(0.2, 0.75, n[1]) * ss(9, 3, dep) * 0.35
  const c = mixc(mixc(r, g, lip), g, top)
  return { c, ro: lerp(0.78, 0.72, top), me: 0, em: 0, det: top > 0.5 ? (sand > 0.5 || dirt > 0.55 || pie > .5 ? DET.SAND : DET.GRASS) : DET.ROCK }
}
log('isla SDF'); let isl = island(F, { cell: quick ? 3.4 : 2.5, yLo: -78, yHi: 34, mask, H, thick: (x, z, ind) => 6 + 40 * (1 - Math.exp(-Math.max(0, ind) / 34)) * (0.72 + 0.6 * fbm(x * 0.022, 2, z * 0.022, 4)) + Math.max(0, fbm(x * 0.07, 8, z * 0.07, 2)) * 16 * ss(6, 30, ind), strata: 3.4, ledge: 3.6, paint })
log('isla tris ' + isl.idx.length / 3); isl = simplify(isl, quick ? 0.5 : 0.26, 0.005, { colW: 0.35, nW: 0.45 }); log('simplif. ' + isl.idx.length / 3)

// ---------- calzada ----------
const st: RoadStyle = { slab: CONC('#D8CCB6'), under: PANEL('#5B6A7E', 0.5), wall: P('#D6CFC2', 0.55), wallTop: P(C.red, 0.4), stripe: P(C.teal, 0.42), wallH: 0.98, thick: 1.5, rib: METAL('#8C97A6') }
const rd = buildRoad(tr, st), g = rd.solid, dec = new Decals()
const rz = new G(); rz.crease = .3   // juntas y roces del muro: pieza aparte que solo se ve de cerca
const crowd: number[] = []            // x,y,z,yaw
// ---------- muros usados: suciedad abajo, juntas, roces de goma y desconchones ----------
{ const base = st.wall.c, sucio = hex('#8E7D6B'), tono = (s: number, h: number): V3 => { const p = Math.floor((s + 4.6) / 9.2), v = .95 + .07 * Math.abs(Math.sin(p * 12.9)), k = cl(.62 * ss(.95, .2, h) + .3 * fbm(s * .35, h * 2, 3, 2)); return mixc([base[0] * v, base[1] * v, base[2] * v], sucio, k * .62) }
  const iw = base.map(v => v.toFixed(5)).join(); for (let i = 0; i < g.c.length; i += 4) { if (g.c[i].toFixed(5) + ',' + g.c[i + 1].toFixed(5) + ',' + g.c[i + 2].toFixed(5) !== iw) continue; const v = i / 4 * 3, x = g.p[v], y = g.p[v + 1], z = g.p[v + 2], s0 = Math.round(F.S[Math.round((x - F.x0) / F.c) + Math.round((z - F.z0) / F.c) * F.nx] / tr.ds); let b = 1e9, bk = 0; for (let j = -8; j <= 8; j++) { const k = ((s0 + j) % tr.n + tr.n) % tr.n, d = (tr.P[k * 3] - x) ** 2 + (tr.P[k * 3 + 2] - z) ** 2; if (d < b) { b = d; bk = k } } const q = at(tr, bk * tr.ds, 0, 0), m = frameAt(tr, bk * tr.ds), h = (x - q[0]) * m[1] + (y - q[1]) * m[5] + (z - q[2]) * m[9], c = tono(bk * tr.ds, h); g.c[i] = c[0]; g.c[i + 1] = c[1]; g.c[i + 2] = c[2] }
  // punto de la cara interior: la cara va de (0,10; 0,26) a (0,13; 0,90)
  const cara = (s: number, sd: number, h: number, o: number): V3 => { const k = tr.idx(s), l = sd < 0 ? -tr.limL(k) : tr.limR(k); return at(tr, s, l + sd * (.1 + (h - .26) * .047 - o), h) }, Rm = rng(91)
  const tira = (s0: number, s1: number, sd: number, h0: number, h1: number, o: number, n: number, col: (t: number, up: number) => V3, ap = 0) => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, sa = lerp(s0, s1, a), sb = lerp(s0, s1, b), hh = (t: number, u: number) => lerp((h0 + h1) / 2, u ? h1 : h0, 1 - ap * Math.abs(t * 2 - 1)); const A = cara(sa, sd, hh(a, 0), o), B = cara(sb, sd, hh(b, 0), o), C2 = cara(sb, sd, hh(b, 1), o), D = cara(sa, sd, hh(a, 1), o); if (sd > 0) rz.quad(A, D, C2, B, [col(a, 0), col(a, 1), col(b, 1), col(b, 0)]); else rz.quad(A, B, C2, D, [col(a, 0), col(b, 0), col(b, 1), col(a, 1)]) } }
  let id = 0
  for (let s = 0; s < tr.length - 9; s += 9.2, id++) for (const sd of [-1, 1]) {
    const ok = (q: number) => { const k = tr.idx(q); return tr.solid[k] && !(sd < 0 ? tr.EL : tr.ER)[k] }, c = s + 4.6; if (!ok(c - 1.6) || !ok(c + 1.6)) continue
    rz.set(mt('#4A4038', .85, 0, 0, DET.CONCRETE)); tira(c - .035, c + .035, sd, .275, .885, .012, 1, () => hex('#4A4038'))
    if (((id * 7 + sd) % 5 + 5) % 5 === 0 && ok(s - 1) && ok(s + 1)) tira(s - .03, s + .03, sd, .275, .885, .012, 1, () => hex('#4A4038'))
    rz.set(mt('#8E7D6B', .7, 0, 0, DET.CONCRETE)); if (Rm() < .7) { const w = .1 + Rm() * .16, h1 = .5 + Rm() * .3; tira(c - w - .05, c + w, sd, .265, h1, .005, 4, (t, u) => mixc(tono(c, u ? h1 : .3), hex('#5E5046'), (u ? .1 : .6) * Math.sin(Math.PI * t))) }
    // goma y pintura de otros coches: más donde se roza, por fuera de la curva
    const kk = tr.K[tr.idx(c)], fuera = kk * sd < -.002 ? 1 : 0, nr = Rm() < .5 + fuera * .4 ? 1 + Math.floor(Rm() * 3) : 0
    for (let q = 0; q < nr; q++) { const m = c + (Rm() - .5) * 1.5, L2 = .7 + Rm() * 1.1, h = .34 + Rm() * .4, gr = .035 + Rm() * .075, cc = hex(Rm() < .72 ? '#2E2A2C' : ['#C23A26', '#1F8E88', '#D99424'][Math.floor(Rm() * 3)]), f = .7 + Rm() * .3; if (!ok(m - L2) || !ok(m + L2)) continue; rz.set(mt('#2E2A2C', .7, 0, 0, DET.PAINT)); tira(m - L2, m + L2, sd, h - gr, h + gr, .007 + q * .003, 5, (t, u) => mixc(tono(lerp(m - L2, m + L2, t), h), cc, f * Math.sin(Math.PI * t) ** .8 * (u ? .75 : 1)), .75) }
  } }
// ---------- cabezal de la losa de llegada: canto de hormigón, franja de peligro y muro de contención ----------
for (const e of llegadas) {
  const { s, L, R: Rr } = e, cr0 = g.crease; g.crease = .5; const bx = -e.f[0], bz = -e.f[1]
  // (lateral, metros bajo la calzada, metros hacia el vacío)
  const pt = (l: number, d: number, o: number): V3 => { const p = at(tr, s, l, 0); return [p[0] + bx * o, p[1] - d, p[2] + bz * o] }
  const q4 = (a: V3, b: V3, c: V3, d: V3, col?: [V3, V3, V3, V3]) => g.quad(a, b, c, d, col)
  // bloque entre dos laterales; o0/o1 = vuelo arriba y abajo; canto achaflanado
  const blk = (a: number, b: number, d0: number, d1: number, o0: number, o1 = o0, bv = .08, tr0 = -.6, nu = 1, nv = 1) => { const v = Math.min(bv, (d1 - d0) * .3); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const la = lerp(a, b, i / nu), lb = lerp(a, b, (i + 1) / nu), t0 = j / nv, t1 = (j + 1) / nv, D = (t: number) => lerp(d1 - v, d0 + v, t), O = (t: number) => lerp(o1, o0, t); q4(pt(la, D(t0), O(t0)), pt(lb, D(t0), O(t0)), pt(lb, D(t1), O(t1)), pt(la, D(t1), O(t1))) } q4(pt(a, d0 + v, o0), pt(b, d0 + v, o0), pt(b, d0, o0 - v), pt(a, d0, o0 - v)); q4(pt(a, d0, o0 - v), pt(b, d0, o0 - v), pt(b, d0, tr0), pt(a, d0, tr0)); q4(pt(a, d1, o1 - v), pt(b, d1, o1 - v), pt(b, d1 - v, o1), pt(a, d1 - v, o1)); q4(pt(a, d1, tr0), pt(b, d1, tr0), pt(b, d1, o1 - v), pt(a, d1, o1 - v)); q4(pt(a, d1, tr0), pt(a, d1, o1), pt(a, d0, o0 - v), pt(a, d0, tr0)); q4(pt(b, d1, o1), pt(b, d1, tr0), pt(b, d0, tr0), pt(b, d0, o0 - v)) }
  const x0 = -L - .45, x1 = Rr + .45, N = Math.round((x1 - x0) / 3.1), pie = 9.6
  const suelo = (l: number) => { const p = pt(l, 0, 1.9); return cl(p[1] - H(p[0], p[2]), 2.6, 8.4) }
  // viga de coronación con franja negra y amarilla en relieve
  g.set(CONC('#B4A996')); for (let i = 0; i < N; i++) { const a = lerp(x0, x1, i / N) + (i ? .025 : 0), b = lerp(x0, x1, (i + 1) / N) - (i < N - 1 ? .025 : 0); blk(a, b, .06, 1.62, 1.15, 1.15, .13, 0) }
  { const w = .82, m = Math.round((x1 - x0 - .3) / w), W = (x1 - x0 - .3) / m; for (let i = -1; i <= m; i++) { const a = x0 + .15 + i * W, inc = .62, am = i & 1, cc = am ? '#F6A81A' : '#211E26'; g.set(P(cc, .5)); const lo = (v: number) => cl(v, x0 + .15, x1 - .15), T0 = lo(a + inc), T1 = lo(a + W + inc), B0 = lo(a), B1 = lo(a + W); if (T1 - T0 < .01 && B1 - B0 < .01) continue; const k = am ? .9 : 1.2, c = hex(cc), d: V3 = [c[0] * .8 * k, c[1] * .74 * k, c[2] * .7 * k]; q4(pt(B0, 1.2, 1.18), pt(B1, 1.2, 1.18), pt(T1, .42, 1.18), pt(T0, .42, 1.18), [d, d, c, c]) } }
  // franja pintada en la calzada, que es lo que se ve desde el aire
  { const m = Math.round((L + Rr) / 1.15), W = (L + Rr) / m; for (let i = -1; i <= m; i++) for (let j = 0; j < 2; j++) { const am = i & 1, inc = 1.1, a = -L + i * W, u0 = j / 2, u1 = (j + 1) / 2, lo = (v: number) => cl(v, -L + .05, Rr - .05), sp = (u: number) => s + .06 + u * 1.5; g.set(mt(am ? '#F2A21A' : '#26222B', .55, 0, 0, DET.PAINT)); const A = lo(a + inc * u0), B = lo(a + W + inc * u0), C2 = lo(a + W + inc * u1), D = lo(a + inc * u1); if (B - A < .01 && C2 - D < .01) continue; g.quad(at(tr, sp(u0), A, .03), at(tr, sp(u0), B, .03), at(tr, sp(u1), C2, .03), at(tr, sp(u1), D, .03)) } }
  // ménsulas, paños y contrafuertes en talud
  for (let i = 0; i < N * 2; i++) { const c = lerp(x0, x1, (i + .5) / (N * 2)); g.set(CONC('#BFB39F')); blk(c - .2, c + .2, 1.62, 2.12, 1.0, .72, .05) }
  for (let i = 0; i < N; i++) { const a = lerp(x0, x1, i / N), b = lerp(x0, x1, (i + 1) / N); for (let j = 0; j < 3; j++) { const d0 = 1.62 + j * 2.6, d1 = d0 + 2.6; g.set(CONC((i + j) % 3 ? '#C2B49D' : '#B5A58D')); const o = .5 + j * .2; blk(a + .03, b - .03, d0 + .03, d1 - .03, o, o + .18, .05, -.6, 4, 3) } g.set(mt('#3A322E', .9, 0, 0, DET.CONCRETE)); q4(pt(a, pie, .46), pt(b, pie, .46), pt(b, 1.6, .42), pt(a, 1.6, .42))
    g.set(mt('#2B2624', .9, 0, 0, DET.CONCRETE)); const c = (a + b) / 2; if (i % 2) { const n2 = 8; for (let k = 0; k < n2; k++) { const a0 = k / n2 * 6.283, a1 = (k + 1) / n2 * 6.283; g.tri(pt(c, 3.7, .77), pt(c + Math.cos(a0) * .2, 3.7 - Math.sin(a0) * .2, .79), pt(c + Math.cos(a1) * .2, 3.7 - Math.sin(a1) * .2, .79)) } } }
  for (let i = 0; i <= N; i++) { const c = lerp(x0, x1, i / N) + (i === 0 ? .4 : i === N ? -.4 : 0); g.set(CONC('#BEB29D')); const sl = suelo(c); blk(c - .38, c + .38, 1.62, sl + 1.4, 1.08, 1.08 + (sl - .2) * .16, .09, -.6, 1, 3); g.set(P(C.red, .5)); blk(c - .4, c + .4, 2.3, 2.62, 1.24, 1.32, .03) }
  for (let i = 0; i < N; i++) { const a = lerp(x0, x1, i / N), b = lerp(x0, x1, (i + 1) / N), sl = Math.min(suelo(a), suelo(b), suelo((a + b) / 2)); g.set(CONC('#A99B86')); blk(a + .36, b - .36, sl - .5, sl + 2.4, 1.5, 1.7, .1) }
  // aletas laterales que sujetan la ladera, y pilones de balizamiento
  for (const sd of [-1, 1]) { const e0 = sd < 0 ? x0 : x1; for (let j = 0; j < 3; j++) { const a = e0 + sd * (.02 + j * 2.1), b = a + sd * 2.06; g.set(CONC(j % 2 ? '#C2B49D' : '#CDC0AB')); blk(Math.min(a, b), Math.max(a, b), .75 + j * 1.15, pie, .7 - j * .1, 1.25 - j * .1, .1, -1.6) }
    const c = e0 + sd * .5; g.set(P(C.cream, .5)); blk(c - .5, c + .5, -1.5, .7, .95, .95, .1, -.35); g.set(P(C.red, .45)); for (const d of [-1.2, -.35]) blk(c - .52, c + .52, d, d + .42, .97, .97, .03, -.37); g.set(METAL('#8C97A6')); blk(c - .4, c + .4, -1.72, -1.5, .8, .8, .04, -.2); g.set(GLOW('#FFC04A', .95)); g.at(T(...pt(c, -1.95, .3)), () => g.sphere(.27, .27, .27, 12, 8)) }
  g.set(GLOW('#FFD98A', .8)); for (let i = 0; i < N; i++) { const c = lerp(x0, x1, (i + .5) / N); blk(c - .42, c + .42, 1.32, 1.48, 1.2, 1.2, .03, 1.1) }
  g.crease = cr0
}
const c1 = z1('curva1'), c3 = z1('curva3')
const fence = buildFence(tr, g, [{ s0: c1.s0 - 20, s1: c1.s1 - 6, side: 1 }, { s0: c3.s0 + 8, s1: c3.s1, side: 1 }, { s0: sMeta0 + 4, s1: tr.length + z1('curva1').s0 - 22, side: 1 }], 3.6)
{ const wd: { s: number; side: number; id: number; len: number }[] = []; let id = 0; for (let s = 0; s < tr.length; s += 9.2) { const k = tr.idx(s), k2 = tr.idx(s + 7); if (!tr.solid[k] || !tr.solid[k2] || !tr.solid[tr.idx(s - 7)] || tr.EL[k] || inZ(k, 'rampa') || inZ(k, 'rampa2')) continue; for (const side of [-1, 1]) if ((id * 7 + side) % 5 !== 0) wd.push({ s, side, id: (id * 5 + (side > 0 ? 3 : 0)) % 12, len: 6.6 }); id++ } dec.merge(wallDecals(tr, wd)) }

// ---------- arco de meta ----------
const arch = (s: number, o: { title: string; c1: string; c2: string; big?: boolean }) => {
  const k = tr.idx(s), wL = tr.limL(k) + 2.4, wR = tr.limR(k) + 2.4, W = wL + wR, cx = (wR - wL) / 2, M = uprightAt(tr, s, cx, null, 'back'), HH = o.big ? 11.5 : 8.6
  g.at(M, () => {
    for (const sd of [-1, 1]) g.at(T(sd * W / 2, -1.2, 0), () => {
      g.set(CONC()); g.box(3, 1.6, 4, 0.15); g.set(P(o.c1, 0.35)); g.at(T(0, 1.6, 0), () => g.box(1.9, HH * 0.42, 2.6, 0.22, 2)); g.set(P(C.cream, 0.35)); g.at(T(0, 1.6 + HH * 0.42, 0), () => g.box(1.7, HH * 0.18, 2.3, 0.18)); g.set(P(o.c2, 0.35)); g.at(T(0, 1.6 + HH * 0.6, 0), () => g.box(1.9, HH * 0.4 + 0.5, 2.6, 0.22, 2))
      g.set(GLOW('#FFE2A0', 0.8)); for (let i = 0; i < 5; i++) g.at(T(0, 2.6 + i * 1.7, 1.34), () => g.box(0.9, 0.22, 0.12, 0.03)); K.flag(g, [0, HH + 2, 0], 3.4, sd < 0 ? C.mango : C.pink)
    })
    // cercha arqueada
    const pts: V3[] = [], N = 14; for (let i = 0; i <= N; i++) { const t = i / N; pts.push([(t - 0.5) * W, HH + Math.sin(t * Math.PI) * 2.2, 0]) }
    g.set(METAL('#EDE6D8', 0.35)); for (let i = 0; i < N; i++) K.truss(g, pts[i], pts[i + 1], 1.7, 0.13, 2)
    // panel con letras
    const bw = Math.min(W - 6, o.big ? 21 : 14), bh = o.big ? 4 : 2.7; g.at(T(0, HH + (o.big ? 0.3 : 0.4), 1.25), () => { g.set(P(C.ink, 0.35)); g.box(bw + 0.8, bh + 0.8, 0.5, 0.2); g.set(P(o.c1, 0.35)); g.at(T(0, 0.35, 0.22), () => g.box(bw, bh, 0.2, 0.08)); g.set(P(C.mango)); g.at(T(0, 0.35, 0.33), () => g.box(bw, 0.24, 0.1, 0.02)); g.at(T(0, bh + 0.1, 0.33), () => g.box(bw, 0.24, 0.1, 0.02)); g.set(mt('#FFF3D6', 0.4, 0, 0.42, DET.PAINT)); g.at(T(0, bh * 0.27, 0.5), () => K.text(g, o.title, bh * 0.72, 0.32, { shear: 0.18, bev: 0.045, width: bw * 0.88 })); for (let i = 0; i < 18; i++) { g.set(GLOW(i % 2 ? '#FFD24A' : '#FF7A4A', 0.8)); for (const y of [0.02, bh + 0.68]) g.at(T((i / 17 - 0.5) * (bw + 0.3), y, 0.3), () => g.sphere(0.13, 0.13, 0.13, 6, 4)) } })
    // reverso
    g.at(mul(T(0, HH + 0.5, -1.25), RY(Math.PI)), () => { g.set(P(C.ink, 0.4)); g.box(bw, bh * 0.8, 0.3, 0.12); g.set(P(C.cream)); g.at(T(0, bh * 0.2, 0.2), () => K.text(g, o.title, bh * 0.55, 0.16, { shear: 0.18, bev: 0.03, width: bw * 0.7 })) })
  })
}
arch(1.5, { title: 'ÓRBITA 500', c1: C.red, c2: C.teal, big: true })
arch(z1('rampa').s0 - 3, { title: 'SALTO', c1: C.blue, c2: C.mango })
arch(z1('bosque2').s0 + 6, { title: 'LAGO 7', c1: C.teal, c2: C.pink })
arch(z1('recta1').s0 + 18, { title: 'A FONDO', c1: C.mango, c2: C.red })
arch(z1('recta2').s0 + 14, { title: 'GAS, GAS', c1: C.teal, c2: C.mango })
arch(z1('colinas').s0 - 30, { title: 'COLINAS', c1: C.pink, c2: C.blue })
// semáforo de salida
g.at(uprightAt(tr, 12, 0, null, 'back'), () => { g.set(METAL('#DDD')); K.beam(g, [-tr.limL(0) - 1.6, 8.2, 0], [tr.limR(0) + 1.6, 8.2, 0], 0.34); for (const s of [-1, 1]) g.at(T(s * (tr.limR(0) + 2.6) + (s < 0 ? -3.3 : 0), -1, 0), () => { g.box(0.6, 9.6, 0.6, 0.08, 3) }); g.set(P(C.ink)); g.at(T(0, 7.1, 0.1), () => g.box(5.4, 1.5, 0.7, 0.18)) })

// ---------- tribunas ----------
log('tribunas'); const cols: [string, string][] = [[C.red, C.cream], [C.teal, C.mango], [C.blue, C.cream], [C.mango, C.red], [C.teal, C.pink], [C.red, C.mango], [C.blue, C.mango]]
let si = 0
const seatsAt = (M: M4, seats: V3[]) => { const yaw = Math.atan2(M[2], M[10]); for (const p of seats) { const q = xf(M, p); crowd.push(+q[0].toFixed(2), +q[1].toFixed(2), +q[2].toFixed(2), +yaw.toFixed(2)) } }
for (let s = sMeta0 + 34; s < tr.length + 70; s += 43) { const M = mul(uprightAt(tr, s, tr.limR(tr.idx(s)) + 5.4, -0.7, 'left'), I4); g.at(M, () => { const c = cols[si % cols.length]; const seats = K.stand(g, 40, 13, { c1: c[0], c2: c[1], roof: si % 3 !== 1, base: 2.8, seed: si + 3 }); seatsAt(M, seats) }); si++ }
for (const [z, a, b] of [[c1, 0.18, 0.84], [c3, 0.3, 0.9]] as [typeof c1, number, number][]) for (let s = z.s0 + (z.s1 - z.s0) * a; s < z.s0 + (z.s1 - z.s0) * b; s += 30) { const k = tr.idx(s), y = at(tr, s, tr.limR(k), 0)[1]; const M = uprightAt(tr, s, tr.limR(k) + 7, y - 2.4, 'left'); g.at(M, () => { const c = cols[si % cols.length]; seatsAt(M, K.stand(g, 25, 8, { c1: c[0], c2: c[1], base: 2.6, seed: si + 3 })); g.set(CONC()); g.at(T(0, -7, -4), () => g.box(25, 7, 7, 0.1, 4)) }); si++ }

// ---------- paddock y torre de tiempos ----------
{ // boxes en el interior de la recta
  const s0 = tr.length - 150; for (let i = 0; i < 9; i++) { const s = s0 + i * 15, M = uprightAt(tr, s, -tr.limL(tr.idx(s)) - 9, -0.6, 'right'), c = cols[i % 7]; g.at(M, () => { if (i < 2) { g.set(CONC()); g.at(T(0, -8, -0.3), () => g.box(16.6, 8.05, 11.4, 0.25, 3)) } /* muelle: el primero asoma al lago */ g.set(PANEL(C.cream)); g.box(14.6, 5.2, 9, 0.12, 3); g.set(P(c[0])); g.at(T(0, 4.1, 4.4), () => g.box(14.6, 1.1, 0.5, 0.08)); g.set(P(C.ink, 0.5)); for (const x of [-3.6, 3.6]) g.at(T(x, 0.05, 4.42), () => g.box(5.8, 3.6, 0.3, 0.04)); g.set(GLOW('#FFDFA3', 0.42)); for (const x of [-3.6, 3.6]) g.at(T(x, 3.2, 4.6), () => g.box(5, 0.16, 0.12, 0.02)); g.set(PANEL(c[1])); g.at(T(0, 5.2, 0.6), () => g.box(13.6, 0.35, 8.4, 0.1)); g.set(K.GLASS()); g.at(T(0, 5.5, -1), () => g.box(11, 2, 5, 0.15)); g.set(P(C.cream)); g.at(T(0, 7.5, -1), () => g.box(11.8, 0.4, 5.8, 0.12)); K.tires(g, 3, 4, C.ink, c[0]) }); dec.add(mul(M, T(0, 4.2, 4.68)), 7, 0.9, i % 12) }
  const M = uprightAt(tr, tr.length - 60, -tr.limL(0) - 30, -0.8, 'right'); g.at(M, () => { g.set(CONC()); g.cyl(4.2, 3.6, 2, 20, 0.2); g.set(P(C.cream, 0.35)); g.at(T(0, 2, 0), () => g.lathe([[1.9, 0], [1.5, 6], [1.25, 14], [1.5, 22], [2.2, 25]], 18)); for (let i = 0; i < 8; i++) { g.set(P(i % 2 ? C.red : C.teal)); g.at(T(0, 4 + i * 2.2, 0), () => g.torus(1.6 - Math.sin(i / 7 * 3.1) * 0.22, 0.17, 20, 6)) } g.set(PANEL(C.teal)); g.at(T(0, 27, 0), () => g.lathe([[0, 0], [2.2, -2], [6.4, 0], [7, 0.8], [6.6, 1.4], [6.2, 1.5]], 32)); g.set(K.GLASS('#234B5A')); g.at(T(0, 28.5, 0), () => g.lathe([[6.2, 0], [5.6, 2.3]], 32)); g.set(P(C.cream)); g.at(T(0, 30.8, 0), () => g.lathe([[5.6, 0], [6.6, 0.2], [6.4, 0.7], [3, 2.2], [1, 2.8], [0, 2.8]], 32)); g.set(P(C.red)); g.at(T(0, 33.4, 0), () => g.cyl(0.3, 0.08, 9, 8)); g.set(GLOW('#FF5A3A', 1)); g.at(T(0, 42.5, 0), () => g.sphere(0.45, 0.45, 0.45, 10, 8)); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.set(GLOW('#FFE0A0', 0.7)); g.at(T(Math.cos(a) * 6.95, 27.9, Math.sin(a) * 6.95), () => g.sphere(0.16, 0.16, 0.16, 6, 4)) } })
}
// farolas
for (let s = 0; s < tr.length; s += 46) { const k = tr.idx(s); if (!tr.solid[k] || !tr.solid[tr.idx(s + 8)] || !tr.solid[tr.idx(s - 8)] || inZ(k, 'rampa') || inZ(k, 'rampa2') || inZ(k, 'lago')) continue; const y = H(...xzAt(s, -tr.limL(k) - 2.6)); g.at(uprightAt(tr, s, -tr.limL(k) - 2.6, y - 0.3, 'right'), () => K.lamp(g, 12)) }
function xzAt(s: number, l: number): [number, number] { const p = at(tr, s, l, 0); return [p[0], p[2]] }
// flechas de curva
for (const [zn, side] of [['curva1', 1], ['bosque', 1], ['bosque2', 1], ['curva3', 1]] as [string, number][]) for (const z of Z(zn)) { if (Math.abs(tr.K[tr.idx((z.s0 + z.s1) / 2)]) < 0.004) continue; for (let i = 0; i < 4; i++) { const s = z.s0 + (z.s1 - z.s0) * (0.12 + i * 0.12), k = tr.idx(s), sg = tr.K[k] > 0 ? 1 : -1, l = sg > 0 ? tr.limR(k) + 1.4 : -tr.limL(k) - 1.4; const M = frameAt(tr, s, l, zn.startsWith('curva') ? 4.9 : 0.9, sg > 0 ? 'left' : 'right'); if (zn.startsWith('curva')) continue; g.at(M, () => { K.board(g, 4.4, 1.5, 0.5, C.ink) }); dec.add(mul(M, T(0, 0.5, 0.1)), 4.4, 1.5, sg > 0 ? 12 : 13) } }
// vallas grandes en el bosque
for (const [s, side, id] of [[z1('aterrizaje').s0 + 26, -1, 4], [z1('bosque').s0 + 60, 1, 7], [z1('bosque2').s1 - 4, -1, 9], [z1('puente').s0 + 8, 1, 2], [z1('recta1').s0 + 70, 1, 5], [z1('recta2').s0 + 66, -1, 3], [z1('recta2').s0 + 112, 1, 6], [z1('recta3').s0 + 60, 1, 8], [z1('recta3').s0 + 130, -1, 0], [z1('recta3').s0 + 200, 1, 10], [Z('colinas')[1].s0 + 60, 1, 11], [Z('colinas')[1].s0 + 170, 1, 1]] as [number, number, number][]) { const k = tr.idx(s), l = side > 0 ? tr.limR(k) + 5 : -tr.limL(k) - 5; const [x, zz] = xzAt(s, l), M = mul(uprightAt(tr, s, l, H(x, zz) - 0.2, 'back'), RY(side > 0 ? -0.5 : 0.5)); g.at(M, () => K.board(g, 11, 4.4, 3, C.red)); dec.add(mul(M, T(0, 3, 0.1)), 11, 4.4, id) }

// ---------- estructura bajo rampas y puentes ----------
for (const zn of ['rampa', 'rampa2']) { const z = z1(zn); g.set(METAL('#D9D2C4', 0.4)); for (let s = z.s0 + 6; s < z.s1 - 2; s += 8.5) { const k = tr.idx(s); for (const sd of [-1, 1]) { const a = at(tr, s, sd * (tr.W[k] / 2 - 1.2), -1.4), y = Math.min(H(a[0], a[2]), a[1] - 1) - 6; K.truss(g, [a[0], y, a[2]], a, 1.1, 0.16) } const a = at(tr, s, -tr.W[k] / 2 + 1.2, -1.9), b = at(tr, s, tr.W[k] / 2 - 1.2, -1.9); K.truss(g, a, b, 0.9, 0.12) }
  // labio de lanzamiento con luces
  const e = z.s1 - 0.6, k = tr.idx(e - 1); for (let i = 0; i < 9; i++) { const l = (i / 8 - 0.5) * (tr.W[k] - 1); g.set(GLOW(i % 2 ? '#FFB01F' : '#FF4A2A', 0.95)); g.at(frameAt(tr, e, l, -0.55), () => g.at(T(0, 0, -0.7), () => g.box(0.9, 0.35, 0.3, 0.06))) } }
{ // pilares de la calzada del lago
  for (const z of lagoZ) for (let s = z.s0; s < z.s1; s += 13) { const k = tr.idx(s), a = at(tr, s, 0, -1.4); g.set(CONC('#D8CCB6')); g.at(T(a[0], WY - 4.5, a[2]), () => g.cyl(1.5, 1.15, a[1] - WY + 4.5, 14, 0.1)); g.set(P(C.red)); g.at(T(a[0], WY + 0.35, a[2]), () => g.torus(1.36, 0.17, 18, 6)) }
}
// aros del salto
const hoops: number[] = []
{ let x = 0; for (const gp of [gapA, gapB]) for (const t of gp === gapA ? [0.18, 0.46, 0.74] : [0.5]) { const s = lerp(gp.s0, gp.s1, t), p = at(tr, s, 0, 2.6 + Math.sin(t * 3.1) * (gp === gapA ? 2.4 : 1.2)), fr = frameAt(tr, s); hoops.push(...[p[0], p[1], p[2], fr[2], fr[6], fr[10], gp === gapA ? 9.5 : 8.6].map(v => +v.toFixed(3))) } }

// ---------- agua ----------
log('agua'); const wp: number[] = [], we: number[] = [], wi: number[] = []; { const c = 2.6, m = new Map<string, number>(), V = (i: number, j: number) => { const k = i + ',' + j; let v = m.get(k); if (v === undefined) { const x = F.x0 + i * c, z = F.z0 + j * c; v = wp.length / 3; m.set(k, v); wp.push(x, WY, z); const dep = WY - H(x, z), [, t] = seg2(x, z, riverA[0], riverA[1], riverB[0], riverB[1]), riv = ss(-6, 6, Math.hypot((x - lakeC[0]) / 1.12, z - lakeC[1]) - 76); we.push(Math.max(-1, dep), riv * t) } return v }
  for (let j = 0; j < F.nz * F.c / c; j++) for (let i = 0; i < F.nx * F.c / c; i++) { const x = F.x0 + (i + .5) * c, z = F.z0 + (j + .5) * c; if (lakeSd(x, z) < 7 && canyon(x, z) > 1.5 && WY - H(x, z) > -1.6) { const a = V(i, j), b = V(i + 1, j), d = V(i, j + 1), e = V(i + 1, j + 1); wi.push(a, d, e, a, e, b) } } }
const nW = wp.length / 3, water: Part = { name: 'water', mat: 'water', mesh: { pos: new Float32Array(wp), nor: new Float32Array(nW * 3).map((_, i) => i % 3 === 1 ? 1 : 0), col: new Uint8Array(nW * 4).fill(255), mat: new Uint8Array(nW * 4), idx: new Uint32Array(wi) }, extra: { name: 'aW', size: 2, data: new Float32Array(we) } }
// cascadas: labio del río en la cabecera del cañón + hilos secundarios
const falls: Part[] = []; const fall = (x: number, z: number, dx: number, dz: number, w: number, y: number, hh: number, out: number) => { const pos: number[] = [], nor: number[] = [], ex: number[] = [], idx: number[] = [], N = 26, M = 10, px = -dz, pz = dx; for (let i = 0; i <= N; i++) { const t = i / N, fallD = hh * t * t * 0.4 + hh * 0.6 * t; for (let j = 0; j <= M; j++) { const u = j / M * 2 - 1, wd = w * (1 - 0.12 * t) , f = out * Math.sqrt(t) * (1 + 0.1 * Math.cos(u * 3)) - 2.5 * (1 - ss(0, 0.12, t)) + (1 - u * u) * 0.9; pos.push(x + dx * f + px * u * wd, y - fallD + 0.05, z + dz * f + pz * u * wd); nor.push(dx, 0.25, dz); ex.push(j / M, t, w * 2, hh) } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; idx.push(a, a + M + 1, a + M + 2, a, a + M + 2, a + 1) } const nv = pos.length / 3; falls.push({ name: 'fall', mat: 'fall', mesh: { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(nv * 4).fill(255), mat: new Uint8Array(nv * 4), idx: new Uint32Array(idx) }, extra: { name: 'aF', size: 4, data: new Float32Array(ex) } }) }
{ // busca el punto donde el río corta el cañón
  let t = 0.5; for (let i = 0; i <= 400; i++) { const q = 0.4 + i / 400 * 0.9, x = lerp(riverA[0], riverB[0], q), z = lerp(riverA[1], riverB[1], q); if (canyon(x, z) < 2.5) { t = q; break } }
  const x = lerp(riverA[0], riverB[0], t), z = lerp(riverA[1], riverB[1], t), l = Math.hypot(riverB[0] - riverA[0], riverB[1] - riverA[1]); fall(x, z, (riverB[0] - riverA[0]) / l, (riverB[1] - riverA[1]) / l, 9.5, WY, 74, 9); console.log('cascada en', x.toFixed(0), z.toFixed(0), 'salto', pA.map(v => v | 0)) }

// ---------- vegetación e instancias ----------
log('vegetación'); const inst: Record<string, number[]> = {}; const put = (t: string, x: number, y: number, z: number, yaw: number, s: number, tint = 1) => { (inst[t] ??= []).push(+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +yaw.toFixed(2), +s.toFixed(2), +tint.toFixed(2)) }
const free = (x: number, z: number, r: number) => { const d = sample(F, F.D, x, z); if (d < r || mask(x, z) > -r * 0.8 - 1.5) return false; const s = sample(F, F.S, x, z), ds = tr.delta(sMeta0, s), meta = ds > 0 && s > sMeta0 || s < c1.s0 + 6; const ins = sample(F, F.In, x, z) > 0.5; if (meta && !ins && d < 40) return false; if (meta && ins && d < 24 && (s > tr.length - 165 && s < tr.length - 14)) return false; if ((inZ(tr.idx(s), 'curva1') || inZ(tr.idx(s), 'curva3')) && !ins && d < 21) return false; return true }
// tantos intentos como pida la superficie: la misma espesura en un mapa grande que en uno pequeño
const DEN = F.nx * F.nz * F.c * F.c / 304e3, tryN = (n: number, f: (x: number, z: number) => void) => { for (let i = 0; i < n * DEN; i++) f(F.x0 + R() * F.nx * F.c, F.z0 + R() * F.nz * F.c) }
const placed: V3[] = [], space = (x: number, z: number, r: number) => { for (const p of placed) if (Math.hypot(p[0] - x, p[2] - z) < p[1] + r) return false; placed.push([x, r, z]); return true }
tryN(9000, (x, z) => { const l = lakeSd(x, z); if (l < 1.5 || l > 22 || !free(x, z, 2.6)) return; if (fbm(x * .03, 1, z * .03, 2) < -0.12) return; if (!space(x, z, 2.1)) return; put('palm' + Math.floor(R() * 3), x, H(x, z) - 0.25, z, R() * 6.28, 0.78 + R() * 0.5, 0.88 + R() * 0.2) })
tryN(14000, (x, z) => { const l = lakeSd(x, z); if (l < 12 || !free(x, z, 3.2)) return; const f = fbm(x * .021, 6, z * .021, 3); if (f < -0.02) return; const lejos = ss(22, 60, sample(F, F.D, x, z)); if (R() < lejos * .6) return; if (!space(x, z, 2.7 + lejos * 1.1)) return; const k = pn(x * 0.016, 11, z * 0.016); put(k > 0.18 ? 'treeC' : k > -0.12 ? 'treeA' : 'treeB', x, H(x, z) - 0.3, z, R() * 6.28, 0.72 + R() * 0.62, 0.86 + R() * 0.24) })
tryN(5200, (x, z) => { if (lakeSd(x, z) < 1 || !free(x, z, 1.4)) return; if (R() < ss(14, 45, sample(F, F.D, x, z)) * .75 || !space(x, z, 0.9)) return; put('bush' + Math.floor(R() * 2), x, H(x, z) - 0.15, z, R() * 6.28, 0.6 + R() * 0.7, 0.85 + R() * 0.3) })
tryN(3600, (x, z) => { const m = mask(x, z); if (sample(F, F.D, x, z) < 2.4 || m > -2 || !free(x, z, 1.8)) return; if (m < -14 && R() < 0.78) return; if (!space(x, z, 1.2)) return; put('rock' + Math.floor(R() * 3), x, H(x, z) - 0.3, z, R() * 6.28, 0.5 + R() * R() * 2.2, 0.9 + R() * 0.2) })
tryN(quick ? 20000 : 90000, (x, z) => { const d = sample(F, F.D, x, z); if (d < 0.5 || d > 26 || lakeSd(x, z) < 3 || mask(x, z) > -2) return; if (R() > 1.15 - d / 26) return; if (fbm(x * .07, 3, z * .07, 2) < -0.18) return; const e = 0.8, gx = H(x + e, z) - H(x - e, z), gz = H(x, z + e) - H(x, z - e); if (Math.hypot(gx, gz) > 1.5) return; put(R() < 0.07 ? 'flower' : 'tuft', x, H(x, z) - 0.05, z, R() * 6.28, 0.75 + R() * 0.8, 0.8 + R() * 0.4) })

// peñas al pie de los muros de llegada
for (const e of llegadas) for (let i = 0; i < 12; i++) { const l = (i / 11 - .5) * 2 * (e.w + 3), a = 4 + R() * 3.4, x = e.p[0] - e.f[0] * a + e.r[0] * l, z = e.p[2] - e.f[1] * a + e.r[1] * l; if (mask(x, z) > -2.5) continue; put(R() < .3 ? 'bush0' : 'rock' + i % 3, x, H(x, z) - .35, z, R() * 6.28, .6 + R() * .9, .9 + R() * .2) }

// ---------- islotes lejanos y dirigible ----------
log('islotes'); const far: Mesh[] = []
{ const cx = F.x0 + F.nx * F.c / 2, cz = F.z0 + F.nz * F.c / 2, ex = F.nx * F.c / 2, ez = F.nz * F.c / 2
  const I: [number, number, number, number][] = [[0.35, 1.32, -8, 34], [1.15, 1.42, 26, 22], [1.9, 1.5, -26, 40], [2.75, 1.36, 14, 27], [3.6, 1.45, -14, 36], [4.4, 1.5, 30, 24], [5.2, 1.34, -20, 32], [5.75, 1.6, 40, 20], [2.3, 1.75, 46, 17]]
  I.forEach(([a, q, y0, r], n) => { const X = cx + Math.cos(a) * ex * q, Z0 = cz + Math.sin(a) * ez * q, sd = n * 17.3
    const topH = (x: number, z: number) => fbm(x * 0.05 + sd, 2, z * 0.05, 3) * 5 + 2 * ss(r, 0, Math.hypot(x, z))
    const f = (x: number, y: number, z: number) => { const d = Math.hypot(x, z), an = Math.atan2(z, x), rim = r * (0.82 + 0.3 * fbm(Math.cos(an) * 1.3 + sd, Math.sin(an) * 1.3, 0, 3)), dep = Math.max(0, topH(x, z) - y), k = rim * Math.max(0, 1 - Math.pow(dep / (r * 1.25), 0.75)) + fbm(x * 0.09, y * 0.12 + sd, z * 0.09, 3) * 5 * ss(0, 6, dep); const ter = Math.abs(((y / 5 + pn(x * .05, y * .05, z * .05)) % 1 + 1) % 1 - 0.5) * 2; return smax(d - k + ter * 1.1 * ss(1, 5, dep), y - topH(x, z), 1.6) * 0.7 }
    const m = simplify(surfaceNets(f, [-r * 1.3, -r * 1.35, -r * 1.3], [r * 1.3, 9, r * 1.3], r / 15, (p2, nn) => { const dp = topH(p2[0], p2[2]) - p2[1], u = Math.floor(p2[1] / 4 + pn(p2[0] * .08, p2[1] * .05, p2[2] * .08) * 1.2), rk = mixc(mixc(ST[((u % 5) + 5) % 5], ST[((u * 3 % 5) + 5) % 5], .4), UN, ss(8, r, dp) * 0.8), t = ss(0.45, 0.7, nn[1]) * ss(4, 1, dp); return { c: mixc(rk, mixc(GR[0], GR[2], cl(0.5 + pn(p2[0] * .1, sd, p2[2] * .1))), t), ro: 0.8, me: 0, em: 0, det: t > 0.5 ? DET.GRASS : DET.ROCK } }), 0.45, 0.01)
    for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] += X; m.pos[i + 1] += y0; m.pos[i + 2] += Z0 } far.push(m)
    for (let i = 0, k = 0; i < 90 && k < r * 0.75; i++) { const b = R() * 6.283, d = Math.sqrt(R()) * r * 0.68, x = Math.cos(b) * d, z = Math.sin(b) * d; if (f(x, topH(x, z) - 1.2, z) > -0.4 || !space(X + x, Z0 + z, 2.3)) continue; k++; put(['treeA', 'treeB', 'treeC', 'bush0', 'treeC'][Math.floor(R() * 5)], X + x, y0 + topH(x, z) - 0.6, Z0 + z, R() * 6.28, 0.8 + R() * 0.7, 0.9 + R() * 0.2) }
  }) }
const farM = mergeMesh(far); bakeAO([farM], [farM], { rays: 12, dist: 14 })
const zep = new G(); { zep.crease = 0.6; const pr: [number, number][] = []; for (let i = 0; i <= 18; i++) { const t = i / 18; pr.push([Math.max(0, 4.4 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.72)), t * 24 - 12]) }
  const band = (c: string, a: number, b: number) => { zep.set(P(c, 0.35)); zep.at(RX(Math.PI / 2), () => zep.lathe(pr.slice(a, b + 1), 28)) }; band(C.cream, 0, 4); band(C.teal, 4, 5); band(C.mango, 5, 6); band(C.red, 6, 13); band(C.mango, 13, 14); band(C.teal, 14, 15); band(C.cream, 15, 18)
  for (let i = 0; i < 4; i++) zep.at(mul(RZ(i * Math.PI / 2 + Math.PI / 4), T(0, 2.6, -9.6)), () => { zep.set(P(i % 2 ? C.red : C.mango)); zep.at(RX(-0.25), () => zep.box(0.22, 3.4, 3.2, 0.1)) })
  zep.set(P(C.ink)); zep.at(T(0, -5.1, 0.6), () => zep.box(1.7, 1.3, 5.2, 0.4)); zep.set(GLOW('#FFE9A8', 0.5)); zep.at(T(0, -4.7, 0.6), () => zep.box(1.76, 0.42, 4.3, 0.1)); for (const x of [-1.6, 1.6]) { zep.set(METAL('#CCC')); zep.at(mul(T(x, -4.4, -2), RX(Math.PI / 2)), () => zep.cyl(0.42, 0.34, 1.7, 12)) }
  for (const s of [1, -1]) zep.at(mul(RY(s * Math.PI / 2), T(0, -1.05, 3.95)), () => { zep.set(P(C.white, 0.4)); K.text(zep, 'NITROX', 3, 0.5, { width: 8.4, shear: 0.2 }) }) }
const zepM = zep.mesh(); bakeAO([zepM], [zepM], { rays: 16, dist: 3 })

// protos
const protos: Part[] = [], pushP = (n: string, m: Mesh, mat: string) => protos.push({ name: 'proto:' + n, mesh: m, mat, unit: true })
const leafFix = (l: G) => { const m = l.mesh(); return m }
type Tr = { wood: G; leaf: G }
const tree = (n: string, ...lods: [Tr, number][]) => lods.forEach(([t, k], i) => { const w = t.wood.mesh(), l = leafMesh(t.leaf), L = i || ''; bakeAO([w, l], [w, l], { rays: 24, dist: 2.4, pow: 0.8 }); if (!n.startsWith('bush')) pushP(n + ':wood' + L, k < 1 ? simplify(w, k, i > 1 ? 2 : .25) : w, 'inst'); pushP(n + ':leaf' + L, l, n.startsWith('palm') ? 'palma' : 'leaf') })
function leafMesh(l: G): Mesh { const ln = (l as any).leafN as { t: number; n: V3 }[] | undefined; if (!ln) return leafFix(l); // normales de volumen para hojas
  const nt = l.tris, map = new Map(ln.map(q => [q.t, q.n])); const pos: number[] = [], nor: number[] = [], col: number[] = [], mat: number[] = [], idx: number[] = []; const core = new G(); core.crease = 3
  for (let t = 0; t < nt; t++) { const n = map.get(t); for (let k = 0; k < 3; k++) { const a = t * 9 + k * 3, c = (t * 3 + k) * 4; pos.push(l.p[a], l.p[a + 1], l.p[a + 2]); if (n) nor.push(...n); else { const b = t * 9, u = [l.p[b + 3] - l.p[b], l.p[b + 4] - l.p[b + 1], l.p[b + 5] - l.p[b + 2]], v = [l.p[b + 6] - l.p[b], l.p[b + 7] - l.p[b + 1], l.p[b + 8] - l.p[b + 2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...q) || 1; nor.push(q[0] / L, q[1] / L, q[2] / L) } col.push(...[0, 1, 2].map(i => Math.round(cl(l.c[c + i]) * 255)), 255); mat.push(Math.round(l.m[c] * 255), 0, Math.round(l.m[c + 2] * 255), l.m[c + 3]); idx.push(idx.length) } }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Uint8Array(col), mat: new Uint8Array(mat), idx: new Uint32Array(idx) } }
for (let i = 0; i < 3; i++) tree('palm' + i, [K.palm(i * 7 + 3, { h: 7.5 + i * 1.4 }), 1], [K.palm(i * 7 + 3, { h: 7.5 + i * 1.4, segs: 7 }), 1], [K.palm(i * 7 + 3, { h: 7.5 + i * 1.4, segs: 4 }), 1])
const CA: [string, string, string] = ['#1F6E4A', '#3FA24A', '#C3DB55'], CB: [string, string, string] = ['#B8402E', '#F08A2C', '#FFD35A'], CC: [string, string, string] = ['#B03A74', '#FF7DA8', '#FFD0D8']
for (const [n, c, h, r, s] of [['treeA', CA, 6.4, 2.8, 4], ['treeB', CB, 7.2, 2.5, 9], ['treeC', CC, 5.6, 3, 15]] as [string, [string, string, string], number, number, number][]) tree(n, [K.puffy(s, { c, h, r, leaves: 460 }), 1], [K.puffy(s, { c, h, r, leaves: 170, lod: 1 }), .3], [K.puffy(s, { c, h, r, leaves: 32, lod: 2 }), .1])
for (let i = 0; i < 2; i++) { const b = { c: i ? CB : CA, h: 0.75, r: 0.72, blobs: 4 }; tree('bush' + i, [K.puffy(20 + i, { ...b, leaves: 90 }), .5], [K.puffy(20 + i, { ...b, leaves: 50, lod: 1 }), .1], [K.puffy(20 + i, { ...b, blobs: 2, leaves: 12, lod: 2 }), .05]) }
const rock = (seed: number) => { const f = (x: number, y: number, z: number) => { const v = vor(x * 0.9 + seed * 7, y * 0.9, z * 0.9), v2 = vor(x * 2.3 + seed, y * 2.3 + 4, z * 2.3); return Math.hypot(x / 1.25, y / (0.85 + seed * .13), z) - 1.05 + (v[2] - 0.5) * 0.42 - Math.min(0.12, (v[1] - v[0])) * 1.2 + 0.1 + (v2[2] - .5) * 0.1 + fbm(x * 2, y * 2 + seed, z * 2, 3) * 0.12 }; const m = surfaceNets(f, [-2.2, -1.6, -2.2], [2.2, 2.2, 2.2], 0.09, (p, n) => ({ c: mixc(mixc(ST[(seed * 2) % 5], ST[(seed * 2 + 1) % 5], cl(0.5 + pn(p[0] * 1.4, p[1] * 3, p[2] * 1.4) * 1.4)), GR[1], ss(0.6, 0.9, n[1] + pn(p[0] * 3, 1, p[2] * 3) * .3) * 0.8), ro: 0.78, me: 0, em: 0, det: DET.ROCK }), { project: 1 }); const s = simplify(m, 0.05, 0.05); bakeAO([s], [s], { rays: 24, dist: 1.2 }); return s }
for (let i = 0; i < 3; i++) { const m = rock(i); pushP('rock' + i + ':r', m, 'inst'); pushP('rock' + i + ':r1', simplify(m, 0.3, 0.3), 'inst'); pushP('rock' + i + ':r2', simplify(m, 0.08, 0.8), 'inst') }
pushP('tuft', K.tuft(4, ['#458430', '#A9CB52'], 7, 0.62).mesh(), 'grass')
{ const f = K.tuft(9, ['#4E8F2C', '#9CCB4A'], 4, 0.5); const Rf = rng(5); for (let i = 0; i < 3; i++) { const a = i * 2.1, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, h = 0.5 + i * 0.09; f.set(mt('#5C9A33', 0.6, 0, 1)); f.tri([x - 0.015, 0, z], [x + 0.015, 0, z], [x, h, z]); const col = ['#FF7DA8', '#FFB01F', '#FFF3D6'][i]; for (let k = 0; k < 5; k++) { const b = k * 1.257, b2 = b + 0.55; f.set(mt(col, 0.5, 0, 1)); f.tri([x, h, z], [x + Math.cos(b2) * 0.15, h + 0.04, z + Math.sin(b2) * 0.15], [x + Math.cos(b) * 0.15, h + 0.04, z + Math.sin(b) * 0.15]) } } pushP('flower', f.mesh(), 'grass') }

// ---------- horneado ----------
log('sólidos'); const solid = g.mesh(), ramps = chapaRampas(tr, C.teal, C.mango).mesh(); log('sólidos tris ' + solid.idx.length / 3)
const roadM = rd.road.mesh, rzM = rz.mesh(); for (let i = 3; i < rzM.col.length; i += 4) rzM.col[i] = 215; log('AO')
// arboles como oclusores baratos: discos
await bakeAOP([isl, solid, ramps, roadM], [isl, solid, ramps, roadM], { rays: quick ? 16 : 40, dist: 16, pow: 1.15, bias: 0.06 }); log('AO listo')
const parts: Part[] = [
  ...split({ name: 'island', mesh: isl, mat: 'terrain', far: true }, 130), ...splitLod({ name: 'solid', mesh: solid, mat: 'world', far: true }, 90), { name: 'ramps', mesh: ramps, mat: 'world' }, ...split({ name: 'roces', mesh: rzM, mat: 'world' }, 70),
  ...splitX(rd.road, 130), { name: 'islotes', mesh: farM, mat: 'terrain' }, { name: 'dirigible', mesh: zepM, mat: 'world' }, rd.pads, fence, dec.part(), water, ...falls, ...protos,
]
function splitX(p: Part, cell: number): Part[] { const m = p.mesh, e = p.extra!, g2 = new Map<string, number[]>(); for (let i = 0; i < m.idx.length; i += 3) { const a = m.idx[i], k = Math.floor(m.pos[a * 3] / cell) + ',' + Math.floor(m.pos[a * 3 + 2] / cell); let l = g2.get(k); if (!l) g2.set(k, l = []); l.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]) } return [...g2].map(([k, l]) => { const map = new Map<number, number>(), idx = new Uint32Array(l.map(v => { let q = map.get(v); if (q === undefined) { q = map.size; map.set(v, q) } return q })), vs = [...map.keys()], pick = (A: any, s: number, T2: any) => { const o = new T2(vs.length * s); vs.forEach((v, i) => { for (let c = 0; c < s; c++) o[i * s + c] = A[v * s + c] }); return o }; return { ...p, name: p.name + ':' + k, mesh: { pos: pick(m.pos, 3, Float32Array), nor: pick(m.nor, 3, Float32Array), col: pick(m.col, 4, Uint8Array), mat: pick(m.mat, 4, Uint8Array), idx }, extra: { ...e, data: pick(e.data, e.size, Float32Array) } } }) }
await writeWorld('public/gen/saturno.o5', parts, { inst, crowd, hoops, flags: K.flagsOut.map(f => { const p = xf(f.M, [f.x, f.y, f.z]); return [...p.map(v => +v.toFixed(2)), f.c] }), waterY: WY, tower: null, lakeC, pA, counts: Object.fromEntries(Object.entries(inst).map(([k, v]) => [k, v.length / 6])) })
log(JSON.stringify(Object.fromEntries(Object.entries(inst).map(([k, v]) => [k, v.length / 6]))) + ' público ' + crowd.length / 4)
