import type { Atajo } from './atajo'
// Circuito = cinta 3D muestreada cada ~1 m, con marco (F,R,U), ancho, arcenes, bordes y huecos.
export const EDGE_WALL = 0, EDGE_OPEN = 1
export const SURF_ASPHALT = 0, SURF_METAL = 1, SURF_ICE = 2, SURF_GLASS = 3

export interface Feat {
  t: 'boost' | 'items' | 'nuts' | 'ramp' | 'hazard'
  /** posición dentro del tramo 0..1 */
  at: number
  lat?: number; n?: number; w?: number; len?: number; h?: number; spread?: number
  kind?: string; amp?: number; period?: number; phase?: number; r?: number
}
export interface Seg {
  len: number
  /** grados; + = izquierda */
  turn?: number
  /** subida total del tramo y pendiente al final del tramo (dy/ds) */
  dy?: number; g?: number
  /** peralte en grados hacia el interior de la curva */
  bank?: number
  w?: number
  /** arcén izq/der en metros */
  sl?: number; sr?: number
  el?: number; er?: number
  gap?: boolean
  surf?: number
  /** giro completo alrededor del eje (sacacorchos), grados. En pistas libres se acumula: 180 deja la pista boca abajo */
  roll?: number
  /** solo pistas libres: cabeceo del tramo en grados, + = la pista se levanta hacia el techo del piloto */
  pitch?: number
  /** rizo vertical: radio; len se ignora */
  loop?: number; loopShift?: number
  flex?: boolean
  zone?: string
  /** gravedad relativa en el aire */
  grav?: number
  f?: Feat[]
}
export interface TrackDef { id: string; start: { x: number; y: number; z: number; heading: number }; segs: Seg[]; defW: number
  /** cinta libre en 3D: cada tramo gira en el marco del piloto (`turn`, `pitch`, `roll`), sin suelo ni horizonte. `len` y giros salen de tools/cerrar.ts, que hace que cierre */
  free?: boolean
  atajos?: AtajoDef[] }
/** ver shared/atajo.ts. s0/s1: metros de la pista donde empieza y acaba; l0/l1: lado (-1 izquierda, 1 derecha); alto: arco de altura; abierto: parte del recorrido sin barandilla; turbo, rampa: dónde, 0..1 */
export interface AtajoDef { s0: number; l0: -1 | 1; s1: number; l1: -1 | 1; w?: number; alto?: number; junta?: number; tenso?: number; abierto?: [number, number]; turbo?: number[]; rampa?: number[] }

export interface Boost { s: number; lat: number; len: number; hw: number }
export interface Ramp { s0: number; len: number; h: number; lat: number; hw: number }
export interface ItemBox { s: number; lat: number; x: number; y: number; z: number }
export interface Hazard { s: number; lat: number; amp: number; period: number; phase: number; r: number; kind: string }
export interface Frame { px: number; py: number; pz: number; fx: number; fy: number; fz: number; rx: number; ry: number; rz: number; ux: number; uy: number; uz: number; w: number }

const D2R = Math.PI / 180
const smooth = (t: number) => t * t * (3 - 2 * t)

function boxFilter(a: Float64Array, rad: number, passes = 2) {
  const n = a.length
  for (let p = 0; p < passes; p++) {
    const src = a.slice(); let sum = 0
    for (let i = -rad; i <= rad; i++) sum += src[(i + n * 4) % n]
    for (let i = 0; i < n; i++) { a[i] = sum / (2 * rad + 1); sum += src[(i + rad + 1) % n] - src[(i - rad + n * 4) % n] }
  }
}

export class Track {
  n = 0; length = 0; ds = 1
  P!: Float32Array; F!: Float32Array; R!: Float32Array; U!: Float32Array
  W!: Float32Array; SL!: Float32Array; SR!: Float32Array
  EL!: Uint8Array; ER!: Uint8Array; solid!: Uint8Array; surf!: Uint8Array; grav!: Float32Array
  /** curvatura lateral (1/m, + izquierda), suavizada */
  K!: Float32Array
  /** línea de carrera (lateral) y velocidad recomendada 0..1 para bots */
  line!: Float32Array
  zones: { name: string; s0: number; s1: number }[] = []
  gaps: { s0: number; s1: number }[] = []
  boosts: Boost[] = []; ramps: Ramp[] = []; boxes: ItemBox[] = []; hazards: Hazard[] = []
  nuts: ItemBox[] = []
  segStart: number[] = []
  atajos: Atajo[] = []
  /** la cinta por la que se va: la pista (-1) o uno de sus atajos */
  via(r: number): Track { return r < 0 ? this : this.atajos[r] ?? this }
  /** s de la pista para una s medida en la vía r */
  comun(r: number, s: number) { const a = r < 0 ? undefined : this.atajos[r]; return a ? this.wrap(a.principal(s)) : s }
  closeErr = 0

  constructor(public def: TrackDef) { if (!def.segs.length) return; if (def.free) this.buildFree(); else this.build() }

  /** recorre la cinta libre; devuelve puntos y marcos (sin peralte) en cada metro, y el marco final */
  static walk(def: TrackDef, segs: Seg[]) {
    const segN = segs.map(s => Math.max(4, Math.round(s.len))), n = segN.reduce((a, b) => a + b, 0), kt = new Float64Array(n), kp = new Float64Array(n), kr = new Float64Array(n), segOf = new Int32Array(n)
    let i = 0; segs.forEach((s, q) => { const m = segN[q], e = s.len / m; for (let j = 0; j < m; j++, i++) { segOf[i] = q; kt[i] = (s.turn ?? 0) * D2R / m; kp[i] = (s.pitch ?? 0) * D2R / m; kr[i] = (s.roll ?? 0) * D2R / m } void e })
    boxFilter(kt, 9); boxFilter(kp, 9); boxFilter(kr, 11)
    const M = new Float64Array((n + 1) * 12), h = def.start.heading * D2R
    let px = def.start.x, py = def.start.y, pz = def.start.z, fx = Math.sin(h), fy = 0, fz = Math.cos(h), ux = 0, uy = 1, uz = 0
    for (i = 0; i <= n; i++) {
      let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux
      M.set([px, py, pz, fx, fy, fz, rx, ry, rz, ux, uy, uz], i * 12); if (i === n) break
      const ds = segs[segOf[i]].len / segN[segOf[i]], a = kt[i], b = kp[i], c = kr[i]
      // medio paso para la posición: arcos de verdad, no poligonales
      let gx = fx + (ux * b - rx * a) * .5, gy = fy + (uy * b - ry * a) * .5, gz = fz + (uz * b - rz * a) * .5, l = Math.hypot(gx, gy, gz); px += gx / l * ds; py += gy / l * ds; pz += gz / l * ds
      let vx = ux - fx * b - rx * c, vy = uy - fy * b - ry * c, vz = uz - fz * b - rz * c
      fx += ux * b - rx * a; fy += uy * b - ry * a; fz += uz * b - rz * a; l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l
      l = vx * fx + vy * fy + vz * fz; vx -= fx * l; vy -= fy * l; vz -= fz * l; l = Math.hypot(vx, vy, vz); ux = vx / l; uy = vy / l; uz = vz / l
    }
    return { n, segN, segOf, kt, M }
  }
  private buildFree() {
    const def = this.def, segs = def.segs, w = Track.walk(def, segs), N = w.n, M = w.M, e = N * 12
    this.closeErr = Math.hypot(M[e] - M[0], M[e + 1] - M[1], M[e + 2] - M[2])
    // peralte y anchos por muestra
    const bk = new Float64Array(N), W = new Float64Array(N), SLa = new Float64Array(N), SRa = new Float64Array(N); let wv = def.defW, l0 = 0, r0 = 0, i = 0
    segs.forEach((s, q) => { wv = s.w ?? wv; l0 = s.sl ?? l0; r0 = s.sr ?? r0; for (let j = 0; j < w.segN[q]; j++, i++) { bk[i] = (s.bank ?? 0) * D2R * Math.sign(s.turn ?? 1); W[i] = wv; SLa[i] = l0; SRa[i] = r0 } })
    boxFilter(bk, 14); boxFilter(W, 8); boxFilter(SLa, 6); boxFilter(SRa, 6)
    // lo poco que no cierra se reparte por toda la vuelta: posición y giro
    const X = new Float64Array(N * 3), fxx = (k: number, o: number) => M[k * 12 + o]
    const er = [0, 1, 2].map(k => { const a = (k + 1) % 3, b = (k + 2) % 3; let v = 0; for (const o of [3, 6, 9]) v += fxx(N, o + a) * fxx(0, o + b) - fxx(N, o + b) * fxx(0, o + a); return v / 2 })     // rotación (pequeña) de final a principio
    for (let k = 0; k < N; k++) for (let c = 0; c < 3; c++) X[k * 3 + c] = fxx(k, c) - (M[e + c] - M[c]) * k / N
    const cum = new Float64Array(N + 1); for (let k = 0; k < N; k++) { const b = (k + 1) % N; cum[k + 1] = cum[k] + Math.hypot(X[b * 3] - X[k * 3], X[b * 3 + 1] - X[k * 3 + 1], X[b * 3 + 2] - X[k * 3 + 2]) }
    this.length = cum[N]; const n = this.n = Math.round(this.length); this.ds = this.length / n; this.alloc(n)
    const S0: number[] = [], S1: number[] = []; { let a = 0; for (const m of w.segN) { S0.push(cum[a]); a += m; S1.push(cum[a]) } }
    let j = 0; const T = new Float64Array(12)
    for (let k = 0; k < n; k++) {
      const s = k * this.ds; while (j < N - 1 && cum[j + 1] <= s) j++
      const b = (j + 1) % N, t = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]), g = (j + t) / N, mix = (A: ArrayLike<number>) => A[j] + (A[b] - A[j]) * t, o = k * 3
      for (let c = 0; c < 3; c++) this.P[o + c] = X[j * 3 + c] + (X[b * 3 + c] - X[j * 3 + c]) * t
      for (const q of [3, 9]) { const v = [0, 1, 2].map(c => M[j * 12 + q + c] + (M[(j + 1) * 12 + q + c] - M[j * 12 + q + c]) * t); for (let c = 0; c < 3; c++) { const a = (c + 1) % 3, d = (c + 2) % 3; T[q + c] = v[c] + (er[a] * v[d] - er[d] * v[a]) * g } }
      let fx = T[3], fy = T[4], fz = T[5], l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l
      let rx = fy * T[11] - fz * T[10], ry = fz * T[9] - fx * T[11], rz = fx * T[10] - fy * T[9]; l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l
      const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx, a = mix(bk), ca = Math.cos(a), sa = Math.sin(a), sg = segs[w.segOf[j]]
      this.F.set([fx, fy, fz], o); this.R.set([rx * ca + ux * sa, ry * ca + uy * sa, rz * ca + uz * sa], o); this.U.set([ux * ca - rx * sa, uy * ca - ry * sa, uz * ca - rz * sa], o)
      this.W[k] = mix(W); this.SL[k] = mix(SLa); this.SR[k] = mix(SRa); this.K[k] = mix(w.kt); this.grav[k] = sg.grav ?? 1
      this.solid[k] = sg.gap ? 0 : 1; this.surf[k] = sg.surf ?? 0; this.EL[k] = sg.el ?? 0; this.ER[k] = sg.er ?? 0
    }
    this.finish(segs, S0, S1)
  }
  private alloc(n: number) {
    const F32 = (m = 1) => new Float32Array(n * m)
    this.P = F32(3); this.F = F32(3); this.R = F32(3); this.U = F32(3); this.W = F32(); this.SL = F32(); this.SR = F32(); this.K = F32(); this.line = F32(); this.grav = F32()
    this.EL = new Uint8Array(n); this.ER = new Uint8Array(n); this.solid = new Uint8Array(n); this.surf = new Uint8Array(n)
  }

  private layout(segs: Seg[], def: TrackDef) {
    // 1) por tramo -> muestras de curvatura/altura en planta
    const DS = 1
    let total = 0
    const segN: number[] = []
    for (const s of segs) { const L = s.loop ? 2 * Math.PI * s.loop : s.len; const n = Math.max(2, Math.round(L / DS)); segN.push(n); total += n }
    const k = new Float64Array(total), roll = new Float64Array(total), bank = new Float64Array(total)
    const w = new Float64Array(total), sl = new Float64Array(total), sr = new Float64Array(total)
    const y = new Float64Array(total), loopT = new Float64Array(total).fill(-1), segOf = new Int32Array(total), grav = new Float64Array(total)
    let i = 0, yy = 0, g0 = segs[segs.length - 1].g ?? 0
    let W = def.defW, SLv = 0, SRv = 0
    for (let q = 0; q < segs.length; q++) {
      const s = segs[q], n = segN[q], L = n * DS
      if (s.w !== undefined) W = s.w
      if (s.sl !== undefined) SLv = s.sl; if (s.sr !== undefined) SRv = s.sr
      const g1 = s.g ?? 0, dy = s.dy ?? 0
      for (let j = 0; j < n; j++, i++) {
        const t = j / n
        segOf[i] = q; w[i] = W; sl[i] = SLv; sr[i] = SRv; grav[i] = s.grav ?? 1
        k[i] = s.loop ? 0 : (s.turn ?? 0) * D2R / L
        bank[i] = (s.bank ?? 0) * D2R * Math.sign(s.turn ?? 1)
        roll[i] = s.roll ? s.roll * D2R * smooth(t) : 0
        if (s.loop) { loopT[i] = t; y[i] = yy } else {
          const h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t
          y[i] = h00 * yy + h10 * L * g0 + h01 * (yy + dy) + h11 * L * g1
        }
      }
      yy += dy; g0 = g1
    }
    return { total, segN, k, roll, bank, w, sl, sr, y, loopT, segOf, grav, yEnd: yy, DS }
  }

  private planar(L: ReturnType<Track['layout']>, def: TrackDef, k: Float64Array) {
    const n = L.total, x = new Float64Array(n + 1), z = new Float64Array(n + 1), hd = new Float64Array(n + 1)
    let h = def.start.heading * D2R, X = 0, Z = 0
    for (let i = 0; i < n; i++) {
      x[i] = X; z[i] = Z; hd[i] = h
      if (L.loopT[i] >= 0) {
        const s = def.segs[L.segOf[i]], t0 = L.loopT[i], t1 = t0 + L.DS / (2 * Math.PI * s.loop!)
        const adv = s.loop! * (Math.sin(t1 * 2 * Math.PI) - Math.sin(t0 * 2 * Math.PI))
        const sh = (s.loopShift ?? 0) * (smooth(Math.min(1, t1)) - smooth(t0))
        X += Math.sin(h) * adv - Math.cos(h) * sh * -1; Z += Math.cos(h) * adv - Math.sin(h) * sh
        continue
      }
      const g = L.y[(i + 1) % n] - L.y[i], c = Math.sqrt(Math.max(0.2, L.DS * L.DS - (Math.abs(g) < 1 ? g * g : 0)))
      const hm = h + k[i] * L.DS * 0.5
      X += Math.sin(hm) * c; Z += Math.cos(hm) * c; h += k[i] * L.DS
    }
    x[n] = X; z[n] = Z; hd[n] = h
    return { x, z, hd }
  }

  private build() {
    const def = this.def
    // cierre: ajusta los dos tramos `flex` para que el circuito cierre en x,z
    const segs = def.segs.map(s => ({ ...s })); const d2: TrackDef = { ...def, segs }
    const fx = segs.map((s, i) => s.flex ? i : -1).filter(i => i >= 0)
    const evalClose = () => { const L = this.layout(segs, d2); const k = L.k.slice(); boxFilter(k, 9); const p = this.planar(L, d2, k); return [p.x[L.total], p.z[L.total]] }
    if (fx.length >= 2) {
      for (let it = 0; it < 24; it++) {
        const e = evalClose(); if (Math.hypot(e[0], e[1]) < 1.5) break
        const J: number[][] = []
        for (const f of fx) { const o = segs[f].len; segs[f].len = o + 8; const a = evalClose(); segs[f].len = o; J.push([(a[0] - e[0]) / 8, (a[1] - e[1]) / 8]) }
        // mínimos cuadrados amortiguados
        let a = 1e-3, b = 0, c = 1e-3
        for (const j of J) { a += j[0] * j[0]; b += j[0] * j[1]; c += j[1] * j[1] }
        const det = a * c - b * b, lx = (c * -e[0] - b * -e[1]) / det, lz = (-b * -e[0] + a * -e[1]) / det
        fx.forEach((f, q) => { segs[f].len = Math.max(12, segs[f].len + (J[q][0] * lx + J[q][1] * lz) * 0.9) })
      }
    }
    const L = this.layout(segs, d2), k = L.k.slice(); boxFilter(k, 9)
    const pl = this.planar(L, d2, k), n0 = L.total
    this.closeErr = Math.hypot(pl.x[n0], pl.z[n0])
    // filtros
    boxFilter(L.bank, 14); boxFilter(L.w, 8); boxFilter(L.sl, 6); boxFilter(L.sr, 6)
    const ys = L.y.slice()
    // 2) puntos 3D
    const X = new Float64Array(n0), Y = new Float64Array(n0), Z = new Float64Array(n0)
    for (let i = 0; i < n0; i++) {
      const t = i / n0
      X[i] = def.start.x + pl.x[i] - pl.x[n0] * t; Z[i] = def.start.z + pl.z[i] - pl.z[n0] * t
      Y[i] = def.start.y + ys[i] - L.yEnd * t
      if (L.loopT[i] >= 0) { const r = segs[L.segOf[i]].loop!; Y[i] += r * (1 - Math.cos(L.loopT[i] * 2 * Math.PI)) }
    }
    // 3) marcos en las muestras originales
    const Fx = new Float64Array(n0), Fy = new Float64Array(n0), Fz = new Float64Array(n0)
    for (let i = 0; i < n0; i++) {
      const a = (i + n0 - 1) % n0, b = (i + 1) % n0
      let dx = X[b] - X[a], dy = Y[b] - Y[a], dz = Z[b] - Z[a]; const l = Math.hypot(dx, dy, dz) || 1
      Fx[i] = dx / l; Fy[i] = dy / l; Fz[i] = dz / l
    }
    // longitud de arco y remuestreo
    const cum = new Float64Array(n0 + 1)
    for (let i = 0; i < n0; i++) { const b = (i + 1) % n0; cum[i + 1] = cum[i] + Math.hypot(X[b] - X[i], Y[b] - Y[i], Z[b] - Z[i]) }
    this.length = cum[n0]; const n = this.n = Math.round(this.length); this.ds = this.length / n; this.alloc(n)
    const segS0: number[] = [], segS1: number[] = []
    { let acc = 0; for (let q = 0; q < segs.length; q++) { segS0.push(cum[acc]); acc += L.segN[q]; segS1.push(cum[acc]) } }
    let j = 0
    for (let i = 0; i < n; i++) {
      const s = i * this.ds; while (j < n0 - 1 && cum[j + 1] <= s) j++
      const b = (j + 1) % n0, t = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])
      const mix = (A: ArrayLike<number>) => A[j] + (A[b] - A[j]) * t
      const o = i * 3
      this.P[o] = mix(X); this.P[o + 1] = mix(Y); this.P[o + 2] = mix(Z)
      let fx = mix(Fx), fy = mix(Fy), fz = mix(Fz); let l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l
      const sg = segs[L.segOf[j]]
      let ux = 0, uy = 1, uz = 0
      if (L.loopT[j] >= 0) { const th = (L.loopT[j] + t / L.segN[L.segOf[j]]) * 2 * Math.PI, hh = pl.hd[j]; ux = -Math.sin(th) * Math.sin(hh); uz = -Math.sin(th) * Math.cos(hh); uy = Math.cos(th) }
      // R = F x U, U = R x F
      let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux; l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l
      ux = ry * fz - rz * fy; uy = rz * fx - rx * fz; uz = rx * fy - ry * fx
      let a = mix(L.bank); if (sg.roll) a += sg.roll * D2R * smooth(Math.min(1, (s - segS0[L.segOf[j]]) / (segS1[L.segOf[j]] - segS0[L.segOf[j]])))
      // a>0: inclina hacia la izquierda (U hacia -R)
      const ca = Math.cos(a), sa = Math.sin(a)
      const Ux = ux * ca - rx * sa, Uy = uy * ca - ry * sa, Uz = uz * ca - rz * sa
      const Rx = rx * ca + ux * sa, Ry = ry * ca + uy * sa, Rz = rz * ca + uz * sa
      this.F.set([fx, fy, fz], o); this.R.set([Rx, Ry, Rz], o); this.U.set([Ux, Uy, Uz], o)
      this.W[i] = mix(L.w); this.SL[i] = mix(L.sl); this.SR[i] = mix(L.sr); this.K[i] = mix(k); this.grav[i] = mix(L.grav)
      this.solid[i] = sg.gap ? 0 : 1; this.surf[i] = sg.surf ?? 0
      this.EL[i] = sg.el ?? 0; this.ER[i] = sg.er ?? 0
    }
    this.finish(segs, segS0, segS1)
  }
  /** zonas, línea de carrera y elementos: común a todas las pistas */
  private finish(segs: Seg[], segS0: number[], segS1: number[]) {
    const n = this.n; this.segStart = segS0
    // zonas y huecos
    for (let q = 0; q < segs.length; q++) {
      const s = segs[q]
      if (s.gap) this.gaps.push({ s0: segS0[q], s1: segS1[q] })
      if (s.zone) this.zones.push({ name: s.zone, s0: segS0[q], s1: segS1[q] })
    }
    // línea de carrera: hacia el interior de la curva próxima, suavizada
    const ln = new Float64Array(n)
    for (let i = 0; i < n; i++) { const kk = this.K[(i + 6) % n]; ln[i] = -Math.max(-1, Math.min(1, kk * 55)) * (this.W[i] * 0.5 - 3.2) }
    boxFilter(ln, 16, 3); for (let i = 0; i < n; i++) this.line[i] = ln[i]
    // elementos
    const fr = Track.frame()
    for (let q = 0; q < segs.length; q++) for (const f of segs[q].f ?? []) {
      const s = segS0[q] + (segS1[q] - segS0[q]) * f.at, lat = f.lat ?? 0
      if (f.t === 'boost') this.boosts.push({ s, lat, len: f.len ?? 9, hw: (f.w ?? 5) / 2 })
      else if (f.t === 'ramp') this.ramps.push({ s0: s, len: f.len ?? 9, h: f.h ?? 1.8, lat, hw: (f.w ?? 6) / 2 })
      else if (f.t === 'hazard') this.hazards.push({ s, lat, amp: f.amp ?? 0, period: f.period ?? 4, phase: f.phase ?? 0, r: f.r ?? 1.4, kind: f.kind ?? 'drone' })
      else if (f.t === 'items') {
        const c = f.n ?? 5, sp = f.spread ?? 0.78
        for (let i = 0; i < c; i++) { this.at(s, fr); const la = lat + (c > 1 ? (i / (c - 1) - 0.5) * fr.w * sp : 0); this.boxes.push(this.point(s, la, 1.15)) }
      } else if (f.t === 'nuts') {
        const c = f.n ?? 5, sp = f.spread ?? 0
        for (let i = 0; i < c; i++) { const ss = s + i * 4.5; const la = lat + Math.sin(i / Math.max(1, c - 1) * Math.PI) * sp; const p = this.point(ss, la, 0.75); this.nuts.push(p) }
      }
    }
    for (const b of this.ramps) for (const p of [...this.nuts, ...this.boxes]) if (p.s > b.s0 && p.s < b.s0 + b.len && Math.abs(p.lat - b.lat) < b.hw) { /* sobre rampa */ const h = this.surfH(p.s, p.lat); this.at(p.s, fr); p.x += fr.ux * h; p.y += fr.uy * h; p.z += fr.uz * h }
  }

  static frame(): Frame { return { px: 0, py: 0, pz: 0, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, w: 10 } }
  wrap(s: number) { s %= this.length; return s < 0 ? s + this.length : s }
  /** diferencia con signo b-a por el camino corto */
  delta(a: number, b: number) { let d = (b - a) % this.length; const h = this.length / 2; if (d > h) d -= this.length; else if (d < -h) d += this.length; return d }
  idx(s: number) { let i = Math.floor(this.wrap(s) / this.ds); return i >= this.n ? 0 : i }

  at(s: number, o: Frame): Frame {
    s = this.wrap(s); const u = s / this.ds; let i = Math.floor(u); if (i >= this.n) i = 0
    const t = u - Math.floor(u), j = i + 1 === this.n ? 0 : i + 1, a = i * 3, b = j * 3, { P, F, R, U } = this
    o.px = P[a] + (P[b] - P[a]) * t; o.py = P[a + 1] + (P[b + 1] - P[a + 1]) * t; o.pz = P[a + 2] + (P[b + 2] - P[a + 2]) * t
    let x = F[a] + (F[b] - F[a]) * t, y = F[a + 1] + (F[b + 1] - F[a + 1]) * t, z = F[a + 2] + (F[b + 2] - F[a + 2]) * t, l = 1 / Math.sqrt(x * x + y * y + z * z)
    o.fx = x * l; o.fy = y * l; o.fz = z * l
    x = R[a] + (R[b] - R[a]) * t; y = R[a + 1] + (R[b + 1] - R[a + 1]) * t; z = R[a + 2] + (R[b + 2] - R[a + 2]) * t; l = 1 / Math.sqrt(x * x + y * y + z * z)
    o.rx = x * l; o.ry = y * l; o.rz = z * l
    x = U[a] + (U[b] - U[a]) * t; y = U[a + 1] + (U[b + 1] - U[a + 1]) * t; z = U[a + 2] + (U[b + 2] - U[a + 2]) * t; l = 1 / Math.sqrt(x * x + y * y + z * z)
    o.ux = x * l; o.uy = y * l; o.uz = z * l
    o.w = this.W[i] + (this.W[j] - this.W[i]) * t
    return o
  }
  point(s: number, lat: number, h: number): ItemBox {
    const f = this.at(s, Track.frame())
    return { s: this.wrap(s), lat, x: f.px + f.rx * lat + f.ux * h, y: f.py + f.ry * lat + f.uy * h, z: f.pz + f.rz * lat + f.uz * h }
  }
  private tf = Track.frame()
  /** proyecta un punto partiendo de una s conocida; devuelve s nueva */
  project(x: number, y: number, z: number, s: number): number {
    const f = this.tf
    for (let k = 0; k < 3; k++) {
      this.at(s, f); const dx = x - f.px, dy = y - f.py, dz = z - f.pz
      const along = dx * f.fx + dy * f.fy + dz * f.fz, lat = dx * f.rx + dy * f.ry + dz * f.rz
      const i = this.idx(s), den = Math.max(0.35, 1 + this.K[i] * lat)
      const st = Math.max(-6, Math.min(6, along / den)); s += st; if (Math.abs(st) < 1e-3) break
    }
    return this.wrap(s)
  }
  /** búsqueda global (reaparición, depuración) */
  nearest(x: number, y: number, z: number): number {
    let b = 0, bd = 1e18; for (let i = 0; i < this.n; i++) { const a = i * 3, d = (x - this.P[a]) ** 2 + (y - this.P[a + 1]) ** 2 + (z - this.P[a + 2]) ** 2; if (d < bd) { bd = d; b = i } }
    return b * this.ds
  }
  /** altura extra de la superficie (rampas) */
  surfH(s: number, lat: number): number {
    let h = 0
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i], d = this.delta(r.s0, s)
      if (d >= 0 && d <= r.len) { const e = Math.abs(lat - r.lat) - r.hw; if (e < 0.6) { const t = d / r.len, v = r.h * t * t * (1.6 - 0.6 * t); h = Math.max(h, e > 0 ? v * (1 - e / 0.6) : v) } }
    }
    return h
  }
  /** límites laterales utilizables */
  limL(i: number) { return this.W[i] * 0.5 + this.SL[i] }
  limR(i: number) { return this.W[i] * 0.5 + this.SR[i] }
  hazardLat(h: Hazard, t: number) { return h.lat + h.amp * Math.sin((t / h.period + h.phase) * Math.PI * 2) }
}
