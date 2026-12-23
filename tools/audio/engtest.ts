// Vuelta simulada de 24 s del motor propio + rivales → .cache/eng_*.wav, y coste de CPU
import { createEngineMixer, EP } from '../../client/audio/engineDsp'
import { bands, lufs, SR, St, writeWav, truePeak } from './dsp'
import { TMP } from './render'
export function lap(t: number) { // rpm, load, boost, drift, air
  const s = t % 24, k = (a: number, b: number) => (s >= a && s < b ? 1 : 0)
  const boost = Math.max(k(2, 3) * (3 - s), k(9.5, 11) * (11 - s) / 1.5, k(17, 19) * (19 - s) / 2), drift = k(7, 9.5), air = k(14, 15.5)
  const rpm = s < 1 ? 0.12 + 0.05 * Math.sin(s * 9) : s < 5 ? 0.15 + 0.8 * (1 - Math.exp(-(s - 1) / 1.4)) : s < 7 ? 0.95 : s < 9.5 ? 0.78 : s < 14 ? 1 : s < 15.5 ? 1.2 : s < 21 ? 1 : 0.95 * Math.exp(-(s - 21) / 1.6)
  return [Math.min(1.3, rpm + boost * 0.25), s < 1 ? 0.2 : s < 21 ? (air ? 0.5 : 1) : 0, boost, drift, air] as const
}
if (import.meta.main) {
  const run = (name: string, sec: number, set: (p: Float32Array, t: number) => void) => { const m = createEngineMixer(SR, 12), s = new St(sec * SR), t0 = performance.now(); for (let i = 0; i + 128 <= s.n; i += 128) { set(m.p, i / SR); m.process(s.l.subarray(i, i + 128), s.r.subarray(i, i + 128), 128) } const ms = performance.now() - t0; writeWav(`${TMP}/${name}.wav`, s); console.log(name.padEnd(9), lufs(s).toFixed(1), 'LUFS pico', truePeak(s).toFixed(2), 'CPU', (ms / sec / 10).toFixed(2) + '%', bands(s).join(' ')) }
  const E = (p: Float32Array, k: number, v: number[]) => { for (let i = 0; i < EP.SIZE; i++) p[k * EP.SIZE + i] = v[i]! }
  for (const [k, c] of [[0, 1], [1, 6], [2, 5], [3, 7]] as const) run('eng_me' + k, 24, (p, t) => { const [r, l, b, d, a] = lap(t); E(p, 0, [1, c, k, 1, r, l, b, d, a, 0, 0, 1]) })
  run('eng_8', 24, (p, t) => { for (let k = 0; k < 8; k++) { const [r, l, b, d, a] = lap(t + k * 1.7), x = (t * 12 + k * 40) % 160 - 80; E(p, k, [1, k, k & 3, 0, r, l, b, d, a, Math.hypot(x, 4), x / 40, 1 - x * 0.001]) } })
}
