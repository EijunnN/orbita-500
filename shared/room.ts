// Sala de carrera: autoridad de bots, objetos, impactos, vueltas y clasificación. Sin DOM ni red: sirve al servidor y al modo en solitario.
import { ITEM, type Input, type Loadout, CHARS, TRACKS } from './types'
import { Track, type Frame, EDGE_OPEN } from './track'
import { getTrack } from './tracks'
import { type Golpe, golpe, Ruina } from './ruina'
import { type Kart, DT, addBoost, BK, collide, EV, golpeDe, gridSlot, hitKart, makeKart, placeKart, stepKart, statsOf } from './kart'
import { type Brain, drive, newBrain } from './bot'
import { type CMsg, type Ent, FL, KART_BYTES, ENT_BYTES, MSG_SNAP, MSG_STATE, type NetKart, newNet, readKart, type ResRow, type SMsg, SNAP_HEAD, writeEnt, writeKart } from './proto'

export interface Conn { send(d: string | Uint8Array): void }
export const MAX_KARTS = 8
const POINTS = [15, 12, 10, 8, 6, 4, 2, 1]

interface Slot {
  used: boolean; conn: Conn | null; name: string; load: Loadout; ready: boolean; loaded: boolean; ping: number; joined: number
  kart: Kart; brain: Brain | null; inp: Input
  item: number; count: number; roll: number; useCd: number
  flags: number; lap: number; lapStart: number; best: number; fin: number; finPlace: number; place: number
  prevS: number; prog: number; shield: number; comet: number; inv: number; total: number; lastSeen: number; lastT: number; golpeT: number; estela: number
}
export interface RoomOpts { code: string; isPublic?: boolean; track?: number; laps?: number; mode?: string; difficulty?: number; bots?: boolean; races?: number; solo?: boolean; snapEvery?: number; seed?: number }

const newSlot = (): Slot => ({ used: false, conn: null, name: '', load: { char: 0, kart: 0, paint: 0 }, ready: false, loaded: false, ping: 0, joined: 0, kart: makeKart(0, { char: 0, kart: 0, paint: 0 }), brain: null, inp: { steer: 0, gas: 0, brake: 0, drift: false, item: false, itemBack: false, lookBack: false, flipX: 0, flipY: 0 }, item: 0, count: 0, roll: 0, useCd: 0, flags: 0, lap: 0, lapStart: 0, best: 0, fin: 0, finPlace: 0, place: 1, prevS: 0, prog: 0, shield: 0, comet: 0, inv: 0, total: 0, lastSeen: 0, lastT: 0, golpeT: 0, estela: 0 })

interface SEnt extends Ent { vs: number; vl: number; t: number; target: number; bounces: number; arm: number }
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v

export class Room {
  slots: Slot[] = Array.from({ length: MAX_KARTS }, newSlot)
  phase: 'lobby' | 'load' | 'count' | 'race' | 'results' = 'lobby'
  track = 0; laps = 3; mode: string; diff: number; bots: boolean; races: number; race = 0; solo: boolean; isPublic: boolean; code: string
  tr!: Track
  /** lo que está roto ahora mismo */
  ru = new Ruina()
  t = 0                       // reloj de carrera en s (negativo en la cuenta atrás)
  clock = 0
  private phaseT = 0; private snapN = 0; private snapEvery: number
  lobbyT = -1
  boxCd: Float32Array = new Float32Array(0)
  ents: SEnt[] = []; private entId = 1
  private pulses: { by: number; t: number; place: number }[] = []
  private buf = new Uint8Array(SNAP_HEAD + MAX_KARTS * KART_BYTES + 1 + 40 * ENT_BYTES); private dv = new DataView(this.buf.buffer)
  private net: NetKart = newNet(); private f: Frame = Track.frame(); private g: Frame = Track.frame()
  private firstFin = -1; private rnd: number
  private order: Slot[] = []
  private karts: Kart[] = []
  onEmpty?: () => void

  constructor(o: RoomOpts) {
    this.code = o.code; this.isPublic = !!o.isPublic; this.track = o.track ?? 0; this.laps = o.laps ?? 3; this.mode = o.mode ?? 'online'; this.diff = o.difficulty ?? 1
    this.bots = o.bots ?? true; this.races = o.races ?? 1; this.solo = !!o.solo; this.snapEvery = o.snapEvery ?? 2; this.rnd = (o.seed ?? 12345) >>> 0
  }
  private rand() { this.rnd = (this.rnd * 1664525 + 1013904223) >>> 0; return this.rnd / 4294967296 }
  get humans() { let n = 0; for (const s of this.slots) if (s.used && s.conn) n++; return n }

  // ---------- red ----------
  send(s: Slot, m: SMsg) { s.conn?.send(JSON.stringify(m)) }
  cast(m: SMsg) { const j = JSON.stringify(m); for (const s of this.slots) s.conn?.send(j) }

  join(conn: Conn, name: string, load: Loadout): number {
    if (this.phase !== 'lobby') return -1
    const i = this.slots.findIndex(s => !s.used); if (i < 0) return -1
    const s = this.slots[i] = newSlot(); s.used = true; s.conn = conn; s.name = cleanName(name); s.load = cleanLoad(load); s.joined = ++this.entId; s.lastSeen = this.clock
    this.send(s, { e: 'welcome', slot: i, code: this.code })
    if (this.isPublic && this.lobbyT < 0) this.lobbyT = 20
    if (this.isPublic && this.humans === MAX_KARTS) this.lobbyT = Math.min(this.lobbyT, 5)
    this.lobby(); return i
  }
  leave(i: number) {
    const s = this.slots[i]; if (!s?.used) return
    s.conn = null
    if (this.phase === 'lobby' || this.phase === 'results') s.used = false
    else { s.brain = newBrain(0.6, i + 3); this.syncTaken(s) }
    if (this.humans === 0) { this.onEmpty?.(); return }
    this.lobby()
  }
  private syncTaken(s: Slot) { s.kart.locked = s.fin > 0 ? false : this.phase !== 'race' }
  hostSlot() { let h = -1, j = 1e9; this.slots.forEach((s, i) => { if (s.used && s.conn && s.joined < j) { j = s.joined; h = i } }); return h }
  lobby() {
    const h = this.hostSlot()
    this.cast({ e: 'lobby', code: this.code, isPublic: this.isPublic, track: this.track, startsInMs: this.lobbyT >= 0 ? this.lobbyT * 1000 | 0 : -1, phase: this.phase === 'lobby' ? 'lobby' : this.phase === 'results' ? 'results' : 'race', players: this.slots.flatMap((s, i) => s.used && s.conn ? [{ slot: i, name: s.name, load: s.load, ready: s.ready, host: i === h, ping: s.ping | 0, bot: false }] : []) })
  }
  message(i: number, m: CMsg) {
    const s = this.slots[i]; if (!s?.used) return; s.lastSeen = this.clock
    switch (m.c) {
      case 'loadout': if (this.phase === 'lobby') { s.load = cleanLoad(m.load); this.lobby() } break
      case 'name': s.name = cleanName(m.name); if (this.phase === 'lobby') this.lobby(); break
      case 'ready': s.ready = !!m.r; this.lobby(); this.checkReady(); break
      case 'track': if (i === this.hostSlot() && this.phase === 'lobby' && m.track >= 0 && m.track < TRACKS.length) { this.track = m.track | 0; this.lobby() } break
      case 'start': if (i === this.hostSlot() && this.phase === 'lobby') this.begin(); break
      case 'loaded': s.loaded = true; break
      case 'golpe': { // el jugador ha chocado o ha caído fuerte: solo vale junto a su kart y con fuerza de kart
        const k = s.kart, n = [m.x, m.y, m.z, m.r, m.p, m.m]; if (this.phase !== 'race' || s.brain || !n.every(v => typeof v === 'number' && isFinite(v)) || this.clock < s.golpeT || (m.x - k.x) ** 2 + (m.y - k.y) ** 2 + (m.z - k.z) ** 2 > 200) break
        s.golpeT = this.clock + 0.12; this.golpea(golpe(m.x, m.y, m.z, clamp(m.r, 1, 3.4), clamp(m.p, 0, 2.5), this.t, { m: clamp(m.m, 0, 9), k: m.k === 3 ? 3 : 2 })); break
      }
      case 'atajo': if (!s.brain && this.clock >= s.golpeT - 0.1 && Number.isInteger(m.n)) { s.golpeT = this.clock + 0.2; this.abre(m.n, s.kart) } break
      case 'use': this.use(s, i, !!m.back); break
      case 'next': if (this.phase === 'results' && (this.solo || i === this.hostSlot())) this.next(); break
      case 'ping': this.send(s, { e: 'pong', t: m.t, now: this.t * 1000 }); break
    }
  }
  private checkReady() { if (this.phase !== 'lobby') return; const h = this.slots.filter(s => s.used && s.conn); if (h.length > 1 && h.every(s => s.ready)) this.lobbyT = this.lobbyT < 0 ? 3 : Math.min(this.lobbyT, 3) }
  /** estado binario del kart de un jugador */
  state(i: number, d: DataView) {
    const s = this.slots[i]; if (!s?.used || s.brain || d.byteLength < 5 + KART_BYTES || d.getUint8(0) !== MSG_STATE) return
    s.lastSeen = this.clock
    if (this.phase !== 'race' && this.phase !== 'count') return
    const n = this.net, k = s.kart; readKart(d, 5, n); const ct = d.getInt32(1) / 1000
    if (!isFinite(n.x + n.y + n.z + n.s)) return
    // validación: el avance no puede superar lo físicamente posible
    const el = Math.max(0.016, this.clock - s.lastT), dp = this.tr.delta(k.s, n.s); s.lastT = this.clock
    const max = Math.min(this.tr.length * 0.2, 95 * (el + 0.35) + 6)
    if (Math.abs(dp) > max) return
    if (this.phase === 'race') s.prog += dp
    k.x = n.x; k.y = n.y; k.z = n.z; k.vx = n.vx; k.vy = n.vy; k.vz = n.vz; k.dx = n.dx; k.dy = n.dy; k.dz = n.dz; k.ux = n.ux; k.uy = n.uy; k.uz = n.uz
    s.prevS = k.s; k.s = this.tr.wrap(n.s); k.driftYaw = n.driftYaw; k.steer = n.steer; k.trickId = n.trickId; k.boostKind = n.boostKind; k.spinT = n.spinT; k.spinKind = n.spinKind; k.draft = n.draft; k.qx = n.qx; k.qy = n.qy; k.qz = n.qz; k.qw = n.qw
    k.rama = n.rama < this.tr.atajos.length ? n.rama : -1; const T = this.tr.via(k.rama); if (k.rama >= 0) k.rs = T.project(k.x, k.y, k.z, this.tr.atajos[k.rama].inversa(k.s))
    T.at(k.rama < 0 ? k.s : k.rs, this.f); const f = this.f; k.lat = (k.x - f.px) * f.rx + (k.y - f.py) * f.ry + (k.z - f.pz) * f.rz; k.h = (k.x - f.px) * f.ux + (k.y - f.py) * f.uy + (k.z - f.pz) * f.uz
    k.speed = k.vx * k.dx + k.vy * k.dy + k.vz * k.dz
    s.flags = n.flags; k.invT = n.flags & FL.INV ? 0.1 : 0
    if (this.phase === 'race') this.progress(s, i, clamp(ct, this.t - 0.4, this.t))
  }

  // ---------- fases ----------
  begin() {
    if (this.phase !== 'lobby' && this.phase !== 'results') return
    this.phase = 'load'; this.phaseT = 0; this.tr = getTrack(this.track); this.ents.length = 0; this.pulses.length = 0; this.firstFin = -1; this.t = -99; this.ru.reset(); this.crem.length = 0
    this.boxCd = new Float32Array(this.tr.boxes.length)
    // rellena con bots
    if (this.bots) {
      const usedC = new Set(this.slots.filter(s => s.used).map(s => s.load.char)); const free = CHARS.map((_, i) => i).filter(i => !usedC.has(i))
      const sk = [0.45, 0.72, 0.96][this.diff]
      this.slots.forEach((s, i) => {
        if (s.used) return
        const c = free.length ? free.splice(Math.floor(this.rand() * free.length), 1)[0] : Math.floor(this.rand() * 8)
        const b = this.slots[i] = newSlot(); b.used = true; b.name = CHARS[c].name; b.load = { char: c, kart: Math.floor(this.rand() * 4), paint: 0 }; b.brain = newBrain(clamp(sk + (this.rand() - 0.5) * 0.24, 0.2, 1), i + 1 + Math.floor(this.rand() * 50))
      })
    }
    // parrilla: en solitario el jugador sale en 5.º; si no, orden aleatorio
    const act = this.slots.map((s, i) => ({ s, i })).filter(q => q.s.used); const grid = act.map(q => q.i)
    if (this.mode === 'gp' && this.race > 0) grid.sort((a, b) => this.slots[a].total - this.slots[b].total)
    else for (let q = grid.length - 1; q > 0; q--) { const r = Math.floor(this.rand() * (q + 1));[grid[q], grid[r]] = [grid[r], grid[q]] }
    if (this.solo && this.race === 0 && grid.length > 4) { const h = grid.findIndex(i => this.slots[i].conn); const p = 5;[grid[h], grid[p]] = [grid[p], grid[h]] }
    this.karts = []
    grid.forEach((i, pos) => {
      const s = this.slots[i], k = s.kart = makeKart(i, s.load), g = gridSlot(this.tr, pos)
      placeKart(k, this.tr, g.s, g.lat); k.prog = g.s - this.tr.length; s.prog = k.prog; s.prevS = k.s; s.item = s.count = s.roll = 0; s.lap = 0; s.lapStart = 0; s.best = 0; s.fin = 0; s.finPlace = 0; s.place = pos + 1; s.shield = s.comet = s.inv = 0; s.flags = FL.GROUND; s.loaded = !s.conn; s.ready = false; s.lastT = this.clock; k.nuts = s.brain ? 5 : 0
      this.karts.push(k)
    })
    this.cast({ e: 'load', track: this.track, laps: this.laps, mode: this.mode, race: this.race, races: this.races, grid: grid.map((i, pos) => ({ slot: i, name: this.slots[i].name, load: this.slots[i].load, bot: !!this.slots[i].brain, pos })) })
  }
  private next() {
    this.race++
    if (this.mode === 'gp' && this.race < this.races) { this.track = (this.track + 1) % TRACKS.length; this.begin(); return }
    if (this.solo) return
    this.race = 0; this.phase = 'lobby'; for (const s of this.slots) { if (!s.conn) s.used = false; s.ready = false; s.brain = null }
    this.lobbyT = this.isPublic ? 20 : -1; this.lobby()
  }

  tick(dt = DT) {
    this.clock += dt
    if (this.phase === 'lobby') {
      if (this.lobbyT >= 0) { const a = Math.ceil(this.lobbyT); this.lobbyT -= dt; if (Math.ceil(this.lobbyT) !== a) this.lobby(); if (this.lobbyT <= 0) { this.lobbyT = -1; this.begin() } }
      return
    }
    if (this.phase === 'load') {
      this.phaseT += dt
      if (this.slots.every(s => !s.used || s.loaded) || this.phaseT > 25) { this.phase = 'count'; this.t = -(this.solo ? 6.4 : 6.4); this.cast({ e: 'start', inMs: -this.t * 1000 }) }
      return
    }
    if (this.phase === 'results') { this.phaseT += dt; if (!this.solo && this.phaseT > 15) this.next(); return }
    // cuenta atrás / carrera
    this.t += dt; this.ru.t = this.t
    while (this.crem.length && this.crem[0].t <= this.t) { const { g } = this.crem.shift()!; g.t = Math.round(this.t * 1000) / 1000; this.golpea(g) }
    if (this.phase === 'count' && this.t >= 0) { this.phase = 'race'; for (const s of this.slots) if (s.used) { s.kart.locked = false; if (s.brain && this.rand() < s.brain.skill * 0.9) addBoost(s.kart, 0.7 + this.rand() * 0.5, 0.9, BK.START, noop) } }
    this.stepBots(dt); this.stepItems(dt); this.rank()
    if (this.phase === 'race') this.checkEnd()
    if (++this.snapN % this.snapEvery === 0) this.snapshot()
  }

  /** rompe o agrieta una zona y lo cuenta a todos */
  golpea(g: Golpe) { this.ru.golpear(g); this.cast({ e: 'golpe', g }) }
  /** sucesos físicos de los bots que dejan huella en la pista */
  private crem: { t: number; g: Golpe }[] = []
  /** revienta el muro de una junta como una cremallera, desde donde está el kart hacia delante. n = atajo·2 + (0 entrada, 1 salida) */
  private abre(n: number, k: Kart) {
    const tr = this.tr, a = tr.atajos[n >> 1], j = n & 1; if (!a || this.phase !== 'race') return; const J = a.a.junta ?? 78, sd = a.lado(j), b = j ? a.s1 - J * 0.88 : a.s0 + J * 0.28, e = j ? a.s1 - J * 0.28 : a.s0 + J * 0.88, d0 = tr.delta(b, k.s); if (d0 < -30 || d0 > e - b + 30) return
    for (let d = Math.max(0, d0 - 5), q = 0; d <= e - b; d += 2.6, q++) { const i = tr.idx(b + d), p = tr.point(b + d, sd * ((sd < 0 ? tr.limL(i) : tr.limR(i)) + 1.1), 2.5); if (this.ru.hueco(p.x, p.y, p.z)) continue; this.crem.push({ t: this.t + q * 0.022, g: golpe(p.x, p.y, p.z, 2.6, 3, 0, { k: 3, d: 20 }) }) }
  }
  private onBot = (ev: number, k: Kart, a: number) => { if (ev === EV.ATAJO) { this.abre(a, k); return } const g = this.phase === 'race' ? golpeDe(ev, k, a, this.t) : null; if (g) { const s = this.slots[k.slot]; if (this.clock >= s.golpeT) { s.golpeT = this.clock + 0.25; if (g.k === 3) g.p = Math.min(g.p, 0.6); this.golpea(g) } } }
  private stepBots(dt: number) {
    let lead = -1e9; for (const s of this.slots) if (s.used && !s.brain) lead = Math.max(lead, s.prog)
    for (let i = 0; i < MAX_KARTS; i++) {
      const s = this.slots[i]; if (!s.used) continue
      if (!s.brain) { if (s.inv > 0) s.inv -= dt; if (s.shield > 0) s.shield -= dt; if (s.comet > 0) s.comet -= dt; continue }
      const k = s.kart, b = s.brain
      // goma elástica suave respecto al mejor humano
      const base = statsOf(s.load).vmax * [0.83, 0.86, 0.885][this.diff] * (0.975 + b.skill * 0.03)
      const gap = lead > -1e8 ? clamp((lead - s.prog) / 160, -1, 1) : 0
      k.vmax = base * (1 + (gap > 0 ? gap * 0.07 : gap * [0.12, 0.085, 0.05][this.diff]))
      drive(k, b, this.tr, s.inp, this.karts, this.t, dt, this.ru)
      if (k.cometT > 0) { s.inp.steer = clamp(s.inp.steer, -1, 1); s.inp.drift = false }
      updateDraft(k, this.karts, this.tr, dt, noop)
      stepKart(k, s.inp, this.tr, this.onBot, dt, this.ru)
      for (const o of this.karts) if (o !== k) collide(k, o.x, o.y, o.z, o.vx, o.vy, o.vz, o.mass, noop)
      this.pull(k)
      hazards(k, this.tr, this.t, noop)
      s.flags = k.invT > 0 ? FL.INV : 0; s.shield = k.shield; s.comet = k.cometT
      s.prog = k.prog; if (this.phase === 'race') this.progress(s, i, this.t)
      // objetos
      if (s.item && s.roll <= 0 && s.fin === 0) { b.itemT -= dt; if (b.itemT <= 0) { b.itemT = 0.8 + this.rand() * 1.5; if (this.botWants(s, i)) this.use(s, i, s.item === ITEM.PLASMA || (s.item === ITEM.DISCO && s.place === 1)) } }
    }
  }
  private botWants(s: Slot, i: number): boolean {
    const k = s.kart; let ahead = 1e9, behind = 1e9
    for (const o of this.slots) if (o !== s && o.used) { const d = o.prog - s.prog; if (d > 0) ahead = Math.min(ahead, d); else behind = Math.min(behind, -d) }
    switch (s.item) {
      case ITEM.NITRO: case ITEM.NITRO3: return Math.abs(this.tr.K[this.tr.idx(k.s + 12)]) < 0.009 && k.ground
      case ITEM.DISCO: return s.place === 1 ? behind < 25 : ahead < 45
      case ITEM.COMETA: return s.place > 1 && ahead < 220
      case ITEM.PLASMA: return behind < 30
      case ITEM.BURBUJA: return this.ents.some(e => e.type === ITEM.COMETA && e.target === i) || this.rand() < 0.15
      case ITEM.SINGULARIDAD: return ahead > 12 && ahead < 90
      default: return true
    }
  }

  private progress(s: Slot, i: number, t: number) {
    if (s.fin) return
    const L = this.tr.length, lap = Math.floor(s.prog / L)
    if (s.prog >= 0 && lap > s.lap) {
      const over = (s.prog - lap * L) / Math.max(12, s.kart.speed), at = t - Math.min(0.05, over)   // interpola el cruce
      const ms = (at - s.lapStart) * 1000; s.lapStart = at; s.lap = lap; if (!s.best || ms < s.best) s.best = ms
      this.cast({ e: 'lap', slot: i, lap, ms })
      if (lap >= this.laps) {
        s.fin = at * 1000; let p = 1; for (const o of this.slots) if (o !== s && o.used && o.fin && o.fin <= s.fin) p++
        for (const o of this.slots) if (o !== s && o.fin && o.fin > s.fin && o.finPlace >= p) o.finPlace++
        s.finPlace = p; s.item = 0; this.cast({ e: 'fin', slot: i, place: p, ms: s.fin }); if (s.conn && this.firstFin < 0) this.firstFin = this.t
      }
    }
  }
  private rank() {
    const o = this.order; o.length = 0; for (const s of this.slots) if (s.used) o.push(s)
    // parte del orden anterior y pide medio metro de ventaja: dos karts empatados no bailan en la tabla
    o.sort((a, b) => a.place - b.place); for (let i = 1; i < o.length; i++) { const v = o[i]; let j = i - 1; while (j >= 0 && before(v, o[j]) && (v.fin || v.prog > o[j].prog + .5)) { o[j + 1] = o[j]; j-- } o[j + 1] = v }
    for (let i = 0; i < o.length; i++) o[i].place = i + 1
  }
  private checkEnd() {
    let hu = 0, hf = 0; for (const s of this.slots) if (s.used && s.conn) { hu++; if (s.fin) hf++ }
    if (hu === 0) return
    const wait = this.solo ? 4.2 : hu === hf ? 5 : 30
    if (this.firstFin >= 0 && (hf === hu || !this.solo) && this.t - this.firstFin > wait) this.finish()
    else if (hf === hu && hu > 0 && this.firstFin >= 0) this.firstFin = Math.min(this.firstFin, this.t)
    if (this.t > 600) this.finish()
  }
  private finish() {
    this.phase = 'results'; this.phaseT = 0; const L = this.tr.length
    const rows: ResRow[] = this.order.map(s => {
      const i = this.slots.indexOf(s); let ms = s.fin, dnf = false
      if (!ms) { if (s.brain) { const rem = this.laps * L - s.prog; ms = (this.t + rem / 40) * 1000 } else dnf = true }
      return { slot: i, name: s.name, char: s.load.char, ms, bestLapMs: s.best, points: 0, total: 0, bot: !!s.brain, dnf }
    }).sort((a, b) => (a.dnf ? 1 : 0) - (b.dnf ? 1 : 0) || a.ms - b.ms)
    rows.forEach((r, i) => { r.points = r.dnf ? 0 : POINTS[i] ?? 0; const s = this.slots[r.slot]; s.total += r.points; r.total = s.total })
    this.cast({ e: 'results', rows, race: this.race, races: this.races })
  }

  // ---------- objetos ----------
  private give(s: Slot) {
    const n = this.order.length || 1, q = n > 1 ? (s.place - 1) / (n - 1) : 0, r = this.rand()
    //            nitro n3 disco com plas burb sing puls modo
    const lo = [0.26, 0.0, 0.2, 0.0, 0.3, 0.24, 0, 0, 0], mi = [0.2, 0.1, 0.16, 0.22, 0.08, 0.08, 0.13, 0.03, 0], hi = [0.05, 0.3, 0.03, 0.14, 0, 0.02, 0.14, 0.12, 0.2]
    let acc = 0, it = 1
    if (this.mode === 'trial') it = ITEM.NITRO3
    else for (let i = 0; i < 9; i++) { const w = q < 0.5 ? lo[i] + (mi[i] - lo[i]) * q * 2 : mi[i] + (hi[i] - mi[i]) * (q * 2 - 1); acc += w; if (r < acc) { it = i + 1; break } }
    s.item = it; s.count = it === ITEM.NITRO3 ? 3 : 1; s.roll = s.brain ? 0.8 : 1.25
    this.send(s, { e: 'item', item: it, count: s.count, roll: s.roll })
  }
  private use(s: Slot, i: number, back: boolean) {
    if (!s.item || s.roll > 0 || s.useCd > 0 || this.phase !== 'race' || s.fin) return
    const k = s.kart, it = s.item; s.useCd = 0.25
    if (--s.count <= 0) s.item = 0
    this.send(s, { e: 'item', item: s.item, count: s.count, roll: 0 }); this.cast({ e: 'use', slot: i, item: it, back })
    const T = this.tr.via(k.rama), ks = k.rama < 0 ? k.s : k.rs
    const spawn = (type: number, ds: number, vs: number, vl: number, h = 0.6) => { if (this.ents.length > 38) this.ents.shift(); const e: SEnt = { rama: k.rama, id: this.entId = (this.entId + 1) & 0xffff, type, owner: i, s: T.wrap(ks + ds), lat: k.lat, h, aux: 0, vs, vl, t: 0, target: -1, bounces: 0, arm: 0 }; this.ents.push(e); return e }
    T.at(ks, this.f); const f = this.f, side = k.dx * f.rx + k.dy * f.ry + k.dz * f.rz
    switch (it) {
      case ITEM.NITRO: case ITEM.NITRO3: if (s.brain) addBoost(k, 1.5, 1.2, BK.NITRO, noop); break
      case ITEM.DISCO: spawn(it, back ? -2.6 : 2.6, back ? -30 : 66, back ? 0 : side * 62); break
      case ITEM.COMETA: { const e = spawn(it, 3, 60, 0, 1.4); let bp = 1e9; this.slots.forEach((o, j) => { if (o !== s && o.used && !o.fin) { const d = o.prog - s.prog; if (d > 0 && d < bp) { bp = d; e.target = j } } }); break }
      case ITEM.PLASMA: { const e = spawn(it, back ? -2.8 : -2.8, 0, 0, 0); e.arm = 0.25; break }
      case ITEM.BURBUJA: s.shield = 9; if (s.brain) k.shield = 9; break
      case ITEM.SINGULARIDAD: { const e = spawn(it, 3, 85, side * 40, 1.6); e.arm = 0.75; break }
      case ITEM.PULSO: this.pulses.push({ by: i, t: 0.55, place: s.place }); break
      case ITEM.MODO_COMETA: s.comet = 5.5; if (s.brain) { k.cometT = 5.5; k.spinT = 0 } break
    }
  }
  private damage(j: number, by: number, item: number, kind: number): boolean {
    const v = this.slots[j]; if (!v.used || v.inv > 0 || v.comet > 0 || v.flags & (FL.INV | FL.RESP) || v.fin) return false
    if (v.shield > 0) { v.shield = 0; v.kart.shield = 0; v.inv = 0.6; this.cast({ e: 'hit', slot: j, by, item, kind, blocked: true }); return true }
    v.inv = kind === 2 ? 3 : 2.4
    if (v.brain) hitKart(v.kart, kind, noop)
    this.cast({ e: 'hit', slot: j, by, item, kind, blocked: false }); return true
  }
  private pull(k: Kart) { pullTo(k, this.ents, this.tr, this.g) }

  private stepItems(dt: number) {
    const main = this.tr, tr = main
    for (let i = 0; i < this.boxCd.length; i++) if (this.boxCd[i] > 0) this.boxCd[i] -= dt
    for (let j = 0; j < MAX_KARTS; j++) {
      const s = this.slots[j]; if (!s.used) continue
      if (s.roll > 0) s.roll -= dt; if (s.useCd > 0) s.useCd -= dt
      const k = s.kart
      if (this.phase === 'race' && !s.fin && k.rama < 0) for (let i = 0; i < tr.boxes.length; i++) {
        if (this.boxCd[i] > 0) continue; const b = tr.boxes[i], d = tr.delta(b.s, k.s)
        if (d > -1.6 && d < 1.9 && Math.abs(b.lat - k.lat) < 1.75 && k.h < 2.6) { this.boxCd[i] = 2.6; this.cast({ e: 'box', i, slot: j }); if (!s.item) this.give(s) }
      }
      if (s.comet > 0) for (let q = 0; q < MAX_KARTS; q++) if (q !== j && this.slots[q].used) { const o = this.slots[q].kart; if (o.rama === k.rama && Math.abs(tr.delta(o.s, k.s)) < 2.6 && Math.abs(o.lat - k.lat) < 2.4) this.damage(q, j, ITEM.MODO_COMETA, 2) }
      // el modo cometa va dejando la pista hecha trizas detrás
      if (s.comet > 0 && this.phase === 'race' && k.h < 1.5 && (s.estela -= dt) <= 0) { s.estela = 0.13; const T = tr.via(k.rama), p = T.point((k.rama < 0 ? k.s : k.rs) - 6.5, k.lat, -0.2); if (T.solid[T.idx(p.s)] && Math.abs(k.lat) < T.limR(T.idx(p.s)) + 1) this.golpea(golpe(p.x, p.y, p.z, 2.3, 1.9, this.t, { d: 12, k: 2 })) }
    }
    for (let q = this.pulses.length - 1; q >= 0; q--) { const p = this.pulses[q]; p.t -= dt; if (p.t <= 0) { this.pulses.splice(q, 1); const me = this.slots[p.by]; for (let j = 0; j < MAX_KARTS; j++) if (j !== p.by && this.slots[j].used && this.slots[j].prog > me.prog && this.damage(j, p.by, ITEM.PULSO, 3)) { const k = this.slots[j].kart; if (k.h < 2) this.golpea(golpe(k.x, k.y, k.z, 4.2, 0.85, this.t, { m: 0.92, k: 2 })) } } }
    for (let q = this.ents.length - 1; q >= 0; q--) {
      const e = this.ents[q]; e.t += dt; if (e.arm > 0) e.arm -= dt; let dead = false
      // un objeto en un atajo vuelve a la pista donde este se funde con ella, y el cometa se mete por el atajo detrás de su presa
      if (e.rama >= 0) { const a = main.atajos[e.rama]; if (e.s > a.length - a.lc * 0.45) { const p = a.point(e.s, e.lat, 0), ms = main.wrap(a.principal(e.s)), g = main.at(ms, this.g), q = main.idx(ms); e.lat = clamp((p.x - g.px) * g.rx + (p.y - g.py) * g.ry + (p.z - g.pz) * g.rz, 1 - main.limL(q), main.limR(q) - 1); e.s = ms; e.rama = -1 } }
      else if (e.type === ITEM.COMETA && e.target >= 0 && this.slots[e.target].kart.rama >= 0) { const r = this.slots[e.target].kart.rama, a = main.atajos[r], d = main.delta(a.s0, e.s); if (d > a.la * 0.35 && d < a.la * 0.95) { e.s = a.inversa(e.s); e.rama = r; e.lat = 0 } }
      const tr = main.via(e.rama), i = tr.idx(e.s)
      if (e.type === ITEM.DISCO) {
        e.s = tr.wrap(e.s + e.vs * dt); e.lat += e.vl * dt; const L = tr.limL(i) - 0.7, R = tr.limR(i) - 0.7
        if (tr.solid[i] && (e.lat < -L || e.lat > R)) { const sd = e.lat < 0 ? -1 : 1, w = tr.point(e.s, sd * ((sd < 0 ? L : R) + 0.95), 0.5); if (this.ru.hueco(w.x, w.y, w.z)) { this.ents.splice(q, 1); continue } if ((sd < 0 ? tr.EL : tr.ER)[i] !== EDGE_OPEN) this.golpea(golpe(w.x, w.y, w.z, 1.7, 0.7, this.t, { k: 3 })) }      // agrieta el muro en el que rebota; si ya no hay muro, se va
        if (tr.solid[i]) { if (e.lat < -L) { if (tr.EL[i] === EDGE_OPEN) dead = true; e.lat = -L; e.vl = Math.abs(e.vl) || 6; e.bounces++; e.aux = e.bounces } else if (e.lat > R) { if (tr.ER[i] === EDGE_OPEN) dead = true; e.lat = R; e.vl = -(Math.abs(e.vl) || 6); e.bounces++; e.aux = e.bounces } }
        if (e.t > 7 || e.bounces > 7) dead = true
      } else if (e.type === ITEM.COMETA) {
        const tg = e.target >= 0 ? this.slots[e.target] : null, v = 58 + Math.min(16, e.t * 5); e.s = tr.wrap(e.s + v * dt)
        if (tg && tg.used) { const d = main.delta(main.comun(e.rama, e.s), tg.kart.s); const want = tg.kart.rama === e.rama && Math.abs(d) < 60 ? tg.kart.lat : tr.line[i] * 0.8; e.lat += clamp(want - e.lat, -dt * 16, dt * 16); if (Math.abs(d) < 30) e.h += (Math.max(1, tg.kart.h + 0.6) - e.h) * dt * 6; if (d < -8 && d > -60) dead = true } else e.lat += (tr.line[i] - e.lat) * dt * 2
        if (e.t > 12) dead = true
      } else if (e.type === ITEM.PLASMA) { if (e.t > 45) dead = true }
      else if (e.type === ITEM.SINGULARIDAD) {
        if (e.arm > 0) { e.s = tr.wrap(e.s + e.vs * dt); e.lat = clamp(e.lat + e.vl * dt, -tr.W[i] * 0.4, tr.W[i] * 0.4) } else { if (!e.aux && tr.solid[i]) this.revienta(e, 4.8, 3, 1, 11); e.aux = 1; if (e.t > 5.4) dead = true }
      }
      // impactos
      if (!dead) for (let j = 0; j < MAX_KARTS; j++) {
        const s = this.slots[j]; if (!s.used) continue; if (j === e.owner && (e.t < 0.5 || e.type === ITEM.COMETA)) continue
        const k = s.kart; if (k.rama !== e.rama) continue; const d = tr.delta(e.s, e.rama < 0 ? k.s : k.rs), dl = k.lat - e.lat, dh = k.h - e.h
        if (e.type === ITEM.DISCO) { if (Math.abs(d) < 1.9 && Math.abs(dl) < 1.5 && Math.abs(dh) < 1.9) { if (this.damage(j, e.owner, e.type, 1)) dead = true } }
        else if (e.type === ITEM.COMETA) { if (Math.abs(d) < 2.2 && Math.abs(dl) < 1.8 && Math.abs(dh) < 3) { this.damage(j, e.owner, e.type, 2); dead = true } }
        else if (e.type === ITEM.PLASMA) { if (e.arm <= 0 && Math.abs(d) < 1.6 && Math.abs(dl) < 1.55 && k.h < 0.7) { if (this.damage(j, e.owner, e.type, 1)) dead = true } }
        else if (e.type === ITEM.SINGULARIDAD && e.arm <= 0) { if (d * d + dl * dl < 5.5 && Math.abs(dh) < 3) this.damage(j, e.owner, e.type, 2) }
        if (dead) break
      }
      if (dead && e.type === ITEM.COMETA) this.revienta(e, 4.9, 3, 0, 14); else if (dead && e.type === ITEM.PLASMA && e.t < 45) this.revienta(e, 3, 2.4, 0, 12); else if (dead && e.type === ITEM.DISCO && e.t < 7) this.revienta(e, 2, 1.5, 3, 12)
      if (dead) { this.ents.splice(q, 1); this.cast({ e: 'boom', r: e.rama, s: e.s, lat: e.lat, item: e.type }) }
    }
    // discos contra plasma/discos
    for (const a of this.ents) if (a.type === ITEM.DISCO) for (const b of this.ents) if (b !== a && b.type === ITEM.PLASMA && a.rama === b.rama && Math.abs(tr.delta(a.s, b.s)) < 1.5 && Math.abs(a.lat - b.lat) < 1.3) { a.t = 99; b.t = 99 }
  }

  private revienta(e: SEnt, r: number, p: number, k: number, d: number) { const T = this.tr.via(e.rama); if (this.phase !== 'race' || !T.solid[T.idx(e.s)] || e.h > r) return; const q = T.point(e.s, e.lat, Math.min(0.3, e.h * 0.3)); this.golpea(golpe(q.x, q.y, q.z, r, p, this.t, { k, d })) }
  private snapshot() {
    const d = this.dv; d.setUint8(0, MSG_SNAP); d.setUint8(1, this.phase === 'race' ? 1 : 0); d.setInt32(2, Math.round(this.t * 1000)); d.setUint8(6, this.karts.length); d.setUint8(7, this.ents.length); d.setUint8(8, this.laps)
    let o = SNAP_HEAD
    for (let i = 0; i < MAX_KARTS; i++) {
      const s = this.slots[i]; if (!s.used) continue; const k = s.kart
      if (!s.brain) { const at = o; o = writeKart(d, o, k, s.lap, s.place, s.item, s.fin > 0); let fl = s.flags & ~(FL.FIN | FL.SHIELD | FL.COMET); if (s.fin) fl |= FL.FIN; if (s.shield > 0) fl |= FL.SHIELD; if (s.comet > 0) fl |= FL.COMET; d.setUint16(at + 1, fl) }
      else o = writeKart(d, o, k, s.lap, s.place, s.item, s.fin > 0)
    }
    for (const e of this.ents) o = writeEnt(d, o, e)
    const v = this.buf.subarray(0, o); for (const s of this.slots) s.conn?.send(v)
  }
}
const before = (a: Slot, b: Slot) => a.fin && b.fin ? a.fin < b.fin : a.fin ? true : b.fin ? false : a.prog > b.prog
const noop = () => { }
export const cleanName = (n: unknown) => (String(n ?? '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, 14)) || 'Piloto'
export const cleanLoad = (l: any): Loadout => ({ char: clamp(l?.char | 0, 0, 7), kart: clamp(l?.kart | 0, 0, 3), paint: clamp(l?.paint | 0, 0, 7) })

/** atracción de las singularidades activas */
export function pullTo(k: Kart, ents: ArrayLike<Ent>, tr: Track, g: Frame) {
  for (let q = 0; q < ents.length; q++) {
    const e = ents[q]; if (e.type !== ITEM.SINGULARIDAD || e.aux < 0.5) continue
    const d = tr.delta(k.s, tr.comun(e.rama, e.s)); if (Math.abs(d) > 20) continue
    tr.via(e.rama).at(e.s, g); const x = g.px + g.rx * e.lat + g.ux * e.h - k.x, y = g.py + g.ry * e.lat + g.uy * e.h - k.y, z = g.pz + g.rz * e.lat + g.uz * e.h - k.z, r2 = x * x + y * y + z * z
    if (r2 > 400 || r2 < 1) continue; const r = Math.sqrt(r2), a = 46 * (1 - r / 20) / r; k.pullX += x * a; k.pullY += y * a * 0.3; k.pullZ += z * a
  }
}
/** rebufo: detrás de otro kart se carga y al llenarse da un tirón */
export function updateDraft(k: Kart, others: ArrayLike<{ slot: number; rama: number; s: number; lat: number; speed: number }>, tr: Track, dt: number, on: (e: number, k: Kart, a: number) => void) {
  let inr = false
  if (k.speed > 26 && k.ground) for (let i = 0; i < others.length; i++) { const o = others[i]; if (o.slot === k.slot || o.rama !== k.rama) continue; const d = tr.delta(k.s, o.s); if (d > 2.5 && d < 17 && Math.abs(o.lat - k.lat) < 1.9 && o.speed > 20) { inr = true; break } }
  if (inr) { k.draft = Math.min(1, k.draft + dt / 1.5); if (k.draft >= 1) { addBoost(k, 1.1, 0.85, BK.DRAFT, on); k.draft = 0 } } else k.draft = Math.max(0, k.draft - dt * 1.4)
}
/** obstáculos móviles deterministas */
export function hazards(k: Kart, tr: Track, t: number, on: (e: number, k: Kart, a: number) => void) {
  if (k.rama < 0) for (const h of tr.hazards) { const d = tr.delta(h.s, k.s); if (Math.abs(d) < h.r + 1 && k.h < h.r * 1.6 && Math.abs(tr.hazardLat(h, t) - k.lat) < h.r + 0.8) { if (hitKart(k, 1, on)) on(EV.HAZARD, k, 0) } }
}
