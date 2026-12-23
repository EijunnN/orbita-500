// Órbita 500 · servidor: ficheros del cliente, salas multijugador por WebSocket y tabla de récords.
import { Database } from 'bun:sqlite'
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { cleanLoad, cleanName, Room } from '../shared/room'
import type { CMsg } from '../shared/proto'
import { TRACKS, TRAZADO } from '../shared/types'
import type { ServerWebSocket } from 'bun'

const PORT = +(process.env.PORT ?? 3000), TRUST = process.env.TRUST_PROXY === '1', DEV = process.env.NODE_ENV === 'development'
const here = [process.env.PUBLIC_DIR, join(dirname(process.execPath), 'dist'), join(process.cwd(), 'dist')].find(d => d && existsSync(join(d, 'index.html'))) ?? 'dist'
const DATA = process.env.DATA_DIR ?? join(process.cwd(), '.data')

// ---------- ficheros: todo en memoria, con brotli y gzip ya hechos ----------
const TYPES: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webmanifest: 'application/manifest+json', woff2: 'font/woff2', m4a: 'audio/mp4', mp3: 'audio/mpeg', mp4: 'video/mp4', txt: 'text/plain; charset=utf-8', o5: 'application/octet-stream', rig: 'application/octet-stream' }
interface F { raw: string; br: string | null; gz: string | null; type: string; etag: string; size: number; imm: boolean }
const files = new Map<string, F>()
const walk = (d: string, b = '') => { for (const n of readdirSync(d)) { const p = join(d, n), s = statSync(p); if (s.isDirectory()) { walk(p, b + '/' + n); continue } if (/\.(br|gz)$/.test(n)) continue; files.set(b + '/' + n, { raw: p, br: existsSync(p + '.br') ? p + '.br' : null, gz: existsSync(p + '.gz') ? p + '.gz' : null, type: TYPES[n.split('.').pop()!] ?? 'application/octet-stream', etag: `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, size: s.size, imm: /-[a-z0-9]{8}\.js$/.test(n) }) } }
if (existsSync(here)) walk(here)
const SEC = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'cross-origin-opener-policy': 'same-origin', 'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' ws: wss: data: blob:; frame-ancestors 'self'; base-uri 'none'" }
function file(r: Request, path: string): Response | null {
  const f = files.get(path === '/' ? '/index.html' : path); if (!f) return null
  const h: Record<string, string> = { 'content-type': f.type, etag: f.etag, 'cache-control': f.imm ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate', 'x-size': String(f.size), vary: 'accept-encoding', ...SEC }
  if (r.headers.get('if-none-match')?.includes(f.etag.slice(1, -1))) return new Response(null, { status: 304, headers: h })
  const ae = r.headers.get('accept-encoding') ?? '', p = f.br && /\bbr\b/.test(ae) ? (h['content-encoding'] = 'br', f.br) : f.gz && /\bgzip\b/.test(ae) ? (h['content-encoding'] = 'gzip', f.gz) : f.raw
  return new Response(r.method === 'HEAD' ? null : Bun.file(p), { headers: h })
}

// ---------- récords ----------
mkdirSync(DATA, { recursive: true }); const db = new Database(join(DATA, 'orbita.sqlite'), { create: true }); db.run('PRAGMA journal_mode=WAL'); db.run('PRAGMA busy_timeout=2000')
db.run('CREATE TABLE IF NOT EXISTS tiempos (id INTEGER PRIMARY KEY, pista INTEGER NOT NULL, nombre TEXT NOT NULL, ms INTEGER NOT NULL, piloto INTEGER NOT NULL, creado INTEGER NOT NULL, UNIQUE(pista, nombre))'); db.run('CREATE INDEX IF NOT EXISTS t_pista ON tiempos(pista, ms)')
// la clave de pista lleva la versión del trazado: 0-9 los primeros circuitos, 20-29 los de TRAZADO 2…
const clave = (t: number) => t + (TRAZADO > 1 ? TRAZADO * 10 : 0)
const qTop = db.query('SELECT nombre AS name, ms, piloto AS char FROM tiempos WHERE pista = ? ORDER BY ms LIMIT 10')
const qPut = db.query('INSERT INTO tiempos (pista, nombre, ms, piloto, creado) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(pista, nombre) DO UPDATE SET ms = excluded.ms, piloto = excluded.piloto, creado = excluded.creado WHERE excluded.ms < tiempos.ms')
const buckets = new Map<string, { n: number; t: number }>()
const allow = (k: string, max: number, per: number) => { const now = Date.now(), b = buckets.get(k); if (!b || now - b.t > per) { buckets.set(k, { n: 1, t: now }); return true } return ++b.n <= max }
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now - b.t > 120000) buckets.delete(k) }, 60000)

// ---------- salas ----------
interface WD { room: Room; slot: number; ip: string; tok: number; t: number; m: string; code: string; name: string; load: ReturnType<typeof cleanLoad> }
type WS = ServerWebSocket<WD>
const rooms = new Map<string, Room>(), perIp = new Map<string, number>(), MAX_ROOMS = 150, ABC = 'BCDFGHJKLMNPQRSTVWXZ23456789'
const newCode = () => { for (; ;) { const b = crypto.getRandomValues(new Uint8Array(4)); let c = ''; for (const x of b) c += ABC[x % ABC.length]; if (!rooms.has(c)) return c } }
function mkRoom(isPublic: boolean) { if (rooms.size >= MAX_ROOMS) return null; const code = newCode(), r = new Room({ code, isPublic, track: Math.floor(Math.random() * TRACKS.length), laps: 3, mode: 'online', difficulty: 1, bots: true, seed: (Math.random() * 1e9) | 0 }); r.onEmpty = () => rooms.delete(code); rooms.set(code, r); return r }
const bye = (ws: WS, why: string) => ws.close(4000, why)

const server = Bun.serve<WD, never>({
  port: PORT, hostname: '0.0.0.0', idleTimeout: 60, maxRequestBodySize: 2048, development: DEV,
  async fetch(r, sv) {
    const u = new URL(r.url), p = u.pathname, ip = (TRUST ? r.headers.get('x-forwarded-for')?.split(',').pop()?.trim() : '') || sv.requestIP(r)?.address || '?'
    if (p === '/ws') {
      const o = r.headers.get('origin'); if (o) { let h = ''; try { h = new URL(o).host } catch { } if (h !== (r.headers.get('x-forwarded-host') ?? r.headers.get('host'))) return new Response('origen', { status: 403 }) }
      if ((perIp.get(ip) ?? 0) >= 48 || !allow('ws' + ip, 120, 60000)) return new Response('demasiadas conexiones', { status: 429 })
      const l = (u.searchParams.get('l') ?? '').split('.').map(Number), data: WD = { room: null as any, slot: -1, ip, tok: 60, t: performance.now(), m: u.searchParams.get('m') ?? 'quick', code: (u.searchParams.get('c') ?? '').toUpperCase().slice(0, 6), name: cleanName(u.searchParams.get('n')), load: cleanLoad({ char: l[0], kart: l[1], paint: l[2] }) }
      return sv.upgrade(r, { data }) ? undefined as any : new Response('ws', { status: 400 })
    }
    if (p === '/api/top') { const t = +(u.searchParams.get('t') ?? 0) | 0; return Response.json(t >= 0 && t < TRACKS.length ? qTop.all(clave(t)) : [], { headers: { 'cache-control': 'no-store' } }) }
    if (p === '/api/time' && r.method === 'POST') {
      if (!allow('t' + ip, 12, 60000)) return new Response('despacio', { status: 429 })
      let b: any; try { b = await r.json() } catch { return new Response('json', { status: 400 }) }
      const t = b?.t | 0, ms = Math.round(+b?.ms), c = b?.c | 0; if (t < 0 || t >= TRACKS.length || b?.v !== TRAZADO || !(ms > 75000 && ms < 900000) || c < 0 || c > 7) return new Response('datos', { status: 400 })
      qPut.run(clave(t), cleanName(b.n), ms, c, Date.now()); return Response.json({ ok: true })
    }
    if (p === '/health') return Response.json({ ok: true, salas: rooms.size, pilotos: [...rooms.values()].reduce((a, q) => a + q.humans, 0), carga: +load.toFixed(4) })
    if (r.method !== 'GET' && r.method !== 'HEAD') return new Response('método', { status: 405 })
    let d = p; try { d = decodeURIComponent(p) } catch { return new Response('ruta', { status: 400 }) }
    return file(r, d) ?? new Response('No existe', { status: 404, headers: SEC })
  },
  websocket: {
    maxPayloadLength: 1024, idleTimeout: 20, backpressureLimit: 256 * 1024, closeOnBackpressureLimit: true, perMessageDeflate: false, sendPings: true,
    open(ws) {
      const d = ws.data; perIp.set(d.ip, (perIp.get(d.ip) ?? 0) + 1); let room: Room | null | undefined
      if (d.m === 'join') { room = rooms.get(d.code); if (!room) return bye(ws, 'Esa sala no existe'); if (room.phase !== 'lobby') return bye(ws, 'La carrera ya ha empezado: prueba en un par de minutos') }
      else if (d.m === 'new') room = mkRoom(false)
      else room = [...rooms.values()].filter(r => r.isPublic && r.phase === 'lobby' && r.humans < 8 && (r.lobbyT < 0 || r.lobbyT > 1.5)).sort((a, b) => b.humans - a.humans)[0] ?? mkRoom(true)
      if (!room) return bye(ws, 'El servidor está lleno ahora mismo')
      const slot = room.join({ send: x => { ws.send(x) } }, d.name, d.load); if (slot < 0) return bye(ws, 'La sala está llena'); d.room = room; d.slot = slot
    },
    message(ws, m) {
      const d = ws.data; if (!d.room) return; const now = performance.now(); d.tok = Math.min(160, d.tok + (now - d.t) * .13); d.t = now; if ((d.tok -= 1) < 0) { if (d.tok < -400) bye(ws, 'Demasiados mensajes'); return }
      try { if (typeof m === 'string') { const j = JSON.parse(m) as CMsg; if (j && typeof j === 'object') d.room.message(d.slot, j) } else d.room.state(d.slot, new DataView(m.buffer, m.byteOffset, m.byteLength)) } catch (e) { if (DEV) console.error(e) }
    },
    close(ws) { const d = ws.data, n = (perIp.get(d.ip) ?? 1) - 1; if (n > 0) perIp.set(d.ip, n); else perIp.delete(d.ip); if (d.room && d.slot >= 0) { d.room.leave(d.slot); if (d.room.humans === 0) rooms.delete(d.room.code) } },
  },
})
// ---------- reloj: 60 pasos por segundo para todas las salas ----------
let last = performance.now(), acc = 0, load = 0
setInterval(() => { const now = performance.now(); acc = Math.min(acc + (now - last) / 1000, .25); last = now; while (acc >= 1 / 60) { acc -= 1 / 60; for (const r of rooms.values()) { try { r.tick(1 / 60) } catch (e) { console.error('sala', r.code, e); rooms.delete(r.code) } } } load = load * .98 + (performance.now() - now) / 16.7 * .02 }, 8)
const stop = () => { server.stop(true); db.close(); process.exit(0) }; process.on('SIGTERM', stop); process.on('SIGINT', stop)
console.log(`Órbita 500 en :${server.port} · ${files.size} ficheros de ${here}`)
