// Instrumentos: cada función devuelve un buffer mono (o escribe en estéreo) con UNA nota/golpe.
import { SR, TAU, Svf, blep, clamp, db, drive, lerp, mtof, pulseAt, rng, sawAt, sec, sin1, soft, type Rnd, St } from './dsp'

/** Envolvente ADSR (ataque lineal, caídas exponenciales). d = duración pulsada en muestras */
export function adsr(a: number, dcy: number, sus: number, rel: number) {
  return (i: number, d: number) => {
    const t = i / SR, D = d / SR, on = (u: number) => (u < a ? u / a : sus + (1 - sus) * Math.exp(-(u - a) / dcy))
    return t < D ? on(t) : on(D) * Math.exp(-(t - D) / rel) * clamp((D + rel * 6 - t) / (rel * 2), 0, 1)
  }
}
const declick = (x: Float32Array, a = 24, b = 240) => { const n = x.length; for (let i = 0; i < a && i < n; i++) x[i]! *= i / a; for (let i = 0; i < b && i < n; i++) x[n - 1 - i]! *= i / b; return x }

// ---------------------------------------------------------------- cuerda pulsada (Karplus-Strong extendido)
export interface Pluck { f: number; d: number; t60?: number; bright?: number; damp?: number; pick?: number; noise?: number; rel?: number; from?: number; glide?: number; vib?: number; vibHz?: number; dive?: number; seed?: number; vel?: number }
export function pluck(o: Pluck) {
  const { f, d, t60 = 4, bright = 0.6, damp = 7000, pick = 0.13, noise = 0.25, rel = 0.05, from = 0, glide = 0.05, vib = 0, vibHz = 5.6, dive = 0, seed = 1, vel = 1 } = o
  const n = d + sec(rel * 6), out = new Float32Array(n), B = 4096, buf = new Float32Array(B), R = rng(seed * 7919 + 13)
  const f0 = from || f, P0 = SR / f0, len = Math.max(8, Math.round(P0))
  // excitación: impulso de púa con peine por posición + algo de ruido; el brillo depende de la fuerza
  const ex = new Float32Array(len + 1), k = Math.round(pick * len)
  for (let i = 0; i < len; i++) ex[i] = (R() * 2 - 1) * noise
  ex[1]! += 2.4; ex[2]! += 1.4; ex[k + 1]! -= 2.2; ex[k + 2]! -= 1.2
  const c = 1 - Math.exp(-TAU * lerp(700, 13000, bright * (0.45 + 0.55 * vel)) / SR); let z = 0, z2 = 0, m = 0
  for (let r = 0; r < 2; r++) for (let i = 0; i < len; i++) { z += c * (ex[i]! - z); z2 += c * (z - z2); if (r) { buf[i] = z2; m += z2 } }
  m /= len; for (let i = 0; i < len; i++) buf[i]! -= m
  const a = 1 - Math.exp(-TAU * Math.min(damp, SR * 0.4) / SR)
  let w = len, lp = 0, dc = 0, dx = 0, g = 1, P = P0
  for (let i = 0; i < n; i++, w = (w + 1) & (B - 1)) {
    if ((i & 15) === 0) {
      const t = i / SR; let ff = from ? f * (f0 / f) ** Math.exp(-t / (glide / 3)) : f
      if (vib) ff *= 2 ** (vib / 1200 * Math.min(1, Math.max(0, t - 0.12) * 5) * Math.sin(TAU * vibHz * t))
      if (dive) ff *= 2 ** (dive / 12 * Math.min(1, t / (d / SR)) ** 2)
      const wn = TAU * ff / SR, im = (1 - a) * Math.sin(wn), rr = 1 - (1 - a) * Math.cos(wn)
      P = SR / ff - Math.atan2(im, rr) / wn
      const mag = a / Math.hypot(rr, im), T = i < d ? t60 : rel
      g = Math.min(0.99995, 10 ** (-3 / (ff * T)) / mag)
    }
    const pi = P | 0, fr = P - pi, x0 = buf[(w - pi + 1) & (B - 1)]!, x1 = buf[(w - pi) & (B - 1)]!, x2 = buf[(w - pi - 1) & (B - 1)]!, x3 = buf[(w - pi - 2) & (B - 1)]!
    // Hermite: apenas atenúa agudos, afinación exacta
    const c1 = (x2 - x0) / 2, c2 = x0 - 2.5 * x1 + 2 * x2 - x3 / 2, c3 = (x3 - x0) / 2 + 1.5 * (x1 - x2), y = ((c3 * fr + c2) * fr + c1) * fr + x1
    lp += a * (y - lp); const v = lp * g
    dc = v - dx + 0.9995 * dc; dx = v; buf[w] = v; out[i] = dc * vel
  }
  return declick(out, 8, 400)
}

// ---------------------------------------------------------------- sintetizador sustractivo general
export interface Osc { t: 'saw' | 'pulse' | 'sine' | 'tri' | 'noise'; det?: number; oct?: number; pw?: number; g?: number; pan?: number }
export interface Syn {
  f: number; d: number; vel?: number; osc: Osc[]; a?: number; dcy?: number; sus?: number; rel?: number
  cut?: number; key?: number; env?: number; q?: number; fa?: number; fd?: number; fs?: number; ftype?: 'lp' | 'bp' | 'hp'; poles?: 2 | 4
  from?: number; glide?: number; vib?: number; vibHz?: number; vibDelay?: number; scoop?: number; fall?: number; drive?: number; pwm?: number; lfo?: number; lfoHz?: number; seed?: number
}
/** cut en Hz (+ key·f), env en octavas */
export function syn(o: Syn): St {
  const { f, d, vel = 1, osc, a = 0.005, dcy = 0.3, sus = 0.7, rel = 0.08, cut = 2000, key = 0, env = 0, q = 0.8, fa = 0.003, fd = 0.2, fs = 0, ftype = 'lp', poles = 2, from = 0, glide = 0.06, vib = 0, vibHz = 5.4, vibDelay = 0.18, scoop = 0, fall = 0, drive: dr = 0, pwm = 0, lfo = 0, lfoHz = 0, seed = 1 } = o
  const n = d + sec(rel * 6), out = new St(n), R = rng(seed * 104729 + 7), amp = adsr(a, dcy, sus, rel), fe = adsr(fa, fd, fs, 0.1)
  const ph = osc.map(() => R()), m = osc.map(x => 2 ** ((x.oct ?? 0) + (x.det ?? 0) / 1200)), g = osc.map(x => x.g ?? 1)
  const pl = osc.map(x => Math.cos((clamp(x.pan ?? 0, -1, 1) + 1) * Math.PI / 4)), pr = osc.map(x => Math.sin((clamp(x.pan ?? 0, -1, 1) + 1) * Math.PI / 4))
  const F = [new Svf(), new Svf(), new Svf(), new Svf()], sd = Math.tanh(1 + dr) ; let ff = f, e = 0, fo = 0
  for (let i = 0; i < n; i++) {
    if ((i & 7) === 0) {
      const t = i / SR; ff = from ? f * (from / f) ** Math.exp(-t / (glide / 4)) : f
      let ce = 0
      if (scoop) ce -= scoop * Math.exp(-t / 0.035)
      if (vib) ce += vib * clamp((t - vibDelay) * 4, 0, 1) * Math.sin(TAU * vibHz * t + seed)
      if (fall && i > d) ce -= fall * (i - d) / SR / rel
      ff *= 2 ** (ce / 1200); fo = fe(i, d)
      const cf = (cut + key * ff) * 2 ** (env * fo * (0.4 + 0.6 * vel) + (lfo ? lfo * Math.sin(TAU * lfoHz * t) : 0))
      F[0]!.set(cf, q); F[1]!.set(cf, q); if (poles === 4) { F[2]!.set(cf, 0.6); F[3]!.set(cf, 0.6) }
    }
    let L = 0, Rr = 0
    for (let j = 0; j < osc.length; j++) {
      const x = osc[j]!, dt = ff * m[j]! / SR; let p = ph[j]! + dt; if (p >= 1) p -= 1; ph[j] = p
      let v: number
      switch (x.t) {
        case 'saw': v = sawAt(p, dt); break
        case 'pulse': v = pulseAt(p, dt, (x.pw ?? 0.5) + (pwm ? pwm * sin1(i * 0.9 / SR + j * 0.3) : 0)); break
        case 'tri': v = 1 - 4 * Math.abs(p - 0.5); break
        case 'noise': v = R() * 2 - 1; break
        default: v = sin1(p)
      }
      v *= g[j]!; L += v * pl[j]!; Rr += v * pr[j]!
    }
    if (dr) { L = Math.tanh(L * (1 + dr)) / sd; Rr = Math.tanh(Rr * (1 + dr)) / sd }
    const f1 = F[0]!, f2 = F[1]!; f1.run(L); f2.run(Rr)
    if (ftype === 'lp') { L = f1.low; Rr = f2.low } else if (ftype === 'bp') { L = f1.band; Rr = f2.band } else { L = f1.high; Rr = f2.high }
    if (poles === 4) { L = F[2]!.run(L); Rr = F[3]!.run(Rr) }
    e = amp(i, d) * vel; out.l[i] = L * e; out.r[i] = Rr * e
  }
  declick(out.l, 16, 200); declick(out.r, 16, 200); return out
}
export const unison = (n: number, cents: number, spread: number, g = 1, t: Osc['t'] = 'saw', oct = 0): Osc[] =>
  Array.from({ length: n }, (_, i) => { const u = n < 2 ? 0 : i / (n - 1) * 2 - 1; return { t, det: u * cents * (1 + 0.13 * Math.sin(i * 9)), pan: u * spread * (i & 1 ? 1 : -1), g: g / Math.sqrt(n), oct } })

// ---------------------------------------------------------------- FM y modal
/** ops: [ratio portadora, ratio moduladora, índice, caída índice, amplitud, caída amplitud] */
export function fm(f: number, d: number, ops: number[][], o: { rel?: number; vel?: number; a?: number } = {}) {
  const { rel = 0.2, vel = 1, a = 0.002 } = o, n = d + sec(rel * 6), x = new Float32Array(n)
  for (const [c, m, ix, id, g, gd] of ops as [number, number, number, number, number, number][]) {
    let pc = 0, pm = 0
    for (let i = 0; i < n; i++) {
      const t = i / SR; pm += f * m / SR; pc += f * c / SR
      const e = Math.min(1, t / a) * Math.exp(-t / gd) * (i > d ? Math.exp(-(i - d) / SR / rel) : 1)
      x[i]! += sin1(pc + sin1(pm) * ix * vel * Math.exp(-t / id) / TAU) * g * e * vel
    }
  }
  return declick(x, 4, 300)
}
/** Parciales inarmónicos [ratio, amp, t60] */
export function modal(f: number, d: number, parts: number[][], o: { vel?: number; strike?: number; seed?: number; rel?: number } = {}) {
  const { vel = 1, strike = 0.2, seed = 1, rel = 1 } = o, n = d, x = new Float32Array(n), R = rng(seed)
  for (const [r, g, t60] of parts as [number, number, number][]) {
    const w = TAU * f * r / SR; if (w > 2.9) continue
    const k = 10 ** (-3 / (t60 * rel * SR)); const p0 = R() * 0.3; let y1 = Math.sin(p0 - w), y2 = Math.sin(p0 - 2 * w), e = g * vel; const c = 2 * Math.cos(w)
    for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; x[i]! += y * e; e *= k }
  }
  if (strike) { const h = new Svf(clamp(f * 5, 1500, 9000), 0.8); for (let i = 0; i < 900 && i < n; i++) { h.run(R() * 2 - 1); x[i]! += h.band * strike * vel * Math.exp(-i / 110) } }
  return declick(x, 6, 600)
}
export const BELL = [[1, 1, 3.2], [2, 0.55, 2.4], [2.76, 0.32, 1.7], [4.07, 0.22, 1.1], [5.43, 0.16, 0.8], [8.2, 0.07, 0.4], [0.5, 0.22, 3.6]]
export const GLASS = [[1, 1, 2.0], [2.32, 0.28, 1.1], [4.25, 0.2, 0.7], [6.63, 0.1, 0.4], [9.4, 0.05, 0.25]]
export const VIBES = [[1, 1, 2.4], [4, 0.24, 0.7], [10, 0.06, 0.2]]
export const MARIMBA = [[1, 1, 0.55], [3.93, 0.25, 0.18], [9.2, 0.1, 0.08]]
export const ANVIL = [[1, 0.8, 0.9], [1.51, 0.7, 0.7], [2.26, 0.65, 0.75], [2.71, 0.5, 0.5], [3.63, 0.5, 0.5], [4.39, 0.36, 0.35], [5.87, 0.3, 0.3], [7.1, 0.2, 0.22]]

// ---------------------------------------------------------------- órgano y rotores
const DRAW: Record<string, number[]> = { jazz: [8, 8, 8, 2, 0, 0, 0, 0, 2], full: [7, 8, 8, 6, 5, 4, 3, 3, 4], combo: [0, 0, 8, 7, 0, 6, 0, 5, 4] }
export function organ(f: number, d: number, reg: keyof typeof DRAW | string = 'full', vel = 1) {
  const n = d + sec(0.05), x = new Float32Array(n), H = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8], bars = DRAW[reg]!
  H.forEach((h, j) => { const g = bars[j]! / 8; if (!g || f * h > 9000) return; let p = (j * 0.37) % 1; for (let i = 0; i < n; i++) { p += f * h / SR; x[i]! += sin1(p) * g } })
  const R = rng(f | 0), hp = new Svf(2500)
  for (let i = 0; i < 300; i++) { hp.run(R() * 2 - 1); x[i]! += hp.high * 0.5 * Math.exp(-i / 60) }
  for (let i = 0; i < n; i++) x[i]! *= vel * 0.35 * Math.min(1, i / 90) * (i > d ? Math.max(0, 1 - (i - d) / (n - d)) : 1)
  return x
}

// ---------------------------------------------------------------- voz por formantes (coros, gritos)
export interface Formants { f: number[]; g: number[]; bw?: number[] }
export const VOW: Record<string, Formants> = {
  a: { f: [760, 1200, 2600, 3500], g: [1, 0.6, 0.3, 0.16] }, e: { f: [480, 1850, 2550, 3500], g: [1, 0.45, 0.3, 0.16] },
  i: { f: [300, 2250, 2950, 3600], g: [1, 0.35, 0.3, 0.16] }, o: { f: [480, 880, 2500, 3300], g: [1, 0.55, 0.14, 0.08] },
  u: { f: [320, 760, 2300, 3200], g: [1, 0.35, 0.08, 0.05] },
}
export function sing(f: number, d: number, vow: string[], o: { a?: number; rel?: number; vib?: number; scale?: number; breath?: number; scoop?: number; seed?: number; vel?: number; fall?: number } = {}) {
  const { a = 0.08, rel = 0.12, vib = 25, scale = 1, breath = 0.06, scoop = 0, seed = 1, vel = 1, fall = 0 } = o
  const n = d + sec(rel * 6), x = new Float32Array(n), R = rng(seed * 31), amp = adsr(a, 1, 0.85, rel), S = [0, 1, 2, 3].map(() => new Svf()); let p = R(), tilt = 0, jit = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    if ((i & 31) === 0) {
      const u = clamp(i / d, 0, 1) * (vow.length - 1), k = Math.min(vow.length - 2, u | 0), A = VOW[vow[Math.max(0, k)]!]!, Bv = VOW[vow[Math.max(0, k) + (vow.length > 1 ? 1 : 0)]!]!, m = u - Math.max(0, k)
      S.forEach((s, j) => s.set(lerp(A.f[j]!, Bv.f[j]!, m) * scale, 5 + j * 3)); jit += (R() - 0.5) * 0.4 - jit * 0.05
    }
    const c = vib * Math.min(1, t * 3) * Math.sin(TAU * (5.1 + (seed % 7) * 0.12) * t + seed) + jit * 14 - scoop * Math.exp(-t / 0.04) - fall * clamp(i / d, 0, 1.5) ** 2
    const dt = f * 2 ** (c / 1200) / SR; p += dt; if (p >= 1) p -= 1
    tilt += 0.16 * (sawAt(p, dt) - tilt); const src = tilt * 1.6 + (R() * 2 - 1) * breath
    let y = 0; for (let j = 0; j < 4; j++) { S[j]!.run(src); y += S[j]!.band * VOW[vow[0]!]!.g[j]! }
    x[i] = y * amp(i, d) * vel
  }
  return declick(x)
}

// ---------------------------------------------------------------- batería
export function kick(o: { f?: number; top?: number; sweep?: number; len?: number; click?: number; body?: number; drive?: number; seed?: number } = {}) {
  const { f = 50, top = 190, sweep = 0.028, len = 0.32, click = 0.5, body = 0.3, drive: dr = 1.8, seed = 1 } = o
  const n = sec(len * 2.4), x = new Float32Array(n), R = rng(seed); let p = 0; const bp = new Svf(3200, 0.9), hp = new Svf(900)
  for (let i = 0; i < n; i++) {
    const t = i / SR, ff = f + (top - f) * Math.exp(-t / sweep) + 60 * Math.exp(-t / 0.12) * 0.25; p += ff / SR
    const e = Math.exp(-t / len) * Math.min(1, t / 0.0008), nz = R() * 2 - 1; bp.run(nz); hp.run(nz)
    x[i] = Math.tanh((sin1(p) * e + sin1(p * 1.98) * body * Math.exp(-t / 0.07)) * dr) / Math.tanh(dr) + (bp.band * 1.6 * Math.exp(-t / 0.006) + hp.high * 0.7 * Math.exp(-t / 0.0018)) * click
  }
  return declick(x, 4, 1200)
}
export function snare(o: { f?: number; len?: number; tone?: number; noise?: number; crack?: number; lo?: number; hi?: number; drive?: number; seed?: number } = {}) {
  const { f = 188, len = 0.15, tone = 0.8, noise = 0.8, crack = 0.7, lo = 1500, hi = 9000, drive: dr = 1.6, seed = 1 } = o
  const n = sec(len * 5), x = new Float32Array(n), R = rng(seed), hp = new Svf(lo, 0.7), lp = new Svf(hi, 0.7), bp = new Svf(4300, 0.7), md = new Svf(f * 5.1, 1.4); let p = 0, q = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = 1 + 0.55 * Math.exp(-t / 0.012); p += f * k / SR; q += f * 1.72 * k / SR
    const nz = R() * 2 - 1; hp.run(nz); lp.run(hp.high); bp.run(nz); md.run(nz)
    const tn = (sin1(p) * Math.exp(-t / (len * 0.55)) + 0.55 * sin1(q) * Math.exp(-t / (len * 0.33))) * tone
    const wire = lp.low * noise * (0.72 * Math.exp(-t / (len * 0.45)) + 0.28 * Math.exp(-t / (len * 1.3))) + md.band * 0.5 * noise * Math.exp(-t / 0.03)
    x[i] = Math.tanh((tn + wire + bp.band * crack * 1.7 * Math.exp(-t / 0.0045)) * dr) / Math.tanh(dr)
  }
  return declick(x, 3, 900)
}
export function clap(seed = 1, len = 0.16) {
  const n = sec(len * 5), x = new Float32Array(n), R = rng(seed), b = new Svf(1350, 1.3), h = new Svf(700), hits = [0, 0.009 + R() * 0.003, 0.019 + R() * 0.004, 0.03]
  for (let i = 0; i < n; i++) { const t = i / SR; let e = 0; hits.forEach((q, j) => { if (t >= q) e = Math.max(e, j < 3 ? Math.exp(-(t - q) / 0.0045) : Math.exp(-(t - q) / len) * 0.9) }); const z = R() * 2 - 1; b.run(z); h.run(b.band * 1.5 + z * 0.25); x[i] = Math.tanh(h.high * e * 2.4) * 0.8 }
  return declick(x, 4, 900)
}
const HATF = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523, 2.5, 3.17]
export function hat(len = 0.045, o: { base?: number; hp?: number; seed?: number; noise?: number; ping?: number } = {}) {
  const { base = 418, hp = 6800, seed = 1, noise = 0.6 } = o, n = sec(Math.min(3, len * 7 + 0.02)), x = new Float32Array(n), R = rng(seed), h = new Svf(hp, 0.8), h2 = new Svf(hp * 0.8, 0.7), ph = HATF.map(() => R())
  const fr = HATF.map(v => base * v * (1 + (R() - 0.5) * 0.02))
  for (let i = 0; i < n; i++) {
    let s = 0; for (let j = 0; j < 8; j++) { const dt = fr[j]! / SR; ph[j]! += dt; if (ph[j]! >= 1) ph[j]! -= 1; s += pulseAt(ph[j]!, dt, 0.5) }
    h.run(s * 0.16 + (R() * 2 - 1) * noise); h2.run(h.high); const t = i / SR; x[i] = h2.high * (0.75 * Math.exp(-t / len) + 0.35 * Math.exp(-t / 0.004)) * 0.8
  }
  return declick(x, 3, 400)
}
export function cymbal(o: { len?: number; lo?: number; seed?: number; ping?: number; n?: number; wash?: number } = {}) {
  const { len = 1.4, lo = 2600, seed = 1, ping = 0, n: N = 110, wash = 0.6 } = o, n = sec(len * 2.6), x = new Float32Array(n), R = rng(seed)
  for (let j = 0; j < N; j++) {
    const f = lo * 0.45 * (1 + R() * 0.2) * (1 + j * 0.105 + R() * 0.3); if (f > 17500) continue
    const w = TAU * f / SR, c = 2 * Math.cos(w), T = len * (0.35 + 0.9 * R()) * (f > 9000 ? 0.6 : 1), k = Math.exp(-1 / (T * SR)); const p0 = R() * 6; let y1 = Math.sin(p0 - w), y2 = Math.sin(p0 - 2 * w), e = (0.25 + R()) * 0.05 * (f < lo ? 0.22 : 1)
    for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; x[i]! += y * e; e *= k }
  }
  const h = new Svf(lo, 0.7), h2 = new Svf(lo * 1.6, 0.7)
  for (let i = 0; i < n; i++) { const t = i / SR; h.run(R() * 2 - 1); h2.run(h.high); x[i] = (x[i]! * (1 - Math.exp(-t / 0.012) * 0.4) * 0.5 + h2.high * wash * (0.5 * Math.exp(-t / (len * 0.4)) + 0.5 * Math.exp(-t / 0.03))) * Math.exp(-t / len) }
  if (ping) { const p = modal(lo * 1.05, Math.min(n, sec(0.9)), [[1, 0.5, 0.5], [1.47, 0.4, 0.6], [2.09, 0.35, 0.5], [2.56, 0.25, 0.4]], { strike: 0.6, seed }); for (let i = 0; i < p.length; i++) x[i]! += p[i]! * ping * 0.4 }
  return declick(x, 3, 2000)
}
export function tom(f: number, len = 0.28, seed = 1, dr = 1.5) {
  const n = sec(len * 4), x = new Float32Array(n), R = rng(seed), b = new Svf(f * 9, 0.8); let p = 0, q = 0
  for (let i = 0; i < n; i++) { const t = i / SR, ff = f * (1 + 0.7 * Math.exp(-t / 0.03)); p += ff / SR; q += ff * 1.59 / SR; b.run(R() * 2 - 1); x[i] = Math.tanh((sin1(p) * Math.exp(-t / len) + 0.35 * sin1(q) * Math.exp(-t / (len * 0.4)) + b.band * (0.9 * Math.exp(-t / 0.008) + 0.12 * Math.exp(-t / 0.09))) * dr) / Math.tanh(dr) }
  return declick(x, 4, 1000)
}
export function shaker(len = 0.05, seed = 1, f = 7200) {
  const n = sec(len * 4), x = new Float32Array(n), R = rng(seed), b = new Svf(f, 1.1), h = new Svf(3500)
  for (let i = 0; i < n; i++) { const t = i / SR; b.run(R() * 2 - 1); h.run(b.band); x[i] = h.high * Math.min(1, t / 0.008) * Math.exp(-Math.max(0, t - 0.008) / len) * 1.8 }
  return declick(x)
}
export function tamb(seed = 1, len = 0.09) {
  const x = shaker(len * 0.7, seed, 8800), R = rng(seed + 5)
  for (let j = 0; j < 9; j++) { const m = modal(4200 + R() * 7000, Math.min(x.length, sec(0.25)), [[1, 0.09, len * 3]], { strike: 0, seed: seed + j }), o = (R() * 0.012 * SR) | 0; for (let i = 0; i + o < x.length && i < m.length; i++) x[i + o]! += m[i]! }
  return x
}
export function cowbell(f = 562, len = 0.14) {
  const n = sec(len * 5), x = new Float32Array(n), b = new Svf(f * 1.9, 1.2); let p = 0, q = 0
  for (let i = 0; i < n; i++) { const t = i / SR, d1 = f / SR, d2 = f * 1.48 / SR; p = (p + d1) % 1; q = (q + d2) % 1; b.run(pulseAt(p, d1, 0.5) + pulseAt(q, d2, 0.5)); x[i] = b.band * (0.5 * Math.exp(-t / len) + 0.6 * Math.exp(-t / 0.012)) }
  return declick(x)
}
export function conga(f: number, slap = 0, seed = 1) {
  const n = sec(0.4), x = new Float32Array(n), R = rng(seed), b = new Svf(slap ? 2600 : 1100, 0.9); let p = 0
  for (let i = 0; i < n; i++) { const t = i / SR; p += f * (1 + 0.18 * Math.exp(-t / 0.012)) / SR; b.run(R() * 2 - 1); x[i] = Math.tanh((sin1(p) * Math.exp(-t / (slap ? 0.05 : 0.11)) + 0.3 * sin1(p * 1.52) * Math.exp(-t / 0.04) + b.band * (slap ? 2 : 0.8) * Math.exp(-t / 0.006)) * 1.3) }
  return declick(x, 3, 900)
}

// ---------------------------------------------------------------- amplis
/** Ampli de alta ganancia + pantalla 4x12, sobre una pista mono completa */
export function ampHi(x: Float32Array, loop: boolean, gain = 26, tight = 110) {
  const n = x.length, run = (fs: Svf[], pick: (s: Svf) => number, y: Float32Array) => { for (let k = loop ? -4000 : 0; k < n; k++) { const i = k < 0 ? k + n : k; let v = y[i]!; for (const f of fs) { f.run(v); v = pick(f) } if (k >= 0) y[i] = v } }
  run([new Svf(tight, 0.7)], s => s.high, x)
  const pk = (f: number, q: number, g: number, y: Float32Array) => { const s = new Svf(f, q), A = db(g) - 1; for (let i = 0; i < n; i++) { s.run(y[i]!); y[i]! += s.band * A } }
  pk(900, 0.7, 5, x); drive(x, loop, v => { const u = v * gain * 0.35; return u > 0 ? Math.tanh(u) : Math.tanh(u * 0.8) * 1.05 })
  run([new Svf(70, 0.7)], s => s.high, x); pk(650, 0.8, -5, x); drive(x, loop, v => Math.tanh(v * 3.2))
  // pantalla: joroba grave, valle medio, presencia y corte abrupto
  run([new Svf(72, 0.9)], s => s.high, x); pk(115, 1.1, 4, x); pk(420, 1, -4, x); pk(2300, 1.2, 4.5, x); pk(3700, 2.5, -3, x)
  run([new Svf(4600, 0.9), new Svf(5200, 0.7)], s => s.low, x); return x
}
/** Ampli limpio al borde (tipo combo de los 60) */
export function ampSurf(s: St, g = 1.6) {
  for (const x of [s.l, s.r]) { const h = new Svf(120), p = new Svf(2900, 1.1), l = new Svf(6500, 0.8); for (let i = 0; i < x.length; i++) { h.run(x[i]!); p.run(h.high); x[i] = h.high + p.band * 0.9 } drive(x, s.loop, soft(g, 0.12)); for (let i = 0; i < x.length; i++) x[i] = l.run(x[i]!) }
  return s
}
export { mtof, blep, type Rnd }
