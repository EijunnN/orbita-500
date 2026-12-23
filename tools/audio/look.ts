// bun tools/audio/look.ts fichero.wav|m4a ... [--from=s --to=s] : espectrograma log propio (multirresolución) + onda → .cache/<nombre>.png
import { writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fft, ff, readAudio, SR, TAU } from './dsp'
const opt = Object.fromEntries(process.argv.filter(a => a.startsWith('--')).map(a => a.slice(2).split('='))), T = process.env.AUDIO_TMP ?? 'tools/audio/.cache'
const font: Record<string, number> = { 0: 0x7b6f, 1: 0x2c97, 2: 0x73e7, 3: 0x73cf, 4: 0x5bc9, 5: 0x79cf, 6: 0x79ef, 7: 0x7249, 8: 0x7bef, 9: 0x7bcf, k: 0x5bad, '.': 2 }
for (const f of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
  const s = readAudio(f.includes('.') ? f : `${T}/${f}.wav`), a = Math.round((+opt.from || 0) * SR), b = Math.min(s.n, Math.round((+opt.to || 1e9) * SR)), W = 1500, H = 560, HW = 160, px = new Uint8Array(W * (H + HW) * 3)
  const f0 = 25, f1 = 20000, sizes = [16384, 4096, 1024], lim = [250, 2000, 1e9], mags = sizes.map(N => new Float64Array(N / 2)), hop = (b - a) / W
  for (let x = 0; x < W; x++) {
    const c = a + x * hop
    sizes.forEach((N, q) => { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) { const j = Math.round(c + hop / 2 - N / 2 + i); if (j >= 0 && j < s.n) re[i] = (s.l[j]! + s.r[j]!) * 0.5 * (0.5 - 0.5 * Math.cos(TAU * i / N)) } fft(re, im); for (let i = 0; i < N / 2; i++) mags[q]![i] = Math.hypot(re[i]!, im[i]!) * 4 / N })
    for (let y = 0; y < H; y++) {
      const g = (u: number) => f0 * (f1 / f0) ** (1 - u / H), hi = g(y), lo = g(y + 1), q = lim.findIndex(l => hi < l), N = sizes[q]!, m = mags[q]!; let v = 0
      const i0 = lo * N / SR, i1 = hi * N / SR; if (i1 - i0 < 1) { const p = (i0 + i1) / 2, i = p | 0; v = m[i]! * (1 - p + i) + m[i + 1]! * (p - i) } else for (let i = Math.floor(i0); i <= i1; i++) v = Math.max(v, m[i]!)
      const d = Math.max(0, Math.min(1, (20 * Math.log10(v + 1e-9) + 90) / 75)), o = (y * W + x) * 3
      px[o] = 255 * Math.min(1, Math.max(0, d * 2.2 - 0.5)); px[o + 1] = 255 * Math.min(1, Math.max(0, d * 2 - 0.95)); px[o + 2] = 255 * (d < 0.45 ? d * 1.6 : Math.max(0, 1.4 - d * 1.5) + (d > 0.9 ? (d - 0.9) * 8 : 0))
    }
    let mn = 1, mx = -1, sq = 0, k = 0; for (let j = Math.round(c); j < c + hop && j < s.n; j++) { const v = (s.l[j]! + s.r[j]!) / 2; mn = Math.min(mn, v); mx = Math.max(mx, v); sq += v * v; k++ }
    const rms = Math.sqrt(sq / Math.max(1, k)); for (let y = 0; y < HW; y++) { const v = 1 - 2 * y / HW, o = ((H + y) * W + x) * 3; if (v >= mn && v <= mx) { const c2 = Math.abs(v) < rms ? 255 : 130; px[o] = c2; px[o + 1] = c2 * 0.7; px[o + 2] = 40 } }
  }
  const put = (t: string, x: number, y: number) => { for (const ch of t) { const g = font[ch] ?? 0; for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g >> (14 - r * 3 - c) & 1) for (let q = 0; q < 4; q++) { const o = ((y + r * 2 + (q >> 1)) * W + x + c * 2 + (q & 1)) * 3; px[o] = px[o + 1] = px[o + 2] = 255 } x += 8 } }
  for (const [h, t] of [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k']] as const) { const y = Math.round(H * (1 - Math.log(h / f0) / Math.log(f1 / f0))); for (let x = 0; x < W; x += 6) { const o = (y * W + x) * 3; px[o] = px[o + 1] = px[o + 2] = 120 } put(t, 2, y - 12) }
  const dur = (b - a) / SR, st = [0.1, 0.2, 0.5, 1, 2, 5, 10].find(v => dur / v < 24)!; for (let t = 0; t < dur; t += st) put((t + a / SR).toFixed(st < 1 ? 1 : 0), Math.round(t / dur * W), H - 11)
  const n = basename(f).replace(/\.\w+$/, ''); writeFileSync(`${T}/${n}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H + HW} 255\n`), px])); ff(['-v', 'error', '-y', '-i', `${T}/${n}.ppm`, `${T}/${n}.png`])
}
