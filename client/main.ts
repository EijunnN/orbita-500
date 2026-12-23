// Órbita 500: arranque, menús, sesiones y bucle principal.
import * as THREE from 'three'
import { Engine, type Tier } from './render/engine'
import { loadO5, type World } from './render/load'
import { loadRig, makeRacer, type Racer } from './render/racer'
import { createUI, paintColors } from './ui/index'
import type { GameHost, GameUI } from './ui/contract'
import { createAudio } from './audio/index'
import { Controls } from './game/input'
import { Race, type Ghost } from './game/race'
import { LocalSession, NetSession, type Session } from './game/session'
import { getTrack } from '../shared/tracks'
import { Track } from '../shared/track'
import { CHARS, type Loadout, type Mode, type ResultRow, type Settings, TRACKS, TRAZADO } from '../shared/types'
import type { SMsg } from '../shared/proto'

const Q = new URLSearchParams(location.search), CAP = Q.has('cap')
const store = { get<T>(k: string, d: T): T { try { const v = localStorage.getItem('orbita.' + k); return v ? { ...(d as any), ...JSON.parse(v) } as T : d } catch { return d } }, set(k: string, v: unknown) { try { localStorage.setItem('orbita.' + k, JSON.stringify(v)) } catch { } } }
const mobile = matchMedia('(pointer: coarse)').matches
const settings: Settings = store.get('settings', { quality: 'auto', master: .8, music: .6, sfx: .9, shake: true, blur: true, autoGas: mobile, tilt: false, showFps: false, mirror: false })
const az = new URLSearchParams(location.search).has('cap') ? 0 : Math.random() * 8 | 0, prof = store.get('profile', { name: '', char: az, kart: az & 3, paint: 0 }), bests = store.get<Record<string, number>>('bests', {}); let ghosts = store.get<Record<string, Ghost & { d: any }>>('ghosts', {})
// los récords y fantasmas van por versión del trazado; los fantasmas de trazados que ya no existen solo ocupan sitio
const KT = 'v' + TRAZADO + 't'; for (const k in ghosts) if (!k.startsWith(KT)) delete ghosts[k]

// ---------- calidad ----------
function detect(): Tier {
  if (/^[0-3]$/.test(Q.get('q') ?? '')) return +Q.get('q')! as Tier
  const m = { low: 0, medium: 1, high: 2, ultra: 3 }[settings.quality as string]; if (m !== undefined) return m as Tier
  const saved = +(localStorage.getItem('orbita.tier') ?? -1); const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'), n = String(g && (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER))).toLowerCase(); g?.getExtension('WEBGL_lose_context')?.loseContext()
  let t: Tier = 1
  if (mobile) t = /apple gpu|adreno.*(7[3-9]\d|8\d\d)|mali-g(7[1-9]|6[12])\d|immortalis|xclipse/.test(n) ? 1 : 0
  else if (/swiftshader|llvmpipe|software|basic render/.test(n)) t = 0
  else if (/rtx|rx (6|7|9)\d\d\d|radeon rx|apple m\d (pro|max|ultra)|geforce gtx 1[06][678]0/.test(n)) t = 2; else if (/apple m|geforce|radeon pro|arc/.test(n)) t = 1; else if (/uhd|hd graphics|iris/.test(n)) t = 0
  return saved >= 0 && saved < t ? saved as Tier : t
}
const cv = document.getElementById('c') as HTMLCanvasElement
let tier = detect(); const e = new Engine(cv, tier, { preserve: CAP }); const audio = createAudio(); audio.setVolumes(settings.master, settings.music, settings.sfx)

// ---------- estado ----------
type Scene = 'none' | 'demo' | 'stage' | 'race'
let scene: Scene = 'none', race: Race | null = null, ses: Session | null = null, demo: Race | null = null, demoSes: LocalSession | null = null, paused = false, busy = 0, mode: Mode = 'quick', solo = { mode: 'quick' as 'gp' | 'quick' | 'trial', track: 0, difficulty: 1 as 0 | 1 | 2 }
let world: { t: number; w: World } | null = null
async function getWorld(t: number, onP?: (p: number) => void): Promise<World> { const w = await loadO5(`/gen/${TRACKS[t].id}.o5`, onP); return w }
void world
const cuts: Float32Array[][] = [], outlines = TRACKS.map((_, t) => { const tr = getTrack(t), n = 160, a = new Float32Array(n * 2), P = tr.P, N = P.length / 3; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]) } const S = Math.max(x1 - x0, z1 - z0) / .92, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (let i = 0; i < n; i++) { const k = Math.floor(i / n * N) * 3; a[i * 2] = .5 + (P[k] - cx) / S; a[i * 2 + 1] = .5 + (P[k + 2] - cz) / S }
  cuts.push(tr.atajos.map(q => { const b = new Float32Array(64); for (let i = 0; i < 32; i++) { const k = Math.round(i / 31 * (q.n - 1)) * 3; b[i * 2] = .5 + (q.P[k] - cx) / S; b[i * 2 + 1] = .5 + (q.P[k + 2] - cz) / S } return b })); return a })

const host: GameHost = {
  settings, setSettings(p) { const q = settings.quality; Object.assign(settings, p); store.set('settings', settings); audio.setVolumes(settings.master, settings.music, settings.sfx); if (settings.quality !== q) { localStorage.removeItem('orbita.tier'); ui.toast('La calidad se aplica al volver a entrar') } gov.show(settings.showFps) },
  loadout: { char: prof.char & 7, kart: prof.kart & 3, paint: prof.paint & 7 }, previewLoadout(l) { host.loadout = { ...l }; Object.assign(prof, l); store.set('profile', prof); preview(l); if (ses instanceof NetSession) ses.send({ c: 'loadout', load: l }) },
  playerName: prof.name, setPlayerName(n) { host.playerName = n; prof.name = n; store.set('profile', prof); ses?.send({ c: 'name', name: n }) },
  startSolo(o) { solo = o; mode = o.mode; startLocal() },
  quickMatch() { online('/ws?m=quick') }, createRoom() { online('/ws?m=new') }, joinRoom(c) { online('/ws?m=join&c=' + encodeURIComponent(c.toUpperCase())) },
  leaveRoom() { endRace(); ses?.close(); ses = null; lobbyMode = false; toMenu(false) },
  setReady(r) { ses?.send({ c: 'ready', r }) }, hostSetTrack(track) { ses?.send({ c: 'track', track }) }, hostStart() { ses?.send({ c: 'start' }) },
  resume() { paused = false; if (ses) ses.paused = false; audio.pause(false); ctl.racing = true; ctl.reset(); ui.show('race') },
  restart() { paused = false; audio.pause(false); if (ses instanceof LocalSession) startLocal() }, quitToMenu() { paused = false; audio.pause(false); endRace(); ses?.close(); ses = null; lobbyMode = false; toMenu(true) },
  continueFromResults() { if (ses instanceof NetSession) { ui.show('lobby'); toMenu(false); return } if (mode === 'gp' && ses) { ses.send({ c: 'next' }); return } startLocal() },
  bestTime: t => bests[KT + t] ?? 0,
  async leaderboard(t) { try { const r = await fetch('/api/top?t=' + t); return r.ok ? await r.json() : [] } catch { return [] } },
  sfx(n) { audio.play(({ move: 'ui_move', ok: 'ui_ok', back: 'ui_back', error: 'ui_error', whoosh: 'ui_whoosh', start: 'ui_start', count: 'count', go: 'go' } as const)[n]) },
  trackOutline: t => outlines[t], trackCuts: t => cuts[t],
}
const uiRoot = document.getElementById('ui')!, ui: GameUI = createUI(uiRoot, host), ctl = new Controls(ui, () => settings)
let unlocked = false; ctl.onGesture = () => { audio.unlock(); if (!unlocked) { unlocked = true; if (scene !== 'race') audio.music('menu') } }
uiRoot.addEventListener('orbita:pause', () => { if (scene !== 'race' || !race) return; if (ses?.local) { paused = true; ses.paused = true; audio.pause(true) } ctl.racing = false })
ctl.onPause = () => { if (ui.current === 'race') ui.nav('back') }
document.addEventListener('visibilitychange', () => { if (document.hidden && ui.current === 'race' && ses?.local && !CAP) ui.nav('back') })

// ---------- vitrina (elige piloto) ----------
let stR: Racer | null = null, stK = '', stT = 0, stagePop = 1
async function preview(l: Loadout) {
  const key = l.char + '.' + l.kart; if (stR && key === stK) { stR.setColors(paintColors(l.char, l.paint)); return } stK = key; loadRig('c' + l.char); const r = await makeRacer(e, l, paintColors(l.char, l.paint)); if (stK !== key) { r.dispose(); return } const old = stR; stR = r; old?.dispose(); r.pose = 'menu'; r.sq(); stagePop = .72; r.root.visible = scene === 'stage'; if (scene === 'stage') audio.voice(l.char, 'happy', { vol: .7 })
}
// ---------- demo de fondo ----------
let camT = 0, camK = 0, camS = 0; const DV = new THREE.Vector3(), DP = new THREE.Vector3(), DL = new THREE.Vector3(), fr = Track.frame()
async function startDemo() {
  const w = await getWorld(0, p => ui.setLoading(.1 + p * .4, 'Montando el circuito')); demoSes = new LocalSession({ track: 0, laps: 99, difficulty: 2, mode: 'demo' }, 'demo', { char: 3, kart: 0, paint: 0 })
  await new Promise<void>((ok, ko) => {
    demoSes!.onSnap = d => demo?.snap(d); demoSes!.onMsg = async m => {
      try { if (m.e === 'load') { const D = demo = new Race({ e, audio: mute, ses: demoSes!, load: m, settings: () => settings, mode: 'quick', event: () => { }, bestLap: 0, rumble: () => { } }); D.camFn = tv; D.demo = true; await D.build(w, p => ui.setLoading(.5 + p * .45, 'Calentando motores')); demoSes!.send({ c: 'loaded' }); ok() } else demo?.msg(m) } catch (x) { ko(x) }
    }
  })
}
const mute = new Proxy({}, { get: (_, k) => k === 'engine' ? () => ({ set() { }, stop() { } }) : () => { } }) as any
/** realización de televisión para el fondo de los menús */
function tv(dt: number): boolean {
  const D = demo!; if (scene === 'stage') return stageCam(dt); if (D.phase === 'count') { D.introCam(.55 + .4 * ((D.t + 6.4) / 6.4)); return true }
  camT -= dt; if (camT <= 0) { camT = 6 + Math.random() * 4; camK = (camK + 1) % 4; camS = D.tr.wrap(D.me.s + (camK === 1 ? 55 : 80)); e.cut() }
  const k = D.me, R = D.meR.root.position; if (camK === 0) { DP.set(R.x + k.dx * 6.5 + k.ux * 1.2, R.y + k.dy * 6.5 + k.uy * 1.2, R.z + k.dz * 6.5 + k.uz * 1.2); DL.copy(R).addScaledVector(DV.set(k.ux, k.uy, k.uz), .9); e.cam.fov = 46; e.cam.up.set(k.ux, k.uy, k.uz) }
  else if (camK === 1 || camK === 3) { const f = D.tr.at(camS, fr), L = (f.w / 2 - 1.2) * (camK === 1 ? 1 : -1), h = camK === 1 ? 1.1 : 6; DP.set(f.px + f.rx * L + f.ux * h, f.py + f.ry * L + f.uy * h, f.pz + f.rz * L + f.uz * h); DL.lerp(R, 1 - Math.exp(-dt * 14)); if (DL.distanceTo(R) > 40) DL.copy(R); e.cam.fov = Math.max(16, Math.min(58, 620 / Math.max(8, DP.distanceTo(R)))); e.cam.up.set(0, 1, 0); if (D.tr.delta(camS, k.s) > 28) camT = 0 }
  else { const a = camT * .22; DP.set(R.x + Math.cos(a) * 9, R.y + 4.2, R.z + Math.sin(a) * 9); DL.copy(R); e.cam.fov = 52; e.cam.up.set(0, 1, 0) }
  e.cam.position.copy(DP); e.cam.lookAt(DL); e.radial = 0; return true
}
function stageCam(dt: number) {
  const D = demo!, f = D.tr.at(26, fr); stT += dt; if (stR) { const r = stR; r.root.visible = true; stagePop += (1 - stagePop) * Math.min(1, dt * 9); DV.set(-f.rx, 0, -f.rz); const a = stT * .35 + .5; const M = new THREE.Matrix4().makeBasis(DV.normalize(), new THREE.Vector3(f.ux, f.uy, f.uz), new THREE.Vector3(f.fx, f.fy, f.fz)); r.root.quaternion.setFromRotationMatrix(M); r.root.rotateY(Math.PI + Math.sin(a * .8) * .55 - .25); r.root.position.set(f.px, f.py, f.pz); r.root.scale.setScalar(stagePop); r.update(dt) }
  const as = e.cam.aspect, d = as < 1 ? 6.6 : 5.1; e.cam.fov = as < 1 ? 52 : 38; const h = 1.35; e.cam.position.set(f.px - f.fx * d + f.ux * h - f.rx * .7, f.py - f.fy * d + f.uy * h, f.pz - f.fz * d + f.uz * h - f.rz * .7); const lx = ui.current === 'lobby' && as > 1 ? .42 : 0; const ly = as < 1 ? .35 : .72; e.cam.up.set(0, 1, 0); e.cam.position.x += f.rx * lx; e.cam.position.z += f.rz * lx; e.cam.lookAt(f.px + f.rx * lx, f.py + ly, f.pz + f.rz * lx); e.shadowFocus.set(f.px, f.py, f.pz); e.radial = 0; return true
}
function setScene(s: Scene) { if (s === scene) return; scene = s; const show = s === 'demo' || s === 'stage'; if (demo) { demo.w.group.visible = show; demo.fx.show(s === 'demo'); for (const r of [demo.meR, ...demo.rem.map(q => q.r)]) r.root.visible = s === 'demo' } if (stR) stR.root.visible = s === 'stage'; e.cut() }
async function toMenu(show: boolean) { ctl.racing = false; if (show) ui.show('mode'); audio.finalLap(false); audio.music('menu'); if (!demo) { busy++; await startDemo().catch(x => console.error(x)); busy-- } if (scene === 'race' || scene === 'none') { scene = 'none'; setScene('demo') } }
function dropDemo() { if (demo) { demo.dispose(); demoSes?.close(); demo = null; demoSes = null } }

// ---------- carrera ----------
let lobbyMode = false, lobbyTrack = 0, raceId = 0
function endRace() { raceId++; race?.dispose(); race = null }
function attach(s: Session) {
  ses = s; s.onSnap = d => race?.snap(d)
  s.onClose = why => { ui.toast(why, 'error'); endRace(); ses = null; lobbyMode = false; toMenu(true) }
  s.onMsg = m => {
    if (m.e === 'load') { beginRace(m); return }
    if (m.e === 'lobby') { lobbyTrack = m.track; if (!lobbyMode) { lobbyMode = true } if (m.phase === 'lobby' && scene === 'race') { endRace(); ui.show('lobby'); toMenu(false) } ui.setLobby({ code: m.code, isPublic: m.isPublic, track: m.track, maxPlayers: 8, bots: true, startsInMs: m.startsInMs, phase: m.phase, players: m.players.map(p => ({ slot: p.slot, name: p.name, loadout: p.load, ready: p.ready, isMe: p.slot === s.slot, isHost: p.host, ping: p.ping })) }); return }
    if (m.e === 'err') { ui.toast(m.msg, 'error'); return }
    if (m.e === 'results') { results(m); return }
    race?.msg(m)
  }
}
function startLocal() { endRace(); ses?.close(); const o = solo; attach(new LocalSession({ track: o.track, laps: TRACKS[o.track].laps, difficulty: o.difficulty, mode: o.mode, races: o.mode === 'gp' ? TRACKS.length : 1, bots: o.mode !== 'trial', seed: (Math.random() * 1e9) | 0 }, host.playerName || 'Tú', host.loadout)) }
function online(path: string) { ses?.close(); mode = 'online'; const s = new NetSession(path + '&n=' + encodeURIComponent(host.playerName || 'Piloto') + '&l=' + [host.loadout.char, host.loadout.kart, host.loadout.paint].join('.')); lobbyMode = false; attach(s) }
async function beginRace(m: Extract<SMsg, { e: 'load' }>) {
  endRace(); const id = raceId; ctl.racing = false; scene = 'none'; dropDemo(); if (stR) { stR.dispose(); stR = null; stK = '' }
  ui.show('boot'); ui.setLoading(0, TRACKS[m.track].name); audio.music(null, { fade: .4 }); busy++
  try {
    const w = await getWorld(m.track, p => ui.setLoading(p * .55, TRACKS[m.track].name)); if (id !== raceId) return
    const g = mode === 'trial' ? ghosts[KT + m.track] : null
    const R = new Race({ e, audio, ses: ses!, load: m, settings: () => settings, mode, event: x => ui.event(x), bestLap: 0, rumble: (a, ms) => ctl.rumble(a, ms), ghost: g ? { ...g, d: Float32Array.from(g.d) } : null }); await R.build(w, p => ui.setLoading(.55 + p * .45, 'Calentando motores')); if (id !== raceId) { R.dispose(); return }
    race = R; scene = 'race'; ctl.reset(); ui.show('race'); await new Promise(r => setTimeout(r, CAP ? 0 : 420)); ctl.racing = true; ses?.send({ c: 'loaded' }); audio.music(TRACKS[m.track].id as any, { fade: .8 })
  } catch (x) { console.error(x); ui.toast('No se pudo cargar la pista', 'error'); toMenu(true) } finally { busy-- }
}
function results(m: Extract<SMsg, { e: 'results' }>) {
  const R = race; if (!R) return; ctl.racing = false; const T = R.o.load.track, me = m.rows.find(r => r.slot === R.mySlot); let rec = false
  if (me && !me.dnf && R.finPlace) { const k = KT + T; if (!bests[k] || me.ms < bests[k]) { rec = true; bests[k] = me.ms; store.set('bests', bests); if (mode === 'trial') { ghosts[KT + T] = { load: R.me.load, ms: me.ms, d: R.rec.map(v => Math.round(v * 100) / 100) as any }; store.set('ghosts', ghosts) } } if (mode === 'trial') fetch('/api/time', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: T, v: TRAZADO, n: host.playerName || 'Piloto', ms: Math.round(me.ms), c: R.me.load.char }) }).catch(() => { }) }
  const rows: ResultRow[] = m.rows.map(r => { const g = R.o.load.grid.find(q => q.slot === r.slot)!; return { slot: r.slot, num: CHARS[r.char].num, name: r.name, color: paintColors(r.char, g.load.paint)[0], char: r.char, ms: r.ms, bestLapMs: r.bestLapMs, points: r.points, total: r.total, isMe: r.slot === R.mySlot, isBot: r.bot, dnf: r.dnf } })
  ui.setResults({ rows, track: T, mode, race: m.race + 1, races: m.races, isRecord: rec, canContinue: mode === 'gp' ? m.race + 1 < m.races : true }); ui.show('results'); audio.music('results', { fade: .6 })
}

// ---------- regulador de 60 fps ----------
const gov = { acc: 0, n: 0, slow: 0, good: 0, cap: 1, hold: 0, fps: 60, el: null as HTMLElement | null, warm: 0,
  show(on: boolean) { if (on && !this.el) { this.el = document.createElement('div'); this.el.style.cssText = 'position:fixed;left:8px;bottom:6px;z-index:99;font:700 13px monospace;color:#F7E8CC;text-shadow:0 1px 2px #000;pointer-events:none'; document.body.append(this.el) } if (this.el) this.el.hidden = !on },
  tick(ms: number) {
    if (busy || ms > 400) { this.warm = 0; return } if (++this.warm < 40) return
    this.acc += ms; this.n++; if (ms > 19) this.slow++; if (this.acc < 500) return; const av = this.acc / this.n, sl = this.slow / this.n; this.fps = 1000 / av; this.acc = 0; this.n = 0; this.slow = 0; if (this.el && !this.el.hidden) this.el.textContent = `${this.fps.toFixed(0)} fps · ${e.w}×${e.h} · ${e.r.info.render.calls} dc · ${(e.r.info.render.triangles / 1000).toFixed(0)}k`
    if (CAP) return; this.hold -= .5
    if (av > 17.6 || sl > .14) { this.good = 0; if (e.scale > .56) { this.cap = Math.max(.5, e.scale - .05); e.setScale(e.scale - (av > 24 ? .2 : .1)); this.hold = 20; this.warm = 20 } else if (e.degrade()) { localStorage.setItem('orbita.tier', String(Math.max(0, tier - 1))); this.warm = 0 } }
    else if (++this.good > 7 && e.scale < 1 && (e.scale < this.cap || this.hold <= 0)) { e.setScale(e.scale + .05); this.good = 0; this.warm = 20 }
  } }
gov.show(settings.showFps)

// ---------- bucle ----------
function size() { e.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, CAP ? +(Q.get('dpr') ?? 1) : 2)) } size(); addEventListener('resize', size)
let last = 0
// en captura las animaciones CSS siguen el reloj virtual, no el real
const virt = new WeakMap<Animation, number>(); let vt = 0
function virtual(dt: number) { vt += dt * 1000; for (const a of document.getAnimations()) { let t0 = virt.get(a); if (t0 === undefined) { virt.set(a, t0 = vt); a.pause() } if (t0 < 0) continue; if (vt - t0 >= Number(a.effect?.getComputedTiming().endTime ?? 0)) { virt.set(a, -1); a.finish() } else a.currentTime = vt - t0 } }
function frame(dt: number) {
  if (CAP) virtual(dt)
  const inp = ctl.poll(dt), s = ui.current
  if (ses && !paused) ses.tick(dt)
  if (scene === 'demo' || scene === 'stage') { const want = s === 'driver' || s === 'lobby' && innerWidth > innerHeight ? 'stage' : 'demo'; if (want !== scene) { setScene(want); if (want === 'stage') preview(host.loadout) } if (demo) { if (scene === 'demo') demoSes!.tick(dt); if (scene === 'demo') demo.frame(dt, inp); else { stageCam(dt); demo.w.update(dt, e.cam.position) } e.render(dt) } }
  else if (scene === 'race' && race) { if (!paused) { if (settings.mirror) inp.steer = -inp.steer; race.frame(dt, inp); race.hud.fps = gov.fps; ui.hud(race.hud) } e.render(paused ? 0 : dt) }
}
function loop(t: number) { requestAnimationFrame(loop); const ms = t - last; last = t; if (ms <= 0) return; gov.tick(ms); frame(Math.min(ms, 60) / 1000) }
/** acceso para pruebas y captura */
;(window as any).orbita = { e, host, ui, ctl, frame, audio, get race() { return race }, get demo() { return demo }, get ses() { return ses }, get scene() { return scene }, gov, setScene, THREE }

async function boot() {
  ui.setLoading(.03, 'Despegando'); audio.load().catch(() => { })
  busy++; try { await startDemo() } finally { busy-- } ui.setLoading(1); setScene('demo'); if (!CAP) { last = performance.now(); requestAnimationFrame(loop) }
  ui.show('title'); const code = Q.get('sala'); if (code) ui.show('online')
}
boot().catch(x => { console.error(x); ui.toast('Tu navegador no ha podido arrancar el juego: hace falta WebGL 2', 'error') })
