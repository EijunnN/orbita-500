// Atajo: una segunda cinta que sale en Y de la pista, vuela por su cuenta y se vuelve a fundir con ella. En las dos juntas va pegada a la calzada, en su mismo plano,
// y lo único que las separa es el muro de siempre: hay que reventarlo. Se conduce igual que la pista (es un Track abierto), con `s` propia.
import { type AtajoDef, type Boost, EDGE_OPEN, EDGE_WALL, SURF_METAL, Track } from './track'

const sm = (t: number) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) }
const AIRE = 2.2                                                               // separación final entre la pista y el borde del atajo
export class Atajo extends Track {
  /** metros de cada junta (medidos en el atajo) y s de la pista principal en cada muestra */
  la = 0; lc = 0; M!: Float32Array; s0: number; s1: number; ancho: number
  /** turbo en la pista, pegado al muro, para llegar lanzado a la entrada */
  lanza: Boost
  constructor(public tr: Track, public a: AtajoDef, public i: number) {
    super({ id: tr.def.id + '~' + i, start: { x: 0, y: 0, z: 0, heading: 0 }, segs: [], defW: a.w ?? 9, free: tr.def.free })
    this.s0 = a.s0; this.s1 = a.s1; const w = this.ancho = a.w ?? 9, J = a.junta ?? 78, X: number[][] = [], U: number[][] = [], S: number[] = [], Z: number[] = []
    const lat = (s: number, sd: number, u: number) => { const i = tr.idx(s), lim = sd < 0 ? tr.limL(i) : tr.limR(i); return sd * (lim - w / 2 + sm(u) * (w + AIRE)) }
    const pone = (s: number, sd: number, u: number, z: number) => { const f = tr.at(s, Track.frame()), l = lat(s, sd, u); X.push([f.px + f.rx * l, f.py + f.ry * l, f.pz + f.rz * l]); U.push([f.ux, f.uy, f.uz]); S.push(s); Z.push(z) }
    for (let d = 0; d <= J; d++) pone(a.s0 + d, a.l0, d / J, 0)
    const nA = X.length - 1, C: number[][] = [], CU: number[][] = []; { const x0 = X.slice(), u0 = U.slice(), s0 = S.slice(), z0 = Z.slice(); X.length = U.length = S.length = Z.length = 0; for (let d = J; d >= 0; d--) pone(a.s1 - d, a.l1, d / J, 2); C.push(...X.map(v => v.slice())); CU.push(...U.map(v => v.slice())); X.splice(0, 1e9, ...x0); U.splice(0, 1e9, ...u0); S.splice(0, 1e9, ...s0); Z.splice(0, 1e9, ...z0) }
    // tramo libre: Hermite de junta a junta con un arco de altura
    const n3 = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, sub = (p: number[], q: number[]) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cr = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
    const p0 = X[nA], p1 = C[0], t0 = n3(sub(X[nA], X[nA - 1])), t1 = n3(sub(C[1], C[0])), D = Math.hypot(...sub(p1, p0)), m = D * (a.tenso ?? 1.05), N = Math.max(8, Math.round(D)), u0 = U[nA], u1 = CU[0], up = tr.def.free ? n3([u0[0] + u1[0], u0[1] + u1[1], u0[2] + u1[2]]) : [0, 1, 0]
    for (let k = 1; k < N; k++) { const t = k / N, h0 = 2 * t ** 3 - 3 * t * t + 1, h1 = t ** 3 - 2 * t * t + t, h2 = -2 * t ** 3 + 3 * t * t, h3 = t ** 3 - t * t, b = (a.alto ?? 0) * sm(t / .34) * sm((1 - t) / .34); X.push([0, 1, 2].map(c => p0[c] * h0 + t0[c] * m * h1 + p1[c] * h2 + t1[c] * m * h3 + up[c] * b)); U.push([0, 0, 0]); S.push(a.s0 + J + (a.s1 - a.s0 - 2 * J) * t); Z.push(1) }
    const nC = X.length; C.forEach((p, k) => { X.push(p); U.push(CU[k]); S.push(a.s1 - J + k); Z.push(2) })
    // tangentes y arriba: se transporta sin torcer y la diferencia final se reparte
    const Q = X.length, F = X.map((_, k) => n3(sub(X[Math.min(Q - 1, k + 1)], X[Math.max(0, k - 1)]))); let v = u0; const V: number[][] = []
    for (let k = nA + 1; k < nC; k++) { const d = dot(v, F[k]); v = n3([v[0] - F[k][0] * d, v[1] - F[k][1] * d, v[2] - F[k][2] * d]); V.push(v) }
    const fin = F[nC], e = n3(sub(u1, fin.map(c => c * dot(u1, fin)))), tw = Math.atan2(dot(cr(v, e), fin), dot(v, e))
    const K = F.map((q, k) => { const g = sub(F[Math.min(Q - 1, k + 3)], F[Math.max(0, k - 3)]), u = k > nA && k < nC ? V[k - nA - 1] : U[k]; return -dot(g, cr(q, u)) / 6 })
    for (let k = nA + 1; k < nC; k++) { const t = (k - nA) / (nC - nA), an = tw * sm(t) - Math.max(-.4, Math.min(.4, K[k] * 11)) * Math.min(1, 4 * t, 4 * (1 - t)), c = Math.cos(an), s = Math.sin(an), q = V[k - nA - 1], x = cr(F[k], q); U[k] = [q[0] * c + x[0] * s, q[1] * c + x[1] * s, q[2] * c + x[2] * s] }
    // remuestreo por longitud de arco
    const cum = [0]; for (let k = 1; k < Q; k++) cum.push(cum[k - 1] + Math.hypot(...sub(X[k], X[k - 1]))); const L = this.length = cum[Q - 1], n = this.n = Math.round(L) + 1; this.ds = L / (n - 1); this.la = cum[nA]; this.lc = L - cum[nC]
    const f3 = () => new Float32Array(n * 3), f1 = () => new Float32Array(n), u8 = () => new Uint8Array(n); this.P = f3(); this.F = f3(); this.R = f3(); this.U = f3(); this.W = f1().fill(w); this.SL = f1(); this.SR = f1(); this.K = f1(); this.line = f1(); this.grav = f1().fill(1); this.EL = u8(); this.ER = u8(); this.solid = u8().fill(1); this.surf = u8().fill(SURF_METAL); this.M = f1()
    let j = 0; for (let k = 0; k < n; k++) {
      const s = k * this.ds; while (j < Q - 2 && cum[j + 1] <= s) j++; const t = Math.min(1, (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])), mix = (A: number[][]) => A[j].map((c, q) => c + (A[j + 1][q] - c) * t), f = n3(mix(F)); let u = mix(U); const r = n3(cr(f, u)); u = cr(r, f)
      this.P.set(mix(X), k * 3); this.F.set(f, k * 3); this.R.set(r, k * 3); this.U.set(u, k * 3); this.K[k] = K[j] + (K[j + 1] - K[j]) * t; this.M[k] = S[j] + (S[j + 1] - S[j]) * t
      // bordes: hacia la pista queda abierto mientras dura la junta, y el hueco en cuña se rellena de calzada
      const zA = s <= this.la, zC = s >= L - this.lc, u0 = zA ? s / this.la : zC ? (L - s) / this.lc : 1, sd = s < L / 2 ? a.l0 : a.l1, cu = Math.max(0, sm(u0) * (w + AIRE) - w), ex = zA || zC ? cu : AIRE * (1 - sm((s < L / 2 ? s - this.la : L - this.lc - s) / 16)), g = s / L
      ;(sd > 0 ? this.SL : this.SR)[k] = ex; const lib = a.abierto && g > a.abierto[0] && g < a.abierto[1] ? EDGE_OPEN : EDGE_WALL; this.EL[k] = sd > 0 && (zA || zC) ? EDGE_OPEN : lib; this.ER[k] = sd < 0 && (zA || zC) ? EDGE_OPEN : lib
    }
    { const s = a.s0 + J * .3 - 32, i = tr.idx(s); this.lanza = { s: tr.wrap(s), lat: a.l0 * ((a.l0 < 0 ? tr.limL(i) : tr.limR(i)) - 4.4), len: 12, hw: 3.2 } }
    for (const g of a.turbo ?? []) this.boosts.push({ s: g * L, lat: 0, len: 9, hw: 2.6 })
    for (const g of a.rampa ?? []) this.ramps.push({ s0: g * L, len: 9, h: 1.8, lat: 0, hw: w / 2 - .4 })
  }
  override wrap(s: number) { return s < 0 ? 0 : s > this.length ? this.length : s }
  override delta(a: number, b: number) { return b - a }
  /** s de la pista (sin envolver) que corresponde a una s del atajo */
  principal(s: number) { const u = this.wrap(s) / this.ds, i = Math.min(this.n - 2, Math.floor(u)); return this.M[i] + (this.M[i + 1] - this.M[i]) * (u - i) }
  /** s del atajo que corresponde a una s de la pista */
  inversa(ms: number) { const v = this.a.s0 + this.tr.delta(this.a.s0, ms); let a = 0, b = this.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.M[m] < v) a = m; else b = m } return a * this.ds }
  /** 0 en la junta de entrada, 1 en la de salida, -1 en medio */
  junta(s: number) { return s < this.la ? 0 : s > this.length - this.lc ? 1 : -1 }
  lado(j: number) { return j ? this.a.l1 : this.a.l0 }
  /** s aproximada del atajo para una s de la pista dentro de la junta j; -1 si ahí todavía no cabe un kart al otro lado del muro */
  desde(ms: number, j: number) { const J = this.a.junta ?? 78, d = j ? this.tr.delta(ms, this.a.s1) : this.tr.delta(this.a.s0, ms); if (d < J * .3 || d > J * .82) return -1; return j ? this.length - d * this.lc / J : d * this.la / J }
}
