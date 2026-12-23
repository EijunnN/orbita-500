// Prueba el juego de verdad en Chrome con GPU. bun tools/play.ts guion.json salida  — pasos: [["show","mode"],["solo",{..}],["wait",ms],["key","ArrowUp",1],["shot","n"],["eval","js"],["auto",1],["perf",ms]]
import p from 'puppeteer-core'
const steps: any[] = JSON.parse(process.argv[2].startsWith('[') ? process.argv[2] : await Bun.file(process.argv[2]).text()), out = process.argv[3] ?? '.cap/p', W = +(process.argv[4] ?? 1280), H = +(process.argv[5] ?? 720), q = process.argv[6] ?? '', cpu = +(process.argv[7] ?? 1), mob = q.includes('mob')
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--window-size=${W},${H}`] })
const g = await b.newPage(); await g.setViewport({ width: W, height: H, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob, isLandscape: W > H }); const errs = new Map<string, number>()
const er = (s: string) => { const n = errs.get(s) ?? 0; errs.set(s, n + 1); if (!n) console.log('!', s.slice(0, 600)) }
g.on('console', m => { const t = m.type(); if (t === 'error' || t === 'warn') er(m.text() + ' ' + (m.location().url ?? '').slice(-40)); else if (t === 'log') console.log('·', m.text()) }); g.on('pageerror', e => er('PAGE ' + ((e as any).stack ?? e)))
if (cpu > 1) await g.emulateCPUThrottling(cpu)
const T = Date.now(); await g.goto((process.env.URL ?? 'http://localhost:5173/') + '?' + q, { waitUntil: 'load' })
const wf = (f: string, ms = 30000) => g.waitForFunction(f, { timeout: ms, polling: 100 }).catch(() => er('TIMEOUT ' + f))
await wf(`window.orbita && orbita.ui.current==='title'`); console.log('boot', Date.now() - T, 'ms')
for (const [c, a, v] of steps) {
  if (c === 'wait') await Bun.sleep(a); else if (c === 'show') await g.evaluate(s => (window as any).orbita.ui.show(s), a)
  else if (c === 'solo') { await g.evaluate(s => (window as any).orbita.host.startSolo(s), a); await wf(`orbita.scene==='race'&&orbita.race.phase!=='count'`) }
  else if (c === 'solo0') { await g.evaluate(s => (window as any).orbita.host.startSolo(s), a); await wf(`orbita.scene==='race'`) }
  else if (c === 'key') v ? await g.keyboard.down(a) : await g.keyboard.up(a); else if (c === 'press') await g.keyboard.press(a)
  else if (c === 'auto') await g.evaluate(v => (window as any).orbita.race.demo = !!v, a); else if (c === 'until') await wf(a, v ?? 90000)
  else if (c === 'eval') { const r = await g.evaluate(a).catch(e => 'ERR ' + e); if (r !== undefined) console.log('=', JSON.stringify(r)) }
  else if (c === 'shot') await g.screenshot({ path: `${out}_${a}.${v ?? 'png'}` as any, ...(v ? { quality: 90 } : {}) })
  else if (c === 'perf') { const r: any = await g.evaluate(ms => new Promise(ok => { const o = (window as any).orbita, d: number[] = [], w: number[] = []; let l = performance.now(), t0 = l; const F = o.gov.tick, i = () => { const n = performance.now(); d.push(n - l); l = n; if (n - t0 > ms) { d.sort((a, b) => a - b); ok({ n: d.length, avg: d.reduce((a, b) => a + b) / d.length, p50: d[d.length >> 1], p95: d[Math.floor(d.length * .95)], p99: d[Math.floor(d.length * .99)], max: d[d.length - 1], over20: d.filter(x => x > 20).length, scale: o.e.scale, dc: o.e.r.info.render.calls, tri: o.e.r.info.render.triangles }) } else requestAnimationFrame(i) }; requestAnimationFrame(i) }), a); console.log('perf', v ?? '', JSON.stringify(r, (_, x) => typeof x === 'number' ? Math.round(x * 100) / 100 : x)) }
}
for (const [s, n] of errs) if (n > 1) console.log('x' + n, s.slice(0, 100)); await b.close()
