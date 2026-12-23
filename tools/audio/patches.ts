// Timbres reutilizables sobre inst.ts. Un parche recibe (evento, duración) y devuelve la nota.
import { SR, St, Svf, clamp, mtof, sec, sin1 } from './dsp'
import { adsr, fm, kick, snare, hat, cymbal, clap, tom, shaker, tamb, cowbell, conga, modal, organ, pluck, sing, syn, unison, BELL, GLASS, VIBES, type Osc } from './inst'
import type { Ev } from './song'
export type Patch = (e: Ev, d: number, i: number) => Float32Array | St
const sum = (xs: Float32Array[], offs: number[] = []) => { const n = Math.max(...xs.map((x, i) => x.length + (offs[i] ?? 0))), o = new Float32Array(n); xs.forEach((x, i) => { const k = offs[i] ?? 0; for (let j = 0; j < x.length; j++) o[j + k]! += x[j]! }); return o }
const sumSt = (xs: St[]) => { const o = new St(Math.max(...xs.map(x => x.n))); xs.forEach(x => o.mix(x)); return o }
const hz = (n: number) => mtof(n)

/** Guitarra con carácter de puente, cuerdas entorchadas; '*' = trémolo de púa cada `pickEvery` muestras */
export const twang = (o: { bright?: number; pickEvery?: number; strum?: number; t60?: number; damp?: number } = {}): Patch => (e, d, i) => {
  const { bright = 0.8, pickEvery = 0, strum = 0.012, t60 = 3.2, damp = 8000 } = o
  const one = (n: number, D: number, v: number, s: number, from = 0) => pluck({ f: hz(n), d: D, t60, bright, damp, pick: 0.11, noise: 0.12, vel: v, seed: s, from: from ? hz(from) : 0, vib: e.m.includes('v') || D > SR * 0.35 ? 16 : 0, rel: e.m.includes('m') ? 0.02 : 0.06 })
  if (e.m.includes('m')) return sum(e.n.map((n, k) => pluck({ f: hz(n), d, t60: 0.35, bright: 0.5, damp: 1800, pick: 0.09, noise: 0.2, vel: e.v, seed: i * 5 + k })))
  if (e.m.includes('*') && pickEvery) { const k = Math.max(1, Math.round(d / pickEvery)); return sum(Array.from({ length: k }, (_, j) => sum(e.n.map(n => one(n, pickEvery * 0.98, e.v * (j & 1 ? 0.72 : 0.92) * (0.75 + 0.25 * j / k), i * 9 + j)))), Array.from({ length: k }, (_, j) => Math.round(j * pickEvery))) }
  return sum(e.n.map((n, k) => one(n, d, e.v, i * 7 + k, e.from)), e.n.map((_, k) => sec(k * strum)))
}
/** Guitarra de ritmo sin ampli (para ampHi): cuerdas gruesas, apagado con palma */
export const heavy = (seed = 0): Patch => (e, d, i) => sum(e.n.map((n, k) => pluck(e.m.includes('m')
  ? { f: hz(n), d: Math.min(d, sec(0.16)), t60: 0.28, bright: 0.55, damp: 2600, pick: 0.07, noise: 0.35, vel: e.v, seed: seed + i * 5 + k, rel: 0.025 }
  : { f: hz(n), d, t60: 5, bright: 0.75, damp: 9000, pick: 0.14, noise: 0.2, vel: e.v, seed: seed + i * 5 + k, rel: 0.03, from: e.from ? hz(e.from + e.n[k]! - e.n[0]!) : 0, glide: 0.09, vib: d > SR * 0.4 ? 14 : 0 })), e.n.map((_, k) => sec(k * 0.004)))
/** Solista saturada: legato y vibrato */
export const leadGtr = (seed = 0): Patch => (e, d, i) => pluck({ f: hz(e.n[0]!), d, t60: 9, bright: 0.8, damp: 11000, pick: 0.2, noise: 0.15, vel: e.v, seed: seed + i, rel: 0.05, from: e.from ? hz(e.from) : hz(e.n[0]! - 1), glide: e.from ? 0.1 : 0.04, vib: 38, vibHz: 5.8 })
/** Bajo eléctrico: cuerda + fundamental redonda */
export const ebass = (o: { bright?: number; sub?: number; slap?: boolean } = {}): Patch => (e, d, i) => {
  const { bright = 0.42, sub = 0.5, slap = false } = o, f = hz(e.n[0]!), mute = e.m.includes('m')
  const x = pluck({ f, d, t60: mute ? 0.25 : 3, bright: slap ? 0.9 : bright, damp: mute ? 900 : slap ? 6500 : 3200, pick: slap ? 0.05 : 0.17, noise: slap ? 0.5 : 0.22, vel: e.v, seed: i + 3, from: e.from ? hz(e.from) : 0, glide: 0.09, rel: 0.035 })
  const am = adsr(0.004, 0.7, 0.35, 0.03); let p = 0; const n = x.length
  for (let j = 0; j < n; j++) { p += f * (e.from ? (hz(e.from) / f) ** Math.exp(-j / SR / 0.03) : 1) / SR; x[j]! += (sin1(p) + 0.25 * sin1(p * 2)) * sub * am(j, d) * e.v * 1.3 * (mute ? Math.exp(-j / SR / 0.08) : 1) }
  return x
}
/** Sección de metales: trompetas arriba, trombón una octava abajo */
export const brass = (o: { players?: number; low?: boolean; bright?: number; a?: number } = {}): Patch => (e, d, i) => {
  const { low = true, bright = 1, a = 0.022 } = o, st = e.m.includes('.')
  return sumSt(e.n.flatMap((n, k) => {
    const mk = (nn: number, g: number, pan: number, s: number) => syn({ f: hz(nn), d, vel: e.v, osc: [{ t: 'saw', det: -5, pan: pan - 0.2, g }, { t: 'saw', det: 6, pan: pan + 0.2, g: g * 0.9 }], a, dcy: st ? 0.12 : 0.5, sus: st ? 0.5 : 0.82, rel: 0.05, cut: 500, key: 1.1, env: 2.1 * bright, fa: 0.035, fd: 0.24, fs: 0.55, q: 0.9, poles: 2, scoop: 70, fall: e.m.includes('v') ? 500 : 60, vib: st ? 0 : 16, vibDelay: 0.22, seed: i * 3 + s, drive: 0.4 })
    const r = [mk(n, 0.5, k % 2 ? 0.35 : -0.35, k)]; if (low && k === 0) r.push(mk(n - 12, 0.42, 0.1, k + 7)); return r
  }))
}
export const chordHit = (p: Patch): Patch => p
export const organP = (reg = 'full', oct = 0): Patch => (e, d) => sum(e.n.map(n => organ(hz(n + oct), d, reg, e.v)))
/** Piano eléctrico: cuerpo 1:1 + lengüeta 14:1 */
export const rhodes = (bite = 1): Patch => (e, d) => sum(e.n.map(n => fm(hz(n), d, [[1, 1, 1.5 * bite, 0.5, 0.75, 1.8], [1, 14, 0.7 * bite, 0.12, 0.32, 0.5], [2, 1, 0.4, 0.3, 0.1, 0.8]], { vel: e.v, rel: 0.12 })))
export const clav = (): Patch => (e, d, i) => sum(e.n.map((n, k) => pluck({ f: hz(n), d, t60: 0.9, bright: 0.95, damp: 9000, pick: 0.06, noise: 0.05, vel: e.v, seed: i + k, rel: 0.02 })))
export const vibes = (): Patch => (e, d, i) => sum(e.n.map((n, k) => modal(hz(n), d + sec(1.1), VIBES, { vel: e.v * 0.8, strike: 0.12, seed: i + k })))
export const bell = (kind: 'bell' | 'glass' = 'bell'): Patch => (e, d, i) => sum(e.n.map((n, k) => modal(hz(n), d + sec(kind === 'bell' ? 1.6 : 1), kind === 'bell' ? BELL : GLASS, { vel: e.v * 0.7, strike: 0.25, seed: i + k, rel: clamp(700 / hz(n), 0.5, 1.4) })))
/** Theremin: seno enriquecido, portamento largo y vibrato ancho */
export const theremin = (): Patch => (e, d, i) => { const g: Osc[] = [{ t: 'sine', g: 0.8 }, { t: 'sine', oct: 1, g: 0.14 }, { t: 'tri', g: 0.16 }, { t: 'sine', det: 1902, g: 0.05 }]; return syn({ f: hz(e.n[0]!), d: Math.round(d * 1.03), vel: e.v, osc: g, a: 0.06, dcy: 1, sus: 0.9, rel: 0.09, cut: 5000, from: e.from ? hz(e.from) : hz(e.n[0]! - 2), glide: e.from ? 0.16 : 0.12, vib: 34, vibHz: 6, vibDelay: 0.12, seed: 1 + (i & 0) }) }
/** Solista de sintetizador */
export const lead = (o: { t?: 'saw' | 'pulse'; cut?: number; env?: number; glide?: number; det?: number; rel?: number; sub?: number; drive?: number; pw?: number; a?: number } = {}): Patch => (e, d, i) => {
  const { t = 'saw', cut = 1400, env = 1.4, glide = 0.07, det = 9, rel = 0.09, sub = 0.3, drive = 0.5, pw = 0.32, a = 0.006 } = o
  return sumSt(e.n.map((n, k) => syn({ f: hz(n), d, vel: e.v, osc: [{ t, det: -det, pan: -0.45, g: 0.5, pw }, { t, det, pan: 0.45, g: 0.5, pw }, { t, g: 0.45, pw: 0.5 }, { t: 'sine', oct: -1, g: sub }], a, dcy: 0.5, sus: 0.75, rel, cut, key: 1.2, env, fa: 0.01, fd: 0.35, fs: 0.35, q: 1.1, from: e.from ? hz(e.from) : 0, glide, vib: 20, vibDelay: 0.2, vibHz: 5.7, pwm: t === 'pulse' ? 0.1 : 0, drive, seed: i + k })))
}
export const pad = (o: { cut?: number; a?: number; rel?: number; n?: number; env?: number; lfo?: number; lfoHz?: number; oct?: number } = {}): Patch => (e, d, i) => { const { cut = 900, a = 0.35, rel = 0.35, n = 5, env = 0.5, lfo = 0, lfoHz = 0, oct = 0 } = o; return sumSt(e.n.map((x, k) => syn({ f: hz(x + oct), d, vel: 0.5, osc: unison(n, 13, 0.9), a, dcy: 2, sus: 0.85, rel, cut, key: 0.6, env, fa: a, fd: 2, fs: 0.5, q: 0.8, lfo, lfoHz, seed: i * 11 + k }))) }
/** Bajos de sintetizador */
export const synBass = (o: { cut?: number; env?: number; q?: number; fd?: number; sub?: number; drive?: number; t?: 'saw' | 'pulse'; det?: number; dcy?: number; sus?: number; glide?: number } = {}): Patch => (e, d, i) => {
  const { cut = 220, env = 3.4, q = 1.6, fd = 0.2, sub = 0.8, drive = 1.2, t = 'saw', det = 7, dcy = 0.35, sus = 0.6, glide = 0.09 } = o, f = hz(e.n[0]!)
  const a = syn({ f, d, vel: e.v, osc: [{ t, det: -det, g: 0.5, pan: -0.25, pw: 0.42 }, { t, det, g: 0.5, pan: 0.25, pw: 0.55 }, { t: 'pulse', oct: 0, g: 0.3 }], a: 0.003, dcy, sus, rel: 0.03, cut, key: 1, env, fd, fs: 0.22, q, poles: 4, from: e.from ? hz(e.from) : 0, glide, drive, seed: i })
  const b = syn({ f, d, vel: e.v, osc: [{ t: 'sine', g: sub }, { t: 'tri', g: sub * 0.12, oct: 1 }], a: 0.003, dcy: 0.6, sus: 0.8, rel: 0.03, cut: 4000, from: e.from ? hz(e.from) : 0, glide }); return a.mix(b)
}
/** Reese: sierras muy desafinadas con filtro que respira + sub limpio */
export const reese = (o: { cut?: number; lfoHz?: number; lfo?: number; sub?: number; drive?: number } = {}): Patch => (e, d, i) => {
  const { cut = 420, lfoHz = 1.4, lfo = 0.9, sub = 0.95, drive = 1.6 } = o, f = hz(e.n[0]!), fr = e.from ? hz(e.from) : 0
  const a = syn({ f, d, vel: e.v, osc: [{ t: 'saw', det: -22, g: 0.5, pan: -0.5 }, { t: 'saw', det: 19, g: 0.5, pan: 0.5 }, { t: 'saw', oct: 1, det: 6, g: 0.22 }], a: 0.004, dcy: 0.8, sus: 0.85, rel: 0.03, cut: cut * 1.7, key: 1.6, env: 1.2, fd: 0.3, fs: 0.4, q: 1.5, poles: 4, lfo, lfoHz, from: fr, glide: 0.12, drive, seed: i + 5 })
  const h = [new Svf(110), new Svf(110)]; for (let k = 0; k < a.n; k++) { h[0]!.run(a.l[k]!); h[1]!.run(a.r[k]!); a.l[k] = h[0]!.high; a.r[k] = h[1]!.high }
  return a.mix(syn({ f, d, vel: e.v, osc: [{ t: 'sine', g: sub }], a: 0.004, dcy: 1, sus: 0.9, rel: 0.03, cut: 6000, from: fr, glide: 0.12 }))
}
export const choir = (vow = ['a'], o: { a?: number; rel?: number; oct?: number } = {}): Patch => (e, d, i) => { const s = new St(d + sec(3)); e.n.forEach((n, k) => { for (let j = 0; j < 3; j++) { const x = sing(hz(n + (o.oct ?? 0)) * (1 + (j - 1) * 0.004), d, vow, { a: o.a ?? 0.25, rel: o.rel ?? 0.3, seed: i * 7 + k * 3 + j + 1, scale: 0.94 + j * 0.06, vib: 22 }); s.add(x, j * 420, 0.5, (j - 1) * 0.8) } }); return s }
/** "¡Hey!" de grada: diez gargantas a la vez */
export const gang = (vow = ['e', 'i']): Patch => (e, d, i) => { const s = new St(d + sec(1.2)); for (let j = 0; j < 10; j++) { const f = 135 * 2 ** ((j * 5 % 13) / 12); s.add(sing(f, Math.round(d * (0.8 + 0.04 * (j % 5))), vow, { a: 0.015, rel: 0.09, seed: j * 3 + i * 31 + 1, scale: 0.92 + (j % 4) * 0.07, scoop: 260, fall: 240, breath: 0.2, vib: 8 }), sec(0.002 * ((j * 7) % 11)), 0.3, (j / 9) * 1.7 - 0.85) } return s }

// ---------------------------------------------------------------- baterías
const vary = (n: number, f: (s: number) => Float32Array) => Array.from({ length: n }, (_, i) => f(i * 17 + 3))
export const KIT = {
  /** acústica compacta (funk/surf) */
  funk: () => ({ k: vary(3, s => kick({ f: 58, top: 180, len: 0.14, click: 0.55, body: 0.35, seed: s })), s: vary(5, s => snare({ f: 196, len: 0.14, tone: 0.85, noise: 0.85, seed: s })), g: vary(5, s => snare({ f: 205, len: 0.075, tone: 0.55, noise: 0.6, crack: 0.25, hi: 6500, seed: s + 50 })), h: vary(5, s => hat(0.032, { seed: s })), o: vary(3, s => hat(0.22, { seed: s, hp: 6200 })), c: vary(2, s => cymbal({ len: 1.5, seed: s })), r: vary(3, s => cymbal({ len: 0.8, lo: 3300, wash: 0.16, ping: 1, seed: s })), t1: vary(2, s => tom(178, 0.2, s)), t2: vary(2, s => tom(132, 0.24, s)), t3: vary(2, s => tom(92, 0.3, s)) }),
  /** rock grande */
  rock: () => ({ k: vary(3, s => kick({ f: 57, top: 220, sweep: 0.02, len: 0.135, click: 1.1, body: 0.5, drive: 2.2, seed: s })), s: vary(5, s => snare({ f: 176, len: 0.21, tone: 1, noise: 1, crack: 1, lo: 1100, drive: 2.4, seed: s })), g: vary(3, s => snare({ f: 184, len: 0.09, tone: 0.5, noise: 0.6, crack: 0.3, hi: 6000, seed: s + 50 })), h: vary(5, s => hat(0.04, { seed: s, hp: 5600 })), o: vary(3, s => hat(0.32, { seed: s, hp: 4800 })), c: vary(3, s => cymbal({ len: 1.9, seed: s, lo: 2300 })), t1: vary(2, s => tom(160, 0.28, s, 2)), t2: vary(2, s => tom(112, 0.34, s, 2)), t3: vary(2, s => tom(74, 0.42, s, 2)) }),
  /** breakbeat / drum'n'bass */
  brk: () => ({ k: vary(3, s => kick({ f: 56, top: 230, sweep: 0.018, len: 0.13, click: 0.8, body: 0.45, drive: 2.2, seed: s })), s: vary(5, s => snare({ f: 212, len: 0.125, tone: 1, noise: 0.95, crack: 0.9, lo: 1800, hi: 11000, drive: 2, seed: s })), g: vary(5, s => snare({ f: 225, len: 0.06, tone: 0.5, noise: 0.6, crack: 0.25, hi: 7000, seed: s + 50 })), h: vary(5, s => hat(0.028, { seed: s, hp: 7600, base: 460 })), o: vary(3, s => hat(0.17, { seed: s, hp: 7000, base: 460 })), c: vary(2, s => cymbal({ len: 1.5, seed: s, lo: 3000 })), r: vary(3, s => cymbal({ len: 0.7, lo: 3600, wash: 0.2, ping: 0.9, seed: s })), t1: vary(2, s => tom(196, 0.24, s, 2.2)), t2: vary(2, s => tom(142, 0.28, s, 2.2)), t3: vary(2, s => tom(96, 0.36, s, 2.2)) }),
  perc: () => ({ clap: vary(4, s => clap(s)), shk: vary(5, s => shaker(0.035, s)), tmb: vary(4, s => tamb(s)), cow: vary(1, () => cowbell()), cow2: vary(1, () => cowbell(760, 0.1)), chi: vary(3, s => conga(330, 0, s)), cs: vary(3, s => conga(330, 1, s)), clo: vary(3, s => conga(222, 0, s)) }),
}
