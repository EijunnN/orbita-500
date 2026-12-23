// Mezclador offline para el tráiler: mismos sonidos, ganancias y motores que el juego → WAV estéreo 48 kHz (float 32).
//   import { mixTrailer } from './tools/audio/mix'
//   music.file: nombre de tema ('saturno', 'saturno_x' = capa de última vuelta; en bucle sin costura) o ruta a cualquier audio
//   events.name: nombre de Sfx o 'voice:<char>:<tipo>'
import { existsSync } from 'node:fs'
import { BUS, sfxCfg } from '../../client/audio/config'
import { createEngineMixer, EP } from '../../client/audio/engineDsp'
import { MANIFEST } from '../../client/audio/manifest'
import { bands, db, limit, lufs, readAudio, rng, sec, SR, St, truePeak, writeWav } from './dsp'

export interface EngineSample { t: number; rpm: number; load: number; boost: number; drift: number; air: number; dist: number; pan: number; doppler: number }
export interface TrailerMix {
  seconds: number; out: string
  music: { file: string; at: number; offset?: number; gain?: number; fadeIn?: number; fadeOut?: number }[]
  events: { t: number; name: string; vol?: number; pan?: number; pitch?: number }[]
  engines?: { char: number; kart: number; samples: EngineSample[] }[]
  /** la música se aparta con impactos y avisos, como en el juego (por defecto sí) */
  duck?: boolean
  /** si se indica, normaliza la mezcla a esta sonoridad integrada */
  lufs?: number
}
const CACHE = import.meta.dir + '/.cache/', PUB = import.meta.dir + '/../../public/audio/', cache = new Map<string, unknown>()
const memo = <T>(k: string, f: () => T): T => { let v = cache.get(k) as T | undefined; if (v === undefined) cache.set(k, (v = f())); return v }
const marker = (s: St) => { let m = 0, k = 0; for (let i = 0; i < sec(0.23); i++) if (Math.abs(s.l[i]!) > m) { m = Math.abs(s.l[i]!); k = i } return k }
/** Máster sin comprimir si está en .cache; si no, el AAC publicado */
function bankOf(n: 'sfx' | 'voices') { return memo(n, () => { const s = readAudio(existsSync(`${CACHE}${n}.wav`) ? `${CACHE}${n}.wav` : `${PUB}${n}.${n === 'voices' ? 'mp3' : 'm4a'}`); return { s, k: marker(s) } }) }
function musicOf(file: string): { s: St; loop: boolean } {
  return memo('m:' + file, () => {
    const id = file.replace(/^.*[\\/]/, '').replace(/\.\w+$/, ''), base = id.replace(/_x$/, ''), t = MANIFEST.music[base]
    if (!t || (existsSync(file) && !/public[\\/]audio/.test(file))) return { s: readAudio(file), loop: false }
    if (existsSync(`${CACHE}${id}.wav`)) return { s: readAudio(`${CACHE}${id}.wav`), loop: true }
    const f = readAudio(`${PUB}${id}.m4a`), a = marker(f) + sec(t.start), s = new St(sec(t.dur)); s.l.set(f.l.subarray(a, a + s.n)); s.r.set(f.r.subarray(a, a + s.n)); return { s, loop: true }
  })
}
const herm = (x: Float32Array, p: number) => { const i = Math.floor(p), f = p - i, a = x[i - 1] ?? 0, b = x[i] ?? 0, c = x[i + 1] ?? 0, d = x[i + 2] ?? 0, c1 = (c - a) / 2, c2 = a - 2.5 * b + 2 * c - d / 2, c3 = (d - a) / 2 + 1.5 * (b - c); return ((c3 * f + c2) * f + c1) * f + b }

export function mixTrailer(o: TrailerMix) {
  const n = sec(o.seconds), mus = new St(n), fx = new St(n), R = rng(500), duck = new Float32Array(n).fill(1), unknown: string[] = []
  for (const m of o.music) {
    const { s, loop } = musicOf(m.file), at = sec(m.at), off = sec(m.offset ?? 0), g = (m.gain ?? 1) * BUS.music * (/_x(\.\w+)?$/.test(m.file) ? BUS.stem : 1), len = loop ? n - at : Math.min(n - at, s.n - off), fi = sec(m.fadeIn ?? 0), fo = sec(m.fadeOut ?? 0)
    for (let i = Math.max(0, -at); i < len; i++) { const j = loop ? (i + off) % s.n : i + off; let e = g; if (fi && i < fi) e *= Math.sin((i / fi) * Math.PI / 2); if (fo && len - i < fo) e *= Math.sin(((len - i) / fo) * Math.PI / 2); mus.l[at + i]! += s.l[j]! * e; mus.r[at + i]! += s.r[j]! * e }
  }
  const last: Record<string, number> = {}
  for (const e of [...o.events].sort((a, b) => a.t - b.t)) {
    const v = /^voice:(\d+):(\w+)$/.exec(e.name), key = v ? `${v[1]}:${v[2]}` : e.name, rs = (v ? MANIFEST.voices : MANIFEST.sfx).map[key]; if (!rs) { unknown.push(e.name); continue }
    let q = (R() * rs.length) | 0; if (rs.length > 1 && q === last[key]) q = (q + 1) % rs.length; last[key] = q
    const { s, k } = bankOf(v ? 'voices' : 'sfx'), c = sfxCfg(e.name), [a, d] = rs[q]! as [number, number], pitch = (e.pitch ?? 1) * (1 + (R() * 2 - 1) * (v ? 0.03 : c.rnd)), g = (e.vol ?? 1) * (v ? BUS.voice : BUS.sfx), p = Math.max(-1, Math.min(1, e.pan ?? 0))
    // panorama estéreo con la misma ley que StereoPannerNode
    const x = (p <= 0 ? p + 1 : p) * Math.PI / 2, gl = Math.cos(x), gr = Math.sin(x), t0 = sec(e.t), L = Math.floor(sec(d) / pitch), a0 = k + sec(a)
    for (let i = Math.max(0, -t0); i < L && t0 + i < n; i++) { const l = herm(s.l, a0 + i * pitch) * g, r = herm(s.r, a0 + i * pitch) * g; fx.l[t0 + i]! += p <= 0 ? l + r * gl : l * gl; fx.r[t0 + i]! += p <= 0 ? r * gr : r + l * gr }
    if (!v && c.duck && o.duck !== false) { const h = sec(Math.min(2.6, d * 0.45)), A = c.duck * Math.min(1, e.vol ?? 1); for (let i = 0; i < h + sec(1.2) && t0 + i < n; i++) if (t0 + i >= 0) duck[t0 + i] = Math.min(duck[t0 + i]!, 1 - A * (i < h ? 1 - Math.exp(-i / sec(0.025)) : Math.exp(-(i - h) / sec(0.22)))) }
  }
  if (o.engines?.length) {
    const E = o.engines, eng = new St(n), M = createEngineMixer(SR, E.length), cur = E.map(() => 0), F = ['rpm', 'load', 'boost', 'drift', 'air', 'dist', 'pan', 'doppler'] as const
    for (let i = 0; i + 128 <= n; i += 128) {
      const t = i / SR
      E.forEach((e, j) => { const S = e.samples, b = j * EP.SIZE; if (!S.length) return; while (cur[j]! < S.length - 1 && S[cur[j]! + 1]!.t <= t) cur[j]!++; const a = S[cur[j]!]!, z = S[Math.min(S.length - 1, cur[j]! + 1)]!, u = z.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (z.t - a.t))) : 0; M.p[b] = t >= S[0]!.t && t <= S[S.length - 1]!.t + 0.25 ? 1 : 0; M.p[b + EP.CHAR] = e.char; M.p[b + EP.KART] = e.kart; M.p[b + EP.ME] = a.dist <= 0 ? 1 : 0; F.forEach((f, q) => { M.p[b + EP.RPM + q] = a[f] + (z[f] - a[f]) * u }) })
      M.process(eng.l.subarray(i, i + 128), eng.r.subarray(i, i + 128), 128)
    }
    fx.mix(eng, BUS.engine)
  }
  for (let i = 0; i < n; i++) { fx.l[i]! += mus.l[i]! * duck[i]!; fx.r[i]! += mus.r[i]! * duck[i]! }
  if (o.lufs !== undefined) for (let k = 0; k < 2; k++) { fx.gain(db(o.lufs - lufs(fx))); limit(fx, -1.5) } else limit(fx, -1.5)
  writeWav(o.out, fx); const info = { out: o.out, seconds: n / SR, lufs: +lufs(fx).toFixed(1), truePeakDb: +(20 * Math.log10(truePeak(fx) + 1e-9)).toFixed(2), bands: bands(fx), unknown }
  if (unknown.length) console.warn('[mix] eventos desconocidos:', unknown.join(', ')); return info
}
if (import.meta.main) {
  // Ejemplo de 10 s: salida, turbo, rivales, explosión y última vuelta
  const S = (f: (t: number) => Partial<EngineSample>): EngineSample[] => Array.from({ length: 301 }, (_, i) => ({ t: i / 30, rpm: 0.1, load: 0, boost: 0, drift: 0, air: 0, dist: 0, pan: 0, doppler: 1, ...f(i / 30) })), b = (t: number, a: number, d: number) => (t >= a && t < a + d ? 1 - (t - a) / d : 0)
  console.log(mixTrailer({ seconds: 10, out: process.argv[2] ?? import.meta.dir + '/.cache/trailer_demo.wav', lufs: -14, music: [{ file: 'saturno', at: 1.5, offset: 19.2, fadeIn: 0.02, fadeOut: 1.2 }, { file: 'saturno_x', at: 6, offset: 23.7, fadeIn: 0.5, fadeOut: 1.2 }],
    events: [{ t: 0, name: 'count' }, { t: 0.75, name: 'count' }, { t: 1.5, name: 'go' }, { t: 1.55, name: 'boost2' }, { t: 2.4, name: 'voice:1:happy' }, { t: 3.4, name: 'charge1' }, { t: 3.9, name: 'charge2' }, { t: 4.4, name: 'charge3' }, { t: 4.7, name: 'boost3' }, { t: 5.4, name: 'trick3' }, { t: 5.7, name: 'voice:7:trick', pan: 0.3 }, { t: 6.4, name: 'land_hard' }, { t: 7, name: 'missile_launch', pan: -0.5 }, { t: 7.8, name: 'explosion', pan: 0.4 }, { t: 8.1, name: 'voice:3:hit', pan: 0.4 }, { t: 9, name: 'crowd_cheer', vol: 0.7 }],
    engines: [{ char: 1, kart: 0, samples: S(t => ({ rpm: t < 1.5 ? 0.3 + 0.25 * Math.sin(t * 12) : Math.min(1, 0.3 + (t - 1.5) * 0.4), load: t < 1.5 ? 0.5 : 1, boost: b(t, 1.55, 1.2) + b(t, 4.7, 1.8), drift: t > 3 && t < 4.7 ? 0.9 : 0, air: t > 5.3 && t < 6.4 ? 1 : 0 })) }, ...[3, 5, 7].map((c, i) => ({ char: c, kart: i + 1, samples: S(t => { const x = Math.sin(t * 0.8 + i * 2) * 25; return { rpm: 0.9, load: 1, dist: Math.hypot(x, 4), pan: x / 25, doppler: 1 - Math.cos(t * 0.8 + i * 2) * 0.06 } }) }))] }))
}
