// Voces caricaturescas no verbales. Un tracto de formantes común + carácter propio de cada piloto.
import { clamp, lerp, rng, sawAt, sec, sin1, SR, St, Svf, TAU } from './dsp'
import { modal, tom, VOW } from './inst'
import { curve, nz, tn } from './sfx'
import type { Voice } from '../../client/audio/contract'
type P = number[][]
/** sílaba: [inicio, dur, contorno de tono en semitonos, vocales, volumen] */
interface Syl { t: number; d: number; p: P | number; v: string; g?: number; c?: 'm' | 'p' | 'h' | 'r' | 'w' }
interface Ch { f0: number; scale: number; rough?: number; roughHz?: number; breath?: number; sub?: number; bright?: number; vib?: [number, number]; am?: [number, number]; quant?: boolean; q?: number; bubble?: number; dub?: number }
function speak(s: St, c: Ch, y: Syl, seed: number) {
  const n = sec(y.d), o0 = sec(y.t), R = rng(seed * 97 + 5), P = typeof y.p === 'number' ? () => y.p as number : (t: number) => { const a = y.p as P; const u = t / y.d; for (let i = 1; i < a.length; i++) if (u < a[i]![0]!) return lerp(a[i - 1]![1]!, a[i]![1]!, (u - a[i - 1]![0]!) / (a[i]![0]! - a[i - 1]![0]!)); return a[a.length - 1]![1]! }
  const F = [0, 1, 2, 3].map(() => new Svf()), nas = new Svf(260, 3), V = [...y.v].map(q => VOW[q]!); let ph = 0, ps = 0, tilt = 0, jit = 0, rj = 0, bub = 0
  for (let d = 0; d < (c.dub ?? 1); d++) {
    ph = R(); const det = d ? 2 ** (((d & 1 ? 1 : -1) * 0.22 * d) / 12) : 1, pan = c.dub ? (d / (c.dub - 1)) * 1.2 - 0.6 : 0, late = d * 300
    for (let i = 0; i < n; i++) {
      const t = i / SR, u = i / n
      if (!(i & 15)) { const k = u * (V.length - 1), a = Math.min(V.length - 1, k | 0), b = Math.min(V.length - 1, a + 1), m = k - a; const open = y.c === 'm' || y.c === 'w' ? clamp(t / 0.07, 0, 1) : 1; F.forEach((f, j) => f.set(lerp(V[a]!.f[j]!, V[b]!.f[j]!, m) * c.scale * (0.62 + 0.38 * open), (c.q ?? 5) + j * 3)); jit += (R() - 0.5) * 0.5 - jit * 0.06; rj = R() }
      let st = P(t); if (c.quant) st = Math.round(st / 2) * 2; if (c.vib) st += c.vib[1] * Math.sin(TAU * c.vib[0] * t) * Math.min(1, t * 6); if (c.bubble) { bub += (18 + 14 * u) / SR; st += c.bubble * Math.max(0, Math.sin(TAU * bub)) }
      const dt = c.f0 * det * 2 ** ((st + jit * 0.5) / 12) / SR; ph += dt; if (ph >= 1) ph -= 1; ps = (ps + dt / 2) % 1
      let x = sawAt(ph, dt); if (c.sub) x = x * (1 - c.sub * 0.4) + sawAt(ps, dt / 2) * c.sub
      tilt += Math.min(0.75, (c.bright ?? 0.2) * 1.5) * (x - tilt); const br = (c.breath ?? 0.05) * (y.c === 'h' && t < 0.08 ? 6 : 1)
      let ex = tilt * 1.7 + (R() * 2 - 1) * br * (0.4 + 0.6 * (1 - ph)); if (c.rough) ex *= 1 - c.rough * (0.5 + 0.5 * Math.sin(TAU * ((c.roughHz ?? 62) * t + rj * 0.08)))
      let w = 0; for (let j = 0; j < 4; j++) { F[j]!.run(ex); w += F[j]!.band * [0.8, 0.95, 0.85, 0.6][j]! } nas.run(ex); w += nas.band * 0.25
      const at = y.c === 'p' || y.c === 'h' ? 0.006 : y.c === 'r' ? 0.03 : 0.018; let e = Math.min(1, t / at) * Math.min(1, (y.d - t) / Math.min(0.09, y.d * 0.4)) * (y.g ?? 1) * (0.85 + 0.15 * Math.sin(Math.PI * u)); if (c.am) e *= 1 - c.am[1] * (0.5 + 0.5 * Math.sin(TAU * c.am[0] * t)); if (y.c === 'r' && t < 0.13) e *= 0.35 + 0.65 * Math.abs(Math.sin(TAU * 13 * t))
      const j = i + o0 + late; if (j < s.n) { const a = (pan + 1) * Math.PI / 4; s.l[j]! += w * e * Math.cos(a) * 1.41; s.r[j]! += w * e * Math.sin(a) * 1.41 }
    }
  }
  if (y.c === 'p') nz(s, { at: Math.max(0, y.t - 0.006), d: 0.03, f: 1400 * c.scale, q: 1, g: t => 1.2 * Math.exp(-t / 0.006), seed }); return s
}
const say = (d: number, c: Ch, ys: Syl[], post?: (s: St) => void) => (v: number) => { const s = new St(sec(d)); ys.forEach((y, i) => speak(s, { ...c, f0: c.f0 * (1 + (v ? 0.06 : 0)) }, { ...y, d: y.d * (v ? 0.93 : 1) }, i + 1 + v * 20)); post?.(s); return s }
const up: P = [[0, 0], [1, 7]], dn: P = [[0, 5], [1, -5]], arc: P = [[0, 0], [0.45, 7], [1, 1]], sad: P = [[0, 4], [0.3, 3], [1, -7]]
type Set = Record<Voice, (v: number) => St>

// 0 Kiro (ajolote): agudo, redondo, burbujas de agua
const kiro: Ch = { f0: 430, scale: 1.32, breath: 0.05, bright: 0.13, vib: [7, 0.3], q: 6 }, kb: Ch = { ...kiro, bubble: 5 }
const drops = (s: St, at: number, k: number) => { const R = rng(k); for (let i = 0; i < k; i++) { const f = 500 + R() * 900; tn(s, { at: at + i * 0.045 + R() * 0.02, d: 0.06, f: [[0, f], [0.06, f * 2.1]], g: t => 0.35 * Math.exp(-t / 0.018), pan: R() - 0.5 }) } }
const K: Set = {
  happy: say(0.75, kiro, [{ t: 0, d: 0.16, p: up, v: 'ui', c: 'w' }, { t: 0.2, d: 0.34, p: [[0, 5], [0.5, 12], [1, 9]], v: 'ui', c: 'p' }], s => drops(s, 0.5, 3)), hit: say(0.6, kb, [{ t: 0, d: 0.42, p: [[0, 10], [1, -4]], v: 'uo', c: 'p' }], s => drops(s, 0.3, 5)),
  taunt: say(0.9, kiro, [0, 1, 2, 3].map(i => ({ t: i * 0.15, d: 0.12, p: [[0, 6 - i], [1, 3 - i]], v: 'iu', c: 'h' as const }))), trick: say(0.9, kiro, [{ t: 0, d: 0.7, p: [[0, 0], [0.4, 12], [0.7, 10], [1, 14]], v: 'uiu', c: 'w' }]),
  win: say(1.5, kiro, [{ t: 0, d: 0.14, p: 0, v: 'i', c: 'p' }, { t: 0.17, d: 0.14, p: 4, v: 'i', c: 'p' }, { t: 0.34, d: 0.14, p: 7, v: 'i', c: 'p' }, { t: 0.52, d: 0.7, p: [[0, 9], [0.2, 12], [1, 12]], v: 'uia', c: 'w' }], s => drops(s, 1.05, 5)), lose: say(1.2, kb, [{ t: 0, d: 0.95, p: sad, v: 'uou', c: 'w' }], s => drops(s, 0.8, 5)),
}
// 1 Inti (llama): balido con trémolo rápido y nasal
const inti: Ch = { f0: 255, scale: 1.08, breath: 0.1, bright: 0.3, vib: [8.5, 1.1], am: [8.5, 0.62], rough: 0.25, roughHz: 34, q: 6 }, in2: Ch = { ...inti, am: undefined, vib: undefined }
const spit = (s: St, at: number) => { nz(s, { at, d: 0.11, f: [[0, 3200], [0.11, 1200]], q: 0.8, g: t => 1.6 * Math.exp(-t / 0.022), seed: 9 }); nz(s, { at: at - 0.09, d: 0.09, f: 700, q: 2, g: [[0, 0.05], [0.09, 0.5]], seed: 3 }) }
const I: Set = {
  happy: say(0.95, inti, [{ t: 0, d: 0.75, p: [[0, 0], [0.2, 5], [1, 2]], v: 'iee', c: 'm' }]), hit: say(0.65, in2, [{ t: 0, d: 0.45, p: [[0, 12], [0.2, 9], [1, -3]], v: 'ea', c: 'p' }]), taunt: say(0.95, in2, [{ t: 0, d: 0.16, p: 3, v: 'eu', c: 'm' }, { t: 0.2, d: 0.16, p: 0, v: 'eu', c: 'm' }], s => spit(s, 0.55)),
  trick: say(1.05, inti, [{ t: 0, d: 0.85, p: [[0, 0], [0.6, 12], [1, 10]], v: 'uie', c: 'm' }]), win: say(1.6, inti, [{ t: 0, d: 0.3, p: 2, v: 'ie', c: 'm' }, { t: 0.36, d: 0.3, p: 5, v: 'ie', c: 'm' }, { t: 0.72, d: 0.75, p: [[0, 7], [0.3, 11], [1, 9]], v: 'iae', c: 'm' }]), lose: say(1.35, inti, [{ t: 0, d: 1.15, p: sad, v: 'eeo', c: 'm' }]),
}
// 2 Tuerca (robot): cuadrada cuantizada, anillo y pitidos de televisor
const tu: Ch = { f0: 146.8, scale: 1, breath: 0.01, bright: 0.55, quant: true, q: 9 }
const robo = (s: St) => { let p = 0, h = 0, k = 0, hl = 0, hr = 0; for (let i = 0; i < s.n; i++) { p += 73.4 / SR; const m = 0.55 + 0.45 * (sin1(p) > 0 ? 1 : -1); if (--k <= 0) { k = 5; hl = Math.round(s.l[i]! * 40) / 40; hr = Math.round(s.r[i]! * 40) / 40 } s.l[i] = Math.tanh((s.l[i]! * 0.5 + hl * 0.5) * m * 1.5); s.r[i] = Math.tanh((s.r[i]! * 0.5 + hr * 0.5) * m * 1.5); h++ } void h }
const beep = (s: St, at: number, f: number, d = 0.07, g = 0.3) => tn(s, { at, d, w: 'sq', f, g, lp: 4200 })
const T: Set = {
  happy: say(0.75, tu, [{ t: 0, d: 0.14, p: 0, v: 'i' }, { t: 0.17, d: 0.14, p: 4, v: 'o' }, { t: 0.34, d: 0.2, p: 12, v: 'i' }], s => { robo(s); beep(s, 0.52, 1175); beep(s, 0.6, 1760) }), hit: say(0.75, tu, [{ t: 0, d: 0.4, p: [[0, 14], [1, -8]], v: 'ao' }], s => { robo(s); for (let i = 0; i < 5; i++) beep(s, 0.4 + i * 0.05, 1500 / (1 + i * 0.35), 0.035, 0.25); nz(s, { at: 0.36, d: 0.28, f: 4200, q: 0.5, g: [[0, 0.4], [0.28, 0.01]] }) }),
  taunt: say(0.95, tu, [0, 1, 2, 3, 4].map(i => ({ t: i * 0.13, d: 0.09, p: i & 1 ? 0 : 6, v: 'a' })), robo), trick: say(0.9, tu, [{ t: 0, d: 0.6, p: [[0, 0], [1, 24]], v: 'uoai' }], s => { robo(s); beep(s, 0.63, 2349, 0.12) }), win: say(1.6, tu, [0, 1, 2].map(i => ({ t: i * 0.16, d: 0.12, p: [0, 4, 8][i]!, v: 'ie' })).concat([{ t: 0.5, d: 0.6, p: 12, v: 'oai' }]), s => { robo(s); [587, 740, 880, 1175, 1480].forEach((f, i) => beep(s, 1.1 + i * 0.065, f, 0.06)) }), lose: say(1.45, tu, [{ t: 0, d: 1.2, p: [[0, 4], [0.3, 0], [1, -22]], v: 'eou' }], robo),
}
// 3 Rexa (T-rex): rugido con subarmónicos… y un final chillón
const rx: Ch = { f0: 82, scale: 0.78, rough: 0.6, roughHz: 41, breath: 0.42, sub: 0.75, bright: 0.45, q: 3.4 }, squeak: Ch = { f0: 640, scale: 1.2, breath: 0.1, bright: 0.2, vib: [11, 0.6] }
const roar = (s: St, at: number, d: number, g = 1) => nz(s, { at, d, f: [[0, 380], [d * 0.3, 900], [d, 260]], q: 1.1, g: [[0, 0.05 * g], [d * 0.25, 0.7 * g], [d, 0.001]], am: 0.6, amHz: 33, seed: 5, dr: 1.5 })
const X: Set = {
  happy: say(0.95, rx, [{ t: 0, d: 0.55, p: arc, v: 'oae', c: 'r' }], s => { roar(s, 0, 0.55, 0.8); speak(s, squeak, { t: 0.6, d: 0.16, p: up, v: 'i' }, 4) }), hit: say(0.7, { ...rx, f0: 118 }, [{ t: 0, d: 0.5, p: [[0, 9], [1, -7]], v: 'ao', c: 'p' }], s => roar(s, 0, 0.4)), taunt: say(1, rx, [{ t: 0, d: 0.2, p: 4, v: 'ao', c: 'h' }, { t: 0.26, d: 0.2, p: 2, v: 'ao', c: 'h' }, { t: 0.52, d: 0.3, p: 0, v: 'ao', c: 'h' }], s => { roar(s, 0, 0.2, 0.5); roar(s, 0.26, 0.2, 0.5); roar(s, 0.52, 0.3, 0.5) }),
  trick: say(1.15, { ...rx, f0: 100 }, [{ t: 0, d: 0.95, p: [[0, 0], [0.7, 14], [1, 10]], v: 'oaa', c: 'r' }], s => roar(s, 0, 0.95)), win: say(1.9, rx, [{ t: 0, d: 1.45, p: [[0, 0], [0.3, 9], [0.7, 8], [1, -2]], v: 'oaeao', c: 'r' }], s => { roar(s, 0, 1.5, 1.3); speak(s, squeak, { t: 1.55, d: 0.22, p: [[0, 0], [1, 5]], v: 'i' }, 4) }), lose: say(1.5, rx, [{ t: 0, d: 0.8, p: sad, v: 'aou', c: 'r' }], s => { roar(s, 0, 0.7, 0.5); speak(s, squeak, { t: 0.85, d: 0.5, p: [[0, 2], [1, -9]], v: 'iu' }, 4) }),
}
// 4 Pulpa (pulpo): tres gargantas a la vez, tono medio, blub-blub
const pu: Ch = { f0: 196, scale: 0.98, breath: 0.06, bright: 0.17, bubble: 7, dub: 3, q: 6 }, p2: Ch = { ...pu, bubble: 0, vib: [5, 0.8] }
const U: Set = {
  happy: say(0.85, pu, [{ t: 0, d: 0.17, p: 0, v: 'ou', c: 'p' }, { t: 0.2, d: 0.17, p: 4, v: 'ou', c: 'p' }, { t: 0.4, d: 0.3, p: [[0, 7], [1, 12]], v: 'oa', c: 'p' }]), hit: say(0.75, pu, [{ t: 0, d: 0.55, p: dn, v: 'aou', c: 'p' }], s => drops(s, 0.3, 6)), taunt: say(1, p2, [0, 1, 2, 3].map(i => ({ t: i * 0.17, d: 0.14, p: [5, 3, 5, 0][i]!, v: 'uo', c: 'p' as const })), s => drops(s, 0.65, 3)),
  trick: say(1.05, p2, [{ t: 0, d: 0.85, p: [[0, -3], [0.5, 9], [1, 12]], v: 'uoau', c: 'w' }]), win: say(1.6, p2, [{ t: 0, d: 0.2, p: 0, v: 'o', c: 'p' }, { t: 0.22, d: 0.2, p: 4, v: 'o', c: 'p' }, { t: 0.44, d: 0.2, p: 7, v: 'o', c: 'p' }, { t: 0.68, d: 0.7, p: [[0, 12], [1, 12]], v: 'oa', c: 'w' }], s => drops(s, 1.2, 4)), lose: say(1.35, pu, [{ t: 0, d: 1.1, p: sad, v: 'oou', c: 'w' }], s => drops(s, 0.9, 6)),
}
// 5 Bongo (gorila): "uh-uh-ah-AH" y pecho
const bo: Ch = { f0: 112, scale: 0.84, rough: 0.35, roughHz: 29, breath: 0.22, sub: 0.35, bright: 0.28, q: 4.5 }
const chest = (s: St, at: number, k: number) => { for (let i = 0; i < k; i++) s.add(tom(i & 1 ? 104 : 92, 0.09, i, 1.4), sec(at + i * 0.085), 0.42, i & 1 ? 0.35 : -0.35) }
const G: Set = {
  happy: say(0.95, bo, [{ t: 0, d: 0.12, p: 0, v: 'u', c: 'h' }, { t: 0.16, d: 0.12, p: 2, v: 'u', c: 'h' }, { t: 0.33, d: 0.16, p: 8, v: 'a', c: 'h' }, { t: 0.54, d: 0.26, p: [[0, 12], [1, 8]], v: 'a', c: 'h' }]), hit: say(0.65, bo, [{ t: 0, d: 0.45, p: [[0, 14], [0.2, 10], [1, -4]], v: 'ao', c: 'h' }]), taunt: say(1.15, bo, [{ t: 0, d: 0.14, p: 3, v: 'o', c: 'h' }, { t: 0.2, d: 0.14, p: 0, v: 'o', c: 'h' }, { t: 0.4, d: 0.14, p: 3, v: 'o', c: 'h' }], s => chest(s, 0.55, 6)),
  trick: say(1.05, bo, [{ t: 0, d: 0.85, p: [[0, 0], [0.5, 12], [1, 17]], v: 'uoa', c: 'h' }]), win: say(1.9, bo, [0, 1, 2, 3].map(i => ({ t: i * 0.15, d: 0.11, p: i * 3, v: i > 1 ? 'a' : 'u', c: 'h' as const })).concat([{ t: 0.62, d: 0.55, p: [[0, 12], [0.5, 16], [1, 10]] as never, v: 'aa', c: 'h' }]), s => chest(s, 1.15, 8)), lose: say(1.4, bo, [{ t: 0, d: 0.5, p: dn, v: 'uo', c: 'h' }, { t: 0.58, d: 0.65, p: [[0, 0], [1, -8]], v: 'ou', c: 'h' }]),
}
// 6 Nébula (gata): miau, bufido y ronroneo
const ne: Ch = { f0: 420, scale: 1.18, breath: 0.07, bright: 0.24, vib: [6, 0.25], q: 6.5 }
const purr = (s: St, at: number, d: number, g = 1) => { nz(s, { at, d, t: 'lp', f: 420, q: 1, g: t => 7 * g * Math.max(0, Math.sin(TAU * 25 * t)) ** 2 * Math.min(1, t * 9, (d - t) * 9), seed: 4, dr: 1.4 }) }, hiss = (s: St, at: number, d: number) => nz(s, { at, d, f: [[0, 5200], [d, 3400]], q: 0.8, g: [[0, 0.1], [d * 0.2, 4], [d, 0.001]], seed: 8 })
const C: Set = {
  happy: say(0.85, ne, [{ t: 0, d: 0.62, p: [[0, 0], [0.35, 7], [1, 2]], v: 'iau', c: 'm' }]), hit: say(0.6, { ...ne, rough: 0.45, roughHz: 70 }, [{ t: 0, d: 0.42, p: [[0, 14], [0.3, 16], [1, 3]], v: 'iae', c: 'p' }]), taunt: say(1.1, ne, [{ t: 0, d: 0.3, p: [[0, 3], [1, -2]], v: 'eu', c: 'm' }], s => purr(s, 0.36, 0.65)), trick: say(1, ne, [{ t: 0, d: 0.8, p: [[0, -2], [0.6, 12], [1, 14]], v: 'uia', c: 'm' }]),
  win: say(1.75, ne, [{ t: 0, d: 0.22, p: up, v: 'ia', c: 'm' }, { t: 0.28, d: 0.75, p: [[0, 5], [0.4, 12], [1, 7]], v: 'iaau', c: 'm' }], s => purr(s, 1.05, 0.65)), lose: say(1.35, ne, [{ t: 0, d: 0.85, p: sad, v: 'iaou', c: 'm' }], s => hiss(s, 0.85, 0.42)),
}
// 7 Pip (pollito): píos con silbido FM y un poco de tracto
const chirp = (s: St, at: number, d: number, p: number[][], g = 1) => { const q = p.map(([a, v]) => [a! * d, v!]); tn(s, { at, d, f: q, fm: [0.5, 1.1], g: t => 0.6 * g * Math.min(1, t / 0.008, (d - t) / 0.02) }); tn(s, { at, d, f: q.map(([a, v]) => [a!, v! / 2]), w: 'tri', g: t => 0.22 * g * Math.min(1, t / 0.008, (d - t) / 0.02) }); nz(s, { at, d: d * 0.5, f: 4200, q: 1.5, g: t => 0.14 * g * Math.exp(-t / 0.02), seed: 2 }) }
const pio = [[0, 2100], [0.35, 3500], [1, 2300]], pi2 = [[0, 1700], [0.5, 3000], [1, 3300]]
const pc = (d: number, f: (s: St, k: number) => void) => (v: number) => { const s = new St(sec(d)); f(s, v ? 1.07 : 1); return s }, sc = (p: number[][], k: number) => p.map(([a, b]) => [a!, b! * k])
const Q: Set = {
  happy: pc(0.55, (s, k) => { chirp(s, 0, 0.12, sc(pio, k)); chirp(s, 0.17, 0.12, sc(pio, k * 1.1)); chirp(s, 0.33, 0.14, sc(pi2, k * 1.1)) }), hit: pc(0.6, (s, k) => { chirp(s, 0, 0.45, sc([[0, 3600], [0.15, 4000], [0.4, 2600], [0.6, 2900], [1, 1300]], k), 1.1) }), taunt: pc(0.85, (s, k) => { for (let i = 0; i < 5; i++) chirp(s, i * 0.14, 0.09, sc(pio, k * (i & 1 ? 0.84 : 1))) }), trick: pc(0.85, (s, k) => chirp(s, 0, 0.7, sc([[0, 1500], [0.3, 2300], [0.45, 2000], [0.7, 3300], [0.8, 3000], [1, 4000]], k))),
  win: pc(1.35, (s, k) => { [0.85, 1, 1.12, 1.34].forEach((m, i) => chirp(s, i * 0.15, 0.1, sc(pio, k * m))); chirp(s, 0.64, 0.55, [...Array(9)].map((_, i) => [i / 8, (i & 1 ? 3700 : 2900) * k])) }), lose: pc(1.15, (s, k) => { chirp(s, 0, 0.3, sc([[0, 2700], [0.3, 2900], [1, 1900]], k)); chirp(s, 0.4, 0.6, sc([[0, 2400], [0.2, 2500], [1, 1150]], k), 0.9) }),
}
export const VOICES: Set[] = [K, I, T, X, U, G, C, Q]
export const VKINDS: Voice[] = ['happy', 'hit', 'taunt', 'trick', 'win', 'lose']
void modal; void curve
