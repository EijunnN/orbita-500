// Núcleo DSP offline: osciladores sin aliasing, filtros, reverb, dinámica, medidas y WAV.
// Todos los efectos respetan `St.loop`: si es un bucle, precalientan su estado con el final
// del propio bucle, de modo que la salida es circular y la costura es inaudible.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const SR = 48000
export const TAU = Math.PI * 2
export const db = (x: number) => 10 ** (x / 20)
export const toDb = (x: number) => 20 * Math.log10(Math.max(1e-9, x))
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12)
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const sec = (s: number) => Math.round(s * SR)
export type Rnd = () => number
export function rng(seed: number): Rnd {
  let a = (seed * 2654435761) >>> 0 || 1
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** Buffer estéreo; `loop` = contenido circular */
export class St {
  l: Float32Array; r: Float32Array
  constructor(public n: number, public loop = false) { this.l = new Float32Array(n); this.r = new Float32Array(n) }
  get warm() { return this.loop ? Math.min(this.n, SR * 7) : 0 }
  clone() { const s = new St(this.n, this.loop); s.l.set(this.l); s.r.set(this.r); return s }
  gain(g: number) { for (let i = 0; i < this.n; i++) { this.l[i]! *= g; this.r[i]! *= g } return this }
  /** Suma un buffer mono en la posición `at` (con vuelta si es bucle) */
  add(x: Float32Array, at: number, g = 1, pan = 0) {
    const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(a) * Math.SQRT2 * g, gr = Math.sin(a) * Math.SQRT2 * g
    const { l, r, n } = this; let j = Math.round(at)
    if (this.loop) j = ((j % n) + n) % n
    for (let i = 0; i < x.length; i++) {
      if (j >= n) { if (!this.loop) return this; j -= n }
      if (j >= 0) { l[j]! += x[i]! * gl; r[j]! += x[i]! * gr }
      j++
    }
    return this
  }
  mix(s: St, g = 1, at = 0) {
    const { l, r, n } = this; let j = Math.round(at)
    if (this.loop) j = ((j % n) + n) % n
    for (let i = 0; i < s.n; i++, j++) {
      if (j >= n) { if (!this.loop) return this; j -= n }
      if (j >= 0) { l[j]! += s.l[i]! * g; r[j]! += s.r[i]! * g }
    }
    return this
  }
}
export function stereo(x: Float32Array) { const s = new St(x.length); s.l.set(x); s.r.set(x); return s }

// ---------------------------------------------------------------- osciladores
export function blep(t: number, dt: number) {
  if (t < dt) { t /= dt; return t + t - t * t - 1 }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1 }
  return 0
}
export const sawAt = (p: number, dt: number) => 2 * p - 1 - blep(p, dt)
export function pulseAt(p: number, dt: number, w: number) {
  let q = p - w; if (q < 0) q += 1
  return (p < w ? 1 : -1) + blep(p, dt) - blep(q, dt) - (2 * w - 1)
}
const SN = 8192, sinT = new Float32Array(SN + 1)
for (let i = 0; i <= SN; i++) sinT[i] = Math.sin(TAU * i / SN)
/** seno por tabla, fase en vueltas (cualquier signo) */
export function sin1(p: number) { p -= Math.floor(p); const x = p * SN, i = x | 0; return sinT[i]! + (sinT[i + 1]! - sinT[i]!) * (x - i) }

// ---------------------------------------------------------------- filtros
/** Filtro de estado variable TPT (Zavalishin/Simper): estable con modulación rápida */
export class Svf {
  a = 0; b = 0; g = 0; k = 1; a1 = 0; a2 = 0; a3 = 0; low = 0; band = 0; high = 0
  constructor(f = 1000, q = 0.707) { this.set(f, q) }
  set(f: number, q = 0.707) {
    this.g = Math.tan(Math.PI * clamp(f, 10, SR * 0.46) / SR); this.k = 1 / q
    this.a1 = 1 / (1 + this.g * (this.g + this.k)); this.a2 = this.g * this.a1; this.a3 = this.g * this.a2; return this
  }
  run(x: number) {
    const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b
    this.low = v2; this.band = v1 * this.k; this.high = x - this.k * v1 - v2
    return v2
  }
}
export type Eq = ['hp' | 'lp' | 'peak' | 'ls' | 'hs' | 'bp', number, number?, number?]
export class Bq {
  b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; z1 = 0; z2 = 0
  constructor([t, f, q = 0.707, g = 0]: Eq) {
    const w = TAU * clamp(f, 5, SR * 0.48) / SR, c = Math.cos(w), s = Math.sin(w), A = 10 ** (g / 40), al = s / (2 * q)
    let b0, b1, b2, a0, a1, a2
    if (t === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
    else if (t === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
    else if (t === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
    else if (t === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A }
    else {
      const sg = t === 'ls' ? 1 : -1, sq = 2 * Math.sqrt(A) * al
      b0 = A * (A + 1 - sg * (A - 1) * c + sq); b1 = sg * 2 * A * (A - 1 - sg * (A + 1) * c); b2 = A * (A + 1 - sg * (A - 1) * c - sq)
      a0 = A + 1 + sg * (A - 1) * c + sq; a1 = -sg * 2 * (A - 1 + sg * (A + 1) * c); a2 = A + 1 + sg * (A - 1) * c - sq
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0
  }
  run(x: number) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y }
}
/** Peak y shelves: ['peak', f, q, dB] */
export function eq(s: St, ...bands: Eq[]) { eqMono(s.l, s.loop, bands); eqMono(s.r, s.loop, bands); return s }
export function eqMono(x: Float32Array, loop: boolean, bands: Eq[]) {
  const n = x.length
  for (const b of bands) {
    const q = new Bq(b)
    if (loop) for (let i = Math.max(0, n - SR); i < n; i++) q.run(x[i]!)
    for (let i = 0; i < n; i++) x[i] = q.run(x[i]!)
  }
  return x
}

// ---------------------------------------------------------------- saturación con sobremuestreo x4
const OS = 4, TAPS = 12 // tomas por fase
const FIR = (() => {
  const n = OS * TAPS, h = new Float64Array(n); let s = 0
  for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) / OS, x = Math.PI * t * 0.92, w = 0.42 - 0.5 * Math.cos(TAU * i / (n - 1)) + 0.08 * Math.cos(2 * TAU * i / (n - 1)); h[i] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x) * w; s += h[i]! }
  return h.map(v => v / s)
})()
export function drive(x: Float32Array, loop: boolean, fn: (v: number) => number) {
  const n = x.length, out = new Float32Array(n), hist = new Float64Array(TAPS), N = OS * TAPS, up = new Float64Array(N)
  const lat = Math.round((N - 1) / OS) ; let hp = 0, up0 = 0
  const pre = loop ? 200 : 0
  for (let k = -pre; k < n + lat; k++) {
    const src = k < 0 ? x[n + k]! : k < n ? x[k]! : loop ? x[k - n]! : 0
    hist[hp] = src; hp = (hp + 1) % TAPS
    for (let p = 0; p < OS; p++) {
      let a = 0; for (let t = 0; t < TAPS; t++) a += FIR[t * OS + p]! * hist[(hp - 1 - t + TAPS * 2) % TAPS]!
      up[up0] = fn(a * OS); up0 = (up0 + 1) % N
    }
    const o = k - lat
    if (o >= 0) { let y = 0; for (let t = 0; t < N; t++) y += FIR[t]! * up[(up0 - 1 - t + N * 2) % N]!; out[o] = y }
  }
  x.set(out); return x
}
export const soft = (g: number, bias = 0) => { const o = Math.tanh(bias), k = 1 / Math.tanh(g); return (v: number) => (Math.tanh(v * g + bias) - o) * k }
export function sat(s: St, g: number, bias = 0) { const f = soft(g, bias); drive(s.l, s.loop, f); drive(s.r, s.loop, f); return s }

// ---------------------------------------------------------------- espacio
/** FDN de 8 líneas con difusores, amortiguación y modulación suave. Devuelve solo la señal húmeda */
export function reverb(s: St, o: { t60?: number; size?: number; damp?: number; pre?: number; hp?: number; mod?: number } = {}) {
  const { t60 = 1.8, size = 1, damp = 5500, pre = 0.018, hp = 180, mod = 6 } = o
  const L = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map(v => Math.round(v * size)), B = 16384
  const bufs = L.map(() => new Float32Array(B)), g = L.map(v => 10 ** (-3 * v / (t60 * SR))), lp = new Float64Array(8), y = new Float64Array(8)
  const da = 1 - Math.exp(-TAU * damp / SR), out = new St(s.n, s.loop), P = sec(pre), pb = [new Float32Array(B), new Float32Array(B)]
  const apL = [142, 107, 379, 277], ap = [0, 1].map(c => apL.map(v => ({ b: new Float32Array(1024), n: v + c * 23 })))
  const hpf = [new Svf(hp), new Svf(hp)], { n } = s, inp = [0, 0]
  const mc = L.map((_, j) => { const r = 0.31 + j * 0.07; return s.loop ? Math.max(1, Math.round(r * n / SR)) / n : r / SR })
  for (let k = -s.warm, w = 0; k < n; k++, w = (w + 1) & (B - 1)) {
    const i = k < 0 ? k + n : k
    for (let c = 0; c < 2; c++) {
      pb[c]![w] = c ? s.r[i]! : s.l[i]!
      hpf[c]!.run(pb[c]![(w - P) & (B - 1)]!); let x = hpf[c]!.high
      for (const a of ap[c]!) { const d = a.b[(w - a.n) & 1023]!, v = x - 0.6 * d; a.b[w & 1023] = v; x = d + 0.6 * v }
      inp[c] = x
    }
    let sum = 0
    for (let j = 0; j < 8; j++) {
      const m = L[j]! + mod * (1 + sin1(k * mc[j]! + j / 8)), mi = m | 0, f = m - mi, b = bufs[j]!
      const d = b[(w - mi) & (B - 1)]! * (1 - f) + b[(w - mi - 1) & (B - 1)]! * f
      lp[j]! += da * (d - lp[j]!); y[j] = lp[j]! * g[j]!; sum += y[j]!
    }
    sum *= 0.25
    for (let j = 0; j < 8; j++) bufs[j]![w] = y[j]! - sum + (j & 1 ? inp[1]! : inp[0]!) * 0.35
    if (k >= 0) { out.l[k] = y[0]! + y[2]! - y[5]! + y[6]! ; out.r[k] = y[1]! + y[3]! - y[4]! + y[7]! }
  }
  return out
}
/** Muelle de ampli surf: dispersión por cadena de pasa-todos ("drip") dentro de un lazo */
export function spring(s: St, o: { t60?: number; bright?: number } = {}) {
  const { t60 = 2.2, bright = 4200 } = o, out = new St(s.n, s.loop), S = 60, K = 5
  const mk = (dl: number, a: number) => ({ dl, a, st: new Float32Array(S * K * 2), d: new Float32Array(8192), lp: new Svf(bright, 0.8), hp: new Svf(170), g: 10 ** (-3 * dl / (t60 * SR)) })
  const sp = [mk(1587, 0.62), mk(1949, 0.58), mk(1733, 0.6), mk(2111, 0.64)]
  for (let k = -s.warm, w = 0, c = 0; k < s.n; k++, w = (w + 1) & 8191, c = (c + 1) % K) {
    const i = k < 0 ? k + s.n : k, inp = (s.l[i]! + s.r[i]!) * 0.5; let L = 0, R = 0
    for (let q = 0; q < 4; q++) {
      const z = sp[q]!; let x = inp + z.d[(w - z.dl) & 8191]! * z.g * (q & 1 ? -1 : 1)
      const st = z.st
      for (let m = 0; m < S; m++) { const ix = m * K + c, d = st[ix]!, v = x - z.a * d; st[ix] = v; x = d + z.a * v }
      x = z.lp.run(x); z.hp.run(x); x = z.hp.high; z.d[w] = x
      if (q & 1) R += x; else L += x
    }
    if (k >= 0) { out.l[k] = L * 0.8 + R * 0.25; out.r[k] = R * 0.8 + L * 0.25 }
  }
  return out
}
/** Eco ping-pong (solo húmedo). t en muestras */
export function echo(s: St, t: number, fb = 0.4, lpHz = 3800, hpHz = 250) {
  const out = new St(s.n, s.loop), B = 1 << 17, a = new Float32Array(B), b = new Float32Array(B), T = Math.round(t)
  const f1 = new Svf(lpHz), f2 = new Svf(lpHz), h1 = new Svf(hpHz), h2 = new Svf(hpHz)
  for (let k = -s.warm, w = 0; k < s.n; k++, w = (w + 1) & (B - 1)) {
    const i = k < 0 ? k + s.n : k, da = a[(w - T) & (B - 1)]!, dbb = b[(w - T) & (B - 1)]!
    h1.run(f1.run((s.l[i]! + s.r[i]!) * 0.5 + dbb * fb)); h2.run(f2.run(da * fb + (s.r[i]! - s.l[i]!) * 0.2))
    a[w] = h1.high; b[w] = h2.high
    if (k >= 0) { out.l[k] = da; out.r[k] = dbb }
  }
  return out
}
/** Chorus/ensemble en estéreo; mezcla dentro del buffer. Modulación con número entero de ciclos por bucle */
export function chorus(s: St, o: { rate?: number; depth?: number; mix?: number; base?: number } = {}) {
  const { rate = 0.7, depth = 0.0022, mix = 0.5, base = 0.011 } = o
  const cyc = s.loop ? Math.max(1, Math.round(rate * s.n / SR)) / s.n : rate / SR
  for (const [x, ph] of [[s.l, 0], [s.r, 0.27]] as const) {
    const c = x.slice(), n = s.n
    const rd = (p: number) => { if (p < 0) { if (!s.loop) return 0; p += n } const i = Math.floor(p), f = p - i; return c[i]! * (1 - f) + c[i + 1 >= n ? 0 : i + 1]! * f }
    for (let i = 0; i < n; i++) {
      const d1 = (base + depth * sin1(i * cyc + ph)) * SR, d2 = (base * 1.6 + depth * sin1(i * cyc + ph + 0.5)) * SR
      x[i] = c[i]! * (1 - mix * 0.5) + (rd(i - d1) + rd(i - d2)) * mix * 0.6
    }
  }
  return s
}
export function tremolo(s: St, hz: number, depth: number, spread = 0) {
  const c = s.loop ? Math.round(hz * s.n / SR) / s.n : hz / SR
  for (let i = 0; i < s.n; i++) { s.l[i]! *= 1 - depth * (0.5 + 0.5 * sin1(i * c)); s.r[i]! *= 1 - depth * (0.5 + 0.5 * sin1(i * c + spread)) }
  return s
}
/** Altavoz giratorio (doppler + AM) */
export function leslie(s: St, hz = 6.4) {
  chorus(s, { rate: hz, depth: 0.00035, mix: 0.9, base: 0.002 }); return tremolo(s, hz, 0.28, 0.5)
}
/** Ancho M/S; bajo de `mono` Hz se queda en el centro */
export function width(s: St, w: number, mono = 0) {
  const f = new Svf(Math.max(20, mono))
  for (let k = -Math.min(s.warm, 9600); k < s.n; k++) {
    const i = k < 0 ? k + s.n : k, m = (s.l[i]! + s.r[i]!) / 2; let d = (s.l[i]! - s.r[i]!) / 2 * w
    if (mono) { f.run(d); d = f.high }
    if (k >= 0) { s.l[i] = m + d; s.r[i] = m - d }
  }
  return s
}

// ---------------------------------------------------------------- dinámica
export function comp(s: St, o: { th?: number; ratio?: number; at?: number; rel?: number; knee?: number; make?: number; key?: St; mix?: number } = {}) {
  const { th = -18, ratio = 3, at = 0.008, rel = 0.12, knee = 6, make = 0, key, mix = 1 } = o
  const ka = Math.exp(-1 / (at * SR)), kr = Math.exp(-1 / (rel * SR)), K = key ?? s; let e = 0
  const mk = db(make), out = new St(s.n, s.loop), sl = 1 - 1 / ratio
  for (let k = -s.warm; k < s.n; k++) {
    const i = k < 0 ? k + s.n : k, p = Math.max(Math.abs(K.l[i]!), Math.abs(K.r[i]!)), x = toDb(p) - th
    const gr = x < -knee / 2 ? 0 : x > knee / 2 ? x * sl : sl * (x + knee / 2) ** 2 / (2 * knee)
    e = gr > e ? gr + (e - gr) * ka : gr + (e - gr) * kr
    if (k >= 0) { const g = (1 - mix) + mix * mk * db(-e); out.l[i] = s.l[i]! * g; out.r[i] = s.r[i]! * g }
  }
  s.l.set(out.l); s.r.set(out.r); return s
}
/** Bombeo: baja la señal en cada golpe de la lista */
export function pump(s: St, hits: number[], depth = 0.6, rel = 0.14) {
  const env = new Float32Array(s.n), L = sec(rel * 3.2), A = sec(0.004)
  for (const h of hits) for (let i = -A; i < L; i++) { const j = (((Math.round(h) + i) % s.n) + s.n) % s.n, v = i < 0 ? 1 + i / A : (1 - i / L) ** 2; if (v > env[j]!) env[j] = v }
  for (let i = 0; i < s.n; i++) { const g = 1 - depth * env[i]!; s.l[i]! *= g; s.r[i]! *= g }
  return s
}
function peaks4(x: Float32Array, loop: boolean, i: number) {
  const n = x.length; let m = Math.abs(x[i]!)
  if (m < 0.25) return m
  for (let p = 0; p < OS; p++) { let a = 0; for (let t = 0; t < TAPS; t++) { let j = i + (TAPS >> 1) - t; if (j < 0) j = loop ? j + n : 0; else if (j >= n) j = loop ? j - n : n - 1; a += FIR[t * OS + p]! * x[j]! } a = Math.abs(a * OS); if (a > m) m = a }
  return m
}
export function truePeak(s: St) { let m = 0; for (let i = 0; i < s.n; i++) m = Math.max(m, peaks4(s.l, s.loop, i), peaks4(s.r, s.loop, i)); return m }
/** Limitador de pico real con anticipación */
export function limit(s: St, ceilDb = -1.5, rel = 0.09, look = 0.004) {
  const n = s.n, L = sec(look), c = db(ceilDb), req = new Float32Array(n)
  for (let i = 0; i < n; i++) req[i] = Math.min(1, c / Math.max(1e-9, peaks4(s.l, s.loop, i), peaks4(s.r, s.loop, i)))
  // mínimo móvil hacia delante + relajación + media de L muestras
  const mn = new Float32Array(n), dq = new Int32Array(n * 2 + L * 4), at = (i: number) => (i < n ? req[i]! : s.loop ? req[i - n]! : 1)
  let h = 0, t = 0
  for (let i = 0; i < n + L; i++) { while (t > h && at(dq[t - 1]!) >= at(i)) t--; dq[t++] = i; const o = i - L; if (o >= 0) { while (dq[h]! < o) h++; mn[o] = at(dq[h]!) } }
  const kr = 1 - Math.exp(-1 / (rel * SR)), g1 = new Float32Array(n); let g = 1
  for (let k = -s.warm; k < n; k++) { const i = k < 0 ? k + n : k, m = mn[i]!; g = m < g ? m : g + (m - g) * kr; if (k >= 0) g1[i] = g }
  let sum = 0; const gg = (i: number) => (i >= 0 ? g1[i]! : s.loop ? g1[i + n]! : g1[0]!)
  for (let i = -L; i < 0; i++) sum += gg(i)
  for (let i = 0; i < n; i++) { sum += gg(i) - gg(i - L); const v = Math.min(sum / L, req[i]!); s.l[i]! *= v; s.r[i]! *= v }
  return s
}

// ---------------------------------------------------------------- medidas
export function lufs(s: St, gated = true) {
  const k1 = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] }, k2 = { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] }
  const hop = sec(0.1), nb = Math.floor(s.n / hop), e = new Float64Array(nb)
  for (const x of [s.l, s.r]) {
    let a1 = 0, a2 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < nb * hop; i++) {
      const y = k1.b[0]! * x[i]! + a1; a1 = k1.b[1]! * x[i]! - k1.a[0]! * y + a2; a2 = k1.b[2]! * x[i]! - k1.a[1]! * y
      const z = y + b1; b1 = -2 * y - k2.a[0]! * z + b2; b2 = y - k2.a[1]! * z
      e[(i / hop) | 0]! += z * z / hop
    }
  }
  const bl: number[] = []; for (let i = 0; i + 4 <= nb; i++) bl.push((e[i]! + e[i + 1]! + e[i + 2]! + e[i + 3]!) / 4)
  if (!bl.length) { let q = 0; for (const v of e) q += v; return -0.691 + 10 * Math.log10(q / Math.max(1, nb) + 1e-12) }
  const L = (p: number[]) => -0.691 + 10 * Math.log10(p.reduce((a, b) => a + b, 0) / Math.max(1, p.length) + 1e-12)
  let g = bl.filter(v => -0.691 + 10 * Math.log10(v + 1e-12) > -70)
  if (gated) { const th = L(g) - 10; g = g.filter(v => -0.691 + 10 * Math.log10(v + 1e-12) > th) }
  return L(g)
}
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -TAU / len, h = len >> 1
    for (let k = 0; k < h; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += len) { const j = i + h, x = re[j]! * c - im[j]! * s, y = re[j]! * s + im[j]! * c; re[j] = re[i]! - x; im[j] = im[i]! - y; re[i]! += x; im[i]! += y } }
  }
}
/** Energía media por banda (dB relativos al total) */
export function bands(s: St, edges = [20, 60, 120, 250, 500, 1000, 2000, 5000, 10000, 20000]) {
  const N = 8192, acc = new Float64Array(edges.length - 1), re = new Float64Array(N), im = new Float64Array(N)
  for (let o = 0; o + N <= s.n; o += N) {
    for (let i = 0; i < N; i++) { const w = 0.5 - 0.5 * Math.cos(TAU * i / N); re[i] = (s.l[o + i]! + s.r[o + i]!) * w; im[i] = (s.l[o + i]! - s.r[o + i]!) * w }
    fft(re, im)
    for (let k = 1; k < N / 2; k++) { const f = k * SR / N, p = re[k]! ** 2 + im[k]! ** 2 + re[N - k]! ** 2 + im[N - k]! ** 2; for (let b = 0; b < acc.length; b++) if (f >= edges[b]! && f < edges[b + 1]!) acc[b]! += p }
  }
  const t = acc.reduce((a, b) => a + b, 0) || 1
  return [...acc].map(v => +(10 * Math.log10(v / t + 1e-9)).toFixed(1))
}

// ---------------------------------------------------------------- ficheros
export function writeWav(path: string, s: St, mono = false) {
  const ch = mono ? 1 : 2, b = Buffer.alloc(44 + s.n * ch * 4)
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(ch, 22)
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * ch * 4, 28); b.writeUInt16LE(ch * 4, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(s.n * ch * 4, 40)
  const f = new Float32Array(b.buffer, b.byteOffset + 44, s.n * ch)
  if (mono) for (let i = 0; i < s.n; i++) f[i] = (s.l[i]! + s.r[i]!) / 2
  else for (let i = 0; i < s.n; i++) { f[i * 2] = s.l[i]!; f[i * 2 + 1] = s.r[i]! }
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, b)
}
export function ff(args: string[]) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { maxBuffer: 1 << 30 })
  if (r.status !== 0) throw new Error('ffmpeg: ' + r.stderr.toString().slice(-800))
  return r
}
/** Decodifica cualquier fichero a estéreo 48 kHz */
export function readAudio(path: string): St {
  const o = ff(['-v', 'error', '-i', path, '-vn', '-f', 'wav', '-c:a', 'pcm_f32le', '-ar', String(SR), '-']).stdout, ch = o.readUInt16LE(22), at = o.indexOf('data') + 8 // sin '-ac 2': al pasar de mono ffmpeg resta 3 dB
  const f = new Float32Array(o.buffer.slice(o.byteOffset + at, o.byteOffset + at + ((o.length - at) & ~3))), s = new St(Math.floor(f.length / ch))
  for (let i = 0; i < s.n; i++) { s.l[i] = f[i * ch]!; s.r[i] = f[i * ch + (ch > 1 ? 1 : 0)]! }
  return s
}
