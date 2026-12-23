// Piezas de la Fragua de Ío. Origen en el suelo, +Z hacia la pista salvo que se diga otra cosa.
import { G, mt, hex, mixc, T, S, RX, RY, RZ, mul, add, sub, nrm, len, cross, basis, type V3, type M4, type Mt } from '../geo/builder'
import * as K from '../geo/kit'
import { C, P, PANEL, METAL, CONC, GLOW } from '../geo/kit'
import { rng } from '../geo/sdf'
import { DET } from '../../client/render/textures'
export const Q = { ink: '#2B2440', plum: '#4A3D5C', steel: '#8E88A0', teal: '#15A79C', tealD: '#0E6F72', cream: '#F4E2BE', red: '#E8412A', mango: '#FFB01F', yel: '#FFC93A', rust: '#A8512B', brick: '#B4523A', brickD: '#7E3636' }
/** rayas de seguridad: la capa 14 la pinta el sombreador de la pista */
export const HAZ = (c = Q.mango) => mt(c, 0.45, 0, 0, DET.WATER)
export const BRICK = (c = Q.brick) => mt(c, 0.8, 0, 0, DET.BRICK)
export const HOT = (e = 0.8) => mt(e > 0.85 ? '#FFC24A' : e > 0.6 ? '#FF8A24' : '#FF5614', 0.6, 0, e, DET.FLAT)
const PI = Math.PI
/** malla aparte para remaches, barandillas y escalas: no da sombra y solo se dibuja de cerca */
export const fino = new G()
export const det = (g: G, f: (q: G) => void) => { const m = fino.M; fino.M = g.M; f(fino); fino.M = m }
/** celosía de vigas rectas sin bisel: cuatro largueros y zigzag en las cuatro caras */
export function truss(g: G, a: V3, b: V3, w: number, t: number, n = 0) {
  const f = sub(b, a), l = len(f); n = n || Math.max(2, Math.round(l / w / 1.25)); const z = nrm(f), u: V3 = Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = nrm(cross(u, z)), y = cross(z, x), h = w / 2
  g.at(basis(x, y, z, a), () => { const c: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]]; for (const [p, q] of c) K.beam(g, [p, q, 0], [p, q, l], t, t, 0)
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4], s = (i + k) % 2, z0 = i / n * l, z1 = (i + 1) / n * l; K.beam(g, [A[0], A[1], s ? z0 : z1], [B[0], B[1], s ? z1 : z0], t * 0.6, t * 0.6, 0) } })
}
export const rivets = (g0: G, r: number, y: number, n: number, s = 0.16) => det(g0, g => { g.set(METAL('#D8CDBD')); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; g.at(T(Math.cos(a) * r, y, Math.sin(a) * r), () => g.sphere(s, s, s, 5, 3)) } })
export const ringPlat = (g0: G, r: number, y: number, w = 1.3, posts = 14) => { g0.set(METAL('#5B5470', 0.5)); g0.at(T(0, y, 0), () => g0.lathe([[r, 0], [r + w, 0], [r + w, 0.22], [r, 0.22]], 22)); det(g0, g => { g.set(P(Q.mango)); for (const h of [0.6, 1.15]) g.at(T(0, y + h, 0), () => g.torus(r + w - 0.08, 0.06, 22, 3)); for (let i = 0; i < posts; i++) { const a = i / posts * 6.283; g.at(T(Math.cos(a) * (r + w - 0.08), y, Math.sin(a) * (r + w - 0.08)), () => g.cyl(0.06, 0.06, 1.2, 4, 0)) } }) }

/** tubería con bridas y codos suaves */
export function pipe(g: G, pts: V3[], r: number, c: string, seg = 10, flange = 7) {
  const out: V3[] = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], d = pts[i + 1], la = len(sub(a, b)), lb = len(sub(d, b)), q = Math.min(r * 2.2, la * 0.45, lb * 0.45), A = add(b, nrm(sub(a, b)), q), B = add(b, nrm(sub(d, b)), q); for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * b[0] + t * t * B[0], u * u * A[1] + 2 * u * t * b[1] + t * t * B[1], u * u * A[2] + 2 * u * t * b[2] + t * t * B[2]]) } }
  out.push(pts[pts.length - 1]); g.set(PANEL(c, 0.36)); g.tube(out, r, seg)
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = len(sub(b, a)), n = Math.max(1, Math.round(l / flange)), f = nrm(sub(b, a)); g.set(METAL('#C9BFB0', 0.4)); for (let k = i ? 0.5 : 0; k <= n - (i < pts.length - 2 ? 0.5 : 0); k++) { const p = add(a, f, l * Math.min(1, k / n)); let u: V3 = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const x = nrm(cross(u, f)), y = cross(f, x); g.at(mul(basis(x, y, f, p), RX(PI / 2)), () => g.at(T(0, -r * 0.16, 0), () => g.cyl(r * 1.24, r * 1.24, r * 0.32, seg, 0.03))) } }
}
export function chimney(g: G, h: number, r: number, c1 = Q.red, c2 = Q.cream) {
  g.set(CONC('#6A5C70')); g.box(r * 3.2, 2.2, r * 3.2, 0.25); g.set(BRICK(Q.brickD)); g.at(T(0, 2.2, 0), () => g.lathe([[r * 1.35, 0], [r * 1.22, h * 0.12], [r * 1.3, h * 0.125], [r * 1.3, h * 0.14], [r * 1.18, h * 0.145]], 20))
  const n = 7, R = (t: number) => r * (1.18 - 0.42 * t); for (let i = 0; i < n; i++) { const a = 0.145 + i / n * 0.8, b = 0.145 + (i + 1) / n * 0.8; g.set(PANEL(i % 2 ? c1 : c2, 0.45)); g.at(T(0, 2.2, 0), () => g.lathe([[R(a), h * a], [R(b), h * b]], 20)) }
  g.at(T(0, 2.2 + h * 0.945, 0), () => { g.set(PANEL(Q.ink)); g.lathe([[R(0.94), 0], [R(0.94) * 1.28, 0.6], [R(0.94) * 1.32, 2.4], [R(0.94) * 1.1, 2.6], [R(0.94) * 0.95, 1.2]], 20); g.set(HOT(0.7)); g.at(T(0, 1.4, 0), () => g.lathe([[R(0.94) * 0.98, 0], [0, 0]], 16)) })
  for (const t of [0.42, 0.78]) g.at(T(0, 2.2, 0), () => ringPlat(g, R(t), h * t, 1.1, 10))
  det(g, g => { g.set(METAL('#4A4358')); for (let y = 3; y < h * 0.95; y += 1.1) { const t = (y - 2.2) / h, q = R(Math.max(0.145, t)) + 0.28; g.at(T(0, y, q), () => g.box(0.7, 0.09, 0.09, 0)) } })
  g.set(mt('#FF4A2A', 0.5, 0, 0.9)); for (const a of [0.7, 2.8, 4.9]) g.at(T(Math.cos(a) * R(0.8) * 1.1, 2.2 + h * 0.86, Math.sin(a) * R(0.8) * 1.1), () => g.sphere(0.3, 0.3, 0.3, 6, 5))
}
/** horno con boca al rojo mirando a +Z */
export function furnace(g: G, w: number, h: number, c: string, c2: string) {
  const d = w * 0.8; g.set(CONC('#5D5066')); g.box(w + 1.6, 1.1, d + 2, 0.12, 5)
  g.at(T(0, 1.1, 0), () => {
    const a = w * 0.24, mh = h * 0.42, N = 9, arc: [number, number][] = [[-w / 2, 0], [-a, 0], [-a, mh * 0.55]]; for (let i = 1; i < N; i++) { const t = PI - i / N * PI; arc.push([Math.cos(t) * a, mh * 0.55 + Math.sin(t) * a]) } arc.push([a, mh * 0.55], [a, 0], [w / 2, 0], [w / 2, h * 0.62], [w * 0.36, h * 0.82], [-w * 0.36, h * 0.82], [-w / 2, h * 0.62])
    g.set(BRICK()); g.extrude(arc, d, 0.12)
    // boca
    g.set(HOT(0.95)); g.at(T(0, 0, d * 0.5 - 1.7), () => { const lo = hex('#FFF0B0'), md = hex('#FFB03A'), up = hex('#E8470E'), ym = mh * 0.5, yt = mh * 0.55 + a; g.quad([-a, 0, 0], [a, 0, 0], [a, ym, 0], [-a, ym, 0], [lo, lo, md, md]); g.quad([-a, ym, 0], [a, ym, 0], [a, yt, 0], [-a, yt, 0], [md, md, up, up]) }); g.set(PANEL(Q.ink)); g.at(T(0, 0, d * 0.5 - 1.5), () => { for (const x of [-0.55, -0.1, 0.4]) g.at(T(x * a, 0, 0), () => g.box(0.55 + x * 0.2, mh * (0.34 + Math.abs(x) * 0.3), 0.5, 0.1)) });
    g.set(HOT(0.6)); g.quad([-a, 0.06, d / 2 + 0.6], [a, 0.06, d / 2 + 0.6], [a, 0.06, d / 2 - 1.7], [-a, 0.06, d / 2 - 1.7])
    // marco de acero
    const fr: V3[] = [[-a - 0.35, 0, d / 2 + 0.15], [-a - 0.35, mh * 0.55, d / 2 + 0.15]]; for (let i = 1; i < 8; i++) { const t = PI - i / 8 * PI; fr.push([Math.cos(t) * (a + 0.35), mh * 0.55 + Math.sin(t) * (a + 0.35), d / 2 + 0.15]) } fr.push([a + 0.35, mh * 0.55, d / 2 + 0.15], [a + 0.35, 0, d / 2 + 0.15]); g.set(PANEL(Q.ink)); g.tube(fr, 0.42, 6)
    for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) for (const z of [-d / 2, 0, d / 2]) { g.set(PANEL(c)); g.at(T(x, 0, z), () => g.box(0.8, h * 0.68, 0.8, 0.08)) }
    g.set(PANEL(c)); g.at(T(0, h * 0.6, d / 2 + 0.05), () => g.box(w + 1, 0.9, 0.6, 0.08)); g.set(HAZ()); g.at(T(0, h * 0.6 + 0.95, d / 2 + 0.05), () => g.box(w + 1, 0.42, 0.5, 0.04))
    g.set(PANEL(c2)); g.at(T(0, h * 0.8, 0), () => g.lathe([[w * 0.42, 0], [w * 0.3, h * 0.12], [w * 0.17, h * 0.2], [w * 0.17, h * 0.42], [w * 0.21, h * 0.43], [w * 0.21, h * 0.47], [w * 0.15, h * 0.47]], 18)); g.set(HOT(0.7)); g.at(T(0, h * 1.25, 0), () => g.lathe([[w * 0.15, 0], [0, 0]], 12))
    g.set(GLOW('#FFE2A0', 0.8)); for (const x of [-w * 0.38, w * 0.38]) g.at(T(x, h * 0.44, d / 2 + 0.16), () => g.at(RX(PI / 2), () => g.cyl(0.45, 0.45, 0.2, 12, 0.03)))
  })
}
/** prensa: bastidor fijo; el martillo es una pieza animada */
export function press(g: G, c: string) {
  g.set(CONC('#574B62')); g.box(11, 1.0, 9, 0.15, 4); g.set(PANEL(Q.ink)); g.at(T(0, 1, 0), () => g.box(6.6, 1.5, 5.6, 0.18)); g.set(METAL('#B9AEB4', 0.3)); g.at(T(0, 2.5, 0), () => g.box(5.2, 0.6, 4.4, 0.12))
  g.set(HOT(0.75)); g.at(T(0, 3.1, 0), () => g.box(2.6, 0.7, 1.9, 0.16))
  for (const x of [-4.2, 4.2]) { g.set(PANEL(c, 0.36)); g.at(T(x, 1, 0), () => g.box(1.9, 13.4, 3.6, 0.22, 3)); g.set(HAZ()); g.at(T(x, 1.1, 0), () => g.box(2.05, 2.0, 3.75, 0.12)); g.set(METAL('#D8D0C4', 0.25)); for (const z of [-1, 1]) g.at(T(x * 0.72, 3, z), () => g.cyl(0.22, 0.22, 11, 8, 0)); g.set(PANEL(Q.cream)); g.at(T(x * 1.24, 6.5, 0), () => g.box(0.3, 4.6, 2.4, 0.08)) }
  g.set(PANEL(c, 0.36)); g.at(T(0, 13.6, 0), () => g.box(11.4, 3.4, 5.0, 0.35, 3)); g.set(PANEL(Q.cream)); g.at(T(0, 14.3, 2.5), () => g.box(8, 1.9, 0.3, 0.1)); g.set(HAZ()); g.at(T(0, 13.3, 0), () => g.box(11.6, 0.5, 5.2, 0.06))
  g.set(METAL('#CFC3B2', 0.3)); g.at(T(0, 17, 0), () => g.cyl(1.9, 1.7, 3.2, 18, 0.2)); g.set(P(Q.red)); g.at(T(0, 18.2, 0), () => g.torus(1.85, 0.28, 18, 6)); for (const x of [-3.6, 3.6]) { g.set(METAL('#E0B45A', 0.3)); g.at(T(x, 17, 0), () => g.lathe([[0.9, 0], [0.9, 2.2], [0.5, 2.8], [0, 2.9]], 14)); pipe(g, [[x, 19.6, 0], [x, 20.6, 0], [x * 0.2, 20.6, 0], [x * 0.2, 20, 0]], 0.22, Q.teal, 6, 9) }
  g.set(mt('#FF4A2A', 0.5, 0, 0.95)); for (const x of [-5, 5]) g.at(T(x, 17, 2), () => g.sphere(0.42, 0.5, 0.42, 8, 6))
}
export function hammer(): G { const g = new G(); g.set(METAL('#D9D0C6', 0.22)); g.at(T(0, 1.8, 0), () => g.cyl(0.85, 0.85, 10.5, 16, 0.05)); g.set(PANEL(Q.red, 0.34)); g.at(T(0, -0.1, 0), () => g.box(5.8, 2.6, 3.9, 0.3)); g.set(HAZ()); g.at(T(0, -0.75, 0), () => g.box(5.95, 0.75, 4.05, 0.08)); g.set(METAL('#8D8290', 0.3)); g.at(T(0, -1.35, 0), () => g.box(4.6, 0.75, 3.4, 0.14)); g.set(PANEL(Q.cream)); g.at(T(0, 0.5, 1.96), () => g.box(3.6, 1.2, 0.12, 0.04)); return g }
export function gear(R: number, teeth: number, w: number, c: string, c2: string, spokes = 5): G {
  const g = new G(), sh: [number, number][] = [], m = R * 2 / teeth * 1.25, holes: [number, number][][] = []; g.crease = 0.45
  for (let i = 0; i < teeth; i++) { const a = i / teeth * 6.2832, d = 6.2832 / teeth; for (const [q, r] of [[0, R - m], [0.22, R - m], [0.34, R], [0.62, R], [0.74, R - m]] as [number, number][]) sh.push([Math.cos(a + q * d) * r, Math.sin(a + q * d) * r]) }
  const r1 = (R - m) * 0.8, r0 = R * 0.3; for (let i = 0; i < spokes; i++) { const a0 = i / spokes * 6.2832, da = 6.2832 / spokes, h: [number, number][] = [], k = 8, g1 = 0.11 * R / r1, g0 = 0.13 * R / r0; for (let j = 0; j <= k; j++) { const a = a0 + g1 + (da - 2 * g1) * j / k; h.push([Math.cos(a) * r1, Math.sin(a) * r1]) } for (let j = 4; j >= 0; j--) { const a = a0 + g0 + (da - 2 * g0) * j / 4; h.push([Math.cos(a) * r0, Math.sin(a) * r0]) } holes.push(h.reverse()) }
  g.set(PANEL(c, 0.36)); g.extrude(sh, w, 0.14, holes)
  g.set(PANEL(c2, 0.34)); for (const s of [-1, 1]) { g.at(mul(T(0, 0, s * w * 0.5), RX(s * PI / 2)), () => { g.lathe([[R * 0.27, -0.05], [R * 0.25, 0.4], [R * 0.13, 0.55], [R * 0.1, 0.9], [0, 0.95]], 20) }); g.set(METAL('#E3D3B4', 0.3)); g.at(T(0, 0, s * w * 0.5), () => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.at(T(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2, s * 0.42), () => g.sphere(R * 0.02 + 0.06, R * 0.02 + 0.06, 0.12, 6, 4)) } }); g.set(PANEL(c2, 0.34)) }
  return g
}
/** cinta transportadora de a hasta b */
export function conveyor(g: G, a: V3, b: V3, ground: (x: number, z: number) => number, c = Q.teal, w = 2.6, nosup = false) {
  const f = sub(b, a), l = len(f), z = nrm(f), x = nrm(cross([0, 1, 0], z)), y = cross(z, x), M = basis(x, y, z, a)
  g.at(M, () => {
    for (const s of [-1, 1]) { g.set(PANEL(c)); g.at(T(s * (w / 2 + 0.2), -0.35, l / 2), () => g.box(0.35, 0.95, l, 0.05, 6)); g.set(HAZ()); g.at(T(s * (w / 2 + 0.2), 0.6, l / 2), () => g.box(0.4, 0.14, l, 0.02, 12)) }
    det(g, g => { g.set(METAL('#6B6378', 0.5)); for (let q = 1; q < l; q += 2.4) { g.at(T(0, -0.75, q), () => g.box(w + 0.4, 0.24, 0.24, 0)); if (q + 2.4 < l) K.beam(g, [-w / 2, -0.75, q], [w / 2, -0.75, q + 2.4], 0.14, 0.14, 0) } })
    for (const q of [0, l]) { g.set(PANEL(Q.red)); g.at(mul(T(-w / 2 - 0.5, 0, q), RZ(-PI / 2)), () => g.cyl(0.75, 0.75, w + 1, 14, 0.08)) }
  })
  if (!nosup) { const n = Math.max(1, Math.round(l / 15)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p: V3 = [a[0] + f[0] * t, a[1] + f[1] * t - 0.9, a[2] + f[2] * t], y0 = ground(p[0], p[2]); if (p[1] - y0 < 1.5 || y0 < -50) continue; g.set(PANEL(Q.plum)); for (const s of [-1, 1]) K.beam(g, [p[0] + x[0] * s * 2.4, y0 - 0.5, p[2] + x[2] * s * 2.4], [p[0] + x[0] * s * 1.2, p[1], p[2] + x[2] * s * 1.2], 0.42, 0.42, 0.04); K.beam(g, [p[0] - x[0] * 1.9, (y0 + p[1]) / 2, p[2] - x[2] * 1.9], [p[0] + x[0] * 1.9, (y0 + p[1]) / 2, p[2] + x[2] * 1.9], 0.26, 0.26, 0) } }
  return { a, b, x, l, w }
}
export function tank(g: G, r: number, h: number, c1: string, c2: string, legs = false) {
  const y = legs ? 4 : 0.6; if (legs) { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.set(PANEL(Q.ink)); K.beam(g, [Math.cos(a) * r * 1.05, 0, Math.sin(a) * r * 1.05], [Math.cos(a) * r * 0.9, y + 1, Math.sin(a) * r * 0.9], 0.4) } g.set(PANEL(c2)); g.at(T(0, 1.2, 0), () => g.lathe([[0.5, 0], [0.7, 0.4], [r * 0.98, 3.2]], 20)) } else { g.set(CONC('#5D5066')); g.cyl(r * 1.15, r * 1.12, 0.7, 24, 0.08) }
  g.at(T(0, y, 0), () => { g.set(PANEL(c1)); g.lathe([[r, 0], [r, h * 0.3]], 24); g.set(PANEL(c2)); g.lathe([[r, h * 0.3], [r * 1.03, h * 0.31], [r * 1.03, h * 0.44], [r, h * 0.45]], 24); g.set(PANEL(c1)); g.lathe([[r, h * 0.45], [r, h * 0.92], [r * 0.93, h], [r * 0.6, h * 1.08], [r * 0.2, h * 1.12], [0, h * 1.125]], 24); g.set(METAL('#D8CDBD')); rivets(g, r * 1.02, h * 0.29, 24, 0.13); rivets(g, r * 1.02, h * 0.46, 24, 0.13); ringPlat(g, r, h * 0.9, 0.9, 14); det(g, g => { g.set(METAL('#4A4358')); for (let q = 0.4; q < h * 0.9; q += 0.7) g.at(T(0, q, r + 0.25), () => g.box(0.8, 0.09, 0.09, 0)) }) })
}
/** nave auxiliar con cubierta en diente de sierra */
export function hall(g: G, w: number, d: number, h: number, c: string, roof: string, seed = 1) {
  const R = rng(seed); g.set(CONC('#5D5066')); g.box(w + 0.8, 1.4, d + 0.8, 0.1, 6); g.set(BRICK()); g.at(T(0, 1.4, 0), () => g.box(w, h, d, 0.08, 6))
  const n = Math.max(2, Math.round(w / 7)), sw = w / n; for (let i = 0; i < n; i++) { const x0 = -w / 2 + i * sw, y = h + 1.4; g.set(PANEL(roof)); g.quad([x0, y, d / 2 + 0.4], [x0 + sw, y + 3.2, d / 2 + 0.4], [x0 + sw, y + 3.2, -d / 2 - 0.4], [x0, y, -d / 2 - 0.4]); g.set(GLOW('#FFB14A', 0.55)); g.quad([x0 + sw, y + 0.4, d / 2], [x0 + sw, y + 0.4, -d / 2], [x0 + sw, y + 3, -d / 2], [x0 + sw, y + 3, d / 2]); g.set(BRICK(Q.brickD)); for (const s of [-1, 1]) { const v: V3[] = [[x0, y - 0.05, s * d / 2], [x0 + sw, y - 0.05, s * d / 2], [x0 + sw, y + 3.15, s * d / 2]]; g.poly(s > 0 ? v : v.reverse()) } g.set(PANEL(c)); g.at(T(x0 + sw, 1.4, d / 2 + 0.1), () => g.box(0.7, h + 3.3, 0.7, 0.06)); const lit = R() < 0.8; g.set(lit ? GLOW(R() < 0.5 ? '#FFB347' : '#FF8A30', 0.62) : K.GLASS('#2A2A44')); g.at(T(x0 + sw / 2, 1.4 + h * 0.36, d / 2 + 0.02), () => g.box(sw * 0.58, h * 0.44, 0.16, 0.02)); g.set(PANEL(c)); for (const q of [-0.1, 0.1]) g.at(T(x0 + sw / 2 + q * sw, 1.4 + h * 0.36, d / 2 + 0.1), () => g.box(0.18, h * 0.44, 0.18, 0)); g.at(T(x0 + sw / 2, 1.4 + h * 0.36 + h * 0.21, d / 2 + 0.1), () => g.box(sw * 0.6, 0.18, 0.18, 0)) }
  g.set(PANEL(c)); g.at(T(0, 1.4 + h * 0.86, d / 2 + 0.1), () => g.box(w + 0.6, 0.7, 0.5, 0.06)); g.set(HAZ()); g.at(T(0, 1.4, d / 2 + 0.1), () => g.box(w + 0.6, 0.6, 0.4, 0.04))
}
export function ingots(g: G, n = 4, hot = true) { for (let j = 0; j < 3; j++) for (let i = 0; i < n - j; i++) { g.set(hot && (i + j) % 3 !== 1 ? HOT(0.4 + (i % 2) * 0.2) : METAL('#B77B3A', 0.4)); g.at(mul(T((i - (n - j - 1) / 2) * 1.15, j * 0.62, 0), RY(j * 0.04)), () => g.extrude([[-0.5, 0], [0.5, 0], [0.38, 0.56], [-0.38, 0.56]], 2.6, 0.06)) } }
export function drum(g: G, c: string) { g.set(P(c, 0.4)); g.lathe([[0, 0], [0.42, 0], [0.42, 0.35], [0.46, 0.38], [0.42, 0.42], [0.42, 0.75], [0.46, 0.78], [0.42, 0.82], [0.42, 1.15], [0.38, 1.18], [0, 1.15]], 12) }
export function container(g: G, c: string, L = 7) { g.set(PANEL(c, 0.45)); g.box(L, 2.7, 2.5, 0.08); g.set(PANEL(c, 0.45)); for (let x = -L / 2 + 0.4; x < L / 2; x += 0.62) for (const z of [-1.27, 1.27]) g.at(T(x, 0.2, z), () => g.box(0.3, 2.3, 0.12, 0)); g.set(HAZ()); g.at(T(0, 0, 0), () => g.box(L + 0.06, 0.22, 2.62, 0.02)) }
/** gran caldero sobre dos torres; vierte hacia +Z. Devuelve el labio en local */
export function crucible(g: G, R: number, Y: number, tilt: number, span: number, y0: number): { lip: V3; w: number } {
  // torres en A
  for (const s of [-1, 1]) {
    const x = s * span; for (const z of [-1, 1]) { g.set(PANEL(Q.teal)); truss(g, [x + s * 5, y0, z * 13], [x, Y + 1, z * 2.6], 3.2, 0.42, 9); g.set(CONC('#5D5066')); g.at(T(x + s * 5, y0 - 5, z * 13), () => g.box(7, 7, 7, 0.4)); g.set(HAZ()); g.at(T(x + s * 5, y0 + 2, z * 13), () => g.box(5.2, 1.3, 5.2, 0.1)) }
    g.set(PANEL(Q.cream)); for (const t of [0.3, 0.62]) truss(g, [x + s * 5 * (1 - t), y0 + (Y - y0) * t, -13 * (1 - t) - 2.6 * t], [x + s * 5 * (1 - t), y0 + (Y - y0) * t, 13 * (1 - t) + 2.6 * t], 2, 0.28)
    g.set(PANEL(Q.red)); g.at(T(x, Y - 3.4, 0), () => g.box(5.4, 7.2, 8.4, 0.5, 3)); g.set(HAZ()); g.at(T(x, Y - 3.8, 0), () => g.box(5.6, 0.9, 8.6, 0.1)); g.set(METAL('#E4D3B0', 0.28)); g.at(mul(T(x + s * 2.6, Y, 0), RZ(-s * PI / 2)), () => { g.cyl(2.7, 2.5, 1.2, 22, 0.15); g.set(PANEL(Q.ink)); g.at(T(0, 1.2, 0), () => g.cyl(1.4, 1.1, 0.7, 16, 0.1)) })
    // cabina
    g.set(PANEL(Q.cream)); g.at(T(x, Y + 3.8, 0), () => { g.box(5.6, 3.6, 6.4, 0.3, 3); g.set(GLOW('#FFD98A', 0.5)); g.at(T(0, 1.2, 0), () => g.box(5.7, 1.3, 5.2, 0.05)); g.set(PANEL(Q.tealD)); g.at(T(0, 3.6, 0), () => g.box(6.6, 0.6, 7.4, 0.2)); g.set(P(Q.red)); g.at(T(0, 4.2, 0), () => g.cyl(0.22, 0.08, 9, 7)); g.set(mt('#FF4A2A', 0.5, 0, 1)); g.at(T(0, 13.2, 0), () => g.sphere(0.6, 0.6, 0.6, 8, 6)) })
  }
  // puente superior
  g.set(PANEL(Q.mango)); for (const z of [-2.2, 2.2]) truss(g, [-span, Y + 9.2, z], [span, Y + 9.2, z], 2.6, 0.34, 14)
  let lip: V3 = [0, 0, 0]; const w = R * 0.34
  g.at(mul(T(0, Y, 0), RX(tilt)), () => {
    const h = R * 1.75, y1 = R * 0.62, y = (t: number) => y1 - h + h * t
    g.set(PANEL('#5A4A66', 0.42)); g.lathe([[0, y(0) + 0.2], [R * 0.45, y(0)], [R * 0.72, y(0.08)], [R * 0.86, y(0.24)], [R * 0.93, y(0.42)]], 44)
    g.set(PANEL(Q.red, 0.36)); g.lathe([[R * 0.93, y(0.42)], [R * 1.02, y(0.44)], [R * 1.04, y(0.62)], [R * 0.97, y(0.64)]], 44)
    g.set(PANEL('#5A4A66', 0.42)); g.lathe([[R * 0.97, y(0.64)], [R, y(0.93)]], 44); g.set(METAL('#E4C27A', 0.3)); g.lathe([[R, y(0.93)], [R * 1.08, y(0.94)], [R * 1.1, y(1)], [R * 1.0, y(1.02)], [R * 0.92, y(1)], [R * 0.9, y(0.86)]], 44)
    g.set(HOT(0.6)); g.lathe([[R * 0.9, y(0.86)], [R * 0.86, y(0.7)], [0, y(0.7)]], 36)
    g.set(METAL('#D8C6A6')); rivets(g, R * 1.05, y(0.47), 40, 0.3); rivets(g, R * 1.05, y(0.59), 40, 0.3)
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.283; g.set(PANEL(Q.ink)); g.at(mul(RY(-a), T(R * 0.93, y(0.1), 0)), () => g.at(RZ(-0.16), () => g.box(0.9, h * 0.3, 1.1, 0.15))) }
    // muñones
    g.set(METAL('#CDB68A', 0.3)); for (const s of [-1, 1]) g.at(mul(T(s * R * 0.9, 0, 0), RZ(-s * PI / 2)), () => { g.cyl(R * 0.3, R * 0.26, R * 0.22, 22, 0.2); g.cyl(1.7, 1.7, span - R * 0.9, 18, 0.1) })
    // pico vertedor
    g.set(METAL('#E4C27A', 0.3)); const n = 8, L = R * 0.55; for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * PI, b = ((i + 1) / n - 0.5) * PI, q = (t: number, k: number, o: number): V3 => [Math.sin(t) * (w * (1 - k * 0.18) + o), y(0.98) - Math.cos(t) * (w * 0.62 + o) + w * 0.35 + k * 1.2, R * 0.9 + k * L]; g.quad(q(a, 0, 0.5), q(a, 1, 0.4), q(b, 1, 0.4), q(b, 0, 0.5)); g.quad(q(b, 0, 0), q(b, 1, 0), q(a, 1, 0), q(a, 0, 0)); g.quad(q(a, 1, 0), q(b, 1, 0), q(b, 1, 0.4), q(a, 1, 0.4)) }
    lip = [0, y(0.98) + 0.3, R * 0.9 + L]
  })
  const c = Math.cos(tilt), s = Math.sin(tilt); return { lip: [0, Y + lip[1] * c - lip[2] * s, lip[1] * s + lip[2] * c], w }
}
/** alto horno, unos 44 m */
export function blast(g: G) {
  g.set(CONC('#5D5066')); g.cyl(13, 12.4, 2, 28, 0.3)
  g.at(T(0, 2, 0), () => {
    g.set(BRICK()); g.lathe([[8.4, 0], [8.2, 6]], 30); g.set(PANEL(Q.red, 0.38)); g.lathe([[8.2, 6], [8.8, 6.2], [8.9, 8], [8.4, 8.4]], 30); g.set(PANEL(Q.plum, 0.42)); g.lathe([[8.4, 8.4], [9.2, 13], [8.9, 15]], 30); g.set(PANEL(Q.cream)); g.lathe([[8.9, 15], [8.3, 18.5]], 30); g.set(PANEL(Q.teal)); g.lathe([[8.3, 18.5], [6.6, 27], [5.6, 31]], 30); g.set(PANEL(Q.mango)); g.lathe([[5.6, 31], [6.1, 31.3], [6.1, 32.6], [5.4, 33], [4.6, 35.5], [2.6, 37], [2.2, 40], [2.8, 40.2], [2.8, 41.4], [0, 41.8]], 26)
    g.set(PANEL(Q.mango, 0.35)); g.at(T(0, 10.6, 0), () => g.torus(11.2, 1.0, 34, 9)); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, c = Math.cos(a), s = Math.sin(a); pipe(g, [[c * 11.2, 10, s * 11.2], [c * 10.6, 6.6, s * 10.6], [c * 8, 5.2, s * 8]], 0.42, Q.cream, 7, 20) }
    for (const y of [19.5, 26, 31]) ringPlat(g, y < 20 ? 8.2 : y < 27 ? 6.9 : 5.7, y, 1.6, 18)
    g.set(HOT(0.9)); for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * 6.283; g.at(mul(RY(-a), T(8.3, 3.2, 0)), () => g.at(RZ(-PI / 2), () => g.cyl(0.55, 0.55, 0.3, 10, 0.02))) }
    // bajantes
    for (const s of [-1, 1]) pipe(g, [[s * 3, 36, 0], [s * 6, 41, -1], [s * 13, 33, -3], [s * 15, 14, -4]], 1.15, s < 0 ? Q.cream : Q.red, 12, 9)
    // montacargas inclinado
    g.set(PANEL(Q.ink)); truss(g, [0, 0, -30], [0, 38, -5], 3, 0.3, 16); g.set(P(Q.red)); g.at(T(0, 17, -17), () => g.box(3, 2.6, 3, 0.3))
  })
  for (const [x, z, c] of [[-17, -6, Q.teal], [-24, -10, Q.cream], [17, -6, Q.teal]] as [number, number, string][]) g.at(T(x, 0, z), () => { g.set(CONC('#5D5066')); g.cyl(4.6, 4.4, 1.6, 20, 0.2); g.set(PANEL(c)); g.at(T(0, 1.6, 0), () => g.lathe([[3.5, 0], [3.5, 16], [3.9, 16.3], [3.9, 17.2], [3.5, 17.6], [3.2, 19.4], [1.9, 21.2], [0, 21.8]], 24)); g.set(PANEL(Q.red)); for (const y of [5, 11]) g.at(T(0, 1.6 + y, 0), () => g.lathe([[3.5, 0], [3.66, 0.1], [3.66, 1], [3.5, 1.1]], 24)); ringPlat(g, 3.6, 15, 1, 12) })
}
/** rotopala: cuerpo; la rueda va aparte (centro devuelto) */
export function excavator(g: G): V3 {
  for (const x of [-4.6, 4.6]) { g.set(mt('#2C2838', 0.75, 0, 0, DET.RUBBER)); g.at(T(x, 0, 0), () => { g.box(3, 2.6, 15, 1.1); g.set(METAL('#77708A', 0.5)); for (let z = -5.5; z <= 5.5; z += 2.2) for (const s of [-1, 1]) g.at(mul(T(s * 1.45, 1.25, z), RZ(-s * PI / 2)), () => g.cyl(0.8, 0.7, 0.3, 12, 0.04)) }) }
  g.set(PANEL(Q.ink)); g.at(T(0, 2.2, 0), () => g.box(9, 1.4, 9, 0.3)); g.set(METAL('#CBB992')); g.at(T(0, 3.6, 0), () => g.cyl(4.4, 4.2, 1.3, 26, 0.1))
  g.set(PANEL(Q.mango)); g.at(T(0, 4.9, -1), () => g.box(10, 4.6, 13, 0.5, 3)); g.set(HAZ()); g.at(T(0, 4.9, -1), () => g.box(10.2, 0.8, 13.2, 0.1)); g.set(GLOW('#FFD98A', 0.55)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.at(T(s * 5.05, 7.1, -5.6 + i * 3), () => g.box(0.14, 1.3, 1.9, 0.03))
  g.set(PANEL(Q.teal)); g.at(T(3, 9.5, 3), () => { g.box(4, 3.2, 4.4, 0.35); g.set(K.GLASS('#4A8AA0')); g.at(T(0, 1, 0.4), () => g.box(4.1, 1.5, 3.9, 0.1)) })
  g.set(PANEL(Q.teal)); truss(g, [0, 8.5, 5], [0, 12.5, 31], 3.4, 0.4, 9); g.set(PANEL(Q.cream)); truss(g, [0, 9.5, -7], [0, 13, -25], 3, 0.36, 7); g.set(PANEL(Q.red)); g.at(T(0, 9.8, -25), () => g.box(7, 5.4, 5.6, 0.5)); g.set(HAZ()); g.at(T(0, 9.7, -25), () => g.box(7.2, 0.9, 5.8, 0.1))
  g.set(PANEL(Q.cream)); for (const x of [-3, 3]) K.beam(g, [x, 9.5, -3], [x * 0.3, 27, -2], 0.8); g.set(METAL('#3A344A')); for (const x of [-0.8, 0.8]) { K.beam(g, [x, 27, -2], [x, 14, 30], 0.2, 0.2, 0); K.beam(g, [x, 27, -2], [x, 15, -25], 0.2, 0.2, 0) } g.set(mt('#FF4A2A', 0.5, 0, 1)); g.at(T(0, 27.6, -2), () => g.sphere(0.6, 0.6, 0.6, 8, 6))
  g.set(PANEL(Q.ink)); for (const x of [-2.6, 2.6]) g.at(T(x, 10.8, 32), () => g.box(0.8, 3.4, 5, 0.2))
  return [0, 12.4, 33.5]
}
export function bucketWheel(): G { const g = new G(), R = 7.4; for (const x of [-1.5, 1.5]) { g.set(PANEL(Q.red)); g.at(mul(T(0, 0, x), RX(PI / 2)), () => g.torus(R, 0.42, 36, 7)); g.set(PANEL(Q.cream)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; K.beam(g, [0, 0, x], [Math.cos(a) * R, Math.sin(a) * R, x], 0.42, 0.42, 0.04) } } g.set(METAL('#D8C48E', 0.3)); g.at(mul(T(0, 0, -2.6), RX(PI / 2)), () => g.cyl(1.3, 1.3, 5.2, 18, 0.1)); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.at(mul(RZ(a), T(R + 0.7, 0, 0)), () => { g.set(PANEL(Q.mango)); g.box(2.2, 2.0, 3.2, 0.3, 0, true); g.set(METAL('#8A8296', 0.35)); g.at(T(0.9, 1.0, 0), () => { for (const z of [-1.2, -0.4, 0.4, 1.2]) g.at(mul(T(0, 0, z), RZ(-0.5)), () => g.box(0.3, 0.9, 0.34, 0.08)) }); g.set(mt('#F2C437', 0.8, 0, 0, DET.SAND)); g.at(T(0.2, -0.9, 0), () => g.box(1.7, 0.5, 2.7, 0.2, 0, true)) }) } return g }
export function trolley(): G { const g = new G(); g.set(PANEL(Q.ink)); g.at(T(0, 0.35, 0), () => g.box(2.7, 0.5, 2.4, 0.12)); g.set(METAL('#B9AFA6')); for (const x of [-0.9, 0.9]) for (const z of [-1.15, 1.15]) g.at(mul(T(x, 0.35, z - 0.12), RX(PI / 2)), () => g.cyl(0.36, 0.36, 0.24, 12, 0.04)); g.set(HAZ()); g.at(T(0, 0.4, 0), () => g.box(2.85, 0.32, 2.5, 0.04)); g.set(PANEL(Q.teal)); g.at(T(0, 0.85, 0), () => g.lathe([[0.75, 0], [1.05, 0.5], [1.18, 1.4], [1.28, 1.42], [1.28, 1.62], [1.08, 1.62], [1.02, 1.3]], 18)); g.set(HOT(0.95)); g.at(T(0, 2.2, 0), () => g.lathe([[1.05, 0], [0.5, 0.12], [0, 0.16]], 16)); 
  g.set(P('#FFFFFF')); for (const x of [-0.42, 0.42]) for (const s of [1, -1]) { g.set(P('#FFF6E0')); g.at(T(x, 1.75, s * 1.12), () => g.sphere(0.27, 0.32, 0.14, 12, 8)); g.set(P('#17142A', 0.2)); g.at(T(x * 0.9, 1.72, s * 1.23), () => g.sphere(0.12, 0.16, 0.07, 8, 6)) } g.set(mt('#FF4A2A', 0.5, 0, 1)); for (const x of [-1.2, 1.2]) g.at(T(x, 0.95, 1), () => g.sphere(0.16, 0.2, 0.16, 7, 5)); return g }
/** robot obrero; ex por vértice: (brazo -1/0/1, x pivote, y pivote, cabeza) */
export function robot(v: number, lo = false): { g: G; ex: (p: number) => number[] }[] {
  const n = (hi: number, l: number) => lo ? l : hi, bv = (b: number) => lo ? 0 : b, c = [Q.yel, Q.teal, Q.cream][v], c2 = [Q.teal, Q.red, Q.red][v], out: { g: G; k: number[] }[] = [], b = new G(), h = new G()
  b.set(PANEL(Q.ink)); for (const x of [-0.24, 0.24]) { b.at(T(x, 0, 0.05), () => b.box(0.3, 0.2, 0.5, bv(0.07))); b.set(METAL('#9A93A8')); b.at(T(x, 0.2, 0), () => b.cyl(0.09, 0.09, 0.4, n(7, 4), 0)); b.set(PANEL(Q.ink)) }
  b.set(P(c, 0.34)); b.at(T(0, 0.55, 0), () => b.lathe([[0, 0], [0.38, 0.02], [0.5, 0.2], [0.52, 0.6], [0.42, 0.84], [0.2, 0.92], [0, 0.92]], n(14, 8))); b.set(HAZ()); b.at(T(0, 0.78, 0), () => b.lathe([[0.5, 0], [0.55, 0.02], [0.55, 0.16], [0.5, 0.18]], n(14, 8))); b.set(HOT(0.7)); b.at(T(0, 1.12, 0.45), () => b.sphere(0.12, 0.12, 0.08, n(8, 5), n(5, 3)))
  h.set(P(v === 2 ? Q.teal : Q.cream, 0.32)); h.at(T(0, 1.5, 0), () => h.box(0.86, 0.62, 0.7, bv(0.2))); h.set(P('#1B1A2E', 0.12)); h.at(T(0, 1.58, 0.31), () => h.box(0.68, 0.42, 0.12, bv(0.05))); h.set(GLOW('#7DF6E4', 0.8)); for (const x of [-0.16, 0.16]) h.at(T(x, 1.82, 0.385), () => h.sphere(0.085, 0.12, 0.03, n(8, 5), n(5, 3))); h.at(T(0, 1.655, 0.385), () => h.box(0.2, 0.035, 0.03, 0)); h.set(P(c2, 0.34)); h.at(T(0, 2.08, 0), () => h.lathe([[0.62, 0], [0.62, 0.06], [0.42, 0.09], [0.38, 0.27], [0.2, 0.38], [0, 0.4]], n(14, 8))); h.set(GLOW('#FFE9B0', 0.9)); h.at(T(0, 2.25, 0.36), () => h.sphere(0.1, 0.1, 0.07, n(7, 4), n(5, 3)))
  out.push({ g: b, k: [0, 0, 0, 0] }, { g: h, k: [0, 0, 1.45, 1] })
  for (const s of [-1, 1]) { const a = new G(); a.set(METAL('#9A93A8')); a.tube([[s * 0.5, 1.22, 0], [s * 0.72, 0.98, 0.02], [s * 0.74, 0.66, 0.08]], 0.075, n(6, 4)); a.set(P(c2, 0.34)); a.at(T(s * 0.5, 1.22, 0), () => a.sphere(0.15, 0.15, 0.15, n(8, 5), n(6, 3))); a.set(PANEL(Q.ink)); a.at(T(s * 0.74, 0.56, 0.1), () => a.box(0.24, 0.24, 0.24, bv(0.06), 0, true)); if (s > 0 && v !== 1) { a.set(METAL('#C9C0B6', 0.25)); a.at(T(s * 0.74, 0.28, 0.1), () => a.box(0.1, 0.62, 0.07, bv(0.02), 0, true)); a.at(T(s * 0.74, -0.06, 0.1), () => a.box(0.34, 0.14, 0.09, bv(0.03), 0, true)) } out.push({ g: a, k: [s, s * 0.5, 1.22, 0] }) }
  return out.map(o => ({ g: o.g, ex: () => o.k }))
}
const cl01 = (v: number) => Math.max(0, Math.min(1, v))
/** columna de basalto hexagonal; nb = altura de las seis vecinas, para no dibujar lo que tapan */
export function hexCol(g: G, x: number, z: number, r: number, y0: number, y1: number, cA: V3, cB: V3, cT: V3, yaw = 0, nb?: number[], bisel = true) {
  const n = 6, q = (i: number, R: number, y: number): V3 => { const a = i / n * 6.28319 + yaw; return [x + Math.cos(a) * R, y, z + Math.sin(a) * R] }, b = bisel ? Math.min(0.22, r * 0.12) : 0, ym = y0 + (y1 - y0) * 0.5
  for (let i = 0; i < n; i++) { const lo = Math.max(y0, (nb?.[i] ?? -99) - 0.6), k = cl01((lo - y0) / Math.max(0.1, ym - y0)), c0 = mixc(cA, cB, k); if (lo < y1 - b - 0.05) { g.quad(q(i, r, lo), q(i, r, y1 - b), q(i + 1, r, y1 - b), q(i + 1, r, lo), [c0, cB, cB, c0]) } if (bisel) g.quad(q(i, r, y1 - b), q(i, r - b, y1), q(i + 1, r - b, y1), q(i + 1, r, y1 - b), [cT, cT, cT, cT]) }
  for (let i = 1; i < n - 1; i++) g.tri(q(0, r - b, y1), q(i + 1, r - b, y1), q(i, r - b, y1), [cT, cT, cT])
}
export { G, mt, hex, mixc, T, S, RX, RY, RZ, mul, basis, add, sub, nrm, len, cross, K, C, P, PANEL, METAL, CONC, GLOW, type V3, type M4, type Mt }
