// Costura del bucle y sincronía de la capa, medidas en Chrome con los .m4a finales.
import p from 'puppeteer-core'
import { serve } from './preview'
import { MANIFEST } from '../../client/audio/manifest'
const srv = await serve(0), b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), g = await b.newPage()
g.on('response', r => { if (r.status() >= 400) console.log(r.status(), r.url()) })
await g.goto(`http://localhost:${srv.port}/`)
const r = await g.evaluate(async (M: typeof MANIFEST) => {
  const out: string[] = [], sr = 48000
  await Promise.all(Object.entries({ ...M.music, crowd: M.crowd }).map(async ([n, t]) => {
    const get = async (f: string) => { const c = new OfflineAudioContext(2, 1, sr); return c.decodeAudioData(await (await fetch('/audio/' + f)).arrayBuffer()) }, mark = (b: AudioBuffer) => { const d = b.getChannelData(0); let m = 0, k = 0; for (let i = 0; i < 11000; i++) if (Math.abs(d[i]!) > m) { m = Math.abs(d[i]!); k = i } return k / sr }, buf = await get(t.file), mk = mark(buf), S = mk + t.start, end = S + t.dur
    const c = new OfflineAudioContext(1, sr * 2, sr), s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = S; s.loopEnd = end; s.connect(c.destination); s.start(0, end - 1)
    const d = (await c.startRendering()).getChannelData(0); let seam = 0, around: number[] = []
    // tercera diferencia: un clic en la costura destacaría frente al contexto cercano
    for (let i = 3; i < d.length; i++) { const v = Math.abs(d[i]! - 3 * d[i - 1]! + 3 * d[i - 2]! - d[i - 3]!); if (Math.abs(i - sr) < 6) seam = Math.max(seam, v); else if (Math.abs(i - sr) < 9600) around.push(v) }
    around.sort((a, b) => a - b); const rank = around.filter(v => v < seam).length / around.length
    // continuidad con el contenido: antes de loopStart debe sonar lo mismo que antes de loopEnd
    const a = buf.getChannelData(0); let e = 0, w = 0; for (let i = 0; i < 6000; i++) { const x = a[Math.round(S * sr) - 3000 + i]!, y = a[Math.round(end * sr) - 3000 + i]!; e += (x - y) ** 2; w += x * x }
    let sync = ''; if (t.extra) { const x = await get(t.extra), c2 = new OfflineAudioContext(1, sr * 12, sr); sync = ` marca ${Math.round(mk * sr)}/${Math.round(mark(x) * sr)} (pista/capa)`; for (const k of [1, -1]) { const s = c2.createBufferSource(), G = c2.createGain(); G.gain.value = k; s.buffer = buf; s.loop = true; s.loopStart = S; s.loopEnd = end; s.playbackRate.setValueAtTime(1, 1); s.playbackRate.linearRampToValueAtTime(1.0595, 1.7); s.connect(G); G.connect(c2.destination); s.start(0.05, S) } const z = (await c2.startRendering()).getChannelData(0); let m = 0; for (const v of z) m = Math.max(m, Math.abs(v)); sync += `, deriva tras rampa ${m.toExponential(1)}` }
    out.push(`${n.padEnd(8)} costura ${(20 * Math.log10(seam / around[around.length - 1]!)).toFixed(1)} dB respecto al mayor salto cercano (percentil ${(rank * 100).toFixed(1)}), error circular ${(10 * Math.log10(e / w)).toFixed(1)} dB${sync}`)
  })); return out
}, MANIFEST)
console.log(r.join('\n')); await b.close(); srv.stop(true); process.exit(0)
