// Fotogramas intermedios: cortinillas, carteles y foco. → .cap/ui/shots/m-*.png
import puppeteer from 'puppeteer-core'
import { bundle, serve } from './serve.ts'
const srv = serve(0, await bundle())
const open = () => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const zz = (n: number) => new Promise(r => setTimeout(r, n))
// Congela las animaciones y transiciones en un instante exacto; así la captura no depende de la velocidad de la máquina.
const at = (ms: number) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms } }
const job = async (name: string, url: string, go: string, times: number[], w = 1280, h = 720) => {
  const b = await open(), p = await b.newPage(); await p.setViewport({ width: w, height: h })
  p.on('pageerror', e => console.log(name, (e as Error).message))
  await p.goto(srv.url + url); await p.evaluate(() => document.fonts.ready); await zz(1200)
  for (const t of times) {
    await p.evaluate(s => { (0, eval)(s) }, go); await p.evaluate(at, t)
    await p.screenshot({ path: `.cap/ui/shots/m-${name}-${t}.png` as `${string}.png` })
    await p.evaluate(() => document.getAnimations().forEach(a => a.finish !== undefined && a.effect?.getTiming().iterations !== Infinity ? a.finish() : a.play())); await zz(80)
  }
  await b.close()
}
const R = '?s=race&hold=1&t=8&noev=1', E = (o: string) => `ui.event(${o})`
await Promise.all([
  job('wipe', '?s=mode', "ui.show(ui.current==='mode'?'driver':'mode')", [70, 130]),
  job('flag', '?s=results', "ui.show(ui.current==='results'?'race':'results')", [80]),
  job('final', R + '&bg=hielo', E("{t:'finalLap'}"), [180, 900]),
  job('trick', R, E("{t:'trick',name:'Tirabuzón',level:3}"), [120, 600]),
  job('finish', R, E("{t:'finish',place:3}"), [200, 900, 2300]),
  job('lap', R + '&bg=noche', E("{t:'lap',lap:2,ms:41233,best:true}"), [900]),
  job('hit', R, E("{t:'hitBy',name:'Pulpa',item:4}") + ';' + E("{t:'overtake',name:'Rexa'}"), [900]),
  job('boost', R + '&bg=hielo', E("{t:'boost',kind:'start'}"), [600]),
  job('finalm', R + '&touch=1', E("{t:'finalLap'}"), [900], 844, 390),
  job('finishm', R + '&touch=1', E("{t:'finish',place:1}"), [900, 2300], 844, 390),
])
srv.stop(true)
