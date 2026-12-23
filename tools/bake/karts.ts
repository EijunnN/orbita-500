// Los cuatro chasis. Suelo en y=0, +Z delante. Colores de pintura por ranura (DK.p1/p2/p3) para poder cambiarlos en vivo.
import { basis, cross, G, nrm, type V3, RX, RY, RZ, T, S, mul } from '../geo/builder'
import { cap, cl, ell, pn, rbox, rotX, rotY, rotZ, smax, smin, sph, ss, tor, type Paint } from '../geo/sdf'
import { DK, hex, mixc, Model, pt, solid } from '../geo/sculpt'
import { B, NB } from '../../shared/rig'
type F = (p: V3) => number
export interface KartDef { m: Model; j: V3[]; ex: V3[]; exR: number; wr: [number, number]; far?: any }
const mir = (f: F): F => p => f([Math.abs(p[0]), p[1], p[2]])
const P1 = pt([1, 1, 1], .24, 0, 0, DK.p1), P2 = pt([1, 1, 1], .26, 0, 0, DK.p2), P3 = pt([1, 1, 1], .26, 0, 0, DK.p3), DARK = pt('#24222F', .62, .1, 0, DK.plain), CHR = pt('#E2E6EC', .1, 1, 0, DK.chrome), STEEL = pt('#8A8D99', .32, 1, 0, DK.chrome), SEAT = pt('#2E2A3E', .7, 0, 0, DK.cloth), RUB = pt('#1C1B22', .82, 0, 0, DK.rubber)
const jk = (f: V3, r: V3): V3[] => { const j: V3[] = Array.from({ length: NB }, () => [0, 0, 0]); j[B.WFL] = f; j[B.WFR] = [-f[0], f[1], f[2]]; j[B.WRL] = r; j[B.WRR] = [-r[0], r[1], r[2]]; j[B.STEER] = [0, .76, .22]; return j }
/** marcha de rayos sobre el SDF: punto y normal en la superficie */
function hit(f: F, o: V3, d: V3, max = 1.6): { p: V3; n: V3 } | null { let t = 0; const l = Math.hypot(...d); d = [d[0] / l, d[1] / l, d[2] / l]; for (let i = 0; i < 160; i++) { const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], v = f(p); if (v < .0006) { const e = .004; const n = nrm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]); return { p, n } } t += Math.max(v * .75, .0012); if (t > max) return null } return null }
/** calcomanía: rejilla proyectada sobre el cuerpo */
function patch(m: Model, f: F, o: { c: (u: number, v: number) => V3; d: V3; nu: number; nv: number; mt: ReturnType<Paint>; off?: number; uv?: boolean; b?: number; flipU?: boolean; mask?: (u: number, v: number) => boolean }) {
  const g = new G(); g.crease = 2; g.set(o.mt); const pts: ({ p: V3; n: V3 } | null)[][] = [], uvm = new Map<string, [number, number]>()
  const key = (p: V3) => p.map(v => Math.round(v * 4000)).join()
  for (let i = 0; i <= o.nu; i++) { pts[i] = []; for (let k = 0; k <= o.nv; k++) { const u = i / o.nu, v = k / o.nv, h = hit(f, o.c(u, v), o.d); if (h) { const e = o.off ?? .003; h.p = [h.p[0] + h.n[0] * e, h.p[1] + h.n[1] * e, h.p[2] + h.n[2] * e]; uvm.set(key(h.p), [u, v]) } pts[i][k] = h } }
  for (let i = 0; i < o.nu; i++) for (let k = 0; k < o.nv; k++) { const a = pts[i][k], b = pts[i + 1][k], c = pts[i + 1][k + 1], d = pts[i][k + 1]; if (!a || !b || !c || !d || (o.mask && !o.mask((i + .5) / o.nu, (k + .5) / o.nv))) continue; if (Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1], a.p[2] - c.p[2]) > .25) continue; const n = cross([b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]]); if (n[0] * a.n[0] + n[1] * a.n[1] + n[2] * a.n[2] > 0) g.quad(a.p, b.p, c.p, d.p); else g.quad(d.p, c.p, b.p, a.p) }
  if (g.tris) m.geo(g, o.b ?? B.BODY, p => { let best = uvm.get(key(p)); if (!best) { let bd = 1; for (const [k, v] of uvm) { const q = k.split(',').map(Number), d = (q[0] / 4000 - p[0]) ** 2 + (q[1] / 4000 - p[1]) ** 2 + (q[2] / 4000 - p[2]) ** 2; if (d < bd) { bd = d; best = v } } } return best ?? [0, 0] })
}
const flat = (m: Model, a: V3, u: V3, v: V3, mtl: ReturnType<Paint>, b: number = B.BODY) => { const g = new G(); g.set(mtl); const q = (i: number, k: number): V3 => [a[0] + u[0] * i + v[0] * k, a[1] + u[1] * i + v[1] * k, a[2] + u[2] * i + v[2] * k]; g.quad(q(0, 0), q(1, 0), q(1, 1), q(0, 1)); const L = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, M = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; m.geo(g, b, p => { const d: V3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]; return [cl((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / L), cl((d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / M)] }) }
const NUM = pt([1, 1, 1], .3, 0, 0, DK.num), NUMR = pt([0, 0, 0], .3, 0, 0, DK.num) // color.r = 1 disco con dorsal, 0 = dorsal solo
/** junta de panel */
const seam = (m: Model, f: F, a: V3, b: V3, d: V3, w = .007) => { const dir = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = nrm(cross(dir, d)); patch(m, f, { c: (u, v) => [a[0] + (b[0] - a[0]) * u + s[0] * (v - .5) * w, a[1] + (b[1] - a[1]) * u + s[1] * (v - .5) * w, a[2] + (b[2] - a[2]) * u + s[2] * (v - .5) * w], d, nu: Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .05)), nv: 1, mt: pt('#15141C', .7, 0, 0, DK.plain), off: .0016 }) }

interface Wh { r: number; w: number; rim: number; style: 'five' | 'moon' | 'mesh' | 'turbine'; ring?: string | null; knob?: boolean }
function wheel(m: Model, bone: number, c: V3, o: Wh) {
  const s = c[0] > 0 ? 1 : -1, g = new G(); const { r, w, rim } = o, h = w / 2
  g.at(mul(T(...c), RZ(-s * Math.PI / 2)), () => {
    // +Y local = hacia fuera
    g.crease = .7; g.set(RUB); const sh = Math.min(.05, h * .4)
    g.lathe([[rim, -h * .82], [rim + .02, -h * .98], [r - sh * 1.3, -h], [r - sh * .35, -h * .9], [r, -h * .62], [r + .004, 0], [r, h * .62], [r - sh * .35, h * .9], [r - sh * 1.3, h], [rim + .02, h * .98], [rim, h * .82]], 36)
    if (o.knob) { const N = 18; for (let i = 0; i < N; i++) for (const q of [-1, 1]) g.at(mul(RY((i + (q > 0 ? .5 : 0)) / N * Math.PI * 2), T(r + .008, q * h * .42, 0)), () => g.at(RX(q * .3), () => g.box(.034, h * .82, .062, .01, 0, true))) } else { g.set(pt('#0E0E13', .9, 0, 0, DK.rubber)); for (const y of [-.32, .32]) g.lathe([[r + .0055, h * y - .006], [r + .0055, h * y + .006]], 36) }
    if (o.ring) { g.set(pt(o.ring, .6, 0, 0, DK.plain)); const a = rim + (r - rim) * .34, b = rim + (r - rim) * .58; g.lathe([[b, h * 1.0 + .001], [a, h * 1.0 + .001]].map(x => [x[0], x[1] + .0008]) as any, 36) }
    // llanta
    g.set(CHR); g.crease = .5; g.lathe([[rim * .9, -h * .7], [rim + .004, -h * .82], [rim + .012, h * .80], [rim + .012, h * .97], [rim - .012, h * .95], [rim - .03, h * .62]], 32); g.set(DARK); g.lathe([[rim - .03, h * .12], [0, h * .12]], 24)
    if (o.style === 'five') { for (let i = 0; i < 5; i++) g.at(RY(i / 5 * Math.PI * 2), () => { g.set(P3); g.at(T(0, h * .42, 0), () => { const L = rim - .02, a = .045, b = .036; g.quad([.0, .1 * h, a], [L, .28 * h, b], [L, .28 * h, -b], [0, .1 * h, -a]); g.quad([0, -.2 * h, a], [L, .0, b + .008], [L, .28 * h, b], [0, .1 * h, a]); g.quad([0, .1 * h, -a], [L, .28 * h, -b], [L, 0, -b - .008], [0, -.2 * h, -a]) }) }); g.set(CHR); g.at(T(0, h * .4, 0), () => g.cyl(.052, .042, h * .36, 18, .012)); for (let i = 0; i < 5; i++) g.at(mul(RY((i + .5) / 5 * Math.PI * 2), T(.075, h * .32, 0)), () => g.cyl(.011, .011, .02, 6, .003)) }
    else if (o.style === 'moon') { g.set(CHR); g.lathe([[rim - .012, h * .7], [rim * .82, h * .92], [rim * .45, h * 1.16], [rim * .2, h * 1.24], [0, h * 1.26]], 28); g.set(P1); g.lathe([[rim * .62, h * 1.062], [rim * .5, h * 1.142]].map(x => [x[0], x[1] + .003]) as any, 28); for (let i = 0; i < 3; i++) g.at(mul(RY(i / 3 * Math.PI * 2), T(rim * .72, h * 1.0, 0)), () => { g.set(DARK); g.box(.03, .008, .012, .002) }) }
    else if (o.style === 'mesh') { g.set(pt('#D9A441', .3, 1, 0, DK.chrome)); for (let i = 0; i < 10; i++) for (const q of [-1, 1]) g.at(RY(i / 10 * Math.PI * 2), () => g.tube([[.03, h * .55, 0], [rim * .55, h * .62, q * rim * .22], [rim - .012, h * .66, q * rim * .36]], .009, 6)); g.set(P3); g.at(T(0, h * .3, 0), () => g.cyl(.06, .045, h * .5, 16, .012)) }
    else { g.set(STEEL); for (let i = 0; i < 14; i++) g.at(RY(i / 14 * Math.PI * 2), () => { const L = rim - .02; g.quad([.03, h * .3, .018], [L, h * .3, .055], [L, h * .75, -.01], [.03, h * .55, -.006]); g.quad([.03, h * .55, -.006], [L, h * .75, -.01], [L, h * .3, .055], [.03, h * .3, .018]) }); g.set(P3); g.lathe([[.06, h * .5], [.05, h * .8], [0, h * .95]], 16) }
  })
  m.geo(g, bone)
}
function steer(m: Model, col = P3) {
  const c: V3 = [0, .76, .22]; const g = new G(); g.crease = .9
  g.at(mul(T(...c), RX(-Math.PI / 2 + .55 + Math.PI)), () => { g.set(pt('#211F2B', .55, 0, 0, DK.cloth)); g.torus(.155, .0185, 28, 9); g.set(STEEL); for (const a of [.35, Math.PI - .35, Math.PI * 1.5]) g.tube([[Math.cos(a) * .03, -.012, Math.sin(a) * .03], [Math.cos(a) * .15, 0, Math.sin(a) * .15]], .011, 7); g.set(col); g.at(T(0, -.024, 0), () => g.cyl(.045, .038, .03, 16, .008)) }); m.geo(g, B.STEER)
  const h = new G(); h.set(DARK); h.tube([[0, .752, .24], [0, .62, .46]], .024, 8); m.geo(h, B.BODY)
}
const lampF = (g: G, p: V3, r: number, dir: 1 | -1, mtl: ReturnType<Paint>) => g.at(mul(T(...p), RX(dir * Math.PI / 2)), () => { g.set(CHR); g.lathe([[r * 1.2, -.02], [r * 1.24, .012], [r * 1.05, .024], [r * .98, .012]], 22); g.set(mtl); g.lathe([[r, .01], [r * .7, .026], [r * .35, .033], [0, .035]], 20) })
const HEAD = pt('#FFF4D6', .1, 0, 0, DK.head), TAIL = pt('#FF2A1A', .15, 0, 0, DK.tail)
const pipe = (g: G, p: V3, r: number, L: number, tilt = 0) => g.at(mul(T(...p), RX(-Math.PI / 2 + tilt)), () => { g.set(CHR); g.lathe([[r, -L], [r, -.01], [r * 1.12, 0], [r * 1.12, .02], [r * .9, .022], [r * .82, 0]], 18); g.set(pt('#2A1C1A', .7, 0, 0, DK.exh)); g.lathe([[r * .82, 0], [r * .74, -.06], [0, -.075]], 16) })
const seat = (m: Model) => m.sdf(p => { let d = rbox(p, [0, .5, -.36], [.27, .1, .3], .08); d = smin(d, rbox(rotX([p[0], p[1] - .5, p[2] + .62], .18).map((v, i) => v + [0, .5, -.62][i]) as V3, [0, .72, -.62], [.24, .28, .05], .05), .05); return smax(d, -ell(p, [0, .66, -.36], [.21, .16, .22]), .04) }, [-.34, .36, -.82], [.34, 1.06, .02], .016, 800, solid(SEAT.c, SEAT.ro, 0, 0, DK.cloth), B.BODY)

/** bajos: se ven en cada voltereta, así que llevan transmisión, escapes, cárter y dorsal */
function under(m: Model, f: F, j: V3[], pal: [string, string] = ['#3A3848', '#FFB01F']) {
  const yAt = (x: number, z: number) => hit(f, [x, -.4, z], [0, 1, 0])?.p[1] ?? .2, g = new G(); g.crease = .7; const wf = j[B.WFL], wr = j[B.WRL], y0 = Math.min(yAt(0, 0), yAt(.2, -.3), yAt(0, .5))
  // número gigante y banda
  patch(m, f, { c: (u, v) => [-.2 + u * .4, -.4, .62 - v * .38], d: [0, 1, 0], nu: 6, nv: 6, mt: NUM, uv: true, off: .006 })
  for (const x of [-.29, .25]) patch(m, f, { c: (u, v) => [x + v * .04, -.4, -.85 + u * 1.75], d: [0, 1, 0], nu: 16, nv: 1, mt: P1, off: .005 })
  // túnel, diferencial y cárter
  g.set(STEEL); g.at(mul(T(0, y0 - .012, .16), RX(-Math.PI / 2)), () => g.cyl(.042, .042, wr[2] * -1 + .06, 12, .006)); g.at(T(0, y0 - .012, wr[2]), () => g.sphere(.1, .085, .12, 14, 9)); g.set(pt('#6B7080', .35, 1, 0, DK.chrome)); g.at(T(0, y0 - .02, .12), () => g.box(.26, .07, .24, .025, 0, true)); g.set(STEEL); for (let i = 0; i < 5; i++) g.at(T(0, y0 - .058, .04 + i * .04), () => g.box(.23, .02, .014, .003, 0, true))
  g.set(pt(pal[1], .4, 0, 0, DK.plain)); g.at(T(0, y0 - .012, -.3), () => g.box(.12, .04, .035, .008, 0, true))
  // ejes y brazos
  for (const [w, k] of [[wf, .1], [wr, .0]] as [V3, number][]) for (const s of [1, -1]) { const hub: V3 = [(w[0] - .1) * s, w[1], w[2]]; g.set(STEEL); g.tube([[.05 * s, y0 + .0, w[2]], hub], .02, 8); g.set(pt(pal[0], .5, .3, 0, DK.plain)); for (const q of [-.17, .17]) g.tube([[.2 * s, y0 + .005, w[2] + q], [hub[0] - .02 * s, hub[1] - .05, w[2] + q * .15]], .016, 7); g.set(P3); const a: V3 = [.33 * s, y0 + .02, w[2] - .09], b: V3 = [hub[0], hub[1] + .1, w[2] - .07]; const L = 26, pts: V3[] = []; for (let i = 0; i <= L; i++) { const t = i / L, c = t * Math.PI * 2 * 4; pts.push([a[0] + (b[0] - a[0]) * t + Math.sin(c) * .014, a[1] + (b[1] - a[1]) * t + Math.cos(c) * .032, a[2] + Math.sin(c) * .032]) } g.tube(pts, .0095, 5) }
  // escapes
  g.set(CHR); for (const s of [1, -1]) g.tube([[.1 * s, y0 - .01, .2], [.17 * s, y0 - .02, .05], [.17 * s, y0 - .02, -.45], [.15 * s, y0 - .015, -.8], [.14 * s, y0 + .01, -1.02]], t => .026 + (t > .45 && t < .72 ? .02 : 0), 10)
  m.geo(g, B.BODY)
}
// ---------------------------------------------------------------- 0 STOCKER
export function stocker(): KartDef {
  const m = new Model(), j = jk([.62, .27, .80], [.64, .31, -.78]), wF = j[B.WFL], wR = j[B.WRL]
  const deck = (z: number) => .585 - .15 * ss(.25, 1.2, z) - .03 * ss(-.7, -1.2, z)
  const f0 = mir(p => {
    let d = rbox(p, [0, .36, -.02], [.56, .24, 1.17], .11); d = smax(d, p[1] - deck(p[2]), .07)
    d = smin(d, ell(p, [.60, .36, .79], [.17, .285, .44]), .07); d = smin(d, ell(p, [.61, .38, -.78], [.2, .335, .5]), .08)
    d = smin(d, rbox(p, [0, .57, .66], [.14, .055, .22], .045), .045)
    d = smax(d, .15 - p[1], .03)
    d = smax(d, -Math.max(Math.hypot(p[1] - wF[1], p[2] - wF[2]) - .325, .45 - p[0]), .02); d = smax(d, -Math.max(Math.hypot(p[1] - wR[1], p[2] - wR[2]) - .37, .45 - p[0]), .02)
    d = smax(d, -rbox(p, [0, .82, -.34], [.285, .42, .40], .1), .035)
    d = smax(d, -rbox(p, [0, .345, 1.2], [.36, .062, .13], .04), .02)
    d = smax(d, -rbox(p, [0, .572, .9], [.11, .028, .08], .02), .012)
    d = smax(d, -rbox(p, [0, .40, -1.21], [.40, .075, .06], .03), .015)
    return d
  }), f: F = f0
  m.sdf(f, [-.88, .1, -1.32], [.88, .8, 1.32], .0145, 8200, (p, n) => { const x = Math.abs(p[0]); const well = Math.min(Math.hypot(p[1] - wF[1], p[2] - wF[2]) - .33, Math.hypot(p[1] - wR[1], p[2] - wR[2]) - .375); if ((well < .006 && x > .44 && x < .86) || n[1] < -.6 || rbox(p, [0, .82, -.34], [.285, .42, .40], .1) < .012 && p[1] < .57 || rbox(p, [0, .345, 1.2], [.36, .062, .13], .04) < .012 || rbox([x, p[1], p[2]], [0, .572, .9], [.11, .028, .08], .02) < .008 || rbox(p, [0, .40, -1.21], [.40, .075, .06], .03) < .01) return DARK; return p[1] < .235 && x > .3 ? P2 : P1 }, B.BODY)
  // franjas y dorsales
  for (const [x0, w, mt] of [[-.115, .055, P2], [.06, .055, P2]] as [number, number, any][]) { patch(m, f, { c: (u, v) => [x0 + v * w, 1.2, .16 + u * .92], d: [0, -1, 0], nu: 22, nv: 2, mt }); patch(m, f, { c: (u, v) => [x0 + v * w, 1.2, -1.17 + u * .36], d: [0, -1, 0], nu: 8, nv: 2, mt }) }
  for (const s of [1, -1]) {
    patch(m, f, { c: (u, v) => [1.2 * s, .535 - v * .3, s * (.17 - u * .34) + .02], d: [-s, 0, 0], nu: 10, nv: 9, mt: NUM, uv: true })
    patch(m, f, { c: (u, v) => [1.2 * s, .30 + v * .035, .36 + u * -.72 + .02 + .0], d: [-s, 0, 0], nu: 12, nv: 1, mt: P2, mask: u => Math.abs(u - .5) > .27 })
    seam(m, f, [s * .3, 1.2, .24], [s * .72, 1.2, .24], [0, -1, 0]); seam(m, f, [s * .28, 1.2, .24], [s * .25, 1.2, 1.1], [0, -1, 0])
    seam(m, f, [1.2 * s, .56, .25], [1.2 * s, .2, .27], [-s, 0, 0]); seam(m, f, [1.2 * s, .56, -.26], [1.2 * s, .2, -.24], [-s, 0, 0])
  }
  seam(m, f, [-.3, 1.2, 1.06], [.3, 1.2, 1.06], [0, -1, 0]); seam(m, f, [-.55, 1.2, -.86], [.55, 1.2, -.86], [0, -1, 0])
  const g = new G(); g.crease = .8
  // parrilla, defensas, splitter
  g.set(CHR); for (let i = 0; i < 9; i++) g.at(T(-.3 + i * .075, .29, 1.115), () => g.box(.012, .11, .02, .004)); g.at(T(0, .335, 1.12), () => g.box(.68, .02, .024, .006)); g.set(DARK); g.at(T(0, .115, 1.08), () => g.box(1.24, .028, .34, .012)); g.set(P3); g.at(T(0, .118, 1.262), () => g.box(1.2, .024, .02, .006))
  g.set(CHR); g.tube([[-.56, .27, 1.02], [-.5, .255, 1.21], [-.3, .25, 1.262], [.3, .25, 1.262], [.5, .255, 1.21], [.56, .27, 1.02]], .032, 10); g.tube([[-.62, .3, -1.12], [-.56, .29, -1.3], [-.34, .285, -1.335], [.34, .285, -1.335], [.56, .29, -1.3], [.62, .3, -1.12]], .036, 10); for (const s of [1, -1]) g.at(T(.24 * s, .23, -1.35), () => g.box(.05, .12, .04, .015))
  for (const s of [1, -1]) { lampF(g, [.46 * s, .39, 1.125], .07, 1, HEAD); g.set(TAIL); g.at(T(.27 * s, .355, -1.175), () => g.box(.22, .085, .03, .014)); g.set(CHR); g.at(T(.27 * s, .345, -1.165), () => g.box(.25, .105, .02, .012))
    // escapes laterales y traseros
    g.set(CHR); g.tube([[.52 * s, .3, .42], [.66 * s, .2, .34], [.69 * s, .175, .1], [.69 * s, .175, -.3], [.72 * s, .19, -.36]], .042, 11); pipe(g, [.13 * s, .2, -1.36], .055, .3) }
  // arco y reposacabezas
  g.set(CHR); g.tube([[-.27, .5, -.78], [-.27, .86, -.8], [-.21, .97, -.81], [0, 1.0, -.815], [.21, .97, -.81], [.27, .86, -.8], [.27, .5, -.78]], .026, 10); for (const s of [1, -1]) g.tube([[.24 * s, .9, -.805], [.32 * s, .56, -1.08]], .018, 8)
  // alerón
  for (const s of [1, -1]) { g.set(DARK); g.at(T(.36 * s, .5, -1.08), () => g.box(.026, .32, .12, .01)); g.set(P1); g.at(T(.66 * s, .74, -1.13), () => g.box(.022, .19, .3, .01)) }
  g.set(P2); g.at(mul(T(0, .8, -1.13), RX(-.16)), () => g.box(1.3, .032, .27, .014, .3)); g.set(P1); g.at(mul(T(0, .842, -1.265), RX(-.5)), () => g.box(1.3, .055, .016, .006, .3))
  // parabrisas bajo
  g.set(pt('#1B2A44', .05, 0, 0, DK.glass)); { const N = 14, P = (i: number, k: number): V3 => { const a = (i / N - .5) * 2.1; return [Math.sin(a) * .31, .555 + k * .055, .12 + Math.cos(a) * .19 - k * .05] }; for (let i = 0; i < N; i++) { g.quad(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)); g.quad(P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)) } g.set(CHR); g.tube(Array.from({ length: N + 1 }, (_, i) => P(i, 1)), .009, 6) }
  // alambre de seguridad del capó y tapón
  for (const s of [1, -1]) { g.set(CHR); g.at(T(.2 * s, .478, .99), () => g.cyl(.018, .014, .012, 10, .003)); g.at(T(.42 * s, .56, -.95), () => g.cyl(.045, .04, .02, 16, .006)) }
  m.geo(g, B.BODY)
  flat(m, [.22, .835, -1.268], [-.44, 0, 0], [0, .0, 0].map((_, i) => [0, .001, 0][i]) as V3, NUMR) // relleno mínimo (evita ranura vacía)
  { const G2: V3 = [.17, .52, -1.0]; patch(m, f, { c: (u, v) => [.16 - u * .32, 1.2, -.90 - v * .24], d: [0, -1, 0], nu: 6, nv: 5, mt: NUM }); void G2 }
  patch(m, f, { c: (u, v) => [-.17 + u * .34, 1.2, .22 + v * .30], d: [0, -1, 0], nu: 8, nv: 7, mt: NUM, off: .005 })
  seat(m); steer(m)
  for (const [b, c, r, w] of [[B.WFL, wF, .27, .23], [B.WFR, j[B.WFR], .27, .23], [B.WRL, wR, .31, .30], [B.WRR, j[B.WRR], .31, .30]] as [number, V3, number, number][]) wheel(m, b, c, { r, w, rim: r * .6, style: 'five', ring: '#FFB01F' })
  under(m, f, j)
  return { m, j, ex: [[.13, .2, -1.38], [-.13, .2, -1.38]], exR: .055, wr: [.27, .31] }
}
// ---------------------------------------------------------------- 1 COHETE
export function cohete(): KartDef {
  const m = new Model(), j = jk([.60, .27, .74], [.66, .33, -.74]), wF = j[B.WFL], wR = j[B.WRL]
  const rad = (z: number) => { const t = cl((z + 1.15) / 2.55); return .36 * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + t * .84) ** .92), .62) }
  const fus: F = p => { const z = p[2], r = z > 1.38 ? 0 : z < -1.15 ? rad(-1.15) : rad(z), q = Math.hypot(p[0] * .92, (p[1] - .47 + .06 * ss(.3, 1.4, z)) * 1.08) - r; return Math.max(q * .82, -1.12 - z) }
  const f = mir(p => {
    let d = fus(p); d = smin(d, cap([p[0], (p[1] - .73) * .9 + .73, p[2]], [0, .73, -.76], [0, .55, -1.12], .19, .10), .1)
    // guardabarros de lágrima
    const tf = ell(p, [.61, .36, .66], [.15, .22, .44]), tr = ell(p, [.68, .42, -.82], [.185, .285, .55]); d = smin(d, tf, .035); d = smin(d, tr, .05); d = smin(d, cap(p, [.2, .42, .66], [.62, .36, .72], .07, .06), .06); d = smin(d, cap(p, [.2, .42, -.72], [.62, .4, -.76], .12, .1), .1)
    d = smax(d, -Math.max(Math.hypot(p[1] - wF[1], p[2] - wF[2]) - .315, .47 - p[0], p[1] - .39), .015); d = smax(d, -Math.max(Math.hypot(p[1] - wR[1], p[2] - wR[2]) - .375, .50 - p[0], p[1] - .5), .015)
    d = smax(d, -rbox(p, [0, .9, -.32], [.262, .44, .36], .12), .03)
    d = smax(d, -Math.max(Math.hypot(p[0], p[1] - .45) - .215, p[2] + 1.02), .02)
    return d
  })
  m.sdf(f, [-.92, .1, -1.45], [.92, 1.02, 1.5], .0145, 8200, (p, n) => { const x = Math.abs(p[0]); if (p[2] > 1.06 && x < .3) return CHR; if (rbox(p, [0, .9, -.32], [.262, .44, .36], .12) < .012 && n[1] < .8 && p[1] < .75) return DARK; if (Math.hypot(p[1] - wF[1], p[2] - wF[2]) < .322 && x > .46 && p[1] < .4 && x < .72 || Math.hypot(p[1] - wR[1], p[2] - wR[2]) < .38 && x > .49 && p[1] < .505 && x < .8) return DARK; if (p[2] < -1.0 && Math.hypot(p[0], p[1] - .45) < .225) return DARK; return x > .43 ? P2 : P1 }, B.BODY)
  for (const s of [1, -1]) {
    patch(m, f, { c: (u, v) => [1.0 * s * 0 + (s * .9), .47 + (.5 - v) * .30, s * (.16 - u * .32) + .22], d: [-s, 0, 0], nu: 10, nv: 9, mt: NUM })
    // flecha cromada lateral
    patch(m, f, { c: (u, v) => { const t = u; return [s * .9, .40 + (v - .5) * .05 * (1 - t) + .02 * t, .44 + t * .62] }, d: [-s, 0, 0], nu: 14, nv: 2, mt: CHR, off: .006 })
    patch(m, f, { c: (u, v) => [s * (.055 + v * .035), 1.3, .12 + u * .96], d: [0, -1, 0], nu: 20, nv: 1, mt: P2 })
  }
  patch(m, f, { c: (u, v) => [-.15 + u * .30, 1.3, .24 + v * .28], d: [0, -1, 0], nu: 8, nv: 7, mt: NUM, off: .005 })
  for (const z of [.12, .92]) patch(m, f, { c: (u, v) => { const a = (u - .5) * 2.9; return [Math.sin(a) * .8, .46 + Math.cos(a) * .8, z + v * .008] }, d: [0, -1, 0], nu: 4, nv: 1, mt: DARK, mask: () => false })
  const g = new G(); g.crease = .8
  // punta cromada
  g.at(mul(T(0, .41, 1.36), RX(Math.PI / 2)), () => { g.set(P3); g.lathe([[.075, -.04], [.07, .0], [.02, .05], [.016, .16], [0, .19]], 16); g.at(T(0, .19, 0), () => g.sphere(.032, .032, .032, 14, 9)) })
  // aletas
  const fin = (pts: [number, number][], th: number) => { g.extrude(pts, th, .012) }
  for (const s of [1, -1]) { g.set(P1); g.at(mul(T(.68 * s, .52, -.55), mul(RZ(-s * .22), RY(Math.PI / 2))), () => fin([[.0, 0], [.86, .06], [1.0, .5], [.9, .53], [.55, .22]], .045)); g.set(CHR); g.at(mul(T(.68 * s, .52, -.55), mul(RZ(-s * .22), RY(Math.PI / 2))), () => g.tube([[.0, .02, 0], [.28, .115, 0], [.55, .225, 0], [.9, .535, 0], [1.0, .505, 0]], .013, 7)); g.set(TAIL); g.at(T(.70 * s, .46, -1.37), () => g.at(RX(-Math.PI / 2), () => g.lathe([[.062, -.06], [.055, 0], [.03, .07], [0, .10]], 16))); g.set(CHR); g.at(T(.70 * s, .46, -1.33), () => g.at(RX(-Math.PI / 2), () => g.torus(.062, .014, 20, 8))); lampF(g, [.61 * s, .38, 1.075], .062, 1, HEAD) }
  // aleta dorsal
  g.set(P2); g.at(mul(T(0, .72, -.72), RY(Math.PI / 2)), () => fin([[-.02, 0], [.5, -.06], [.62, .36], [.5, .37], [.2, .16]], .04))
  // tobera
  g.at(mul(T(0, .45, -1.06), RX(-Math.PI / 2)), () => { g.set(CHR); g.crease = .6; g.lathe([[.2, -.05], [.205, .06], [.235, .16], [.25, .25], [.235, .265], [.215, .24], [.18, .1]], 28); g.set(pt('#2A1C1A', .7, 0, 0, DK.exh)); g.lathe([[.21, .22], [.15, .06], [.0, .02]], 24); g.set(STEEL); for (let i = 0; i < 12; i++) g.at(mul(RY(i / 12 * Math.PI * 2), T(.236, .06, 0)), () => g.box(.016, .19, .03, .005)); g.lathe([[.06, .02], [.05, .12], [0, .2]], 16) })
  // tomas laterales + ojos de buey
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const h = hit(f, [s * .9, .5, -.02 - i * .0 + .0 + (i - 1) * .13 + -.12], [-s, 0, 0]); if (h) { const M = basis(nrm(cross([0, 1, 0], h.n)), nrm(cross(h.n, nrm(cross([0, 1, 0], h.n)))), h.n, h.p); g.at(mul(M, RX(Math.PI / 2)), () => { g.set(CHR); g.lathe([[.045, -.01], [.045, .012], [.034, .014], [.032, .002]], 18); g.set(pt('#1B2A44', .05, 0, 0, DK.glass)); g.lathe([[.033, .004], [.02, .01], [0, .012]], 16) }) } }
  // parabrisas burbuja
  { const N = 16, P = (i: number, k: number): V3 => { const a = (i / N - .5) * 2.3, r = 1 - k * .22; return [Math.sin(a) * .275 * r, .735 + k * .06 - Math.abs(Math.sin(a)) * .03, .0 + Math.cos(a) * .25 * r] }; g.set(pt('#1B2A44', .05, 0, 0, DK.glass)); for (let i = 0; i < N; i++) { g.quad(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)); g.quad(P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)) } g.set(CHR); g.tube(Array.from({ length: N + 1 }, (_, i) => P(i, 1)), .009, 6); g.tube(Array.from({ length: N + 1 }, (_, i) => P(i, 0)), .012, 6) }
  g.set(DARK); g.at(T(0, .13, 0), () => g.box(.5, .05, 1.7, .02)); m.geo(g, B.BODY); seat(m); steer(m)
  for (const [b, c, r, w] of [[B.WFL, wF, .27, .17], [B.WFR, j[B.WFR], .27, .17], [B.WRL, wR, .33, .25], [B.WRR, j[B.WRR], .33, .25]] as [number, V3, number, number][]) wheel(m, b, c, { r, w, rim: r * .58, style: 'moon', ring: '#F7F2E6' })
  under(m, f, j, ['#C9CED8', '#F0432A'])
  return { m, j, ex: [[0, .45, -1.32]], exR: .19, wr: [.27, .33] }
}
// ---------------------------------------------------------------- 2 ROVER
export function rover(): KartDef {
  const m = new Model(), j = jk([.70, .34, .80], [.72, .36, -.78]), wF = j[B.WFL], wR = j[B.WRL]
  const tub = mir(p => { let d = rbox(p, [0, .42, -.02], [.40, .15, .96], .07); d = smax(d, p[1] - (.56 - .17 * ss(.45, 1.0, p[2])), .05); d = smin(d, rbox(p, [.38, .40, -.1], [.1, .09, .34], .05), .04); d = smax(d, -rbox(p, [0, .84, -.32], [.285, .42, .38], .08), .03); return d })
  m.sdf(tub, [-.56, .2, -1.06], [.56, .66, 1.04], .0135, 4200, (p, n) => { if (n[1] < -.6 || rbox(p, [0, .84, -.32], [.285, .42, .38], .08) < .012 && p[1] < .54) return DARK; if (p[1] < .375 && Math.abs(n[1]) < .7) return pt('#E0A63A', .34, 1, 0, DK.chrome); return P1 }, B.BODY)
  for (const s of [1, -1]) patch(m, tub, { c: (u, v) => [s * .9, .535 - v * .17, s * (.1 - u * .2) - .1], d: [-s, 0, 0], nu: 5, nv: 4, mt: NUM })
  patch(m, tub, { c: (u, v) => [-.17 + u * .34, 1.2, .34 + v * .32], d: [0, -1, 0], nu: 8, nv: 7, mt: NUM, off: .004 }); for (const s of [1, -1]) patch(m, tub, { c: (u, v) => [s * (.27 + v * .07), 1.2, .1 + u * .82], d: [0, -1, 0], nu: 14, nv: 1, mt: P2 })
  const g = new G(); g.crease = .8; const TB = pt([1, 1, 1], .28, 0, 0, DK.p2)
  // jaula tubular
  g.set(TB); for (const s of [1, -1]) { g.tube([[.40 * s, .5, .52], [.43 * s, .62, .36], [.42 * s, .66, .1], [.42 * s, .66, -.5], [.40 * s, .8, -.72], [.36 * s, 1.02, -.8]], .026, 10); g.tube([[.36 * s, 1.02, -.8], [.38 * s, .62, -1.02], [.36 * s, .42, -1.04]], .024, 10); g.tube([[.36 * s, .38, .92], [.42 * s, .46, .7], [.40 * s, .5, .52]], .026, 10); g.tube([[.42 * s, .66, -.2], [.44 * s, .4, -.2]], .02, 8) }
  g.tube([[-.36, 1.02, -.8], [-.3, 1.09, -.8], [.3, 1.09, -.8], [.36, 1.02, -.8]], .026, 10); g.tube([[-.38, .72, -.9], [.38, .72, -.9]], .02, 8)
  // defensa delantera con faros
  g.set(CHR); g.tube([[-.42, .3, .92], [-.44, .32, 1.1], [-.3, .33, 1.18], [.3, .33, 1.18], [.44, .32, 1.1], [.42, .3, .92]], .03, 10); g.tube([[-.28, .33, 1.17], [-.24, .52, 1.08], [.24, .52, 1.08], [.28, .33, 1.17]], .022, 9); for (const s of [1, -1]) { g.set(DARK); g.at(mul(T(.15 * s, .47, 1.1), RX(Math.PI / 2)), () => g.lathe([[.0, -.08], [.05, -.07], [.082, -.01], [.084, .01]], 18)); lampF(g, [.15 * s, .47, 1.1], .07, 1, HEAD); g.set(DARK); g.at(mul(T(.15 * s, 1.15, -.78), RX(Math.PI / 2)), () => g.lathe([[.0, -.06], [.04, -.05], [.06, -.01]], 16)); lampF(g, [.15 * s, 1.15, -.78], .05, 1, HEAD) }
  // guardabarros planos
  for (const s of [1, -1]) for (const [c, r] of [[wF, .43], [wR, .45]] as [V3, number][]) { g.set(P1); g.crease = .5; const N = 14, h = .155, P = (i: number, y: number, k: number): V3 => { const a = .35 + i / N * 2.25; return [c[0] * s + y, c[1] + Math.sin(a) * (r + k), c[2] + Math.cos(a) * (r + k)] }; for (let i = 0; i < N; i++) { g.quad(P(i, h, 0), P(i + 1, h, 0), P(i + 1, -h, 0), P(i, -h, 0)); g.quad(P(i, -h, .022), P(i + 1, -h, .022), P(i + 1, h, .022), P(i, h, .022)); g.quad(P(i, h, .022), P(i + 1, h, .022), P(i + 1, h, 0), P(i, h, 0)); g.quad(P(i, -h, 0), P(i + 1, -h, 0), P(i + 1, -h, .022), P(i, -h, .022)) } for (const [i, q] of [[0, 1], [N, 0]]) { const a = P(i, h, 0), b = P(i, -h, 0), c2 = P(i, -h, .022), d = P(i, h, .022); q ? g.quad(d, c2, b, a) : g.quad(a, b, c2, d) } g.set(P3); for (let i = 5; i < 9; i++) g.quad(P(i, -.03, .024), P(i + 1, -.03, .024), P(i + 1, .03, .024), P(i, .03, .024)); g.crease = .8 }
  // suspensión
  for (const s of [1, -1]) for (const c of [wF, wR]) { g.set(STEEL); g.tube([[.36 * s, .34, c[2] - .1], [(c[0] - .1) * s, c[1], c[2]]], .02, 8); g.tube([[.36 * s, .34, c[2] + .1], [(c[0] - .1) * s, c[1], c[2]]], .02, 8); g.set(P3); g.tube(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * 6 * Math.PI * 2; return [(.38 + (c[0] - .52) * t) * s + Math.cos(a) * .035 * .7, .6 - .2 * t + Math.cos(a) * .035 * .5, c[2] + Math.sin(a) * .035] as V3 }), .008, 5) }
  // carga: baterías doradas, cajas, bandera
  g.set(pt('#E0A63A', .36, 1, 0, DK.chrome)); g.at(T(-.18, .52, -.9), () => g.box(.26, .2, .26, .03)); g.set(pt('#F4F2EC', .4, 0, 0, DK.coat)); g.at(T(.17, .52, -.9), () => g.box(.3, .26, .26, .03)); g.set(P3); g.at(T(.17, .6, -1.034), () => g.box(.2, .04, .01, .003)); g.set(DARK); g.at(T(0, .49, -.9), () => g.box(.74, .03, .34, .01))
  // antena parabólica
  g.set(STEEL); g.tube([[-.33, .72, -.92], [-.34, 1.16, -.94]], .014, 8); g.at(mul(T(-.34, 1.2, -.94), mul(RY(-.5), RX(-.9))), () => { g.set(pt('#F4F2EC', .35, 0, 0, DK.coat)); g.crease = .6; g.lathe([[0, 0], [.06, .008], [.13, .035], [.18, .075], [.186, .072], [.135, .027], [.06, -.004], [0, -.01]].reverse() as any, 26); g.lathe([[0, -.01], [.06, -.004], [.135, .027], [.186, .072]], 26); g.set(P3); g.tube([[0, 0, 0], [0, .15, 0]], .009, 7); g.at(T(0, .155, 0), () => g.sphere(.022, .022, .022, 10, 7)) })
  // toberas y pilotos
  for (const s of [1, -1]) { g.crease = .6; g.at(mul(T(.24 * s, .36, -1.02), RX(-Math.PI / 2)), () => { g.set(STEEL); g.lathe([[.04, -.04], [.05, .02], [.085, .1], [.1, .16], [.092, .162], [.07, .1]], 20); g.set(pt('#2A1C1A', .7, 0, 0, DK.exh)); g.lathe([[.088, .15], [.05, .04], [0, .02]], 18) }); g.set(TAIL); g.at(T(.36 * s, .56, -1.07), () => g.box(.1, .05, .03, .01)) }
  m.geo(g, B.BODY); seat(m); steer(m)
  for (const [b, c, r, w] of [[B.WFL, wF, .33, .27], [B.WFR, j[B.WFR], .33, .27], [B.WRL, wR, .355, .31], [B.WRR, j[B.WRR], .355, .31]] as [number, V3, number, number][]) wheel(m, b, c, { r, w, rim: r * .58, style: 'mesh', knob: true })
  under(m, tub, j)
  return { m, j, ex: [[.24, .36, -1.17], [-.24, .36, -1.17]], exR: .085, wr: [.34, .36] }
}
// ---------------------------------------------------------------- 3 MANTA
export function manta(): KartDef {
  const m = new Model(), j = jk([.60, .25, .70], [.66, .30, -.76]), wF = j[B.WFL], wR = j[B.WRL]
  const top = (x: number, z: number) => { const t = cl((1.38 - z) / 2.4); return .16 + .43 * Math.pow(t, .55) - .10 * ss(.25, .8, x) * ss(.9, -.2, z) }
  const half = (z: number) => .14 + .66 * Math.pow(cl((1.4 - z) / 1.7), .62)
  const f = mir(p => {
    const w = half(p[2]); let d = smax(smax((p[1] - top(p[0], p[2])) * .82, (p[0] - w) * .8, .1), smax(Math.abs(p[2] - .1) - 1.27, .13 - p[1], .03), .05)
    d = smin(d, ell(p, [.61, .30, .66], [.15, .24, .42]), .07); d = smin(d, ell(p, [.66, .36, -.80], [.185, .30, .48]), .07)
    // ala con punta levantada
    const wA: V3 = [.55, .40, -.74], wB: V3 = [.92, .46, -.86], wC: V3 = [1.12, .66, -1.0]; const fl2 = (a: V3, b: V3, ca: number, cb: number) => { const bx = b[0] - a[0], by = b[1] - a[1], t = cl(((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / (bx * bx + by * by)), dd = Math.hypot(p[0] - a[0] - bx * t, p[1] - a[1] - by * t) - .024, zc = a[2] + (b[2] - a[2]) * t, ch = ca + (cb - ca) * t; return smax(dd, Math.abs(p[2] - zc) - ch, .03) }; d = smin(d, Math.min(fl2(wA, wB, .34, .25), fl2(wB, wC, .25, .13)), .06)
    d = smax(d, -Math.max(Math.hypot(p[1] - wF[1], p[2] - wF[2]) - .30, .455 - p[0], p[1] - .46), .015); d = smax(d, -Math.max(Math.hypot(p[1] - wR[1], p[2] - wR[2]) - .355, .49 - p[0], p[1] - .56), .015)
    d = smax(d, -rbox(p, [0, .86, -.33], [.28, .42, .38], .1), .03)
    d = smax(d, -rbox(p, [.27, .37, .92], [.075, .1, .3], .04), .02)
    d = smax(d, -rbox(p, [0, .40, -1.2], [.42, .085, .12], .05), .015)
    return d
  })
  m.sdf(f, [-1.26, .08, -1.4], [1.26, .92, 1.5], .0155, 9000, (p, n) => { const x = Math.abs(p[0]); if (n[1] < -.6 && p[1] < .3 || rbox(p, [0, .86, -.33], [.28, .42, .38], .1) < .012 && p[1] < .57 || rbox([x, p[1], p[2]], [.27, .37, .92], [.075, .1, .3], .04) < .01 || rbox(p, [0, .40, -1.2], [.42, .085, .12], .05) < .01) return DARK; if (Math.hypot(p[1] - wF[1], p[2] - wF[2]) < .308 && x > .45 && p[1] < .47 && x < .74 || Math.hypot(p[1] - wR[1], p[2] - wR[2]) < .362 && x > .485 && p[1] < .565 && x < .82) return DARK; if (x > .93) return P2; return P1 }, B.BODY)
  for (const s of [1, -1]) {
    patch(m, f, { c: (u, v) => [s * 1.0 * 0 + s * (.10 + .30 * (1 - u) + v * .06 * 1.2), 1.2, .22 + u * 1.02], d: [0, -1, 0], nu: 20, nv: 2, mt: P2 })
    patch(m, f, { c: (u, v) => [s * (.195 + .30 * (1 - u) + v * .022), 1.2, .22 + u * .92], d: [0, -1, 0], nu: 20, nv: 1, mt: P3 })
    patch(m, f, { c: (u, v) => [1.3 * s, .38 - v * .19, s * (.12 - u * .24) + .02], d: [-s, 0, 0], nu: 6, nv: 5, mt: NUM })
    patch(m, f, { c: (u, v) => [s * (.80 + u * .13), 1.4, -.60 - v * .08 - u * .05], d: [0, -1, 0], nu: 6, nv: 2, mt: P3 })
    seam(m, f, [s * .5, 1.2, .3], [s * .72, 1.2, .2], [0, -1, 0]); seam(m, f, [s * .30, 1.2, -.98], [s * .62, 1.2, -1.06], [0, -1, 0])
  }
  patch(m, f, { c: (u, v) => [-.15 + u * .30, 1.2, .32 + v * .28], d: [0, -1, 0], nu: 8, nv: 7, mt: NUM, off: .005 })
  const g = new G(); g.crease = .8
  // derivas gemelas
  for (const s of [1, -1]) { g.set(P1); g.at(mul(T(.44 * s, .52, -.7), mul(RZ(s * .18), RY(Math.PI / 2))), () => g.extrude([[0, 0], [.56, -.03], [.72, .42], [.52, .44], [.22, .16]], .036, .011)); g.set(P3); g.at(mul(T(.44 * s, .52, -.7), mul(RZ(s * .18), RY(Math.PI / 2))), () => g.extrude([[.60, .34], [.69, .34], [.725, .432], [.515, .452], [.45, .37]], .044, .006)) }
  g.set(P2); g.at(mul(T(0, .885, -1.27), RX(-.12)), () => g.box(1.02, .03, .2, .013, .3))
  // tobera de ranura
  g.set(CHR); { const N = 28, P = (i: number, k: number, z: number): V3 => { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (1 / 6); return [c * q * .38 * k, .40 + s * q * .068 * (1 + (k - 1) * 4), z] }; for (let i = 0; i < N; i++) { g.quad(P(i, 1.04, -1.08), P(i, 1.05, -1.26), P(i + 1, 1.05, -1.26), P(i + 1, 1.04, -1.08)); g.quad(P(i, 1.05, -1.26), P(i, .97, -1.262), P(i + 1, .97, -1.262), P(i + 1, 1.05, -1.26)); g.set(pt('#2A1C1A', .7, 0, 0, DK.exh)); g.quad(P(i, .97, -1.262), P(i, .94, -1.12), P(i + 1, .94, -1.12), P(i + 1, .97, -1.262)); g.tri(P(i, .94, -1.12), [0, .4, -1.12], P(i + 1, .94, -1.12)); g.set(CHR) } } g.set(STEEL); for (let i = -2; i <= 2; i++) g.at(T(i * .14, .335, -1.2), () => g.box(.014, .13, .1, .004))
  for (const s of [1, -1]) { g.set(TAIL); g.at(T(.60 * s, .44, -1.22), () => g.box(.24, .035, .05, .012)); g.set(HEAD); g.at(mul(T(.30 * s, .262, 1.165), RY(s * .42)), () => g.box(.2, .03, .05, .012)); g.set(DARK); for (let i = 0; i < 4; i++) g.at(T(.27 * s, .29 + i * .042, .86 - i * .05), () => g.box(.14, .008, .1, .002)) }
  // difusor
  g.set(DARK); for (let i = -3; i <= 3; i++) g.at(T(i * .13, .13, -1.2), () => g.box(.014, .13, .22, .004)); g.at(T(0, .10, 1.05), () => g.box(.86, .022, .5, .01))
  { const N = 16, P = (i: number, k: number): V3 => { const a = (i / N - .5) * 2.2, r = 1 - k * .2; return [Math.sin(a) * .30 * r, .535 + k * .05, .03 + Math.cos(a) * .24 * r - k * .02] }; g.set(pt('#1B2A44', .05, 0, 0, DK.glass)); for (let i = 0; i < N; i++) { g.quad(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)); g.quad(P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)) } g.set(P3); g.tube(Array.from({ length: N + 1 }, (_, i) => P(i, 1)), .008, 6) }
  m.geo(g, B.BODY); seat(m); steer(m)
  for (const [b, c, r, w] of [[B.WFL, wF, .25, .21], [B.WFR, j[B.WFR], .25, .21], [B.WRL, wR, .30, .29], [B.WRR, j[B.WRR], .30, .29]] as [number, V3, number, number][]) wheel(m, b, c, { r, w, rim: r * .64, style: 'turbine', ring: null })
  under(m, f, j, ['#C9CED8', '#FF7DA8'])
  return { m, j, ex: [[.2, .40, -1.27], [-.2, .40, -1.27]], exR: .075, wr: [.25, .30] }
}
export const KART_FN = [stocker, cohete, rover, manta]
