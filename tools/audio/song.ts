// Mini-secuenciador: notación de texto -> eventos -> pistas circulares -> mezcla y máster.
//   línea:  'A4:6 E5:6 G5:4 | -:8 C5~:8'   nota[mods]:semicorcheas, '|' valida el compás de 16
//   mods:   ~ ligada con portamento  ! acento  . corta  m apagada (palm mute)  * trémolo de púa  v vibrato ancho  ; acorde con '+'
//   ritmo:  'X..xg...' X=1 x=.8 o=.55 g=.28 r=redoble; 16 pasos por compás
import { SR, St, chorus, comp, db, echo, eq, limit, lufs, mtof, rng, sat, sec, type Eq, reverb, width, truePeak } from './dsp'

export interface Ev { t: number; d: number; n: number[]; v: number; m: string; from: number }
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export function note(s: string) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('nota? ' + s); return PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3]! + 1) * 12 }
export function line(txt: string, tr = 0): Ev[] {
  const ev: Ev[] = []; let t = 0, prev = 0, bar = 0
  for (const k of txt.trim().split(/\s+/)) {
    if (k === '|') { if (Math.abs(t % 16) > 1e-6) throw new Error(`compás ${bar} mal medido (${t % 16}) en: ${txt.slice(0, 90)}`); bar++; continue }
    const [a, d] = k.split(':'); const D = +d!; if (!(D > 0)) throw new Error('duración? ' + k)
    if (a !== '-') {
      const m = /^([A-G#b0-9+-]+?)([~!.m*v;]*)$/.exec(a!); if (!m) throw new Error('token? ' + k)
      const n = m[1]!.split('+').map(x => note(x) + tr); ev.push({ t, d: D, n, v: m[2]!.includes('!') ? 1 : 0.82, m: m[2]!, from: m[2]!.includes('~') ? prev : 0 }); prev = n[0]!
    }
    t += D
  }
  if (Math.abs(t % 16) > 1e-6) throw new Error(`línea incompleta (${t}) ${txt.slice(0, 80)}`)
  return ev
}
export const shift = (e: Ev[], semis: number): Ev[] => e.map(x => ({ ...x, n: x.n.map(v => v + semis), from: x.from ? x.from + semis : 0 }))
/** Transporte diatónico: mueve `steps` grados dentro de la escala (para segundas voces) */
export function harm(e: Ev[], scale: number[], steps: number): Ev[] {
  const f = (n: number) => { let b = n, k = 0; while (!scale.includes(((b % 12) + 12) % 12)) { b--; k++ } let s = Math.abs(steps); const dir = Math.sign(steps); while (s) { b += dir; if (scale.includes(((b % 12) + 12) % 12)) s-- } return b + 0 * k }
  return e.map(x => ({ ...x, n: x.n.map(f), from: x.from ? f(x.from) : 0 }))
}
export const scale = (root: string, kind: 'major' | 'minor' | 'dorian' | 'harm' | 'mixo') => {
  const r = note(root + '4') % 12, I = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], harm: [0, 2, 3, 5, 7, 8, 11], mixo: [0, 2, 4, 5, 7, 9, 10] }[kind]
  return I.map(x => (x + r) % 12)
}

// ---------------------------------------------------------------- acordes
const Q: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '5': [0, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '9': [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14],
  add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], sus4: [0, 5, 7], sus2: [0, 2, 7], '7sus4': [0, 5, 7, 10], '13': [0, 4, 10, 14, 21], '7#9': [0, 4, 7, 10, 15], '7b9': [0, 4, 7, 10, 13], dim: [0, 3, 6],
}
export interface Chord { name: string; root: number; bass: number; iv: number[]; t: number; d: number }
/** 'Am9 | D9 G7 | ...' los acordes de un compás se reparten el compás a partes iguales; '%' repite */
export function chords(txt: string): Chord[] {
  const out: Chord[] = []
  txt.split('|').forEach((b, i) => {
    const c = b.trim().split(/\s+/); c.forEach((s, j) => {
      const d = 16 / c.length, t = i * 16 + j * d
      if (s === '%') { out.push({ ...out[out.length - 1]!, t, d }); return }
      const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s), iv = m && Q[m[2]!]; if (!m || !iv) throw new Error('acorde? ' + s)
      const r = note(m[1]! + '4') % 12; out.push({ name: s, root: r, bass: m[3] ? note(m[3] + '4') % 12 : r, iv, t, d })
    })
  })
  return out
}
/** Disposiciones con conducción de voces: cada acorde elige la inversión más cercana a la anterior */
export function voicing(ch: Chord[], center = 62, noRoot = false, maxN = 4): number[][] {
  let prev: number[] | null = null
  return ch.map(c => {
    let iv = c.iv; if (noRoot && iv.length > 3) iv = iv.slice(1); if (iv.length > maxN) iv = [...iv.slice(0, 2), ...iv.slice(-(maxN - 2))]
    const pcs = iv.map(x => (c.root + x) % 12); let best: number[] = [], bs = 1e9
    for (let lo = center - 13; lo <= center + 3; lo++) {
      if (!pcs.includes(lo % 12)) continue
      const v = [lo]; let p = lo + 1; while (v.length < pcs.length) { if (pcs.includes(p % 12) && !v.some(q => q % 12 === p % 12)) v.push(p); p++ }
      const mid = v.reduce((a, b) => a + b, 0) / v.length; let s = Math.abs(mid - center) * 0.7
      if (prev) for (const q of v) s += Math.min(...prev.map(z => Math.abs(z - q))) * 0.8
      for (let i = 1; i < v.length; i++) if (v[i]! - v[i - 1]! === 1) s += 2
      if (s < bs) { bs = s; best = v }
    }
    prev = best; return best
  })
}
const DEG: Record<string, number> = { '1': 0, b2: 1, '2': 2, b3: 3, '4': 5, b5: 6, '#4': 6, '5': 7, b6: 8, '6': 9, b7: 10, '7': 11, '8': 12, '9': 14, b10: 15, '10': 16, '12': 19, '-5': -5, '-b7': -2, '-7': -1, '-4': -7, '-2': -10, '-6': -3 }
/** Bajo por grados del acorde: '1:3 1:1 -:2 5:2 3!:4 ...' ('3' toma la tercera del acorde). Un patrón por compás, cíclico */
export function bass(ch: Chord[], pats: string[], lo = 28): Ev[] {
  const ev: Ev[] = [], bars = Math.max(...ch.map(c => c.t + c.d)) / 16; let prev = 0
  for (let b = 0; b < bars; b++) {
    let t = b * 16; const t0 = t
    for (const k of pats[b % pats.length]!.trim().split(/\s+/)) {
      const m = /^(-|-?[b#]?\d+)([~!.m]*):([\d.]+)$/.exec(k); if (!m) throw new Error('bajo? ' + k)
      const D = +m[3]!; if (m[1] !== '-') {
        const c = ch.find(c => t >= c.t && t < c.t + c.d)!, r = m[1] === '1' || m[1] === '8' ? c.bass : c.root; let base = lo + (((r - lo) % 12) + 12) % 12
        const iv = m[1] === '3' ? (c.iv.includes(3) ? 3 : 4) : DEG[m[1]!]; if (iv === undefined) throw new Error('grado? ' + k)
        if (base + iv < lo - 1) base += 12
        ev.push({ t, d: D, n: [base + iv], v: m[2]!.includes('!') ? 1 : 0.82, m: m[2]!, from: m[2]!.includes('~') ? prev : 0 }); prev = base + iv
      }
      t += D
    }
    if (Math.abs(t - t0 - 16) > 1e-6) throw new Error(`bajo: compás de ${t - t0} en '${pats[b % pats.length]}'`)
  }
  return ev
}

// ---------------------------------------------------------------- canción
export interface MixOpt { lufs: number; pan?: number; eq?: Eq[]; rev?: number; dly?: number; spr?: number; width?: number; bus?: 'drums' | 'music' }
export class Song {
  n: number; spb: number; tracks = new Map<string, St>(); log = new Map<string, Ev[]>(); R = rng(77)
  revIn: St; dlyIn: St; busD: St; busM: St; report: string[] = []
  constructor(public name: string, public bpm: number, public bars: number, public swing = 0) {
    this.n = Math.round(bars * 4 * 60 / bpm * SR); this.spb = this.n / (bars * 16)
    this.revIn = new St(this.n, true); this.dlyIn = new St(this.n, true); this.busD = new St(this.n, true); this.busM = new St(this.n, true)
  }
  /** semicorcheas -> muestras, con swing en las semicorcheas impares */
  at(t: number) { const f = Math.floor(t), odd = f & 1; return (t + (odd ? this.swing * (1 - (t - f)) : this.swing * (t - f))) * this.spb }
  tr(name: string) { let t = this.tracks.get(name); if (!t) this.tracks.set(name, t = new St(this.n, true)); return t }
  /** Lanza una lista de eventos desde el compás `bar`; `rep` veces */
  play(track: string, ev: Ev[], bar: number, fn: (e: Ev, durSamples: number, i: number) => Float32Array | St, o: { gain?: number; pan?: number | ((e: Ev, i: number) => number); hum?: number; late?: number } = {}) {
    const T = this.tr(track), { gain = 1, pan = 0, hum = 0.0025, late = 0 } = o, L = this.log.get(track) ?? []; this.log.set(track, L)
    ev.forEach((e, i) => {
      const t0 = this.at(bar * 16 + e.t), t1 = this.at(bar * 16 + e.t + e.d); let d = t1 - t0
      if (e.m.includes('.')) d *= 0.45; else d *= 0.96
      const at = t0 + ((this.R() - 0.5) * 2 * hum + late) * SR; L.push({ ...e, t: e.t + bar * 16 })
      const x = fn(e, Math.round(d), i), g = gain; const p = typeof pan === 'function' ? pan(e, i) : pan
      if (x instanceof St) { if (p) { const a = (p + 1) * Math.PI / 4; const c = x.clone(); for (let q = 0; q < c.n; q++) { c.l[q]! *= Math.cos(a) * 1.414; c.r[q]! *= Math.sin(a) * 1.414 } T.mix(c, g, at) } else T.mix(x, g, at) } else T.add(x, at, g, p)
    })
    return this
  }
  hits: Record<string, number[]> = {}
  /** Batería: patrón de texto por compás. `kit[name]` = variaciones del golpe */
  drum(track: string, key: string, smp: Float32Array[], pat: string, bar: number, bars: number, o: { gain?: number; pan?: number; hum?: number; late?: number } = {}) {
    const T = this.tr(track), P = pat.replace(/[ |]/g, ''), { gain = 1, pan = 0, hum = 0.002, late = 0 } = o; if (P.length % 16) throw new Error(`patrón de ${P.length} pasos: ${pat}`)
    const H = this.hits[key] ??= []
    for (let s = 0; s < bars * 16; s++) {
      const c = P[s % P.length]!, v = c === 'X' ? 1 : c === 'x' ? 0.8 : c === 'o' ? 0.55 : c === 'g' ? 0.26 : c === 'r' ? 0.62 : 0; if (!v) continue
      const at = this.at(bar * 16 + s), hit = (a: number, vv: number) => { const x = smp[(this.R() * smp.length) | 0]!; T.add(x, a + ((this.R() - 0.5) * 2 * hum + late) * SR, vv * gain * (0.94 + this.R() * 0.12), pan) }
      if (v >= 0.5) H.push(at); hit(at, v); if (c === 'r') hit(at + this.spb / 2, v * 0.75)
    }
    return this
  }
  /** Normaliza la pista a un nivel de sonoridad y la envía a los buses */
  mix(name: string, o: MixOpt) {
    const t = this.tr(name); if (o.eq) eq(t, ...o.eq); if (o.width !== undefined) width(t, o.width)
    if (o.pan) { const a = (o.pan + 1) * Math.PI / 4; for (let i = 0; i < t.n; i++) { t.l[i]! *= Math.cos(a) * 1.414; t.r[i]! *= Math.sin(a) * 1.414 } }
    const L = lufs(t), g = L < -60 ? 0 : db(o.lufs - L); if (!g) throw new Error('pista vacía: ' + name)
    ;(o.bus === 'drums' ? this.busD : this.busM).mix(t, g); if (o.rev) this.revIn.mix(t, g * o.rev); if (o.dly) this.dlyIn.mix(t, g * o.dly)
    // sonoridad por tramos de 4 compases: enseña qué manda en cada sección
    const seg: string[] = [], q = Math.round(this.n / this.bars * 4); for (let b = 0; b * 4 < this.bars; b++) { const c = new St(Math.min(q, this.n - b * q)); c.l.set(t.l.subarray(b * q, b * q + c.n)); c.r.set(t.r.subarray(b * q, b * q + c.n)); const v = lufs(c) + o.lufs - L; seg.push(v < -45 ? '  ·' : String(Math.round(v)).padStart(3)) }
    this.report.push(`${name.padEnd(7)} ${String(o.lufs).padStart(5)} | ${seg.join(' ')}`); return t
  }
  master(o: { rev?: Parameters<typeof reverb>[1]; revG?: number; dlySteps?: number; dlyFb?: number; dlyG?: number; eq?: Eq[]; glue?: number; drumSat?: number; target?: number; sat?: number } = {}) {
    const { revG = 1, dlySteps = 3, dlyFb = 0.38, dlyG = 1, glue = 2, drumSat = 1.2, target = -16, sat: st = 0.6 } = o
    comp(this.busD, { th: -20, ratio: 3, at: 0.02, rel: 0.09, mix: 0.5, make: 3 }); sat(this.busD, drumSat)
    const d = echo(this.dlyIn, dlySteps * this.spb, dlyFb), M = new St(this.n, true).mix(this.busD).mix(this.busM).mix(d, dlyG); this.revIn.mix(d, 0.3)
    M.mix(reverb(this.revIn, o.rev), revG); width(M, 1.08, 140)
    const pre = lufs(M); M.gain(db(-17 - pre)); comp(M, { th: -15, ratio: glue, at: 0.035, rel: 0.18, knee: 10 }); sat(M, st)
    eq(M, ['hp', 28, 0.7], ['ls', 105, 0.7, -1.2], ...(o.eq ?? []))
    for (let k = 0; k < 3; k++) { M.gain(db(target - lufs(M))); limit(M, target < -18 ? -4 : -2.2) }
    this.report.push(`máster ${lufs(M).toFixed(2)} LUFS, ${stereoInfo(M)}, pico ${(20 * Math.log10(truePeak(M))).toFixed(2)} dBTP`); return M
  }
}
/** Correlación L/R y continua */
function stereoInfo(s: St) { let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < s.n; i++) { const l = s.l[i]!, r = s.r[i]!; a += l * r; b += l * l; c += r * r; d += l + r } return `correlación ${(a / Math.sqrt(b * c)).toFixed(2)}, DC ${(d / s.n / 2).toExponential(1)}` }
export const vary = (n: number, f: (seed: number) => Float32Array) => Array.from({ length: n }, (_, i) => f(i * 17 + 3))
export { chorus, mtof, sec }
/** Ajusta a la tonalidad las notas de paso que ni son del acorde ni de la escala (p. ej. b7 sobre un acorde maj7) */
export function snap(ev: Ev[], ch: Chord[], sc: number[]): Ev[] {
  return ev.map(e => { const c = ch.find(c => e.t >= c.t && e.t < c.t + c.d); const ok = (n: number) => { const p = ((n % 12) + 12) % 12; return sc.includes(p) || !!c?.iv.some(i => (c.root + i) % 12 === p) || c?.bass === p }; return { ...e, n: e.n.map(n => (ok(n) ? n : ok(n + 1) ? n + 1 : n - 1)) } })
}
/** Un acorde por compás con el ritmo dado: 'x..x' -> golpes; mayúscula acento; '-' prolonga */
export function comp4(ch: Chord[], v: number[][], rhythm: string, staccato = false): Ev[] {
  const ev: Ev[] = [], R = rhythm.replace(/[ |]/g, ''), bars = Math.max(...ch.map(c => c.t + c.d)) / 16
  for (let t = 0; t < bars * 16; t++) { const c = R[t % R.length]!; if (c === '.' || c === '-') continue; let d = 1; while (R[(t + d) % R.length] === '-' && t + d < bars * 16) d++; const i = ch.findIndex(q => t >= q.t && t < q.t + q.d); ev.push({ t, d, n: v[i]!, v: c === 'X' ? 1 : c === 'x' ? 0.75 : 0.5, m: staccato ? '.' : '', from: 0 }) }
  return ev
}
/** Une secciones: concatena progresiones de acordes con desplazamiento */
export const transpose = (ch: Chord[], s: number): Chord[] => ch.map(c => ({ ...c, root: (c.root + s + 12) % 12, bass: (c.bass + s + 12) % 12 }))
/** Segunda voz consciente del acorde: tercera diatónica si cae en el acorde; si no, cuarta o sexta. dir -1 = por debajo */
export function harmC(e: Ev[], ch: Chord[], sc: number[], dir: 1 | -1): Ev[] {
  const pc = (n: number) => ((n % 12) + 12) % 12
  const out = e.map(x => {
    const c = ch.find(c => x.t >= c.t && x.t < c.t + c.d)!, set = c.iv.map(i => (c.root + i) % 12), n = x.n[0]!
    const pool = (k: number) => { const v = n + dir * k; return set.includes(pc(v)) }
    let best = 0; for (const k of [3, 4, 5, 6, 8, 9, 7]) if (pool(k)) { best = k; break }
    if (x.d <= 2 && !set.includes(pc(n))) for (const k of [3, 4]) if (sc.includes(pc(n + dir * k))) { best = k; break }
    return { ...x, n: [n + dir * (best || 12)], from: 0 }
  })
  out.forEach((x, i) => { if (e[i]!.from && i) x.from = out[i - 1]!.n[0]! }); return out
}
