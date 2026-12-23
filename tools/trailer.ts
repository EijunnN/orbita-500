// Tráiler: bun tools/trailer.ts [fotos|previa|final] [filtro]   → .cap/trailer/
// Cada plano se simula en el motor con reloj virtual; el montaje va clavado al compás de la canción (150 bpm, compás = 1,6 s).
import p, { type Page } from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PAGE } from './trailer/page.ts'
import { DISP } from './trailer/disp.ts'
import { JOBS, ORDEN, type Plano } from './trailer/guion.ts'
const modo = (process.argv[2] ?? 'fotos') as 'fotos' | 'previa' | 'final', filtro = process.argv[3]?.split(',')
const C = { fotos: { w: 960, h: 540, fps: 30, dpr: 1, sub: 1, q: 3, n: 4 }, previa: { w: 960, h: 540, fps: 30, dpr: 1, sub: 1, q: 3, n: 4 }, final: { w: 1920, h: 1080, fps: 60, dpr: 1.5, sub: 8, q: 3, n: 2 } }[modo]
const OUT = `.cap/trailer/${modo}/`; mkdirSync(OUT, { recursive: true })
const BAR = 1.6, dur = (s: Plano) => s.c * BAR, ORIGEN = process.env.URL ?? 'http://localhost:5173'
async function job(J: (typeof JOBS)[number]) {
  const pl = J.planos.filter(s => !filtro || filtro.some(f => s.id.startsWith(f))); if (!pl.length) return
  const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--mute-audio', '--disable-background-timer-throttling'], protocolTimeout: 600000 })
  try {
    const g: Page = await b.newPage(); await g.setViewport({ width: C.w, height: C.h }); g.on('pageerror', e => console.log('!', J.id, String(e).slice(0, 200))); await g.evaluateOnNewDocument(PAGE)
    const dis = !!J.dispositivos, w = (f: string) => g.waitForFunction(f, { timeout: 120000, polling: 50 })
    await g.setBypassCSP(true); if (dis) { await g.setRequestInterception(true); const h = (r: any) => r.url().endsWith('/_tr') ? r.respond({ status: 200, contentType: 'text/html', body: DISP(ORIGEN, C.q) }) : r.continue(); g.on('request', h); await g.goto(ORIGEN + '/_tr'); g.off('request', h); await g.setRequestInterception(false); await g.evaluate('TD.init()') }
    else { await g.goto(`${ORIGEN}/?cap=1&q=${C.q}&dpr=${C.dpr}`); await w(`window.orbita&&orbita.ui.current==='title'`)
    await g.evaluate(`TR.init();TR.seed(${J.semilla ?? 7})`) }
    if (J.pista !== undefined) { await g.evaluate(`orbita.host.loadout=${JSON.stringify(J.yo ?? { char: 0, kart: 0, paint: 0 })};orbita.host.playerName='${J.nombre ?? 'Tú'}';orbita.host.startSolo({track:${J.pista},mode:'quick',difficulty:${J.dif ?? 0}})`); await w(`orbita.scene==='race'`); await g.evaluate(`orbita.race.demo=true;TR.seed(${J.semilla ?? 7})`) }
    if (J.prep) { await g.evaluate(J.prep); if (J.espera) await w(J.espera) }
    await g.evaluate(`{const d=document.createElement('i');d.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;z-index:99;background:#000;opacity:.01';document.body.append(d);let k=0;const f=()=>{d.style.transform='translateX('+(k^=1)+'px)';requestAnimationFrame(f)};f()}`) // sin nada moviéndose, Chrome tarda un segundo en dar cada captura
    for (const s of pl) {
      if (s.desde) { const ok = await g.evaluate(`TR.skip(${JSON.stringify(s.desde)},${s.max ?? 70})`); if (!ok) { console.log('✗ no llegó', s.id, await g.evaluate(`orbita.race&&[orbita.race.t,orbita.race.me.s,orbita.race.phase]`)); continue } }
      if (s.ajuste) { await g.evaluate(s.ajuste); if (s.espera) await w(s.espera) }
      const D = dur(s), N = Math.round(D * C.fps), { id, c, desde, ajuste, max, espera, pre, ...R } = s
      await g.evaluate(`{const S=${JSON.stringify({ ...R, dur: D })};${pre ? `S.pre=new Function('T',${JSON.stringify(pre)});` : ''}${dis ? 'TD' : 'TR'}.start(S)}`)
      const paso = dis ? `TD.frame(${C.fps})` : `TR.frame(${C.fps},${C.sub})`
      if (modo === 'fotos') { const at = [.04, .35, .65, .97].map(x => Math.round(x * (N - 1))); let k = 0; for (let i = 0; i < N; i++) { await g.evaluate(paso); if (i === at[k]) await g.screenshot({ path: `${OUT}${id}-${k++}.jpg` as any, type: 'jpeg', quality: 88 }) } }
      else {
        const ff = Bun.spawn(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(C.fps), '-c:v', modo === 'final' ? 'png' : 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', modo === 'final' ? 'medium' : 'veryfast', '-crf', modo === 'final' ? '10' : '20', '-pix_fmt', modo === 'final' ? 'yuv444p' : 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', `${OUT}${id}.mp4`], { stdin: 'pipe', stderr: 'inherit' })
        for (let i = 0; i < N; i++) { await g.evaluate(paso); ff.stdin.write(await g.screenshot(modo === 'final' ? { type: 'png', optimizeForSpeed: true } : { type: 'jpeg', quality: 92 })); await ff.stdin.flush() }
        ff.stdin.end(); await ff.exited
      }
      writeFileSync(`${OUT}${id}.json`, JSON.stringify(await g.evaluate(`({ev:TR.ev,eng:TR.eng})`))); if (!dis) await g.evaluate('TR.rec=false;TR.shot=null;TR.card()'); console.log('✓', id, D.toFixed(1) + 's')
    }
  } catch (e) { console.log('✗', J.id, String(e).slice(0, 300)) } finally { await b.close() }
}
const t0 = Date.now(), cola = [...JOBS]; await Promise.all(Array.from({ length: C.n }, async () => { while (cola.length) await job(cola.shift()!) }))
console.log('planos en', ((Date.now() - t0) / 1000).toFixed(0), 's')
if (modo === 'fotos') process.exit(0)
// ---- montaje ----
const falta = ORDEN.filter(id => !existsSync(`${OUT}${id}.mp4`)); if (falta.length) { console.log('faltan', falta.join(' ')); process.exit(1) }
const { mixTrailer } = await import('./audio/mix.ts'), byId = new Map(JOBS.flatMap(j => j.planos).map(s => [s.id, s])), ev: any[] = [], eng = new Map<string, any>(); let t = 0
for (const id of ORDEN) {
  const s = byId.get(id)!, D = dur(s), d = JSON.parse(readFileSync(`${OUT}${id}.json`, 'utf8')), vol = s.vol ?? 1
  for (const e of d.ev) if (!s.calla?.some(x => e.name.startsWith(x))) ev.push({ ...e, t: t + e.t, vol: e.vol * vol }); for (const e of s.son ?? []) ev.push({ ...e, t: t + e.t })
  const m = new Map<string, any[]>(); for (const [et, ch, k, ...q] of d.eng) { const key = ch + '.' + k, a = m.get(key) ?? []; m.set(key, a); a.push({ t: t + et, rpm: q[0], load: q[1], boost: q[2], drift: q[3], air: q[4], dist: q[5], pan: q[6], doppler: q[7] }) }
  // los tres motores más cercanos de cada plano
  const cer = [...m].sort((a, b) => Math.min(...a[1].map(x => x.dist)) - Math.min(...b[1].map(x => x.dist))).slice(0, 3)
  for (const [key, a] of cer) { const E = eng.get(key) ?? { char: +key.split('.')[0]!, kart: +key.split('.')[1]!, samples: [{ t: 0, rpm: 0, load: 0, boost: 0, drift: 0, air: 0, dist: 900, pan: 0, doppler: 1 }] }; eng.set(key, E); for (const x of a) x.dist += (1 - vol) * 60; E.samples.push({ ...a[0], t: t - .001, dist: 900 }, ...a, { ...a.at(-1), t: t + D, dist: 900 }) }
  t += D
}
console.log('duración', t.toFixed(2)); const wav = `${OUT}audio.wav`
console.log(mixTrailer({ seconds: t, out: wav, lufs: -14, music: [{ file: 'saturno', at: 0, gain: 1.15, fadeOut: 1.4 }, { file: 'saturno_x', at: 36 * BAR, offset: 36 * BAR, gain: 1, fadeOut: 1.4 }], events: ev, engines: [...eng.values()] }))
writeFileSync(`${OUT}lista.txt`, ORDEN.map(id => `file '${id}.mp4'`).join('\n'))
const salida = modo === 'final' ? 'trailer/orbita500-trailer.mp4' : `${OUT}previa.mp4`; mkdirSync('trailer', { recursive: true })
Bun.spawnSync(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-i', `${OUT}lista.txt`, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', modo === 'final' ? 'slow' : 'veryfast', '-crf', modo === 'final' ? '16' : '22', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', salida], { stderr: 'inherit' })
console.log('→', salida, ((Date.now() - t0) / 1000).toFixed(0), 's')
