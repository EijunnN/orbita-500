// Clientes de mentira contra el servidor: salas privadas completas, partida rápida, errores. bun tools/netcheck.ts [ws://host] [salas]
import { getTrack } from '../shared/tracks'
import { makeKart, placeKart, stepKart, DT } from '../shared/kart'
import { drive, newBrain } from '../shared/bot'
import { gridSlot } from '../shared/kart'
import { KART_BYTES, MSG_STATE, writeKart } from '../shared/proto'
const H = process.argv[2] ?? 'ws://localhost:3000', R = +(process.argv[3] ?? 3), SEC = +(process.argv[4] ?? 25), http = H.replace('ws', 'http')
class Cli { ws: WebSocket; slot = -1; code = ''; snaps = 0; msgs: Record<string, number> = {}; err = ''; lobby: any; load: any; k: any; tr: any; b: any; t = -99; race = false; gaps: number[] = []; ls = 0; bytes = 0; laps = 0
  constructor(q: string, public n: string) { this.ws = new WebSocket(H + '/ws?' + q + '&n=' + n + '&l=' + (Math.random() * 8 | 0) + '.1.0'); this.ws.binaryType = 'arraybuffer'; this.ws.onclose = e => this.err = e.reason || String(e.code)
    this.ws.onmessage = e => { if (typeof e.data !== 'string') { const now = performance.now(); if (this.ls) this.gaps.push(now - this.ls); this.ls = now; this.snaps++; this.bytes += e.data.byteLength; return } const m = JSON.parse(e.data); this.msgs[m.e] = (this.msgs[m.e] ?? 0) + 1; if (m.e === 'welcome') { this.slot = m.slot; this.code = m.code } if (m.e === 'lobby') this.lobby = m; if (m.e === 'load') { this.load = m; this.tr = getTrack(m.track); const g = m.grid.find((q: any) => q.slot === this.slot), s = gridSlot(this.tr, g.pos); this.k = makeKart(this.slot, g.load); placeKart(this.k, this.tr, s.s, s.lat); this.b = newBrain(.7, this.slot + 1); this.send({ c: 'loaded' }) } if (m.e === 'start') { this.t = -m.inMs / 1000 } if (m.e === 'lap' && m.slot === this.slot) this.laps++ } }
  send(m: any) { this.ws.send(JSON.stringify(m)) }
  inp = { steer: 0, gas: 0, brake: 0, drift: false, item: false, itemBack: false, lookBack: false }; buf = new Uint8Array(5 + KART_BYTES); dv = new DataView(this.buf.buffer)
  tick() { if (!this.k || this.t < -50) return; this.t += DT; this.k.locked = this.t < 0; if (this.t >= 0) { drive(this.k, this.b, this.tr, this.inp as any, [] as any, this.t, DT); if (Math.random() < .01) this.send({ c: 'use', back: false }) } stepKart(this.k, this.inp as any, this.tr, () => { }) }
  state() { if (!this.k || this.t < -50) return; this.dv.setUint8(0, MSG_STATE); this.dv.setInt32(1, this.t * 1000); writeKart(this.dv, 5, this.k, 0, 0, 0, false); if (this.ws.readyState === 1) this.ws.send(this.buf) }
}
const all: Cli[] = [], hosts: Cli[] = []; for (let r = 0; r < R; r++) { const h = new Cli('m=new', 'Anf' + r); hosts.push(h); all.push(h) } await Bun.sleep(400)
for (const h of hosts) for (let i = 0; i < 3; i++) all.push(new Cli('m=join&c=' + h.code, 'P' + i)); const bad = new Cli('m=join&c=ZZZZ', 'x'); const q1 = new Cli('m=quick', 'q1'); await Bun.sleep(200); const q2 = new Cli('m=quick', 'q2'); await Bun.sleep(400)
console.log(q1.err, q2.err, q1.code, q2.code, all.map(c => c.n + ':' + c.slot + c.err).join(' ')); console.log('sala inexistente:', bad.err, '| rápida juntos:', q1.code === q2.code, '| jugadores:', hosts.map(h => h.lobby?.players.length).join())
q1.ws.close(); q2.ws.close(); for (const h of hosts) h.send({ c: 'start' })
let last = performance.now(), acc = 0, n = 0; const iv = setInterval(() => { const now = performance.now(); acc += (now - last) / 1000; last = now; while (acc > DT) { acc -= DT; n++; for (const c of all) c.tick(); if (n % 2) for (const c of all) c.state() } }, 8)
await Bun.sleep(SEC * 1000); const h = await (await fetch(http + '/health')).json(); clearInterval(iv)
const g = all.flatMap(c => c.gaps).sort((a, b) => a - b), c0 = all[0]; console.log('salud', h, 'snaps/s', (c0.snaps / (SEC - 1)).toFixed(1), 'intervalo p50', g[g.length >> 1]?.toFixed(1), 'p99', g[Math.floor(g.length * .99)]?.toFixed(1), 'KB/s bajada', (c0.bytes / SEC / 1024).toFixed(1), 'sucesos', JSON.stringify(c0.msgs), 'caídos', all.filter(c => c.err).map(c => c.err)); for (const c of all) c.ws.close(); await Bun.sleep(300); console.log('tras salir', await (await fetch(http + '/health')).json())
for (const [m, u, b] of [['GET', '/', ''], ['GET', '/gen/k0.rig', ''], ['GET', '/../package.json', ''], ['GET', '/%2e%2e/package.json', ''], ['POST', '/api/time', '{"t":0,"n":"<b>Ana","ms":110000,"c":3}'], ['POST', '/api/time', '{"t":0,"n":"Tramposo","ms":10,"c":3}'], ['GET', '/api/top?t=0', '']]) { const r = await fetch(http + u, { method: m, body: b || undefined }); console.log(m, u, r.status, r.headers.get('content-encoding') ?? '', u.includes('top') ? await r.text() : '') }
process.exit(0)
