// Captura determinista: bun tools/cap.ts '<json>' prefijo [ancho] [alto] [extra-query]
// pasos: ["solo",{..}] ["run",segundos] ["seq",n,cada,nombre] ["eval",js] ["until",js,maxSeg] ["ui",0|1]
import p from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const steps: any[] = JSON.parse(process.argv[2]), out = process.argv[3], W = +(process.argv[4] ?? 1280), H = +(process.argv[5] ?? 720), q = process.argv[6] ?? 'q=2'
mkdirSync(out.replace(/[^/]*$/, '') || '.', { recursive: true })
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--mute-audio', '--disable-background-timer-throttling'] })
const g = await b.newPage(); await g.setViewport({ width: W, height: H }); const seen = new Set<string>(); g.on('console', m => { const s = m.text(); if (m.type() === 'log') console.log('·', s); else if (m.type() === 'error' && !seen.has(s)) { seen.add(s); console.log('!', s.slice(0, 500)) } }); g.on('pageerror', e => console.log('PAGE', (e as any).stack?.slice(0, 700)))
await g.goto(`http://localhost:5173/?cap=1&${q}`); const w = (f: string) => g.waitForFunction(f, { timeout: 60000, polling: 50 }); await w(`window.orbita&&orbita.ui.current==='title'`)
const run = (n: number) => g.evaluate(async n => { const o = (window as any).orbita; for (let i = 0; i < n; i++) { o.frame(1 / 60); if (i % 20 === 19) await new Promise(r => setTimeout(r)) } }, n)
let shots = 0
for (const [c, a, v, n] of steps) {
  if (c === 'solo') { await g.evaluate(s => (window as any).orbita.host.startSolo(s), a); await w(`orbita.scene==='race'`); await g.evaluate(`orbita.race.demo=true`) }
  else if (c === 'run') await run(Math.round(a * 60)); else if (c === 'eval') { const r = await g.evaluate(a); if (r !== undefined) console.log('=', JSON.stringify(r)) }
  else if (c === 'until') { const r = await g.evaluate(async (js: string, m: number) => { const o = (window as any).orbita, f = new Function('o', 'r', 'k', 'return ' + js); for (let i = 0; i < m * 60; i++) { o.frame(1 / 60); if (f(o, o.race, o.race?.me)) return i; if (i % 20 === 19) await new Promise(r => setTimeout(r)) } return -1 }, a, v ?? 60); console.log('hasta', a, r) }
  else if (c === 'seq') for (let i = 0; i < a; i++) { await run(v ?? 1); await g.screenshot({ path: `${out}${n ?? ''}${String(i).padStart(3, '0')}.jpg` as any, type: 'jpeg', quality: 92 }); shots++ }
}
console.log('tomas', shots); await b.close()
