// Comprobaciones: alcance del foco, recorrido, cortinilla interrumpida, multitáctil, movimiento reducido y coste de hud().
import puppeteer, { type Page } from 'puppeteer-core'
import { bundle, serve } from './serve.ts'
const srv = serve(0, await bundle())
const open = () => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const zz = (n: number) => new Promise(r => setTimeout(r, n))
const page = async (url: string, w: number, h: number, touch = false) => { const b = await open(), p = await b.newPage(); p.on('pageerror', e => console.log('ERROR', url, (e as Error).message)); await p.setViewport({ width: w, height: h, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 }); await p.goto(srv.url + url); await zz(700); return p }
const close = (p: Page) => p.browser().close()

async function reach(): Promise<void> {
  for (const [w, h] of [[1920, 1080], [844, 390], [390, 844], [1024, 768]]) {
    const p = await page('?s=mode', w, h)
    const r = await p.evaluate(async () => {
      const u = (window as any).ui, m = (window as any).mock, out: string[] = [], z = (n: number) => new Promise(q => setTimeout(q, n))
      const vis = () => [...document.querySelectorAll<HTMLElement>('.scr:not([hidden]) [data-f]')].filter(e => e.offsetParent && !(e as HTMLButtonElement).disabled)
      const name = (e: HTMLElement) => e.className.split(' ')[0] + ':' + (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 14)
      for (const s of ['mode', 'driver', 'track', 'online', 'lobby', 'settings', 'howto', 'pause', 'results', 'cupResults']) {
        if (s === 'lobby') u.setLobby(m.lobby(false, 5)); if (s === 'results') m.results('quick'); if (s === 'cupResults') m.results('gp', 4)
        u.show(s); await z(450)
        const all = vis(), seen = new Set<HTMLElement>(), q = [document.querySelector<HTMLElement>('.scr:not([hidden]) .is-f')!]
        while (q.length) {
          const e = q.pop()!; if (!e || seen.has(e)) continue; seen.add(e)
          for (const d of ['up', 'down', 'left', 'right']) { e.focus(); if (document.activeElement !== e) break; u.nav(d); const f = document.querySelector<HTMLElement>('.scr:not([hidden]) .is-f')!; if (!seen.has(f)) q.push(f) }
        }
        const lost = all.filter(e => !seen.has(e)); if (lost.length || !all.length) out.push(`${s}: sin alcanzar ${lost.map(name).join(', ')}`)
      }
      return out
    })
    console.log(`foco ${w}x${h}:`, r.length ? r : 'todo alcanzable'); await close(p)
  }
}
async function flow(): Promise<void> {
  const p = await page('?s=title', 1280, 720), cur = () => p.evaluate(() => (window as any).ui.current), path: string[] = [await cur()]
  for (const k of ['Enter', 'ArrowDown', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'ArrowRight', 'Enter']) { await p.keyboard.press(k as 'Enter'); await zz(420); path.push(`${k}→${await cur()}`) }
  await p.keyboard.press('Escape'); await zz(200); path.push(await cur()); await p.keyboard.press('Escape'); await zz(200); path.push(await cur())
  console.log('recorrido:', path.join(' '))
  await p.evaluate(() => { const u = (window as any).ui; u.show('mode') }); await zz(90)
  const r = await p.evaluate(async () => { const u = (window as any).ui, z = (n: number) => new Promise(q => setTimeout(q, n)); u.show('settings'); await z(210); u.show('howto'); await z(60); u.show('mode'); await z(520); return [u.current, document.querySelectorAll('.scr:not([hidden])').length, document.querySelector('.wipe')!.getAttribute('data-p')] })
  console.log('interrumpida:', r)
  // teclear el código no debe disparar la navegación
  await p.evaluate(() => (window as any).ui.show('online')); await zz(500); await p.focus('.slots-i'); await p.keyboard.type('eqwa'); console.log('código:', await p.$eval('.slots', e => e.textContent), await cur()); await p.keyboard.press('Enter'); await zz(900); console.log('sala:', await cur())
  await close(p)
}
async function touch(): Promise<void> {
  const p = await page('?s=race&t=2&touch=1', 844, 390, true), c = await p.createCDPSession(), T = () => p.evaluate(() => ({ ...(window as any).ui.touch }))
  const at = (s: string) => p.$eval(s, e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, Math.min(r.width, r.height)] })
  const [dx, dy, ds] = await at('.tb-d'), [ix, iy, is] = await at('.tb-i'), bs = (await at('.tb-b'))[2], ps = (await at('.tb-p'))[2]
  const ev = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => c.send('Input.dispatchTouchEvent', { type, touchPoints })
  await ev('touchStart', [{ x: 150, y: 250, id: 1 }]); await ev('touchMove', [{ x: 190, y: 250, id: 1 }]); const a = await T()
  await ev('touchStart', [{ x: 190, y: 250, id: 1 }, { x: dx, y: dy, id: 2 }]); const b = await T()
  await p.screenshot({ path: '.cap/ui/shots/m-touch.png' })
  await ev('touchMove', [{ x: 60, y: 250, id: 1 }, { x: dx, y: dy, id: 2 }]); await zz(60); const d = await T()
  await ev('touchEnd', []); const e = await T()
  await ev('touchStart', [{ x: ix, y: iy, id: 3 }]); await ev('touchEnd', []); const f = await T(); await zz(150)
  await ev('touchStart', [{ x: ix, y: iy, id: 4 }]); await ev('touchMove', [{ x: ix, y: iy + 40, id: 4 }]); const g = await T(); await ev('touchEnd', []); await zz(300)
  console.log('táctil:', JSON.stringify({ gira: a, giraYderrapa: b, cambiaLado: d.steer, suelta: e, objeto: [f.item, f.itemBack], atras: [g.item, g.itemBack], tam: [ds, is, bs, ps].map(Math.round) }))
  await p.evaluate(() => { for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click']) addEventListener(t, e => ((window as any).L ??= []).push(t + ':' + (e.target as any).className), true) })
  await p.tap('.tb-p'); await zz(300); console.log('pausa táctil:', await p.evaluate(() => (window as any).ui.current + ' ' + (window as any).L)); await close(p)
}
async function perf(): Promise<void> {
  const p = await page('?s=race&t=1&touch=1&nobg=1', 844, 390, true), c = await p.createCDPSession()
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await zz(1500)
  const alone = await p.evaluate(() => { const w = window as any, m = w.mock, n = 3000; let s = 0; const a: number[] = []; for (let i = 0; i < n; i++) { m.sim(1 / 60); const t = performance.now(); w.ui.hud(m.hud); const d = performance.now() - t; s += d; a.push(d) } a.sort((x, y) => x - y); return { media: s / n, p99: a[(n * 0.99) | 0], max: a[n - 1] } })
  await p.evaluate(() => { const m = (window as any).mock; m.t = 1; m.cost.length = 0 })
  await p.tracing.start({ categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] }); await zz(12000)
  const tr = JSON.parse(new TextDecoder().decode(await p.tracing.stop())).traceEvents as { name: string; dur?: number }[]
  const fr = await p.evaluate(() => { const a = [...(window as any).mock.cost].sort((x: number, y: number) => x - y); return { n: a.length, media: a.reduce((x: number, y: number) => x + y, 0) / a.length, p99: a[(a.length * 0.99) | 0], max: a[a.length - 1] } })
  const sum = (n: string) => { const e = tr.filter(x => x.name === n); return `${n} ${(e.reduce((a, x) => a + (x.dur ?? 0), 0) / 1000 / fr.n).toFixed(3)} ms/f (${e.length})` }
  console.log('hud() x4, bucle:', alone, '\nhud() x4, 12 s reales:', fr, '\n', ['Layout', 'UpdateLayoutTree', 'PrePaint', 'Paint', 'Layerize', 'Commit'].map(sum).join(' | '))
  await close(p)
}
async function calm(): Promise<void> {
  const b = await open(), p = await b.newPage(); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.setViewport({ width: 1280, height: 720 }); await p.goto(srv.url + '?s=mode'); await zz(500)
  await p.evaluate(() => (window as any).ui.show('driver')); await zz(60); await p.screenshot({ path: '.cap/ui/shots/m-calm-mid.png' }); await zz(500); await p.screenshot({ path: '.cap/ui/shots/m-calm.png' }); await b.close(); console.log('movimiento reducido: ok')
}
const only = process.argv[2], T: Record<string, () => Promise<void>> = { reach, flow, touch, calm }
if (only !== 'perf') await Promise.all(Object.keys(T).filter(k => !only || k === only).map(k => T[k]()))
if (!only || only === 'perf') await perf() // el coste se mide a solas
srv.stop(true)
