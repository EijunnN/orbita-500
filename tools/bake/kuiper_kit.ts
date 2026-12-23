// Piezas de Neón Kuiper: fachadas con ventanas de mapeado interior, neones, pantallas, torres art déco, azoteas y puestos.
import { G, mt, hex, mixc, T, RX, RY, RZ, S, mul, xf, basis, nrm, sub, add, cross, len, I4, type V3, type M4, type Mesh, type Mt } from '../geo/builder'
import * as K from '../geo/kit'
import { P, PANEL, METAL, CONC, GLOW } from '../geo/kit'
import { rng, lerp, cl, pn } from '../geo/sdf'
import type { Part } from '../geo/pack'
import { DET } from '../../client/render/textures'

export const N = { mag: '#FF2E93', cya: '#1FD8FF', amb: '#FF9A2E', vio: '#8A4DFF', cre: '#FFE3B8' }
export const Q = { ink: '#17163A', noche: '#2A2A66', ciru: '#4A2C78', petr: '#1E5470', rosa: '#8E3A78', lila: '#9C8CD8', crema: '#E9D9F2', oro: '#E8B25A', cobre: '#D98264', verde: '#2F8F6A' }
export const ORO = () => mt(Q.oro, 0.28, 0.85, 0, DET.PANEL), CROMO = () => mt('#B9B6DC', 0.22, 0.9, 0, DET.PANEL)

// ---------- luces para hornear ----------
export interface Luz { p: V3; c: V3; e: number }
export const luces: Luz[] = []
export const s2l = (v: number) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
const lin = (c: string | V3): V3 => { const h = typeof c === 'string' ? hex(c) : c; return [s2l(h[0]), s2l(h[1]), s2l(h[2])] }
export const luz = (p: V3, c: string | V3, e: number) => luces.push({ p, c: lin(c), e })

// ---------- plantas ----------
export interface Pt { x: number; z: number; nx: number; nz: number; u: number }
const cierra = (p: Omit<Pt, 'u'>[]): Pt[] => { let u = 0; const o: Pt[] = []; for (let i = 0; i <= p.length; i++) { const q = p[i % p.length]; if (i) { const a = p[i - 1]; u += Math.hypot(q.x - a.x, q.z - a.z) } o.push({ ...q, u }) } return o }
export const rr = (w: number, d: number, r: number, n = 5): Pt[] => { r = Math.min(r, w * .499, d * .499); const o: Omit<Pt, 'u'>[] = []; for (const [i, sx, sz] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]] as number[][]) for (let k = 0; k <= n; k++) { const a = (i + k / n) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); o.push({ x: sx * (w / 2 - r) + c * r, z: sz * (d / 2 - r) + s * r, nx: c, nz: s }) } return cierra(o) }
export const flor = (R: number, k: number, a: number, n = 40): Pt[] => { const o: Omit<Pt, 'u'>[] = [], f = (t: number) => R * (1 + a * Math.cos(t * k)); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, r = f(t), dr = -R * a * k * Math.sin(t * k), c = Math.cos(t), s = Math.sin(t); let nx = r * c + dr * s, nz = r * s - dr * c; const l = Math.hypot(nx, nz); o.push({ x: c * r, z: s * r, nx: nx / l, nz: nz / l }) } return cierra(o) }
export const circ = (R: number, n = 28) => flor(R, 1, 0, n)
const esc = (p: Pt[], s: number, out = 0): Pt[] => p.map(q => ({ x: q.x * s + q.nx * out, z: q.z * s + q.nz * out, nx: q.nx, nz: q.nz, u: q.u * s }))

// ---------- mallas con atributo propio ----------
export class Malla { pos: number[] = []; nor: number[] = []; col: number[] = []; mat: number[] = []; ex: number[] = []; idx: number[] = []; constructor(public nm: string, public sz: number, public mt: string) { }
  get n() { return this.pos.length / 3 }
  v(p: V3, n: V3, c: V3, a: number, e: number[], m = 0) { this.pos.push(...p); this.nor.push(...n); this.col.push(c[0] * 255, c[1] * 255, c[2] * 255, cl(a) * 255); this.mat.push(0, 0, 0, m); this.ex.push(...e); return this.n - 1 }
  mesh(): Mesh { return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), col: new Uint8Array(this.col.map(Math.round)), mat: new Uint8Array(this.mat), idx: new Uint32Array(this.idx) } }
  part(name: string): Part { return { name, mat: this.mt, mesh: this.mesh(), extra: { name: this.nm, size: this.sz, data: new Float32Array(this.ex) } } }
}
const dir = (m: M4, n: V3): V3 => nrm([m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[4] * n[0] + m[5] * n[1] + m[6] * n[2], m[8] * n[0] + m[9] * n[1] + m[10] * n[2]])
/** estilos de fachada: ancho de módulo, alto de planta (los mismos que en el shader) */
export const STY = [[2.6, 3.4], [3.2, 3.4], [3.2, 3.8], [2.2, 3.4], [3, 3], [4.2, 4.6]]

/** cubo de trabajo: todo lo que comparte celda y nivel de detalle */
export class Cubo {
  g = new G()                                             // sólido con sombra
  c = new G()                                             // molduras de edificios (sin sombra)
  f = new Malla('aF', 3, 'fachada'); n = new Malla('aN', 3, 'neon'); a = new Malla('aAd', 4, 'pantalla')
  M: M4 = I4; private st: M4[] = []; L = 0; near = true
  at(m: M4, fn: () => void) { this.st.push(this.M); this.M = mul(this.M, m); this.g.push(m); this.c.push(m); fn(); this.g.pop(); this.c.pop(); this.M = this.st.pop()!; return this }
  /** muro de ventanas por niveles [y, escala, giro] */
  muro(p: Pt[], lv: [number, number, number?][], sty: number, seed: number, col: string | V3, tone = 0, ao: [number, number] = [1, 1]) {
    const c = typeof col === 'string' ? hex(col) : col, per = p[p.length - 1].u, nb = Math.max(3, Math.round(per / STY[sty][0])), z = sty + 0.01 + (seed * 0.618034 % 1) * 0.97, o = this.f.n, y0 = lv[0][0]
    lv.forEach(([y, s, r = 0], j) => { const cr = Math.cos(r), sr = Math.sin(r); for (const q of p) this.f.v(xf(this.M, [(q.x * cr - q.z * sr) * s, y, (q.x * sr + q.z * cr) * s]), dir(this.M, [q.nx * cr - q.nz * sr, 0, q.nx * sr + q.nz * cr]), c, lerp(ao[0], ao[1], j / (lv.length - 1)), [q.u / per * nb, (y - y0) / STY[sty][1], z], tone) })
    const m = p.length; for (let j = 0; j < lv.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = o + j * m + i, b = a + 1, d = a + m, e = d + 1; this.f.idx.push(a, d, e, a, e, b) } return this
  }
  /** moldura que recorre la planta; perfil [saliente, y] de abajo arriba */
  aro(p: Pt[], s: number, y: number, pr: [number, number][], m: Mt, g = this.c) { g.set(m); const cr = g.crease; g.crease = 0.8; for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < pr.length - 1; j++) { const q = (k: number, t: number): V3 => [p[k].x * s + p[k].nx * pr[t][0], y + pr[t][1], p[k].z * s + p[k].nz * pr[t][0]]; g.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)) } g.crease = cr; return this }
  tapa(p: Pt[], s: number, y: number, m: Mt, out = 0, g = this.c) { g.set(m); for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; g.tri([0, y, 0], [b.x * s + b.nx * out, y, b.z * s + b.nz * out], [a.x * s + a.nx * out, y, a.z * s + a.nz * out]) } return this }
  cornisa(p: Pt[], s: number, y: number, m: Mt, o = 0.55, h = 0.7) { return this.L ? this.aro(p, s, y, [[0, 0], [o, h * .4], [o, h], [-1, h]], m) : this.aro(p, s, y, [[0, 0], [o * .6, h * .22], [o, h * .5], [o, h * .92], [o - .08, h], [-1.2, h]], m) }
  pilastras(p: Pt[], s0: number, s1: number, y0: number, y1: number, k: number, sty: number, m: Mt, w = 0.5, o = 0.42) {
    if (this.L) return this; const g = this.c, per = p[p.length - 1].u, nb = Math.max(3, Math.round(per / STY[sty][0])); g.set(m)
    for (let b = 0; b < nb; b += k) { const u = b / nb * per; let i = 0; while (i < p.length - 2 && p[i + 1].u < u) i++; const a = p[i], q = p[i + 1], t = (u - a.u) / Math.max(1e-6, q.u - a.u), x = lerp(a.x, q.x, t), z = lerp(a.z, q.z, t), n = nrm([lerp(a.nx, q.nx, t), 0, lerp(a.nz, q.nz, t)]), tx = -n[2] * w / 2, tz = n[0] * w / 2
      const v = (y: number, s: number, e: number, oo: number): V3 => [x * s + n[0] * oo + tx * e, y, z * s + n[2] * oo + tz * e]
      g.quad(v(y0, s0, -1, 0), v(y1, s1, -1, 0), v(y1, s1, -.7, o), v(y0, s0, -.7, o)); g.quad(v(y0, s0, -.7, o), v(y1, s1, -.7, o), v(y1, s1, .7, o), v(y0, s0, .7, o)); g.quad(v(y0, s0, .7, o), v(y1, s1, .7, o), v(y1, s1, 1, 0), v(y0, s0, 1, 0)); g.quad(v(y1, s1, -1, 0), v(y1 + .5, s1, -1, -.3), v(y1 + .5, s1, 1, -.3), v(y1, s1, 1, 0)); g.tri(v(y1, s1, -1, 0), v(y1 + .5, s1, 0, -.3), v(y1, s1, -.7, o)); g.quad(v(y1, s1, -.7, o), v(y1 + .5, s1, -.7, -.3), v(y1 + .5, s1, .7, -.3), v(y1, s1, .7, o)) } return this }
  /** tubo de neón; modo 0 fijo, 1 luz que corre, 2 zumbido, 3 bombillas, 4 baliza */
  neon(pts: V3[], r: number, col: string, mode = 0, o: { closed?: boolean; seg?: number; e?: number; luz?: number } = {}) {
    const cs = o.closed ?? false, sg = o.seg ?? (this.L ? 3 : 5), n = pts.length, c = hex(col), W = pts.map(p => xf(this.M, p)), b0 = this.n.n, sd = (n * .37 + W[0][0] * .13 + W[0][2] * .071) % 1; let u = 0, up: V3 = [0, 1, 0], ac = 99
    for (let i = 0; i < n + (cs ? 1 : 0); i++) {
      const k = i % n, a = W[cs ? (k + n - 1) % n : Math.max(0, k - 1)], b = W[cs ? (k + 1) % n : Math.min(n - 1, k + 1)], f = nrm(sub(b, a)); if (Math.abs(f[0] * up[0] + f[1] * up[1] + f[2] * up[2]) > .97) up = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0]
      const x = nrm(cross(up, f)), y = cross(f, x); if (i) { const d = len(sub(W[k], W[(i - 1) % n])); u += d; ac += d }
      for (let j = 0; j <= sg; j++) { const t = j / sg * Math.PI * 2, q: V3 = [x[0] * Math.cos(t) + y[0] * Math.sin(t), x[1] * Math.cos(t) + y[1] * Math.sin(t), x[2] * Math.cos(t) + y[2] * Math.sin(t)]; this.n.v(add(W[k], q, r), q, c, o.e ?? 1, [u, mode, sd]) }
      if (this.near && o.luz !== 0 && ac > 3.2 && i < n) { ac = 0; luz(W[k], col, (o.luz ?? 1) * r * 22) }
    }
    const m = sg + 1; for (let i = 0; i < n - 1 + (cs ? 1 : 0); i++) for (let j = 0; j < sg; j++) { const a = b0 + i * m + j, b = a + m; this.n.idx.push(a, a + 1, b + 1, a, b + 1, b) } return this
  }
  neonAro(p: Pt[], s: number, y: number, out: number, col: string, mode = 0, r = 0.13) { return this.neon(p.slice(0, -1).map(q => [q.x * s + q.nx * out, y, q.z * s + q.nz * out] as V3), r, col, mode, { closed: true }) }
  /** pantalla LED en el plano XY local, mirando a +Z */
  pantalla(w: number, h: number, id: number, z = 0, marco: Mt | null = P(Q.ink, .4), e = 1) {
    const n = dir(this.M, [0, 0, 1]), b = this.a.n; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.a.v(xf(this.M, [(u - .5) * w, v * h, z]), n, [1, 1, 1], e, [u, v, id, w / h]); this.a.idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
    if (marco) { const g = this.c; g.set(marco); g.at(T(0, -.35, z - .45), () => g.box(w + .7, h + .7, .7, .14)) }
    if (this.near) { const m = xf(this.M, [0, h / 2, z + 1.5]); luz(m, id % 3 === 0 ? N.mag : id % 3 === 1 ? N.cya : N.amb, Math.sqrt(w * h) * .8) } return this }
}

// ---------- azoteas ----------
export const arbol = (g: G, seed: number, h: number, pal: [string, string, string] = ['#0F5A55', '#1F9B74', '#8FE0A0']) => { const R = rng(seed * 77 + 5); g.set(mt('#6B4560', .8, 0, 0, DET.BARK)); g.cyl(h * .055, h * .035, h * .62, 6, 0); const cr = g.crease; g.crease = .35; for (let i = 0; i < 4; i++) { const a = i * 2.4 + R(), r = i ? h * .17 : 0, q = h * (i ? .24 : .32) * (.85 + R() * .3); g.set(mt(mixc(hex(pal[0]), hex(pal[i === 0 ? 2 : 1]), .55 + R() * .45), .7, 0, 0, DET.LEAF)); g.at(T(Math.cos(a) * r, h * (i ? .6 : .8) + R() * h * .08, Math.sin(a) * r), () => g.sphere(q, q * .84, q, 7, 5)) } g.crease = cr }
export const antena = (b: Cubo, h: number, col = N.mag) => { const g = b.c; g.set(METAL('#C9C3E6')); g.cyl(.35, .06, h, 6, 0); if (!b.L) for (let i = 1; i < 4; i++) g.at(T(0, h * i * .2, 0), () => g.torus(.5 - i * .08, .06, 10, 4)); g.set(GLOW(col, 1)); g.at(T(0, h, 0), () => g.sphere(.38, .38, .38, 6, 4)) }
const plantas = (g: G, w: number, d: number, R: () => number) => { const n = Math.round(w * d * .7); for (let i = 0; i < n; i++) { const c = R(); g.set(mt(c < .55 ? '#1F9B74' : c < .75 ? '#49C98A' : c < .88 ? '#FF7DB8' : '#FFC46B', .7, 0, 0, DET.LEAF)); const r = .28 + R() * .34; g.at(T((R() - .5) * w, 0, (R() - .5) * d), () => g.sphere(r, r * .9, r, 5, 3)) } }
/** remate de azotea: jardín, piscina, helipuerto o maquinaria */
export function azotea(b: Cubo, w: number, d: number, kind: number, seed: number) {
  const g = b.c, R = rng(seed * 131 + 9), L = b.L
  if (kind === 0) { // jardín
    g.set(mt('#2C8A62', .85, 0, 0, DET.GRASS)); g.box(w * .86, .35, d * .86, .1); g.set(CONC('#CDBEDD')); g.at(T(0, .32, 0), () => g.box(w * .16, .1, d * .86, .02)); g.at(T(0, .33, 0), () => g.box(w * .86, .1, d * .16, .02))
    for (let i = 0; i < (L ? 3 : 7); i++) { const sx = i % 2 ? 1 : -1, sz = i % 4 < 2 ? 1 : -1; g.at(T(sx * w * (.14 + R() * .24), .35, sz * d * (.14 + R() * .24)), () => arbol(g, seed + i, 3 + R() * 2.6, i % 3 === 1 ? ['#7A2A68', '#D0468C', '#FFB0D0'] : undefined)) }
    if (!L) { for (const s of [-1, 1]) g.at(T(s * w * .4, .35, 0), () => plantas(g, w * .07, d * .7, R)); g.set(GLOW('#FFD08A', .75)); for (let i = 0; i < 8; i++) g.at(T((i % 2 ? 1 : -1) * w * .1, .35, d * (i / 8 - .44)), () => g.cyl(.12, .12, .6, 5, 0)) }
  } else if (kind === 1) { // piscina
    const pw = w * .5, pd = d * .56; g.set(CONC('#E2D3EA')); g.box(w * .84, .5, d * .84, .12); g.set(ORO()); g.at(T(0, .5, 0), () => g.box(pw + .8, .14, pd + .8, .05)); g.set(GLOW('#35D6F0', .62)); g.at(T(0, .56, 0), () => g.box(pw, .12, pd, .02))
    if (!L) { for (let i = 0; i < 6; i++) { g.set(P(i % 2 ? '#FF5FA8' : Q.crema)); g.at(mul(T(-w * .33, .5, (i / 5 - .5) * d * .6), RY(.2)), () => { g.box(1.9, .3, .7, .06); g.at(mul(T(-.9, .25, 0), RZ(-.7)), () => g.box(.9, .12, .7, .04)) }) } for (let i = 0; i < 3; i++) g.at(T(w * .33, .5, (i - 1) * d * .26), () => { g.set(METAL()); g.cyl(.06, .06, 2.4, 5, 0); g.set(P(i % 2 ? Q.oro : '#FF5FA8')); g.at(T(0, 2.1, 0), () => g.lathe([[1.5, 0], [1, .45], [0, .75]], 8)) }) }
  } else if (kind === 2) { // helipuerto
    g.set(PANEL('#3A3A78')); g.cyl(Math.min(w, d) * .4, Math.min(w, d) * .43, .9, L ? 12 : 24, .1); g.set(P(N.amb, .4, .35)); g.at(T(0, .92, 0), () => g.torus(Math.min(w, d) * .3, .22, L ? 12 : 28, 4)); g.set(P(Q.crema, .4, .3)); for (const x of [-1, 1]) g.at(T(x * 1.3, .9, 0), () => g.box(.6, .1, 4.4, .02)); g.at(T(0, .9, 0), () => g.box(2.2, .1, .6, .02))
    if (!L) { g.set(GLOW(N.cya, 1)); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = Math.min(w, d) * .4; g.at(T(Math.cos(a) * r, .9, Math.sin(a) * r), () => g.sphere(.2, .2, .2, 5, 3)) } }
  } else { // depósitos y maquinaria
    g.set(PANEL('#5C4E92')); g.at(T(-w * .2, 0, d * .15), () => g.box(w * .34, 2.4, d * .36, .15)); g.set(PANEL('#80609E')); g.at(T(w * .22, 0, -d * .18), () => g.box(w * .28, 1.7, d * .3, .12)); g.set(mt(Q.cobre, .4, .6, 0, DET.PANEL)); g.at(T(w * .2, 0, d * .24), () => { for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.at(T(x, 0, z), () => g.cyl(.12, .12, 2, 4, 0)); g.at(T(0, 2, 0), () => g.lathe([[0, 0], [1.9, 0], [2, .3], [2, 2.8], [1.7, 3.3], [0, 4.2]], L ? 7 : 14)) })
    if (!L) { g.set(METAL('#A9A4D0')); for (let i = 0; i < 3; i++) g.at(T(-w * .2 + (i - 1) * 1.8, 2.4, d * .15), () => g.cyl(.65, .65, .4, 10, .08)) }
  }
}

// ---------- torres ----------
export interface TorreO { tipo: number; w: number; d: number; y0: number; y1: number; seed: number }
const MU = [Q.ciru, Q.noche, Q.petr, '#6A3472', '#33347E', '#3E2A6E', '#27466F'], RE = [Q.crema, Q.oro, Q.lila, Q.cobre, Q.crema]
export function torre(b: Cubo, o: TorreO) {
  const { w, d, y0, y1, seed } = o, R = rng(seed * 991 + 17), L = b.L, H = y1 - y0, col = MU[Math.floor(R() * MU.length)], rem = RE[Math.floor(R() * RE.length)], mr = rem === Q.oro || rem === Q.cobre ? mt(rem, .3, .8, 0, DET.PANEL) : P(rem, .45), nc = [N.mag, N.cya, N.amb, N.vio][Math.floor(R() * 4)], tone = [0, 0, 1, 2, 3][Math.floor(R() * 5)], ns = L ? 2 : 5, m = Math.min(w, d)
  const fl = (y: number, st: number) => Math.round(y / STY[st][1]) * STY[st][1]
  const g = b.c, vis = Math.max(y0, y1 - 150) // por debajo no se detalla
  if (o.tipo === 0) { // escalonada déco con aletas
    const p = rr(w, d, m * .16, ns), st = R() < .6 ? 0 : 2, sc = [1, .82, .62, .42], hs = [.55, .2, .15, .1]; let y = y0
    sc.forEach((s, i) => { const h = Math.max(STY[st][1] * 2, fl(H * hs[i], st)); b.muro(p, [[y, s], [y + h, s]], st, seed + i * .1, col, tone, [i ? .75 : 1, 1]); b.pilastras(p, s, s, Math.max(y, vis), y + h, 2, st, mr, .55 * s, .5); y += h; b.cornisa(p, s, y, mr, .7); b.tapa(p, s, y + .7, PANEL(col), -1); if (i < 3) b.neonAro(p, s, y + .35, .78, nc, 0, .11) })
    const s = .42; for (let i = 0; i < 4; i++) { const q = s * (1 - i * .23); b.aro(p, q, y + .7 + i * 2.2, [[0, 0], [0, 1.7], [-.25, 2.2], [-1.5, 2.2]], i % 2 ? PANEL(col) : mr) } g.at(T(0, y + 9, 0), () => { g.set(ORO()); g.lathe([[m * .05, 0], [m * .035, 3], [.5, 3.4], [.3, 9], [.05, 16]], L ? 5 : 9); g.set(GLOW(nc, 1)); g.at(T(0, 16, 0), () => g.sphere(.5, .5, .5, 7, 5)) })
  } else if (o.tipo === 1) { // cilindro de cintas con cúpula y halo
    const r = m / 2, p = circ(r, L ? 14 : 30), st = 1, h = fl(H * .86, st), k = L ? 1 : Math.max(2, Math.round(h / 17)); const lv: [number, number][] = []; for (let i = 0; i <= k; i++) lv.push([y0 + h * i / k, 1]); b.muro(p, lv, st, seed, col, tone)
    for (let y = y0 + h; y > vis; y -= STY[1][1] * (L ? 10 : 5)) b.aro(p, 1, y - .3, L ? [[0, 0], [.5, .1], [.5, .5], [0, .6]] : [[0, -.1], [.45, .05], [.6, .3], [.45, .55], [0, .7]], mr)
    const y = y0 + h; b.cornisa(p, 1, y, mr, 1.1, 1.1); b.neonAro(p, 1, y + 1.3, .9, nc, 1, .16); g.at(T(0, y + 1.1, 0), () => { g.set(PANEL(col)); g.lathe([[r * .86, 0], [r * .86, 1.6]], L ? 12 : 26); g.set(mt(rem === Q.crema ? Q.lila : rem, .25, .7, 0, DET.PANEL)); const pr: [number, number][] = []; for (let i = 0; i <= (L ? 4 : 9); i++) { const t = i / (L ? 4 : 9) * Math.PI / 2; pr.push([Math.cos(t) * r * .84, 1.6 + Math.sin(t) * r * .7]) } g.lathe(pr, L ? 12 : 26); if (!L) { g.set(GLOW('#FFD9A0', .7)); for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; g.at(mul(T(Math.cos(a) * r * .74, 1.6 + r * .34, Math.sin(a) * r * .74), mul(RY(-a), RZ(.5))), () => g.sphere(.25, .9, .5, 6, 4)) } } })
    b.at(T(0, y + 1.6 + r * .7, 0), () => { antena(b, r * 1.1, nc); if (!L) b.neon(Array.from({ length: 26 }, (_, i) => { const a = i / 26 * 6.283; return [Math.cos(a) * r * .55, 2.5, Math.sin(a) * r * .55] as V3 }), .14, nc, 0, { closed: true }) })
  } else if (o.tipo === 2) { // corona de arcos solares
    const p = rr(w, w, w * .1, ns), st = 0, h = fl(H * .66, st); b.muro(p, [[y0, 1], [y0 + h, 1]], st, seed, col, tone); b.pilastras(p, 1, 1, vis, y0 + h, 2, st, mr, .6, .55); let y = y0 + h; b.cornisa(p, 1, y, mr, .9, 1); y += 1
    const n = 5; let s = .9; for (let i = 0; i < n; i++) { const hh = w * (.24 - i * .015), a = w * s / 2 * .92; b.aro(p, s, y, [[0, 0], [-w * .012, hh]], i % 2 ? CROMO() : mt(Q.lila, .3, .8, 0, DET.PANEL)); b.tapa(p, s, y + hh, CROMO(), -w * .012)
      for (let k = 0; k < 4; k++) b.at(RY(k * Math.PI / 2), () => { const z = w * s / 2 + .12, pt = (t: number, q: number): V3 => [Math.cos(t) * a * q, y - hh * .1 + Math.sin(t) * hh * 1.55 * q, z - (1 - q) * .0]; g.set(CROMO()); const sg = L ? 5 : 10; for (let j = 0; j < sg; j++) { const t0 = Math.PI * j / sg, t1 = Math.PI * (j + 1) / sg; g.quad(pt(t1, 1), pt(t0, 1), pt(t0, .55), pt(t1, .55)); g.quad([pt(t0, 1)[0], pt(t0, 1)[1], z], [pt(t1, 1)[0], pt(t1, 1)[1], z], [pt(t1, 1)[0], pt(t1, 1)[1], z - 2.5], [pt(t0, 1)[0], pt(t0, 1)[1], z - 2.5]) }
        b.neon(Array.from({ length: sg + 1 }, (_, j) => { const q = pt(Math.PI * j / sg, 1.02); return [q[0], q[1], z + .1] as V3 }), .13, nc, 0, { luz: i === 0 ? 1 : 0 }); if (!L) { g.set(GLOW('#FFE0A8', .8)); for (let j = 1; j < 6; j++) { const t = Math.PI * j / 6, q0 = pt(t - .09, .62), q1 = pt(t + .09, .62), q2 = pt(t, .94); g.tri([q1[0], q1[1], z + .06], [q0[0], q0[1], z + .06], [q2[0], q2[1], z + .06]) } } })
      y += hh; s *= .78 }
    g.at(T(0, y, 0), () => { g.set(CROMO()); g.lathe([[w * s * .5, 0], [w * .05, w * .3], [.25, w * .75], [.05, w * 1.15]], L ? 5 : 8); g.set(GLOW('#FF5A7A', 1)); g.at(T(0, w * 1.15, 0), () => g.sphere(.4, .4, .4, 6, 4)) })
  } else if (o.tipo === 3) { // bloque de apartamentos con balcones y azotea
    const p = rr(w, d, m * .3, ns), st = R() < .5 ? 2 : 3, h = fl(H, st); b.muro(p, [[y0, 1], [y0 + h, 1]], st, seed, col, tone); const y = y0 + h
    for (let k = 1, yy = y - STY[st][1]; yy > vis; yy -= STY[st][1] * (L ? 6 : 2), k++) b.aro(p, 1, yy - .16, L ? [[0, 0], [.9, 0], [.9, .5], [0, .5]] : [[0, 0], [1.05, .02], [1.1, .16], [1.1, .95], [1, .95], [1, .32], [0, .32]], k % 4 === 0 ? mr : PANEL(mixc(hex(col), hex(Q.crema), .25)))
    b.aro(p, 1, y, [[0, 0], [.35, .1], [.35, 1.3], [-.1, 1.3], [-.1, 0]], mr); b.tapa(p, 1, y, CONC('#B9A6CC')); b.neonAro(p, 1, y + 1.05, .45, nc, 0, .1); b.at(T(0, y, 0), () => { azotea(b, w * .92, d * .92, Math.floor(R() * 3), seed); if (R() < .5) b.at(T(w * .3, 0, -d * .28), () => antena(b, 9, N.mag)) })
  } else if (o.tipo === 4) { // torsión lobulada
    const p = flor(m / 2, 4, .1, L ? 16 : 32), st = 3, h = fl(H * .95, st), k = L ? 5 : 12, tw = (R() < .5 ? 1 : -1) * 1.5, lv: [number, number, number][] = [], y = y0 + h; for (let i = 0; i <= k; i++) { const t = i / k; lv.push([y0 + h * t, 1 - .38 * t * t, tw * t]) } b.muro(p, lv, st, seed, col, tone)
    for (let i = L ? 2 : 3; i <= k; i++) { const t = i / k, yy = y0 + h * t; if (yy < vis) continue; b.at(RY(-tw * t), () => b.aro(p, 1 - .38 * t * t, yy - .35, L ? [[0, 0], [.5, .1], [.5, .6], [0, .7]] : [[0, 0], [.55, .12], [.55, .58], [0, .7]], mr)) }
    // costillas de neón que suben en hélice
    for (let q = 0; q < 2; q++) b.neon(Array.from({ length: L ? 8 : 22 }, (_, i) => { const t = 1 - i / (L ? 7 : 21) * Math.min(1, 95 / H), s = 1 - .38 * t * t, a = q * Math.PI + tw * t; return [Math.cos(a) * (m * .55 * s + .3), y0 + h * t, Math.sin(a) * (m * .55 * s + .3)] as V3 }), .17, nc, 1)
    b.at(mul(T(0, y, 0), RY(-tw)), () => { b.tapa(p, .62, .4, PANEL(col)); b.cornisa(p, .62, 0, mr, .8, .9); azotea(b, m * .4, m * .4, 2, seed) })
  } else if (o.tipo === 5) { // platillo mirador
    const r = m * .17, y = y1 - m * .3; g.set(P(Q.crema, .4)); g.at(T(0, y0, 0), () => g.lathe([[r * 1.7, 0], [r * 1.25, H * .35], [r, H * .7], [r * 1.5, H - m * .3 - 2], [m * .3, H - m * .3 + 1]], L ? 8 : 18)); for (let i = 0; i < 3; i++) { const a = i * 2.094; b.neon([[Math.cos(a) * r * 1.35, Math.max(y0, y - 90), Math.sin(a) * r * 1.35], [Math.cos(a) * r * 1.12, y - 30, Math.sin(a) * r * 1.12], [Math.cos(a) * (r * 1.55), y - 2.5, Math.sin(a) * (r * 1.55)]], .14, nc, 1) }
    const n = L ? 16 : 36; g.at(T(0, y, 0), () => { g.set(mt(rem, .3, .5, 0, DET.PANEL)); g.lathe([[m * .22, 0], [m * .56, 2.4], [m * .6, 3], [m * .56, 3.4]], n); g.at(T(0, 7, 0), () => g.lathe([[m * .54, 0], [m * .6, .3], [m * .56, .9], [m * .3, 2.6], [m * .2, 3.2]], n)); g.at(T(0, 10, 0), () => { g.set(PANEL(col)); g.lathe([[m * .2, 0], [m * .19, 2.6], [m * .08, 3.6], [0, 3.8]], L ? 8 : 18) }) })
    b.at(T(0, y + 3.4, 0), () => b.muro(circ(m * .55, n), [[0, 1], [3.6, .98]], 3, seed, Q.ink, 0)); b.neonAro(circ(m * .6, n), 1, y + 3, .08, nc, 1, .18); b.neonAro(circ(m * .6, n), 1, y + 7.4, .08, N.amb, 3, .13); b.at(T(0, y + 13.5, 0), () => antena(b, m * .7, N.mag))
  } else { // cápsulas: hotel de ojos de buey
    const p = rr(w, d, m * .48, L ? 3 : 7), st = 4, h = fl(H * .92, st); b.muro(p, [[y0, 1], [y0 + h, 1]], st, seed, col, 3); const y = y0 + h; for (let yy = y; yy > vis; yy -= 15) b.cornisa(p, 1, yy - .4, mr, .8, 1); b.tapa(p, 1, y + .6, PANEL(col), -.8); for (const s of [.8, .55, .3]) { const q = y + .6 + (.8 - s) * 11; b.aro(p, s, q, [[0, 0], [0, 2], [-.5, 2.7], [-2, 2.75]], s === .55 ? mr : PANEL(col)); b.neonAro(p, s, q + 2.1, .1, s === .55 ? N.amb : nc, 0, .12) } b.at(T(0, y + 8.6, 0), () => antena(b, 12, nc))
  }
  return { nc, y: y1 }
}

// ---------- rótulos ----------
/** letrero vertical en bandera con letras 3D; origen en el centro inferior, fondo hacia -X (pared) */
export function bandera(b: Cubo, txt: string, size: number, col: string, col2: string) {
  const g = b.c, n = txt.length, h = n * size * 1.16 + size * .7, w = size * 1.55; g.set(P(Q.ink, .35)); g.box(w, h, .8, .3); g.set(ORO()); for (const y of [size * .4, h - size * .4]) g.at(T(-w / 2 - .7, y, 0), () => g.box(1.6, .22, .3, .04))
  for (const s of [1, -1]) b.at(RY(s > 0 ? 0 : Math.PI), () => { for (let i = 0; i < n; i++) if (txt[i] !== ' ') g.at(T(0, h - size * .35 - (i + 1) * size * 1.16 + size * .2, .5), () => { g.set(mt(col, .4, 0, .8, DET.FLAT)); K.text(g, txt[i], size, .22, { bev: b.L ? 0 : .03 }) }); const q = w / 2 - .2; b.neon([[-q, .25, .46], [q, .25, .46], [q, h - .25, .46], [-q, h - .25, .46]], .1, col2, 3, { closed: true, luz: s > 0 ? 1.4 : 0 }) })
  g.set(GLOW(col2, .9)); g.at(T(0, h, 0), () => g.lathe([[w * .3, 0], [w * .18, .4], [.12, 1.2], [.02, 2.2]], 8)) }
export function rotulo(b: Cubo, txt: string, size: number, col: string, o: { w?: number; caja?: string; neon?: string } = {}) { const g = b.g; g.set(mt(col, .4, 0, .82, DET.FLAT)); let W = 0; g.at(T(0, 0, .25), () => { W = K.text(g, txt, size, .3, { bev: .03, width: o.w }) }); if (o.caja) { g.set(P(o.caja, .4)); g.at(T(0, -size * .28, -.12), () => g.box(W + size * .8, size * 1.4, .4, .14)) } if (o.neon) { const x = W / 2 + size * .32, y0 = -size * .2, y1 = size * 1.02; b.neon([[-x, y0, .14], [x, y0, .14], [x, y1, .14], [-x, y1, .14]], .07, o.neon, 0, { closed: true }) } if (b.near) luz(xf(b.M, [0, size * .4, 1.6]), col, size * 1.4); return W }

// ---------- mercado ----------
export const farol = (g: G, c: string, r = .34) => { g.set(mt(c, .5, 0, .72, DET.FLAT)); g.at(T(0, -r * 1.15, 0), () => g.lathe([[r * .45, -r * 1.05], [r * .9, -r * .55], [r, 0], [r * .9, r * .55], [r * .45, r * 1.05]], 8)); g.set(ORO()); g.at(T(0, -r * .1, 0), () => g.cyl(r * .46, r * .46, r * .22, 7, 0)); g.at(T(0, -r * 2.4, 0), () => g.cyl(r * .4, r * .46, r * .2, 7, 0)); g.at(T(0, -r * 3.3, 0), () => g.cyl(.02, .05, r * .9, 4, 0)) }
/** puesto: frente a +Z, origen en el suelo */
export function puesto(b: Cubo, i: number, w = 4.6) {
  const g = b.g, R = rng(i * 57 + 3), [txt, c1, c2, nc] = ([['TACOS', '#FF3E7F', Q.crema, N.amb], ['RAMEN', '#E8433A', '#FFD27A', N.amb], ['PULPO', '#7A3FD8', '#FF9CCB', N.mag], ['LUNAS', '#1C8FB8', Q.crema, N.cya], ['CHIPS', '#1E7F78', '#FFC45A', N.cya], ['ZUMOS', '#FF8A2E', '#FFF0C8', N.mag], ['BOLLOS', '#C93A8E', '#FFE0B0', N.amb], ['IMANES', '#3A48C8', '#FF7DB8', N.vio]] as string[][])[i % 8], d = 2.5
  g.set(mt(c1, .5, 0, 0, DET.PAINT)); g.at(T(0, 0, .2), () => g.box(w, 1.05, 1, .12)); g.set(P(c2)); for (let k = 0; k < 7; k++) g.at(T((k / 6 - .5) * (w - .5), .18, .72), () => g.box(w * .07, .68, .07, .02)); g.set(mt('#B9734A', .55, 0, 0, DET.BARK)); g.at(T(0, 1.05, .28), () => g.box(w + .3, .13, 1.35, .04))
  g.set(PANEL(mixc(hex(c1), hex(Q.ink), .55))); g.at(T(0, 0, -d + .4), () => g.box(w, 3.3, .25, .05)); for (const s of [-1, 1]) { g.set(PANEL(mixc(hex(c1), hex(Q.ink), .4))); g.at(T(s * w / 2, 0, -d / 2 + .3), () => g.box(.14, 3, d - .6, .03)); g.set(ORO()); g.at(T(s * (w / 2), 0, .75), () => g.cyl(.075, .075, 3, 6, 0)) }
  // estantería iluminada
  g.set(GLOW('#FFD69A', .5)); g.at(T(0, 1.3, -d + .56), () => g.box(w - .5, 1.6, .06, .02)); for (let y = 0; y < 2; y++) { g.set(mt('#7A4A5E', .6, 0, 0, DET.BARK)); g.at(T(0, 1.55 + y * .72, -d + .78), () => g.box(w - .4, .07, .45, .02)); for (let k = 0; k < 9; k++) { g.set(P([c1, c2, '#FFC45A', '#46D0C0', '#FF8FC0'][Math.floor(R() * 5)], .3)); const q = .1 + R() * .07; g.at(T((k / 8 - .5) * (w - .9), 1.62 + y * .72, -d + .8), () => { if (R() < .5) g.cyl(q, q * .7, .36 + R() * .16, 6, 0); else g.box(q * 2, .3, q * 2, .03) }) } }
  // género en el mostrador
  for (let k = 0; k < 3; k++) { const x = (k - 1) * w * .3, c = [c2, '#FFB23E', '#FF5F8E', '#7DE08A'][Math.floor(R() * 4)]; g.set(mt('#8A5568', .7, 0, 0, DET.BARK)); g.at(mul(T(x, 1.18, .38), RX(.22)), () => { g.box(w * .26, .16, .82, .03); g.set(mt(c, .4, 0, .12, DET.PAINT)); for (let a = 0; a < 4; a++) for (let e = 0; e < 3; e++) g.at(T((a - 1.5) * w * .058, .22, (e - 1) * .24), () => g.sphere(.125, .125, .125, 6, 4)) }) }
  // toldo a rayas con volante ondulado
  const n = 8, sec: [number, number][] = [[3.3, -d + .5], [3.42, -.9], [3.25, .3], [2.85, 1.25], [2.5, 1.62]]; for (let k = 0; k < n; k++) { const x0 = (k / n - .5) * (w + .7), x1 = ((k + 1) / n - .5) * (w + .7); g.set(mt(k % 2 ? c1 : c2, .7, 0, .1, DET.PAINT)); for (let j = 0; j < sec.length - 1; j++) { const [ya, za] = sec[j], [yb, zb] = sec[j + 1]; g.quad([x0, ya, za], [x0, yb, zb], [x1, yb, zb], [x1, ya, za]); g.quad([x1, ya - .05, za], [x1, yb - .05, zb], [x0, yb - .05, zb], [x0, ya - .05, za]) } const xm = (x0 + x1) / 2; for (const s of [0, 1]) { const f: V3[] = [[x0, 2.5, 1.62], [x0, 2.26, 1.66], [xm, 2.14, 1.67], [x1, 2.26, 1.66], [x1, 2.5, 1.62]]; g.poly(s ? f.reverse() : f) } }
  g.set(GLOW(c2 === Q.crema ? '#FFD69A' : c2, .85)); for (let k = 0; k < 5; k++) g.at(T((k / 4 - .5) * w * .9, 2.66, 1.05), () => g.sphere(.1, .13, .1, 6, 4))
  b.at(T(0, 3.55, .55), () => rotulo(b, txt, .82, i % 2 ? '#FFE9BE' : nc === N.mag ? '#FFD0E6' : '#FFF2D0', { caja: Q.ink, neon: nc })); if (b.near) { luz(xf(b.M, [0, 2.4, 1.2]), '#FFB060', 5) }
}
export { G, mt, hex, mixc, T, RX, RY, RZ, S, mul, xf, basis, nrm, sub, add, cross, len, K, P, PANEL, METAL, CONC, GLOW, DET, pn }
