// bun tools/og.ts fotograma.png -> public/og.jpg (1200×630, la imagen al compartir el enlace)
import p from 'puppeteer-core'
import { readFileSync } from 'node:fs'
const img = 'data:image/png;base64,' + readFileSync(process.argv[2]!).toString('base64')
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), g = await b.newPage(); await g.setViewport({ width: 1200, height: 630 })
await g.goto((process.env.URL ?? 'http://localhost:4100') + '/?cap=1&q=0'); await g.waitForFunction(`window.orbita&&orbita.ui.current==='title'`)
const logo = await g.evaluate(`(document.querySelector('.title-l')?.innerHTML??'').replace(/viewBox="\\S+ (\\S+) \\S+ (\\S+)"/,'viewBox="0 $1 1010 $2" style="overflow:visible;width:100%;height:100%"')`) as string
await g.evaluate(([l, i]) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;inset:0;z-index:999;background:url(${i}) 50% 40%/cover`; d.innerHTML = `<div style="position:absolute;left:64px;top:34px;width:470px;height:290px">${l}</div>`; document.body.append(d) }, [logo, img] as const)
await Bun.sleep(600); await g.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 90 }); await b.close()
