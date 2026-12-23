// Piezas de escenografía reutilizables. Todas dibujan en el G recibido, con origen en el suelo y +Z hacia la pista.
import opentype from 'opentype.js'
import { readFileSync } from 'fs'
import { G, mt, hex, mixc, T, S, RX, RY, RZ, mul, basis, nrm, sub, cross, add, len, type V3, type M4, type Mt, earclip } from './builder'
import { rng } from './sdf'
import { DET } from '../../client/render/textures'
export const C = { ink: '#1B1A2E', cream: '#F7E8CC', red: '#F0432A', mango: '#FFB01F', teal: '#12A7A0', blue: '#2B4BD8', pink: '#FF7DA8', white: '#F4F1EA', steel: '#8C97A6', dark: '#33384A', tdark: '#0C5F66', wood: '#A9673C', green: '#6DB33F' }
export const P = (c: string | V3, ro = 0.42, em = 0) => mt(c, ro, 0, em, DET.PAINT)
export const METAL = (c: string | V3 = C.steel, ro = 0.32) => mt(c, ro, 0.9, 0, DET.PANEL)
export const PANEL = (c: string | V3, ro = 0.4) => mt(c, ro, 0.0, 0, DET.PANEL)
export const CONC = (c: string | V3 = '#CFC7B8', ro = 0.75) => mt(c, ro, 0, 0, DET.CONCRETE)
export const GLOW = (c: string | V3, e = 0.6) => mt(c, 0.5, 0, e, DET.FLAT)
export const RUB = (c: string | V3 = '#23232B') => mt(c, 0.8, 0, 0, DET.RUBBER)
export const GLASS = (c: string | V3 = '#2A4A5E') => mt(c, 0.08, 0.6, 0, DET.FLAT)

const font = opentype.parse(readFileSync(new URL('../fonts/BowlbyOne.ttf', import.meta.url)).buffer as ArrayBuffer)
/** quita puntos casi alineados de un contorno cerrado (Douglas-Peucker): si están muy juntos, el bisel se cruza y rellena esquinas */
const poda = (p: [number, number][], tol: number): [number, number][] => {
  const n = p.length; let b = 0, bd = -1; for (let i = 1; i < n; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > bd) { bd = d; b = i } }
  const q = [...p, p[0]], keep = new Set([0, b]), rec = (a: number, c: number) => { let m = -1, md = tol; const [x0, y0] = q[a], dx = q[c][0] - x0, dy = q[c][1] - y0, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < c; i++) { const d = Math.abs((q[i][0] - x0) * dy - (q[i][1] - y0) * dx) / l; if (d > md) { md = d; m = i } } if (m > 0) { keep.add(m); rec(a, m); rec(m, c) } }
  rec(0, b); rec(b, n); const o = [...keep].sort((x, y) => x - y).map(i => p[i]); return o.length > 2 ? o : p
}
/** texto extruido centrado en x, base en y=0, mirando a +Z */
export function text(g: G, s: string, size: number, depth: number, o: { shear?: number; bev?: number; side?: Mt; width?: number } = {}) {
  const path = font.getPath(s, 0, 0, size) as any, conts: [number, number][][] = []; let cur: [number, number][] = []; const st = 5
  let lx = 0, ly = 0; const add2 = (x: number, y: number) => { const p: [number, number] = [x + (o.shear ?? 0) * -y, -y]; const l = cur[cur.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > size * 0.004) cur.push(p) }
  for (const c of path.commands) { if (c.type === 'M') { cur = []; conts.push(cur); add2(c.x, c.y) } else if (c.type === 'L') add2(c.x, c.y); else if (c.type === 'Q') for (let i = 1; i <= st; i++) { const t = i / st, u = 1 - t; add2(u * u * lx + 2 * u * t * c.x1 + t * t * c.x, u * u * ly + 2 * u * t * c.y1 + t * t * c.y) } else if (c.type === 'C') for (let i = 1; i <= st; i++) { const t = i / st, u = 1 - t; add2(u ** 3 * lx + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x, u ** 3 * ly + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y) } if (c.x !== undefined) { lx = c.x; ly = c.y } }
  const area = (p: [number, number][]) => p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1] }, 0) / 2
  const cl = conts.map(c => { const f = c[0], l = c[c.length - 1]; if (c.length > 2 && Math.hypot(f[0] - l[0], f[1] - l[1]) < size * 0.004) c.pop(); return c }).filter(c => c.length > 2)
  let x0 = 1e9, x1 = -1e9; for (const c of cl) for (const p of c) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]) }
  const sc = o.width ? o.width / (x1 - x0) : 1, out = cl.filter(c => area(c) < 0), hol = cl.filter(c => area(c) > 0)
  // en TrueType el contorno exterior va en horario (y invertida => según signo); normaliza
  const inside = (p: [number, number], q: [number, number][]) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r }
  const [ext, inn] = out.length && hol.some(h => inside(h[0], out[0])) || out.length >= hol.length ? [out, hol] : [hol, out]
  g.at(mul(S(sc, sc, 1), T(-(x0 + x1) / 2, 0, 0)), () => { for (const e of ext) { const tol = size * .011, E = poda(area(e) > 0 ? e : [...e].reverse(), tol); const H = inn.filter(h => inside(h[0], e)).map(h => poda(area(h) < 0 ? h : [...h].reverse(), tol)); g.extrude(E as any, depth, o.bev ?? size * 0.02, H as any) } })
  return (x1 - x0) * sc
}
/** viga entre dos puntos, sección cuadrada */
export function beam(g: G, a: V3, b: V3, w: number, h = w, bev = 0.02) { const f = sub(b, a), l = len(f), z = nrm(f); let u: V3 = [0, 1, 0]; if (Math.abs(z[1]) > 0.95) u = [1, 0, 0]; const x = nrm(cross(u, z)), y = cross(z, x); g.at(basis(x, y, z, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]), () => g.box(w, h, l, Math.min(bev, w * .3), 0, true)) }
export function truss(g: G, a: V3, b: V3, s: number, th = 0.12, bays = 0) {
  const f = sub(b, a), l = len(f), z = nrm(f); let u: V3 = [0, 1, 0]; if (Math.abs(z[1]) > 0.95) u = [0, 0, 1]; const x = nrm(cross(u, z)), y = cross(z, x), n = bays || Math.max(2, Math.round(l / (s * 1.3))), h = s / 2
  const q = (i: number, t: number): V3 => { const c = [[-h, -h], [h, -h], [h, h], [-h, h]][i & 3]; return [a[0] + z[0] * l * t + x[0] * c[0] + y[0] * c[1], a[1] + z[1] * l * t + x[1] * c[0] + y[1] * c[1], a[2] + z[2] * l * t + x[2] * c[0] + y[2] * c[1]] }
  for (let i = 0; i < 4; i++) beam(g, q(i, 0), q(i, 1), th * 1.35)
  for (let k = 0; k <= n; k++) for (let i = 0; i < 4; i++) { if (k < n) beam(g, q(i + (k & 1), k / n), q(i + 1 - (k & 1), (k + 1) / n), th * 0.75, th * 0.75, 0); if (k % 2 === 0) beam(g, q(i, k / n), q(i + 1, k / n), th * 0.75, th * 0.75, 0) }
}
/** módulo de grada: ancho w (x), mira a +Z; devuelve asientos en local */
export function stand(g: G, w: number, tiers: number, o: { c1: string; c2: string; roof?: boolean; base?: number; seed?: number }): V3[] {
  const td = 0.95, th = 0.52, base = o.base ?? 2.6, D = tiers * td, H = base + tiers * th, seats: V3[] = [], R = rng(o.seed ?? 5)
  g.set(CONC('#D9CDB8')); g.at(T(0, 0, -0.4), () => g.box(w, base, 0.9, 0.08, 2.5))
  g.set(P(o.c1)); g.at(T(0, base - 0.75, 0.08), () => g.box(w, 0.62, 0.12, 0.03)); g.set(P(o.c2)); g.at(T(0, base - 0.98, 0.08), () => g.box(w, 0.16, 0.12, 0.03))
  for (let i = 0; i < tiers; i++) {
    const y = base + i * th, z = -0.85 - i * td
    g.set(CONC(i % 2 ? '#C9BDA8' : '#D6CAB5')); g.at(T(0, y - 0.5, z - td / 2 + 0.02), () => g.box(w, 0.5, td + 0.02, 0.02, 4))
    g.set(P(i % 6 < 3 ? o.c1 : o.c2, 0.5)); for (const [a, b] of [[-w / 2 + 0.5, -w / 6 - 0.45], [-w / 6 + 0.45, w / 6 - 0.45], [w / 6 + 0.45, w / 2 - 0.5]]) { g.at(T((a + b) / 2, y, z - 0.52), () => g.box(b - a, 0.22, 0.42, 0.04)); for (let x = a + 0.3; x < b; x += 0.62) if (R() < 0.86) seats.push([x + (R() - 0.5) * 0.14, y + 0.12, z - 0.45]) }
  }
  // costados, trasera
  g.set(PANEL(C.cream)); for (const s of [-1, 1]) { const pr: [number, number][] = [[0.05, 0], [0.05, base + 0.1], [-D - 0.8, H + 0.6], [-D - 0.8, 0]]; g.at(mul(T(s * (w / 2 + 0.12), 0, 0), RY(-Math.PI / 2)), () => g.extrude(s > 0 ? pr.map(p => [p[0], p[1]] as [number, number]).reverse() : [...pr].reverse(), 0.24, 0.03)) }
  g.at(T(0, 0, -D - 1.0), () => { g.set(PANEL(C.teal)); g.box(w + 0.4, H + 1.2, 0.3, 0.05, 3); g.set(P(C.cream)); g.at(T(0, H * 0.55, -0.12), () => g.box(w + 0.45, 0.7, 0.2, 0.04)); g.set(P(C.red)); g.at(T(0, H * 0.55 - 0.5, -0.12), () => g.box(w + 0.45, 0.3, 0.2, 0.04)) })
  if (o.roof) {
    const zr = -D - 0.4, yr = H + 6
    for (const x of [-w / 2 + 1.2, 0, w / 2 - 1.2]) { g.set(PANEL(C.cream, 0.35)); g.at(T(x, 0, zr), () => g.box(0.55, yr + 1.2, 0.8, 0.08, 3)); g.set(METAL('#E9E4DA')); truss(g, [x, yr + 0.2, zr], [x, yr + 2.0, 1.2], 0.7, 0.1); beam(g, [x, H + 1.5, zr], [x, yr + 1.2, zr * 0.35], 0.18) }
    // cubierta curva en franjas
    const n = 10, sec = (t: number): V3 => [0, yr + 0.75 + Math.sin(t * Math.PI * 0.62) * 1.7, zr - 1 + t * (D + 3.4)]
    for (let i = 0; i < n; i++) { const a = sec(i / n), b = sec((i + 1) / n); g.set(PANEL(i >= n - 3 ? (i === n - 2 ? C.cream : o.c1) : C.cream, 0.4)); const X = w / 2 + 0.4, k = Math.ceil(w / 5); for (let q = 0; q < k; q++) { const x0 = -X + 2 * X * q / k, x1 = -X + 2 * X * (q + 1) / k; g.quad([x0, a[1] + 0.16, a[2]], [x0, b[1] + 0.16, b[2]], [x1, b[1] + 0.16, b[2]], [x1, a[1] + 0.16, a[2]]); g.quad([x1, a[1], a[2]], [x1, b[1], b[2]], [x0, b[1], b[2]], [x0, a[1], a[2]]) } }
    const e = sec(1); g.set(P(C.red)); g.at(T(0, e[1] - 0.25, e[2]), () => g.box(w + 0.9, 0.75, 0.22, 0.06)); g.set(GLOW('#FFE9B8', 0.75)); for (let x = -w / 2 + 1; x < w / 2; x += 1.6) g.at(T(x, e[1] - 0.45, e[2] - 0.3), () => g.box(0.9, 0.12, 0.2, 0.02))
    for (const x of [-w / 2 + 1.2, w / 2 - 1.2]) flag(g, [x, yr + 2.6, zr - 0.6], 4.2, x < 0 ? C.mango : C.red)
  }
  return seats
}
export function flag(g: G, at: V3, h: number, c: string) { g.set(METAL('#DDD')); g.at(T(...at), () => g.cyl(0.06, 0.04, h, 6)); g.set(P(C.mango)); g.at(T(at[0], at[1] + h, at[2]), () => g.sphere(0.11, 0.11, 0.11, 8, 6)); flagsOut.push({ x: at[0], y: at[1] + h - 0.75, z: at[2], c, M: g.M }) }
export const flagsOut: { x: number; y: number; z: number; c: string; M: M4 }[] = []
export function lamp(g: G, h = 15) {
  g.set(PANEL(C.cream)); g.cyl(0.55, 0.42, 0.9, 10); g.set(METAL('#E4DED2')); g.at(T(0, 0.9, 0), () => g.cyl(0.24, 0.15, h - 0.9, 10)); g.at(mul(T(0, h, 0.15), RX(0.5)), () => { g.set(PANEL(C.teal)); g.box(3.6, 1.7, 0.22, 0.06, 0, true); g.set(GLOW('#FFF1CF', 0.95)); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.at(T(-1.3 + i * 0.87, -0.4 + j * 0.8, 0.14), () => { g.at(RX(Math.PI / 2), () => g.cyl(0.3, 0.3, 0.1, 10, 0.03)) }) })
}
export function tires(g: G, n: number, h: number, c1: string, c2: string) { for (let i = 0; i < n; i++) for (let j = 0; j < h; j++) { g.set(mt((i + j) % 2 ? c1 : c2, 0.7, 0, 0, DET.RUBBER)); g.at(T((i - (n - 1) / 2) * 0.86, j * 0.3 + 0.15, 0), () => g.torus(0.29, 0.145, 12, 6)) } }
/** valla publicitaria: devuelve rect para decal */
export function board(g: G, w: number, h: number, y: number, c = C.cream) { g.set(METAL('#CFC8BC')); for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) { g.at(T(x, 0, -0.18), () => g.box(0.24, y + h, 0.24, 0.03)); beam(g, [x, 0, -1.5], [x, y + h * 0.6, -0.2], 0.14) } g.set(PANEL(c)); g.at(T(0, y - 0.12, 0), () => g.box(w + 0.3, h + 0.24, 0.16, 0.04)) }

// ---------- vegetación ----------
export function palm(seed: number, o: { h?: number; trunk?: string; leaf?: [string, string]; fr?: number; segs?: number } = {}): { wood: G; leaf: G } {
  const R = rng(seed), h = o.h ?? 8.5, w = new G(), l = new G(), bend = 0.9 + R() * 1.6, dir = R() * 6.28, pt = (t: number): V3 => [Math.cos(dir) * bend * t * t, h * t, Math.sin(dir) * bend * t * t]
  const lod = o.segs === undefined ? 0 : o.segs > 4 ? 1 : 2, Rp = rng(seed + 100); w.crease = 0.75; const seg = [13, 7, 4][lod]
  for (let i = 0; i < seg; i++) { const a = pt(i / seg), b = pt((i + 1) / seg), r = 0.34 * (1 - i / seg * 0.52) + (i === 0 ? 0.14 : 0); w.set(mt(mixc(hex(o.trunk ?? '#9C6B4A'), hex('#D8A878'), (i % 2) * 0.35 + R() * 0.12), 0.8, 0, 0, DET.BARK)); w.at(basis([1, 0, 0], nrm(sub(b, a)), nrm(cross([1, 0, 0], nrm(sub(b, a)))), a), () => w.lathe(lod > 1 ? [[r, 0], [r * 0.92, len(sub(b, a))]] : lod ? [[r * 0.88, 0], [r * 1.1, len(sub(b, a))]] : [[r * 0.86, 0], [r * 1.12, len(sub(b, a)) * 0.82], [r * 0.8, len(sub(b, a))]], [9, 6, 5][lod])) }
  const top = pt(1), n = o.fr ?? 9, [ca, cb] = o.leaf ?? ['#17683A', '#A6D13C'], m = [7, 4, 2][lod], ln: { t: number; n: V3 }[] = []
  l.crease = 0.9
  w.set(mt('#E08A2C', 0.45, 0, 0, DET.PAINT)); if (lod < 2) for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; w.at(T(top[0] + Math.cos(a) * 0.34, top[1] - 0.32 - (i % 2) * 0.12, top[2] + Math.sin(a) * 0.34), () => w.sphere(0.23, 0.26, 0.23, lod ? 5 : 9, lod ? 4 : 7)) }
  const c0 = hex(ca), c1 = mixc(hex(ca), hex(cb), 0.42), c2 = hex(cb), osc = mixc(c0, [0.02, 0.06, 0.08], 0.55)
  // cada hoja: dos paños anchos doblados por el nervio, con dientes en el borde, que suben y se doblan hacia el suelo
  const hoja = (a: number, L: number, up: number, cae: number, W: number, seca: boolean) => {
    const dx = Math.cos(a), dz = Math.sin(a), sx: V3 = [-dz, 0, dx], q = (t: number): V3 => { const r = L * (t - 0.16 * t * t * t); return [top[0] + dx * r, top[1] + 0.05 + L * (up * t - cae * t * t), top[2] + dz * r] }
    const wd = (t: number) => W * Math.min(1, 0.22 + t * 3.1) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.7), tono = Rp() * 0.22
    const col = (t: number, e: number): V3 => { if (seca) return mixc(hex('#6B4526'), hex('#B98A46'), t * 0.7 + e * 0.3); const v = mixc(c0, c1, Math.min(1, t * 1.1 + tono + e * 0.25)); return mixc(mixc(osc, v, Math.min(1, 0.12 + t * 3.4)), c2, Math.max(0, t - 0.45) * (0.55 + e * 0.75)) }
    for (let k = 0; k < m; k++) {
      const t0 = 0.03 + k / m * 0.97, t1 = 0.03 + (k + 1) / m * 0.97, A = q(t0), B = q(t1), ult = k === m - 1, w0 = wd(t0 + (t1 - t0) * 0.3), w1 = ult ? 0 : wd(t1) * 1.06, pl = 0.42
      l.set(mt(c1, 0.42, 0, 0.35 + t0 * 0.6, DET.PAINT))
      for (const s of [-1, 1]) {
        const j = (R() - 0.5) * 0.1, P0 = add(add(q(t0 + (t1 - t0) * 0.22), sx, s * w0), [0, -w0 * pl, 0]), P1 = ult ? q(1.0) : add(add(q(t1 + (t1 - t0) * (0.24 + j)), sx, s * w1), [0, -w1 * pl - 0.04, 0]), t00 = l.tris, cA = col(t0, 0), cB = col(t1, 0), cP = col(t0, 0.7), cQ = col(t1, 1)
        if (s > 0) { l.tri(A, P0, P1, [cA, cP, cQ]); if (!ult) l.tri(A, P1, B, [cA, cQ, cB]) } else { l.tri(A, P1, P0, [cA, cQ, cP]); if (!ult) l.tri(A, B, P1, [cA, cB, cQ]) }
        const F = nrm(sub(B, A)), N0 = nrm(cross(F, sx)), up2: V3 = N0[1] < 0 ? [-N0[0], -N0[1], -N0[2]] : N0; for (let z = t00; z < l.tris; z++) ln.push({ t: z, n: nrm(add(add(up2, sx, s * 0.55), [dx, 0, dz], 0.18)) })
      }
      if (lod === 0 && !seca && !ult) { const t00 = l.tris, r = 0.05 * (1 - t0 * 0.75), r1 = 0.05 * (1 - t1 * 0.75), cn = mixc(c2, [1, 0.95, 0.62], 0.35), cd = mixc(cn, c1, 0.35); l.quad(add(add(A, sx, -r), [0, 0.02, 0]), add(add(B, sx, -r1), [0, 0.02, 0]), add(add(B, sx, r1), [0, 0.02, 0]), add(add(A, sx, r), [0, 0.02, 0]), [cd, cn, cn, cd]); for (let z = t00; z < l.tris; z++) ln.push({ t: z, n: [0, 1, 0] }) }
    }
  }
  const g0 = Rp() * 6.28; for (let i = 0; i < n; i++) { const alta = i % 3 === 0; hoja(g0 + i / n * 6.2832 + (Rp() - 0.5) * 0.28, (alta ? 3.3 : 4.1) + Rp() * 0.6, alta ? 0.78 : i % 3 === 1 ? 0.5 : 0.3, (alta ? 0.86 : 0.88) + Rp() * 0.12, 0.74 + Rp() * 0.12, false) }
  if (lod < 2) for (let i = 0; i < 3; i++) hoja(g0 + 0.5 + i * 2.1 + Rp() * 0.5, 1.7 + Rp() * 0.4, -0.35, 0.75, 0.3, true)
  ;(l as any).leafN = ln; return { wood: w, leaf: l }
}
/** árbol de copa en nubes con hojas de geometría real */
export function puffy(seed: number, o: { h?: number; r?: number; c: [string, string, string]; trunk?: string; blobs?: number; leaves?: number; lod?: number }): { wood: G; leaf: G } {
  const R = rng(seed), h = o.h ?? 6, r = o.r ?? 2.6, w = new G(), l = new G(); w.crease = 0.8
  const [c0, c1, c2] = o.c.map(hex), bl: { c: V3; r: number }[] = [{ c: [0, h, 0], r }]
  const nb = o.blobs ?? 5; for (let i = 0; i < nb; i++) { const a = i / nb * 6.283 + R() * 0.7, q = r * (0.72 + R() * 0.2); bl.push({ c: [Math.cos(a) * q, h - r * 0.32 + (R() - 0.4) * r * 0.75, Math.sin(a) * q], r: r * (0.52 + R() * 0.2) }) }
  bl.push({ c: [r * 0.15, h + r * 0.62, -r * 0.1], r: r * 0.62 })
  w.set(mt(o.trunk ?? '#7A4B38', 0.85, 0, 0, DET.BARK)); const pts: V3[] = []; for (let i = 0; i <= 6; i++) pts.push([Math.sin(i * 0.8 + seed) * 0.16 * i / 3, i / 6 * h * 0.95, Math.cos(i * 0.7 + seed) * 0.14 * i / 3]); w.tube(pts, t => 0.42 * (1 - t * 0.55) + Math.max(0, 0.32 - t * 2.2), 9)
  for (let i = 1; i < 4; i++) w.tube([[0, h * 0.42, 0], add([0, h * 0.55, 0], bl[i].c, 0.28), [bl[i].c[0] * 0.8, bl[i].c[1] - 0.2, bl[i].c[2] * 0.8]], t => 0.17 * (1 - t * 0.5), 6)
  // núcleo oscuro
  const lod = o.lod ?? 0; l.crease = 3; for (const b of bl) { const hb = Math.max(0, Math.min(1, (b.c[1] - h + r) / (2 * r))); l.set(mt(lod > 1 ? mixc(mixc(c0, c1, 0.45 + hb * 0.5), c2, hb * 0.18) : lod ? mixc(c0, c1, 0.12) : mixc(c0, [0, 0, 0], 0.25), 0.8, 0, 0.3, DET.LEAF)); const e = lod > 1 ? 1.02 : 0.9; l.at(T(...b.c), () => l.sphere(b.r * e, b.r * e * 0.95, b.r * e, [9, 7, 6][lod], [6, 5, 4][lod])) }
  const N = o.leaves ?? 420, y0 = h - r * 1.1, y1 = h + r * 1.25; let k = 0
  const inside = (p: V3, me: number) => bl.some((b, i) => i !== me && Math.hypot(p[0] - b.c[0], p[1] - b.c[1], p[2] - b.c[2]) < b.r * 0.88)
  leafN.length = 0
  for (let i = 0; k < N && i < N * 6; i++) {
    const bi = Math.floor(R() * bl.length), b = bl[bi], u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), n: V3 = [Math.cos(a) * s, u, Math.sin(a) * s]; if (n[1] < -0.55) continue; const p = add(b.c, n, b.r * (0.9 + R() * 0.14)); if (inside(p, bi)) continue; k++
    const t = nrm(cross(n, [R() - 0.5, R() - 0.2, R() - 0.5])), v = cross(n, t), z = r * (0.2 + R() * 0.12) * [1, 1.35, 2][lod], lift = 0.35 + R() * 0.5, tip = add(add(p, t, z * 1.25), n, z * lift), L1 = add(add(p, t, z * 0.5), v, z * 0.48), L2 = add(add(p, t, z * 0.5), v, -z * 0.48), md = add(add(p, t, z * 0.52), n, z * lift * 0.75)
    const hh = Math.max(0, Math.min(1, (p[1] - y0) / (y1 - y0))), cA = mixc(mixc(c0, c1, hh * 1.1 + R() * 0.25), c2, Math.max(0, hh - 0.55) * 1.4 * R() + (R() < 0.07 ? 0.5 : 0)); const mm = mt(cA, 0.55, 0, 0.8, DET.PAINT); l.set(mm); const dk = mixc(cA, c0, 0.35)
    if (lod) { l.tri(p, L2, tip, [dk, cA, cA]); l.tri(p, tip, L1, [dk, cA, cA]) } else { l.tri(p, L2, md, [dk, cA, cA]); l.tri(p, md, L1, [dk, cA, cA]); l.tri(L2, tip, md, [cA, cA, cA]); l.tri(md, tip, L1, [cA, cA, cA]) } const nt = lod ? 2 : 4; for (let q = 0; q < nt; q++) leafN.push({ t: l.tris - nt + q, n: nrm(add(n, nrm(sub(p, [0, h - r * 0.4, 0])), 0.8)) })
  }
  ;(l as any).leafN = leafN.slice(); return { wood: w, leaf: l }
}
const leafN: { t: number; n: V3 }[] = []
/** mata de hierba */
export function tuft(seed: number, c: [string, string], n = 7, h = 0.62): G { const R = rng(seed), g = new G(); g.crease = 0.1; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = R() * 0.26, H = h * (0.55 + R() * 0.6), b = 0.12 + R() * 0.32, x = Math.cos(a) * r, z = Math.sin(a) * r, d = R() * 6.283, w = 0.055 + R() * 0.03, sx = -Math.sin(d) * w, sz = Math.cos(d) * w, mx = x + Math.cos(d) * b * 0.4, mz = z + Math.sin(d) * b * 0.4, ex = x + Math.cos(d) * b, ez = z + Math.sin(d) * b, c0 = hex(c[0]), c1 = mixc(hex(c[0]), hex(c[1]), 0.6), c2 = hex(c[1]); g.set(mt(c0, 0.6, 0, 1, DET.FLAT)); g.quad([x - sx, 0, z - sz], [x + sx, 0, z + sz], [mx + sx * .8, H * .6, mz + sz * .8], [mx - sx * .8, H * .6, mz - sz * .8], [c0, c0, c1, c1]); g.tri([mx - sx * .8, H * .6, mz - sz * .8], [mx + sx * .8, H * .6, mz + sz * .8], [ex, H, ez], [c1, c1, c2]) } return g }
export { mt, hex, mixc, T, S, RX, RY, RZ, mul, basis }
