// bun tools/ui/shots.ts [filtroPantalla] [filtroTamaño] → .cap/ui/shots/<tamaño>-<pantalla>.png
import { mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { bundle, serve } from './serve.ts'
const [, , fs = '.', fz = '.'] = process.argv
export const SIZES: Record<string, [number, number, number, boolean]> = { fhd: [1920, 1080, 1, false], hd: [1366, 768, 1, false], uw: [2560, 1080, 1, false], tab: [1024, 768, 1, true], ph: [844, 390, 2, true], phs: [667, 375, 2, true], v: [390, 844, 2, true] }
const SC: Record<string, string> = {
  boot: 's=boot&hold=1', title: 's=title', mode: 's=mode', driver: 's=driver', track: 's=track', trackgp: 's=track&gp=1', trial: 's=track&trial=1', online: 's=online', lobby: 's=lobby', lobbypub: 's=lobby&pub=1&n=8&bg=noche', settings: 's=settings', howto: 's=howto', howpad: 's=howto&tab=1', howtouch: 's=howto&tab=2', howtec: 's=howto&tab=3', pause: 's=pause&bg=hielo',
  start: 's=race&hold=1&t=-1.4&noev=1', race: 's=race&hold=1&t=6.6&noev=1', ice: 's=race&hold=1&t=12.6&bg=hielo&noev=1', night: 's=race&hold=1&t=11.2&bg=noche&noev=1', wrong: 's=race&hold=1&t=23.9&bg=hielo&noev=1',
  results: 's=results&m=gp', resq: 's=results&m=quick&bg=hielo', restrial: 's=results&m=trial&bg=noche', cup: 's=cupResults',
}
mkdirSync('.cap/ui/shots', { recursive: true })
const srv = serve(0, await bundle())
const open = () => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const jobs = Object.keys(SIZES).filter(z => new RegExp(`^(${fz})`).test(z)).flatMap(z => Object.keys(SC).filter(s => new RegExp(`^(${fs})`).test(s)).map(s => [z, s]))
await Promise.all(Array.from({ length: 6 }, async () => {
  const b = await open()
  for (let j; (j = jobs.pop());) {
    const [z, s] = j, [w, h, d, t] = SIZES[z], p = await b.newPage()
    p.on('pageerror', e => console.log(z, s, 'ERROR', (e as Error).message)); p.on('console', m => m.type() === 'error' && !m.text().includes('404') && console.log(z, s, m.text()))
    await p.setViewport({ width: w, height: h, deviceScaleFactor: d, hasTouch: t, isMobile: t })
    const P = new URLSearchParams(SC[s])
    await p.goto(`${srv.url}?${SC[s]}${t ? '&touch=1' : ''}`)
    await p.evaluate(() => document.fonts.ready)
    const race = P.get('s') === 'race'
    if (race) { await new Promise(r => setTimeout(r, 500)); await p.evaluate(() => { for (let i = 0; i < 40; i++) (window as any).mock.step(0.001) }) }
    if (P.has('gp') || P.has('trial')) await p.evaluate(m => { const w = window as any; w.ui.show('mode'); w.ui.nav('down'); if (m === 'trial') w.ui.nav('down'); else w.ui.nav('up'); w.ui.nav('ok'); w.ui.show('track') }, P.has('gp') ? 'gp' : 'trial')
    if (P.has('tab')) { await new Promise(r => setTimeout(r, 500)); await p.evaluate(n => { (document.querySelectorAll('.tb')[n] as HTMLElement).click() }, +P.get('tab')!) }
    await new Promise(r => setTimeout(r, race ? 700 : 2100))
    await p.screenshot({ path: `.cap/ui/shots/${z}-${s}.png` as `${string}.png` })
    await p.close()
  }
  await b.close()
}))
srv.stop(true)
