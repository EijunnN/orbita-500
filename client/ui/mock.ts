// Host de mentira para probar la interfaz sin juego: carrera simulada sobre un decorado 2D.
// ?s=pantalla &bg=saturno|hielo|noche &touch=1 &t=segundos de carrera &hold=1 (reloj parado; lo mueve window.mock.step)
import type { GameHost, Screen } from './contract.ts'
import type { HudState, LobbyPlayer, LobbyState, Loadout, ResultRow } from '../../shared/types.ts'
import { CHARS, TRACKS } from '../../shared/types.ts'
import { createUI, paintColors } from './index.ts'

const q = new URLSearchParams(location.search)
const cv = document.querySelector('canvas')!, g = cv.getContext('2d')!
const outlines = TRACKS.map((_, k) => {
  const n = 120, a = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    let x = Math.cos(t), y = Math.sin(t)
    if (k === 0) { x *= 1; y *= 0.62; y += 0.12 * Math.cos(2 * t) }
    if (k === 1) { const r = 0.72 + 0.26 * Math.sin(3 * t + 0.6); x *= r; y *= r }
    if (k === 2) { x = Math.sin(t) * 0.95; y = Math.sin(2 * t) * 0.55 + 0.25 * Math.cos(t) }
    if (k === 3) { const r = 0.7 + 0.18 * Math.sin(2 * t) + 0.16 * Math.cos(5 * t); x *= r; y *= r * 0.9 }
    a[i * 2] = 0.5 + x * 0.48; a[i * 2 + 1] = 0.5 + y * 0.48
  }
  return a
})

const log: string[] = []
const settings = { quality: 'auto', master: 0.8, music: 0.6, sfx: 0.9, shake: true, blur: true, autoGas: true, tilt: false, showFps: false, mirror: false } as GameHost['settings']
let raceT = 0, running = false
const host: GameHost = {
  settings, setSettings: p => { Object.assign(settings, p) },
  loadout: { char: 0, kart: 0, paint: 0 }, previewLoadout(l) { this.loadout = l },
  playerName: 'Piloto 71', setPlayerName(n) { this.playerName = n },
  startSolo(o) { hud.mode = o.mode; startRace() },
  quickMatch() { setTimeout(() => { ui.setLobby(lobby(true, 3)); ui.show('lobby') }, 500) },
  createRoom() { setTimeout(() => { ui.setLobby(lobby(false, 1)); ui.show('lobby') }, 500) },
  joinRoom(c) { setTimeout(() => (c === 'AAAA' ? ui.toast('No existe la sala AAAA', 'error') : (ui.setLobby(lobby(false, 5)), ui.show('lobby'))), 500) },
  leaveRoom() {}, setReady(r) { L.players.find(p => p.isMe)!.ready = r; ui.setLobby(L) },
  hostSetTrack(t) { L.track = t; ui.setLobby(L) }, hostStart() { L.startsInMs = 3000; ui.setLobby(L); setTimeout(startRace, 3000) },
  resume() { running = true; ui.show('race') }, restart() { startRace() }, quitToMenu() { running = false; ui.show('mode') },
  continueFromResults() { startRace() },
  bestTime: t => [112334, 98120, 0, 131007][t],
  leaderboard: async t => (t === 3 ? [] : [['Marisol', 6], ['Tano', 3], ['Lupe K.', 4], ['Olmo', 7], ['Vega 9', 1], ['Rufino', 5], ['Zoe', 0]].map(([name, char], i) => ({ name: name as string, char: char as number, ms: 101200 + i * 1377 + t * 4000 }))),
  sfx(n) { log.push(n) }, trackOutline: t => outlines[t],
}
const ui = createUI(document.getElementById('ui')!, host)

const L: LobbyState = { code: 'LUNA', isPublic: false, track: 1, players: [], maxPlayers: 8, bots: true, startsInMs: -1, phase: 'lobby' }
function lobby(pub: boolean, n: number): LobbyState {
  const names = [host.playerName, 'Marisol', 'Tano', 'Lupe K.', 'Olmo', 'Vega 9', 'Rufino el Rápido', 'Zoe']
  L.isPublic = pub; L.startsInMs = pub ? 14000 : -1
  L.players = names.slice(0, n).map((name, i): LobbyPlayer => ({ slot: i, name, loadout: i ? { char: (i * 3) % 8, kart: i % 4, paint: i } : host.loadout, ready: i % 3 === 1, isMe: i === 0, isHost: i === 0, ping: 18 + i * 13 }))
  return L
}

// ---------- Carrera ----------
const order = [2, 0, 6, 1, 4, 3, 5, 7]
const hud: HudState = {
  visible: true, track: 0, mode: 'quick', place: 4, total: 8, lap: 1, laps: 3, timeMs: 0, bestLapMs: 0, lapStartMs: 0, speed: 0, speedNorm: 0, boost: 0, item: 0, itemCount: 0, itemRoll: 0, nuts: 3,
  driftLevel: 0, driftCharge: 0, drafting: 0, wrongWay: false, atajo: 0, atajoOk: false, countdown: -1, startRev: 0, incoming: 0, airtime: 0, fps: 60,
  tower: order.map((c, i) => ({ slot: c, num: CHARS[c].num, name: CHARS[c].name, color: CHARS[c].c1, gapMs: i * 900, isMe: c === 1, finished: false, isBot: c !== 1 })),
  tags: [], mapKarts: order.map(c => ({ x: 0, y: 0, color: CHARS[c].c1, isMe: c === 1, place: 0 })),
}
const base = hud.tower.slice()
const fired = new Set<string>()
function startRace() { raceT = q.has('t') ? +q.get('t')! : -3.6; fired.clear(); running = true; ui.show('race') }
const once = (k: string, at: number, f: () => void) => { if (raceT >= at && raceT < at + 1.5 && !fired.has(k)) { fired.add(k); f() } }
const swapAt = [3, 7, 9.5, 14, 17, 21]
function sim(dt: number) {
  raceT += dt
  const t = raceT, h = hud
  h.countdown = t < -3 ? -1 : t < 0 ? Math.ceil(-t) : t < 0.8 ? 0 : -1
  h.startRev = t < 0 ? 0.5 + 0.42 * Math.sin(t * 2.6) : 0
  h.timeMs = Math.max(0, t * 1000)
  h.lap = 1 + Math.min(2, Math.floor(Math.max(0, t) / 14))
  h.boost = Math.max(0, Math.sin(t * 0.9)) ** 6
  h.speedNorm = t < 0 ? 0 : Math.min(1, t / 3) * (0.92 + 0.06 * Math.sin(t * 3)) + h.boost * 0.4
  h.speed = h.speedNorm * 214
  const d = t < 0 ? 0 : (t % 9) - 4
  if (d > 0 && d < 3.4) { const c = d / 1.05; h.driftLevel = Math.min(3, Math.floor(c)); h.driftCharge = h.driftLevel >= 3 ? 1 : c - h.driftLevel } else { h.driftLevel = 0; h.driftCharge = 0 }
  h.drafting = Math.max(0, Math.sin(t * 0.7 + 2)) ** 3
  const it = t < 0 ? 9 : t % 8
  h.itemRoll = it > 2 && it < 3.4 ? 3.4 - it : 0
  h.item = it >= 3.4 && it < 7 ? 1 + (Math.floor(t / 8) * 2 + 1) % 9 : 0; h.itemCount = h.item === 2 ? 3 : h.item ? 1 : 0
  h.nuts = Math.min(10, 3 + Math.floor(Math.max(0, t) / 2))
  h.incoming = t > 10 && t < 13.5 ? (t - 10) / 3.5 : 0
  h.wrongWay = t > 23 && t < 25
  h.atajo = t > 15 && t < 19 ? (19 - t) * 42 + 1 : 0; h.atajoOk = t > 17
  const n = swapAt.filter(a => t > a).length
  for (let i = 0; i < 8; i++) h.tower[i] = base[i]
  for (let k = 0; k < n; k++) { const i = [2, 5, 1, 0, 3, 6][k], x = h.tower[i]; h.tower[i] = h.tower[i + 1]; h.tower[i + 1] = x }
  for (let i = 0; i < 8; i++) { h.tower[i].gapMs = i * 870 + Math.sin(t + i) * 200; if (h.tower[i].isMe) h.place = i + 1 }
  const o = outlines[1], m = o.length / 2
  for (let i = 0; i < 8; i++) { const p = ((Math.max(0, t) / 14 - i * 0.02 + 1) % 1) * m, a = Math.floor(p), b = (a + 1) % m, f = p - a, c = h.mapKarts[i], w = h.tower[i]; c.x = o[a * 2] + (o[b * 2] - o[a * 2]) * f; c.y = o[a * 2 + 1] + (o[b * 2 + 1] - o[a * 2 + 1]) * f; c.color = w.color; c.isMe = w.isMe }
  if (!q.has('noev')) {
    once('s', 0.3, () => ui.event({ t: 'boost', kind: 'start' }))
    once('o', 3, () => ui.event({ t: 'overtake', name: 'Nébula' }))
    once('k', 5, () => ui.event({ t: 'trick', name: 'Tirabuzón', level: 2 }))
    once('d', 7.5, () => ui.event({ t: 'boost', kind: 'drift3' }))
    once('y', 9.5, () => ui.event({ t: 'youHit', name: 'Rexa', item: 3 }))
    once('h', 13.5, () => ui.event({ t: 'hitBy', name: 'Pulpa', item: 4 }))
    once('l', 14, () => ui.event({ t: 'lap', lap: 1, ms: 41233, best: true }))
    once('f', 28, () => ui.event({ t: 'finalLap' }))
    once('e', 40, () => ui.event({ t: 'finish', place: hud.place }))
  }
}
export function results(mode: 'gp' | 'quick' | 'trial' | 'online', race = 2): void {
  const P = [15, 12, 10, 8, 6, 4, 2, 1], ord = [2, 1, 6, 0, 4, 3, 5, 7], prev = [12, 15, 6, 10, 8, 4, 2, 1]
  let rows: ResultRow[] = ord.map((c, i) => ({ slot: c, num: CHARS[c].num, name: c === 1 ? host.playerName : CHARS[c].name, color: CHARS[c].c1, char: c, ms: 121334 + i * i * 412 + i * 700, bestLapMs: 39800 + ((i * 7) % 5) * 340, points: mode === 'quick' ? 0 : P[i], total: prev[i] * (race - 1) + P[i], isMe: c === 1, isBot: c !== 1, dnf: i === 7 }))
  if (mode === 'trial') rows = [rows[1]]
  ui.setResults({ rows, track: 1, mode, race, races: 5, isRecord: mode !== 'gp', canContinue: true })
}

// ---------- Decorado ----------
const BG: Record<string, [string, string, string, string, string]> = { saturno: ['#2B6FB8', '#BFE6E0', '#6FBF5A', '#57566E', '#F7E8CC'], hielo: ['#BFE9FF', '#FFFFFF', '#EAF8FF', '#C5E3F2', '#8CC3E8'], noche: ['#05050F', '#1C1040', '#0A0A1C', '#15142A', '#FF4FA0'] }
let bgk = q.get('bg') ?? 'saturno', z = 0
const poly = (c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill() }
function draw(dt: number) {
  const W = cv.width = innerWidth, H = cv.height = innerHeight, hz = H * 0.42, [s0, s1, gr, rd, ed] = BG[bgk]
  z += dt * (0.3 + hud.speedNorm) * 6
  const s = g.createLinearGradient(0, 0, 0, hz); s.addColorStop(0, s0); s.addColorStop(1, s1); g.fillStyle = s; g.fillRect(0, 0, W, hz)
  g.fillStyle = bgk === 'noche' ? '#3A2A7A' : '#F2C98A'; g.beginPath(); g.arc(W * 0.7, hz * 0.45, H * 0.16, 0, 7); g.fill(); g.strokeStyle = bgk === 'noche' ? '#FF4FA0' : '#E08A5A'; g.lineWidth = H * 0.018; g.beginPath(); g.ellipse(W * 0.7, hz * 0.45, H * 0.29, H * 0.05, -0.3, 0, 7); g.stroke()
  g.fillStyle = gr; g.fillRect(0, hz, W, H - hz)
  poly(ed, [W / 2 - H * 0.07, hz, W / 2 + H * 0.07, hz, W / 2 + H * 1.12, H, W / 2 - H * 1.12, H]); poly(rd, [W / 2 - H * 0.06, hz, W / 2 + H * 0.06, hz, W / 2 + H, H, W / 2 - H, H])
  for (let i = 0; i < 9; i++) { const a = ((i + (z % 1)) / 9) ** 3, b = ((i + (z % 1) + 0.45) / 9) ** 3; poly(ed, [W / 2 - 1 - a * 9, hz + a * (H - hz), W / 2 + 1 + a * 9, hz + a * (H - hz), W / 2 + 1 + b * 9, hz + b * (H - hz), W / 2 - 1 - b * 9, hz + b * (H - hz)]) }
  const [c1, c2] = paintColors(host.loadout.char, host.loadout.paint), big = ui.current === 'driver', k = H * (big ? 0.17 : 0.085), x = W / 2 - (big ? H * 0.02 : 0), y = big ? H * 0.62 : H * 0.79
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + k * 0.62, k * 1.5, k * 0.3, 0, 0, 7); g.fill()
  g.fillStyle = '#1B1A2E'; g.fillRect(x - k * 1.25, y - k * 0.1, k * 0.5, k * 0.75); g.fillRect(x + k * 0.75, y - k * 0.1, k * 0.5, k * 0.75)
  g.fillStyle = c1; g.fillRect(x - k * 0.95, y - k * 0.35, k * 1.9, k * 0.8); g.fillStyle = c2; g.fillRect(x - k * 0.2, y - k * 0.35, k * 0.4, k * 0.8); g.fillStyle = CHARS[host.loadout.char].c1; g.beginPath(); g.arc(x, y - k * 0.7, k * 0.5, 0, 7); g.fill()
}

const start = (q.get('s') ?? 'boot') as Screen
if (q.has('touch')) ui.touch.active = true, document.getElementById('ui')!.classList.add('is-touch', 'by-ptr')
if (start === 'boot') { let p = 0; const id = setInterval(() => { p += 0.07; ui.setLoading(p, p > 0.6 ? 'Calentando motores' : 'Montando el circuito'); if (p >= 1) { clearInterval(id); ui.show('title') } }, 120); if (q.has('hold')) { clearInterval(id); ui.setLoading(0.62, 'Calentando motores') } }
else if (start === 'race') startRace()
else { if (start === 'lobby') ui.setLobby(lobby(q.has('pub'), +(q.get('n') ?? 5))); if (start === 'results') results((q.get('m') ?? 'gp') as 'gp'); if (start === 'cupResults') results('gp', 4); ui.show(start) }

const K: Record<string, Parameters<typeof ui.nav>[0]> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'ok', Escape: 'back', q: 'tabL', e: 'tabR' }
window.addEventListener('keydown', e => { const a = K[e.key]; if (a) { if (ui.current === 'pause' && a === 'back') host.resume(); else ui.nav(a); if (ui.current === 'pause') running = false } })
document.addEventListener('orbita:pause', () => { running = false })

let last = performance.now()
const cost: number[] = []
const step = (dt: number) => { if (running || ui.current === 'race') sim(dt); if (ui.current === 'race') { const a = performance.now(); ui.hud(hud); cost.push(performance.now() - a); if (cost.length > 4000) cost.shift() } }
const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!q.has('hold')) step(dt); else if (ui.current === 'race') ui.hud(hud); if (!q.has('nobg')) draw(dt); requestAnimationFrame(loop) }
requestAnimationFrame(loop)
Object.assign(window, { ui, mock: { step, sim, hud, host, log, cost, results, lobby, set bg(v: string) { bgk = v }, set t(v: number) { raceT = v }, load: (l: Loadout) => host.previewLoadout(l) } })
