// Prueba real en Chrome headless: graba la salida del juego y mide. bun tools/audio/check.ts
import p from 'puppeteer-core'
import { serve } from './preview'
import { bands, lufs, SR, St, truePeak, writeWav } from './dsp'
import { TMP } from './render'
const srv = await serve(0, true), b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio'] }), g = await b.newPage(), logs: string[] = []
g.on('console', m => logs.push(m.type() + ': ' + m.text())); g.on('pageerror', e => logs.push('ERROR ' + (e as Error).message))
const bad = process.argv.includes('--offline'), http = process.argv.includes('--noworklet')
await g.evaluateOnNewDocument((bad: boolean, http: boolean) => {
  const w = window as any; if (http) Object.defineProperty(BaseAudioContext.prototype, 'audioWorklet', { get: () => undefined }); if (bad) { const f = w.fetch; w.fetch = (u: string) => (String(u).includes('/audio/') ? Promise.reject(new Error('sin red')) : f(u)) }
  const c0 = AudioNode.prototype.connect as any; w.rec = null; w.pk = 0
  ;(AudioNode.prototype as any).connect = function (d: any, ...a: any[]) { if (d === this.context.destination && this instanceof GainNode && !w.tap) { w.ctx = this.context; const s = (w.tap = this.context.createScriptProcessor(4096, 2, 1)); s.onaudioprocess = (e: any) => { const l = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1); for (let i = 0; i < l.length; i += 16) w.pk = Math.max(w.pk, Math.abs(l[i])); if (w.rec) w.rec.push(l.slice(), r.slice()) }; c0.call(this, s); c0.call(s, d) } return c0.call(this, d, ...a) }
}, bad, http)
await g.goto(`http://localhost:${srv.port}/`); await g.waitForFunction(() => document.querySelector('#st')!.textContent === 'listo', { timeout: 30000 }); const before = await g.evaluate(() => (window as any).ctx?.state); await g.mouse.click(5, 5); await new Promise(r => setTimeout(r, 300))
console.log('estado antes/después del gesto', before, await g.evaluate(() => (window as any).ctx?.state), 'sr', await g.evaluate(() => (window as any).ctx?.sampleRate))
async function rec(name: string, ms: number, fn: string) {
  await g.evaluate(() => { (window as any).rec = [] }); await g.evaluate(fn); await new Promise(r => setTimeout(r, ms))
  const { d, sr } = await g.evaluate(() => { const w = window as any, q = w.rec as Float32Array[]; w.rec = null; const n = q.length * 4096, o = new Float32Array(n); let a = 0; for (let i = 0; i < q.length; i += 2) for (let j = 0; j < 4096; j++) { o[a++] = q[i]![j]!; o[a++] = q[i + 1]![j]! } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { d: btoa(s), sr: w.ctx.sampleRate as number } })
  const f = new Float32Array(new Uint8Array(Buffer.from(d, 'base64')).buffer), s = new St(f.length >> 1); for (let i = 0; i < s.n; i++) { s.l[i] = f[i * 2]!; s.r[i] = f[i * 2 + 1]! } writeWav(`${TMP}/chk_${name}.wav`, s)
  console.log(name.padEnd(12), (s.n / sr).toFixed(1) + 's', lufs(s).toFixed(1), 'LUFS pico', truePeak(s).toFixed(2), bands(s).map(Math.round).join(' ')); return s
}
const all = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));`
if (bad) { await g.evaluate(`A.play('explosion');A.music('saturno');A.voice(1,'happy');A.finalLap(true);A.ambience(1,1);const e=A.engine(0,0,true);e.set(1,1,1,1,0,0,0,1)`); await rec('sinred', 1500, '0') }
else {
  await rec('menu', 3000, `A.music('menu')`); await rec('carrera', 9000, `A.music('saturno',{fade:.3});window.t0=performance.now();window.me=A.engine(1,0,true);window.rv=[0,2,3,4,5,6,7].map((c,i)=>A.engine(c,i&3,false));window.iv=setInterval(()=>{const t=(performance.now()-t0)/1000;me.set(Math.min(1,.2+t*.25),1,t%4<1?1-t%4:0,t%6>4.5?1:0,0,0,0,1);rv.forEach((r,i)=>{const x=Math.sin(t*.5+i)*50;r.set(.9,1,0,0,0,Math.hypot(x,5),x/40,1)})},16);A.ambience(.4,.5)`)
  await rec('refriega', 5000, all + `for(const n of ['boost3','explosion','bump','voice','pulse','wall','nut','charge3','missile_launch','trick3','land_hard','disco_bounce','blackhole','boost2']){n==='voice'?A.voice(3,'win'):A.play(n,{pan:Math.random()*2-1,dist:Math.random()*15});await w(260)}})()`)
  await rec('ultima', 5000, `A.play('final_lap');A.finalLap(true)`); await rec('tormenta', 1500, `for(let i=0;i<300;i++)A.play(['bump','nut','explosion','boost1','wall'][i%5],{vol:1})`)
  await rec('pausa', 1500, `A.pause(true)`); await rec('sigue', 1200, `A.pause(false);clearInterval(iv);me.stop();rv.forEach(r=>r.stop());A.ambience(0,0)`); await rec('resultados', 2500, `A.music('results',{fade:.6});A.play('finish_win')`)
  // coste de set(): asignaciones y tiempo
  console.log('set() x1e6:', await g.evaluate(() => { const A = (window as any).A, e = A.engine(2, 1, false), m0 = (performance as any).memory?.usedJSHeapSize, t = performance.now(); for (let i = 0; i < 1e6; i++) e.set(0.5 + (i & 7) * 0.01, 1, 0, 0, 0, 20, 0.1, 1); const r = [(performance.now() - t).toFixed(1) + ' ms', (((performance as any).memory?.usedJSHeapSize - m0) / 1024).toFixed(0) + ' KB']; e.stop(); return r }))
}
console.log(logs.length ? logs.join('\n') : 'consola limpia'); await b.close(); srv.stop(true); process.exit(logs.some(l => l.startsWith('ERROR')) ? 1 : 0)
