// bun tools/view.ts pista salida.png '[{"s":0},...]' [ancho] [alto] [calidad] -> hoja de contactos
import p from 'puppeteer-core'
const [,, t, out, js, w = '960', h = '540', q = '2'] = process.argv, views = JSON.parse(js)
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] })
const g = await b.newPage(); await g.setViewport({ width: +w, height: +h }); g.on('console', m => { const s = m.text(); if (!/GPU stall|too many errors/.test(s)) console.log(s.slice(0, 1500)) }); g.on('pageerror', e => console.log('ERR', (e as Error).message))
await g.goto(`http://localhost:5173/${t === 'm' ? 'model' : 'view'}?t=${t}&q=${q}`); await g.waitForFunction('window.ready', { timeout: 40000 }).catch(() => console.log('no listo'))
const fs: string[] = []; for (let i = 0; i < views.length; i++) { console.log(i, await g.evaluate((v: any) => (window as any).view(v), views[i])); const f = `.cap/_v${process.pid}_${i}.png`; await g.screenshot({ path: f as any }); fs.push(f) }
await b.close()
if (fs.length === 1) await Bun.write(out, Bun.file(fs[0])); else { const c = Math.ceil(Math.sqrt(fs.length)); Bun.spawnSync(['ffmpeg', '-v', 'error', '-y', ...fs.flatMap(f => ['-i', f]), '-filter_complex', fs.map((_, i) => `[${i}]`).join('') + `xstack=inputs=${fs.length}:layout=${fs.map((_, i) => `${i % c * +w}_${Math.floor(i / c) * +h}`).join('|')}:fill=black`, '-update', '1', out]) }
