// Una carrera: mundo, corredores, física propia, interpolación de rivales, cámara, efectos, sonido y HUD.
import * as THREE from 'three'
import type { Engine } from '../render/engine'
import type { World } from '../render/load'
import { WorldView } from '../render/world'
import { THEMES } from '../render/themes'
import { Fx } from '../render/fx'
import { loadRig, Racer } from '../render/racer'
import { paintColors } from '../ui/paints'
import { getTrack } from '../../shared/tracks'
import { Track, type Frame } from '../../shared/track'
import { addBoost, BASE_SPEED, BK, collide, DRIFT_T, DT, EV, golpeDe, hitKart, type Kart, makeKart, placeKart, stepKart, FLIP_W, ROMPE } from '../../shared/kart'
import { drive, newBrain } from '../../shared/bot'
import { type Ent, FL, KART_BYTES, MSG_STATE, type NetKart, newNet, readEnt, readKart, type SMsg, SNAP_HEAD, writeKart } from '../../shared/proto'
import { hazards, pullTo, updateDraft } from '../../shared/room'
import { CHARS, type HudEvent, type HudState, type Input, ITEM, ITEM_NAMES, type Mode, type Settings, type TowerRow } from '../../shared/types'
import type { EngineVoice, GameAudio } from '../audio/contract'
import type { Session } from './session'
import type { Golpe } from '../../shared/ruina'

const V = () => new THREE.Vector3(), cl = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, ez = (r: number, dt: number) => 1 - Math.exp(-r * dt), ss = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const TRICKS = ['Trompo aéreo', 'Mortal', 'Mortal cruzado', 'Tonel', 'Atrás cruzado', 'Mortal atrás', 'Atrás cruzado', 'Tonel', 'Mortal cruzado', 'Combo'], MULT = ['', '', 'Doble ', 'Triple ', 'Cuádruple ', 'Quíntuple ']
export interface GridRow { slot: number; name: string; load: { char: number; kart: number; paint: number }; bot: boolean; pos: number }
const TQ = new THREE.Quaternion(), TV = new THREE.Vector3()
interface Rem { rama: number; row: GridRow; r: Racer; fx: number; n: NetKart; t: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; ux: number; uy: number; uz: number; s: number; lat: number; speed: number; trickN: number; trickT: number; air: number; h: number; ev: EngineVoice | null; slot: number; place: number; lap: number; flags: number; ghost: number; first: boolean; fin: number; prevD: number; lod: number }
const orient = (r: Racer, x: number, y: number, z: number, dx: number, dy: number, dz: number, ux: number, uy: number, uz: number) => { // base ortonormal: X=izquierda
  let lx = uy * dz - uz * dy, ly = uz * dx - ux * dz, lz = ux * dy - uy * dx; const l = 1 / (Math.hypot(lx, ly, lz) || 1); lx *= l; ly *= l; lz *= l; const fx = ly * uz - lz * uy, fy = lz * ux - lx * uz, fz = lx * uy - ly * ux
  const e = M4.elements; e[0] = lx; e[1] = ly; e[2] = lz; e[4] = ux; e[5] = uy; e[6] = uz; e[8] = fx; e[9] = fy; e[10] = fz; r.root.position.set(x, y, z); r.root.quaternion.setFromRotationMatrix(M4); r.root.updateMatrixWorld()
}
const M4 = new THREE.Matrix4()
/** o = mezcla normalizada de a hacia b, por el camino corto */
const mixQ = (o: Float32Array, a: ArrayLike<number>, b: { qx: number; qy: number; qz: number; qw: number }, t: number) => { const s = a[0] * b.qx + a[1] * b.qy + a[2] * b.qz + a[3] * b.qw < 0 ? -t : t, u = 1 - t, x = a[0] * u + b.qx * s, y = a[1] * u + b.qy * s, z = a[2] * u + b.qz * s, w = a[3] * u + b.qw * s, l = (w < 0 ? -1 : 1) / (Math.hypot(x, y, z, w) || 1); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l }
export interface RaceOpts { e: Engine; audio: GameAudio; ses: Session; load: Extract<SMsg, { e: 'load' }>; settings: () => Settings; mode: Mode; event: (e: HudEvent) => void; bestLap: number; rumble: (a: number, ms: number) => void; ghost?: Ghost | null }
export interface Ghost { load: { char: number; kart: number; paint: number }; ms: number; d: Float32Array }

export class Race {
  tr: Track; w!: WorldView; fx!: Fx; me: Kart; meR!: Racer; meFx = 0; rem: Rem[] = []; mySlot: number; phase: 'load' | 'count' | 'race' | 'end' = 'load'
  /** reloj de carrera (s) */
  t = -6.4; private acc = 0; private p = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, ux: 0, uy: 1, uz: 0, yaw: 0, q: [0, 0, 0, 1] }; private n = 0; private stBuf = new Uint8Array(5 + KART_BYTES); private stDv = new DataView(this.stBuf.buffer)
  item = 0; itemN = 0; roll = 0; private prevItem = false; private prevBack = false; lap = 0; lapStart = 0; bestLap = 0; finPlace = 0; private brain = newBrain(.9, 3); private auto: Input = { steer: 0, gas: 0, brake: 0, drift: false, item: false, itemBack: false, lookBack: false, flipX: 0, flipY: 0 }
  rev = 0; private revHeld = 0; private ents: Ent[] = Array.from({ length: 40 }, () => ({ rama: -1, id: 0, type: 0, owner: 0, s: 0, lat: 0, h: 0, aux: 0 })); private entN = 0; private entAge = new Map<number, { rama: number; s: number; lat: number; h: number; ps: number; vs: number; t: number; seen: number }>()
  private f: Frame = Track.frame(); private g: Frame = Track.frame(); private boxCd: Float32Array; private nutCd: Float32Array
  hud: HudState; private ev: EngineVoice | null = null; private place = 1; private snapT = 0; private others: { slot: number; rama: number; s: number; lat: number; speed: number }[] = []; private rows: TowerRow[] = []
  // cámara
  cam = { p: V(), t: V(), u: new THREE.Vector3(0, 1, 0), fov: 72, yaw: 0, dist: 5, shake: 0, h: 2, init: false, roll: 0, kick: 0 }; mode: 'race' | 'free' = 'race'; camFn: ((dt: number) => boolean) | null = null
  private autoT = 0; private pulse = 0; private crowdT = 0; ghost: { r: Racer; i: number; fx: number } | null = null; rec: number[] = []; private gear = 0; private rpm = 0; cheer = 0; pulses: { x: number; y: number; z: number; t: number }[] = []; private pulseMesh!: THREE.Mesh
  private jumpCam = 0; private box: [number, number, number, number]; slow = 1; ready = false; demo = false

  constructor(public o: RaceOpts) {
    this.tr = getTrack(o.load.track); this.mySlot = o.ses.slot; const me = o.load.grid.find(g => g.slot === this.mySlot)!; this.me = makeKart(this.mySlot, me.load); const gs = { s: this.tr.length - 7 - me.pos * 5.2, lat: (me.pos % 2 ? 1 : -1) * 3.4 }; placeKart(this.me, this.tr, gs.s, gs.lat); this.me.prog = gs.s - this.tr.length; this.keep(); this.place = me.pos + 1
    this.boxCd = new Float32Array(this.tr.boxes.length); this.nutCd = new Float32Array(this.tr.nuts.length)
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const P = this.tr.P; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]) } const S = Math.max(x1 - x0, z1 - z0); this.box = [(x0 + x1) / 2, (z0 + z1) / 2, S, 0]
    this.hud = { visible: false, mode: o.mode, track: o.load.track, place: this.place, total: o.load.grid.length, lap: 1, laps: o.load.laps, timeMs: 0, bestLapMs: o.bestLap, lapStartMs: 0, speed: 0, speedNorm: 0, boost: 0, item: 0, itemCount: 0, itemRoll: 0, nuts: 0, driftLevel: 0, driftCharge: 0, drafting: 0, wrongWay: false, atajo: 0, atajoOk: false, countdown: -1, startRev: 0, incoming: 0, airtime: 0, tower: [], mapKarts: [], tags: [], fps: 60 }
    for (const g of o.load.grid) { this.rows.push({ slot: g.slot, num: CHARS[g.load.char].num, name: g.name, color: paintColors(g.load.char, g.load.paint)[0], gapMs: 0, isMe: g.slot === this.mySlot, finished: false, isBot: g.bot }); this.hud.mapKarts.push({ x: 0, y: 0, color: paintColors(g.load.char, g.load.paint)[0], isMe: g.slot === this.mySlot, place: g.pos + 1 }); if (g.slot !== this.mySlot) this.hud.tags.push({ slot: g.slot, name: g.name, color: paintColors(g.load.char, g.load.paint)[0], isBot: g.bot, x: 0, y: 0, k: 1, a: 0, d: 0 }) } this.hud.tower = this.rows.slice()
  }
  /** punto normalizado 0..1 para minimapa */
  mapPt(x: number, z: number, o: { x: number; y: number }) { const [cx, cz, S] = this.box; o.x = .5 + (x - cx) / S * .92; o.y = .5 + (z - cz) / S * .92 }
  async build(world: World, onP: (p: number) => void) {
    const e = this.o.e, T = this.o.load.track; this.w = new WorldView(e, world, this.tr, THEMES[T] ?? THEMES[0]); onP(.3); const grid = this.o.load.grid; this.fx = new Fx(e, this.tr, grid.length + (this.o.ghost ? 1 : 0)); const th: any = THEMES[T] ?? THEMES[0]; if (T === 1) this.fx.smoke = [.7, .78, .92]; if (th.dust) { this.fx.dust = th.dust; this.fx.grassy = !!th.grassy }
    let done = 0; const mk = async (l: GridRow['load']) => { const [c, k] = await Promise.all([loadRig('c' + l.char), loadRig('k' + l.kart)]); onP(.3 + .5 * ++done / grid.length); await new Promise(r => setTimeout(r)); return new Racer(e, l, c, k, paintColors(l.char, l.paint)) }
    const rs = await Promise.all(grid.map(g => mk(g.load)))
    grid.forEach((g, i) => { const r = rs[i], fx = this.fx.add(r); if (g.slot === this.mySlot) { this.meR = r; this.meFx = fx; this.ev = this.o.audio.engine(g.load.char, g.load.kart, true) } else { const n = newNet(), k = makeKart(g.slot, g.load); placeKart(k, this.tr, this.tr.length - 7 - g.pos * 5.2, (g.pos % 2 ? 1 : -1) * 3.4); Object.assign(n, { x: k.x, y: k.y, z: k.z, dx: k.dx, dy: k.dy, dz: k.dz, ux: k.ux, uy: k.uy, uz: k.uz, s: k.s, flags: FL.GROUND }); this.rem.push({ rama: -1, row: g, r, fx, n, t: 0, x: k.x, y: k.y, z: k.z, dx: k.dx, dy: k.dy, dz: k.dz, ux: k.ux, uy: k.uy, uz: k.uz, s: k.s, lat: k.lat, speed: 0, trickN: 0, trickT: 0, air: 0, h: 0, ev: this.o.audio.engine(g.load.char, g.load.kart, false), slot: g.slot, place: g.pos + 1, lap: 0, flags: FL.GROUND, ghost: 0, first: true, fin: 0, prevD: 0, lod: 0 }); this.others.push({ slot: g.slot, rama: -1, s: k.s, lat: k.lat, speed: 0 }) } })
    if (this.o.ghost) { const r = await mk(this.o.ghost.load); r.st.ghost = .55; this.ghost = { r, i: 0, fx: this.fx.add(r) } }
    // onda del pulso
    { const g = new THREE.TorusGeometry(1, .06, 8, 64); g.rotateX(Math.PI / 2); this.pulseMesh = new THREE.Mesh(g, e.shader(`out vec3 n,p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`, `in vec3 n,p;layout(location=0) out vec4 o;uniform float uA;void main(){float w=1./gl_FragCoord.w;float f=abs(dot(normalize(n),normalize(cameraPosition-p)));o=vec4(vec3(2.6,.5,2.9)*uA*smoothstep(3.,20.,w)*(.12+f*f),0.);}`, { uA: { value: 1 } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.pulseMesh.visible = false; this.pulseMesh.frustumCulled = false; e.scene.add(this.pulseMesh) }
    onP(.9)
    // calentamiento: compila todos los sombreadores antes de salir
    this.introCam(0); this.visual(1 / 60, 0); this.w.update(1 / 60, e.cam.position); e.cam.updateMatrixWorld(); await Promise.all([e.warm(), this.w.sky.ready]); this.w.ruina.ensayo(); e.firstDraw(); this.w.ruina.reset(); e.render(1 / 60); onP(1); this.ready = true
  }
  dispose() { this.ev?.stop(); for (const r of this.rem) { r.ev?.stop(); r.r.dispose() } this.meR?.dispose(); this.ghost?.r.dispose(); this.fx?.dispose(); this.w?.dispose(); if (this.pulseMesh) this.o.e.scene.remove(this.pulseMesh); this.o.audio.finalLap(false); this.o.audio.ambience(0, 0) }

  // ---------- red ----------
  msg(m: SMsg) {
    const a = this.o.audio, A = this.o
    switch (m.e) {
      case 'start': this.t = -m.inMs / 1000 + (A.ses.local ? 0 : A.ses.ping / 2000); this.phase = 'count'; break
      case 'item': this.item = m.item; this.itemN = m.count; if (m.roll > 0) { this.roll = m.roll; a.play('itembox') } break
      case 'box': { this.boxCd[m.i] = 2.6; this.fx.setBox(m.i, false); this.fx.boxPop(m.i); if (m.slot !== this.mySlot) this.at3('itembox', this.tr.boxes[m.i].x, this.tr.boxes[m.i].y, this.tr.boxes[m.i].z, .35); break }
      case 'golpe': this.golpe(m.g); break
      case 'use': this.used(m.slot, m.item, m.back); break
      case 'hit': this.hit(m); break
      case 'boom': { this.tr.via(m.r).at(m.s, this.g); const g = this.g, x = g.px + g.rx * m.lat + g.ux * .8, y = g.py + g.ry * m.lat + g.uy * .8, z = g.pz + g.rz * m.lat + g.uz * .8; if (m.item === ITEM.COMETA) { this.fx.boom(x, y, z); this.at3('explosion', x, y, z, 1); this.shakeAt(x, y, z, 1.1) } else if (m.item === ITEM.PLASMA) { this.fx.boom(x, y, z, [.4, 1.6, .5], .55); this.at3('plasma_hit', x, y, z, .7) } else if (m.item === ITEM.SINGULARIDAD) { this.fx.boom(x, y, z, [1.3, .4, 2.2], 1.1); this.at3('explosion', x, y, z, .8); this.shakeAt(x, y, z, .7) } else { this.fx.boom(x, y, z, [1.9, 1.3, .6], .5); this.at3('disco_bounce', x, y, z, .7) } break }
      case 'lap': if (m.slot === this.mySlot) { const best = !this.bestLap || m.ms < this.bestLap; if (best) this.bestLap = m.ms; this.lap = m.lap; this.lapStart = this.t; if (m.lap < A.load.laps) { A.event({ t: 'lap', lap: m.lap + 1, ms: m.ms, best }); if (m.lap === A.load.laps - 1) { A.event({ t: 'finalLap' }); a.play('final_lap'); a.finalLap(true) } else a.play('lap') } } else { const r = this.rem.find(q => q.slot === m.slot); if (r) r.lap = m.lap } break
      case 'fin': if (m.slot === this.mySlot) { this.finPlace = m.place; this.phase = 'end'; A.event({ t: 'finish', place: m.place }); a.play(m.place <= 3 ? 'finish_win' : 'finish_lose'); a.voice(this.me.load.char, m.place <= 3 ? 'win' : 'lose'); a.finalLap(false); this.cheer = 1; const k = this.me; this.fx.confetti(k.x + k.dx * 6, k.y + 2, k.z + k.dz * 6, 90, 9) } else { const r = this.rem.find(q => q.slot === m.slot); if (r) r.fin = m.place } break
    }
  }
  /** la sala avisa de un destrozo */
  private golpe(g: Golpe) {
    const rot = this.w.ruina.golpe(g), n = rot.length; if (!n) { if (g.p > .3) this.at3('wall', g.x, g.y, g.z, .35); return }
    this.fx.derrumbe(g.x, g.y, g.z, g.r, g.k); this.at3(n > 60 ? 'explosion' : 'land_hard', g.x, g.y, g.z, n > 60 ? .9 : .8); this.shakeAt(g.x, g.y, g.z, .35 + g.r * .16)
  }
  private used(slot: number, item: number, back: boolean) {
    const mine = slot === this.mySlot, k = this.me, a = this.o.audio, r = mine ? null : this.rem.find(q => q.slot === slot); if (!mine && !r) return; const x = mine ? k.x : r!.x, y = mine ? k.y : r!.y, z = mine ? k.z : r!.z; const snd = (n: any, v = 1) => mine ? a.play(n, { vol: v }) : this.at3(n, x, y, z, v)
    switch (item) {
      case ITEM.NITRO: case ITEM.NITRO3: if (mine) addBoost(k, 1.5, 1.2, BK.NITRO, this.on); else snd('boost2', .7); break
      case ITEM.DISCO: snd('throw'); break; case ITEM.COMETA: snd('missile_launch'); break; case ITEM.PLASMA: snd('plasma_drop'); break
      case ITEM.BURBUJA: if (mine) k.shield = 9; snd('shield_up'); break; case ITEM.SINGULARIDAD: snd('blackhole'); break
      case ITEM.PULSO: snd('pulse'); this.pulses.push({ x, y, z, t: 0 }); this.fx.p.emit(2, x, y + 1, z, 0, 0, 0, .5, 12, 20, 1.5, .4, 2, .8); break
      case ITEM.MODO_COMETA: if (mine) { k.cometT = 5.5; k.spinT = 0; this.cam.kick = 1 } snd('comet_mode'); break
    }
    if (mine) { this.meR.tauntT = item === ITEM.NITRO || item === ITEM.NITRO3 || item === ITEM.MODO_COMETA ? 0 : .7; this.o.rumble(.4, 120) } else r!.r.tauntT = .6; void back
  }
  private hit(m: Extract<SMsg, { e: 'hit' }>) {
    const a = this.o.audio, nm = (s: number) => s === this.mySlot ? 'ti' : this.rem.find(r => r.slot === s)?.row.name ?? ''
    if (m.slot === this.mySlot) {
      const k = this.me; if (m.blocked) { k.shield = 0; k.invT = .6; a.play('shield_pop'); this.fx.p.emit(3, k.x, k.y + .8, k.z, k.ux, k.uy, k.uz, .4, 1, 6, .9, 1.4, 2, 1) }
      else if (hitKart(k, m.kind, this.on)) { a.play(m.item === ITEM.PULSO ? 'pulse' : m.kind === 2 ? 'explosion' : 'spinout'); a.voice(k.load.char, 'hit'); this.cam.shake = Math.max(this.cam.shake, m.kind === 2 ? 1.3 : .7); if (m.kind === 2) this.fx.boom(k.x, k.y + .4, k.z); this.o.event({ t: 'hitBy', name: m.by === this.mySlot ? 'ti mismo' : nm(m.by), item: m.item }); this.o.rumble(1, 350); this.meR.u.uFlash.value = .8 }
    } else { const r = this.rem.find(q => q.slot === m.slot); if (r) { if (m.blocked) this.at3('shield_pop', r.x, r.y, r.z, .8); else { if (m.kind === 2) { this.fx.boom(r.x, r.y + .4, r.z); this.at3('explosion', r.x, r.y, r.z, 1); this.shakeAt(r.x, r.y, r.z, .8) } else this.at3('spinout', r.x, r.y, r.z, .8); r.r.u.uFlash.value = .8; for (let i = 0; i < 6; i++) this.fx.p.emit(5, r.x, r.y + 1.4, r.z, (Math.random() - .5) * 6, 3 + Math.random() * 3, (Math.random() - .5) * 6, .7, .5, .3, 2, 1.5, .3, 1, 9, .5, undefined, 6) } } if (m.by === this.mySlot && !m.blocked) { this.o.event({ t: 'youHit', name: nm(m.slot), item: m.item }); a.voice(this.me.load.char, 'taunt'); this.meR.tauntT = 1 } }
  }
  snap(d: DataView) {
    const t = d.getInt32(2) / 1000, n = d.getUint8(6), m = d.getUint8(7); if (this.phase === 'load') return
    if (Math.abs(t - this.t) > .35) this.t = t; else if (!this.o.ses.local) { const off = (this.o.ses as any).offset; if (!isNaN(off)) this.t += (cl((performance.now() + off) / 1000 - this.t, -.05, .05)) * .1 } else this.t += (t - this.t) * .2
    let o = SNAP_HEAD; for (let i = 0; i < n; i++) { const sl = d.getUint8(o); if (sl === this.mySlot) { this.place = d.getUint8(o + 42); o += KART_BYTES; continue } const r = this.rem.find(q => q.slot === sl); if (!r) { o += KART_BYTES; continue } o = readKart(d, o, r.n); r.t = t; r.lap = r.n.lap; r.place = r.n.place; const c = r.n.trickId; if (c !== r.trickN) { r.trickN = c; r.trickT = 0 } }
    this.entN = Math.min(m, 40); for (let i = 0; i < this.entN; i++) o = readEnt(d, o, this.ents[i]); this.snapT = t
  }
  private at3(n: any, x: number, y: number, z: number, vol = 1) { const c = this.o.e.cam.position, dx = x - c.x, dy = y - c.y, dz = z - c.z, d = Math.hypot(dx, dy, dz); if (d > 110) return; const e = this.o.e.cam.matrixWorld.elements; this.o.audio.play(n, { vol, dist: d, pan: cl((dx * e[0] + dy * e[1] + dz * e[2]) / (d + 4), -1, 1) }) }
  private shakeAt(x: number, y: number, z: number, a: number) { const d = Math.hypot(x - this.me.x, y - this.me.y, z - this.me.z); this.cam.shake = Math.max(this.cam.shake, a * cl(1 - d / 42)) }

  // ---------- sucesos locales ----------
  private on = (ev: number, k: Kart, a: number) => {
    const A = this.o.audio, E = this.o.event, r = this.meR; if (ev === EV.ATAJO) { this.o.ses.send({ c: 'atajo', n: a }); A.play('land_hard', { vol: .9 }); A.play('trick2'); this.cam.shake = Math.max(this.cam.shake, .5); this.cheer = 1; this.o.rumble(.9, 200); if (!(a & 1)) { E({ t: 'trick', name: '¡Atajo!', level: 3 }); A.voice(k.load.char, 'trick') } return } const gp = this.phase === 'race' ? golpeDe(ev, k, a, this.t) : null; if (gp) this.o.ses.send({ c: 'golpe', x: gp.x, y: gp.y, z: gp.z, r: gp.r, p: gp.p, m: gp.m, k: gp.k })
    switch (ev) {
      case EV.HOP: A.play('hop', { vol: .7 }); r.hop(); break
      case EV.JUMP: break
      case EV.LAND: { const v = a; if (v > .06) { A.play(v > .55 ? 'land_hard' : 'land_soft', { vol: .5 + v * .5 }); r.land(v); this.fx.land(k.x, k.y, k.z, v, k.offroad); this.cam.shake = Math.max(this.cam.shake, v * .55); this.o.rumble(cl(v), 120 + v * 120) } break }
      case EV.TRICK: { const n = a, id = k.trickId & 15; A.play(n >= 3 ? 'trick3' : n === 2 ? 'trick2' : 'trick1', { pitch: 1 + n * .05 }); A.voice(k.load.char, 'trick'); E({ t: 'trick', name: '¡' + (MULT[Math.min(5, n)] ?? `x${n} `) + (n > 1 ? TRICKS[id].toLowerCase() : TRICKS[id]) + '!', level: Math.min(3, n) }); this.cheer = Math.max(this.cheer, .4 + n * .2); for (let i = 0; i < 10; i++) this.fx.p.emit(5, k.x, k.y + .8, k.z, k.vx * .7 + (Math.random() - .5) * 9, k.vy * .7 + (Math.random() - .5) * 9, k.vz * .7 + (Math.random() - .5) * 9, .55, .5, .1, 2.2, 1.7, .5, 1, 0, 1.5, undefined, 7); break }
      case EV.TRICK_LAND: E({ t: 'boost', kind: 'trick' }); break
      case EV.BOOST: { this.cam.kick = Math.max(this.cam.kick, .5 + k.boostPow * .4); const l = a === BK.DRIFT1 ? 1 : a === BK.DRIFT2 ? 2 : a === BK.DRIFT3 ? 3 : a === BK.PAD ? 0 : 2; if (l) A.play(l === 1 ? 'boost1' : l === 2 ? 'boost2' : 'boost3'); if (a <= 3) E({ t: 'boost', kind: ('drift' + a) as any }); else if (a === BK.NITRO) E({ t: 'boost', kind: 'nitro' }); else if (a === BK.DRAFT) E({ t: 'boost', kind: 'draft' }); else if (a === BK.START) E({ t: 'boost', kind: 'start' }); this.o.rumble(.5, 180); const c = a <= 3 ? [[1, 1, 1], [.25, .85, 2.6], [2.8, 1, .16], [2.2, .5, 2.9]][a] : [2.6, 1.1, .3]; this.fx.p.emit(3, k.x - k.dx * 1.4, k.y + .5, k.z - k.dz * 1.4, k.dx, k.dy, k.dz, .3, .6, 4.4, c[0], c[1], c[2], .8); break }
      case EV.PAD: A.play('pad'); E({ t: 'boost', kind: 'pad' }); break
      case EV.CHARGE: A.play(a === 1 ? 'charge1' : a === 2 ? 'charge2' : 'charge3'); r.sq(); this.o.rumble(.25, 60); { const c = [[1, 1, 1], [.25, .85, 2.6], [2.8, 1, .16], [2.2, .5, 2.9]][a]; this.fx.p.emit(3, k.x - k.dx, k.y + .2, k.z - k.dz, k.ux, k.uy, k.uz, .26, .5, 2.8, c[0], c[1], c[2], .9) } break
      case EV.WALL: A.play('wall', { vol: cl(a / 14, .25, 1) }); r.bump(cl(a / 14)); this.cam.shake = Math.max(this.cam.shake, cl(a / 22)); this.o.rumble(cl(a / 16), 120); break
      case EV.BUMP: A.play('bump', { vol: cl(a / 9, .3, 1) }); r.bump(cl(a / 10, .2, 1)); this.cam.shake = Math.max(this.cam.shake, .2); this.o.rumble(.5, 90); break
      case EV.FALL: A.play('fall'); E({ t: 'fell' }); A.voice(k.load.char, 'hit'); break
      case EV.RESPAWN: A.play('respawn'); this.cam.init = false; this.o.e.cut(); break
      case EV.HAZARD: A.play('spinout'); A.voice(k.load.char, 'hit'); this.cam.shake = .8; break
    }
  }
  // ---------- fotograma ----------
  /** paso fijo + dibujo. inp: entrada del jugador */
  frame(dt: number, inp: Input) {
    if (!this.ready) return; const sdt = dt * this.slow
    if (this.phase !== 'load') this.t += sdt
    if (this.phase === 'count' && this.t >= 0) { this.phase = 'race'; this.go() }
    this.acc += sdt; let n = 0; while (this.acc >= DT && n++ < 5) { this.acc -= DT; this.step(inp) } if (n >= 5) this.acc = 0
    this.visual(sdt, this.acc / DT); this.camera(dt, inp); this.w.update(sdt, this.o.e.cam.position) /* con la cámara ya puesta: tras un corte no falta nada */; this.audio(dt, inp); this.fillHud(dt)
  }
  private go() { const k = this.me; k.locked = false; const r = this.rev; if (r > .6 && r < .84) { addBoost(k, r > .68 && r < .78 ? 1.5 : 1.0, 1.05, BK.START, this.on) } else if (r >= .95) { k.spinT = .001; this.o.audio.play('spinout', { vol: .5 }); k.vmax *= 1 } this.cheer = 1; this.cam.kick = .6 }
  /** estado del paso anterior, para interpolar en pantallas de más de 60 Hz */
  private keep() { const k = this.me, p = this.p; p.x = k.x; p.y = k.y; p.z = k.z; p.dx = k.dx; p.dy = k.dy; p.dz = k.dz; p.ux = k.ux; p.uy = k.uy; p.uz = k.uz; p.yaw = k.driftYaw; p.q[0] = k.qx; p.q[1] = k.qy; p.q[2] = k.qz; p.q[3] = k.qw }
  private step(inp: Input) {
    const k = this.me, tr = this.tr, ru = this.w.ruina.ru; ru.t = this.t; this.keep()
    if (this.phase === 'count') { const g = this.t > -3.25 && inp.gas > .3; this.revHeld = g ? this.revHeld + DT : 0; this.rev = cl(this.rev + (g ? DT * .42 : -DT * .9)) }
    let I = inp; if (k.cometT > 0 || this.phase === 'end' || this.demo) { drive(k, this.brain, tr, this.auto, [], this.t, DT, ru); if (k.cometT > 0) this.auto.drift = false; I = this.auto; if (this.phase === 'end') { I.gas = .72 } }
    for (const o of this.others) { const r = this.rem.find(q => q.slot === o.slot)!; o.rama = r.rama; o.s = r.s; o.lat = r.lat; o.speed = r.speed }
    updateDraft(k, this.others, tr, DT, this.on); pullTo(k, this.ents.slice(0, this.entN), tr, this.g); if (this.phase !== 'count') hazards(k, tr, this.t, this.on)
    stepKart(k, I, tr, this.on, DT, ru)
    for (const r of this.rem) if (!(r.flags & FL.RESP)) collide(k, r.x, r.y, r.z, r.n.vx, r.n.vy, r.n.vz, 1, this.on)
    // tuercas
    for (let i = 0; i < tr.nuts.length; i++) { const c = this.nutCd[i]; if (c > 0) { this.nutCd[i] = c - DT; if (c - DT <= 0) this.fx.ntOn[i] = 1; continue } if (k.rama >= 0) continue; const b = tr.nuts[i], d = tr.delta(b.s, k.s); if (d > -1.6 && d < 1.6 && Math.abs(b.lat - k.lat) < 1.55 && k.h < 2.4 && k.fallT <= 0) { this.nutCd[i] = 6; this.fx.ntOn[i] = 0; this.fx.nutPop(i); if (k.nuts < 10) k.nuts++; this.o.audio.play('nut', { pitch: 1 + k.nuts * .035 }) } }
    for (let i = 0; i < this.boxCd.length; i++) if (this.boxCd[i] > 0) { this.boxCd[i] -= DT; if (this.boxCd[i] <= 0) this.fx.setBox(i, true) }
    if (this.roll > 0) { this.roll -= DT; if (this.roll <= 0) this.o.audio.play('item_get') }
    if (this.demo && this.item && this.roll <= 0 && this.phase === 'race' && k.spinT <= 0) { if ((this.autoT += DT) > 1.4) { this.autoT = 0; this.o.ses.send({ c: 'use', back: false }) } }
    const use = inp.item && !this.prevItem, ub = inp.itemBack && !this.prevBack; this.prevItem = inp.item; this.prevBack = inp.itemBack; if ((use || ub) && this.item && this.roll <= 0 && this.phase === 'race' && k.spinT <= 0) this.o.ses.send({ c: 'use', back: ub })
    if (++this.n % 2 === 0) { this.stDv.setUint8(0, MSG_STATE); this.stDv.setInt32(1, Math.round(this.t * 1000)); writeKart(this.stDv, 5, k, this.lap, this.place, this.item, this.phase === 'end'); this.o.ses.state(this.stBuf) }
    if (this.o.mode === 'trial' && this.phase === 'race' && this.n % 6 === 0) this.rec.push(k.x, k.y, k.z, k.dx, k.dy, k.dz, k.ux, k.uy, k.uz, k.driftYaw)
  }
  private visual(dt: number, al: number) {
    const k = this.me, r = this.meR, s = r.st, x = this.p.x + (k.x - this.p.x) * al, y = this.p.y + (k.y - this.p.y) * al, z = this.p.z + (k.z - this.p.z) * al; this.fx.begin()
    { const p = this.p, m = (a: number, b: number) => a + (b - a) * al; const a = m(p.ux, k.ux), b = m(p.uy, k.uy), c = m(p.uz, k.uz), l = 1 / (Math.hypot(a, b, c) || 1); orient(r, x, y, z, m(p.dx, k.dx), m(p.dy, k.dy), m(p.dz, k.dz), a * l, b * l, c * l) }
    s.speed = k.speed; s.steer = k.steer; s.drift = k.drift; s.driftYaw = this.p.yaw + (k.driftYaw - this.p.yaw) * al; s.driftLv = k.driftLv; s.ground = k.ground; s.air = k.air; s.boost = k.boostT > 0 ? Math.min(1, k.boostT * 4) * Math.min(1, k.boostPow) : 0; s.boostKind = k.boostKind; s.trick = k.trick; s.trickT = Math.max(0, k.trickT - (1 - al) * DT); s.trickId = k.trickId; mixQ(s.fq, this.p.q, k, al); s.fwx = k.wx / FLIP_W; s.fwz = k.wz / FLIP_W; s.spinT = k.spinT > 0 ? k.spinT + (1 - al) * DT : 0; s.spinKind = k.spinKind; s.shrink += ((k.shrinkT > 0 ? 1 : 0) - s.shrink) * ez(7, dt); s.star = k.cometT > 0; s.inv = k.invT > 0 && k.spinT <= 0 && !this.camFn; s.idleRev = this.phase === 'count' ? this.rev : 0; s.brake = this.brakeIn > .3; s.lookBack = false; s.ghost = 0
    r.look = NaN; if (this.phase === 'end') r.pose = this.finPlace <= 3 ? 'win' : this.finPlace > 5 ? 'lose' : 'race'
    r.update(dt); r.root.updateMatrixWorld(); this.fx.kart(this.meFx, dt, k.vx, k.vy, k.vz, k.offroad, k.scrape * k.scrapeSide, 1, k.shield > 0, Math.max(0, k.h))
    const C = this.o.e.cam.position
    for (const q of this.rem) this.remote(q, dt, C)
    // LOD por distancia, limitando los detallados
    if (this.ghost) this.ghostStep(dt)
    this.items(dt); this.fx.end(dt)
    if (this.pulses.length) { const P = this.pulses[0]; P.t += dt; const R = P.t * 95; this.pulseMesh.visible = true; this.pulseMesh.position.set(P.x, P.y + .8, P.z); this.pulseMesh.scale.set(R, 1 + R * .06, R); (this.pulseMesh.material as THREE.ShaderMaterial).uniforms.uA.value = cl(1.2 - P.t); if (P.t > 1.2) { this.pulses.shift(); this.pulseMesh.visible = false } }
    this.cheer = Math.max(.12, this.cheer - dt * .25); this.w.cheer.value += (this.cheer - this.w.cheer.value) * ez(4, dt); this.w.raceT = this.t
  }
  private brakeIn = 0
  private remote(q: Rem, dt: number, C: THREE.Vector3) {
    const n = q.n, age = cl(this.t - q.t, 0, .25), e = this.o.ses.local ? 30 : 9, tx = n.x + n.vx * age, ty = n.y + n.vy * age, tz = n.z + n.vz * age
    q.x += n.vx * dt; q.y += n.vy * dt; q.z += n.vz * dt; const far = Math.abs(tx - q.x) + Math.abs(ty - q.y) + Math.abs(tz - q.z); if (q.first || far > 9) { q.x = tx; q.y = ty; q.z = tz; q.dx = n.dx; q.dy = n.dy; q.dz = n.dz; q.ux = n.ux; q.uy = n.uy; q.uz = n.uz; q.first = false } else { const k = ez(e, dt); q.x += (tx - q.x) * k; q.y += (ty - q.y) * k; q.z += (tz - q.z) * k }
    const k2 = ez(16, dt); q.dx += (n.dx - q.dx) * k2; q.dy += (n.dy - q.dy) * k2; q.dz += (n.dz - q.dz) * k2; q.ux += (n.ux - q.ux) * k2; q.uy += (n.uy - q.uy) * k2; q.uz += (n.uz - q.uz) * k2; { const l = 1 / (Math.hypot(q.dx, q.dy, q.dz) || 1); q.dx *= l; q.dy *= l; q.dz *= l; const m = 1 / (Math.hypot(q.ux, q.uy, q.uz) || 1); q.ux *= m; q.uy *= m; q.uz *= m }
    const fl = n.flags, gr = !!(fl & FL.GROUND); q.s = this.tr.wrap(n.s + (n.vx * n.dx + n.vy * n.dy + n.vz * n.dz) * age); q.rama = n.rama; const vi = this.tr.via(q.rama), qs = q.rama < 0 ? q.s : vi.project(q.x, q.y, q.z, this.tr.atajos[q.rama].inversa(q.s)); vi.at(qs, this.g); const g = this.g; q.lat = (q.x - g.px) * g.rx + (q.y - g.py) * g.ry + (q.z - g.pz) * g.rz; let h = (q.x - g.px) * g.ux + (q.y - g.py) * g.uy + (q.z - g.pz) * g.uz - vi.surfH(qs, q.lat)
    if (gr && !this.o.ses.local && Math.abs(h) < 1.2) { q.x -= g.ux * h; q.y -= g.uy * h; q.z -= g.uz * h; h = 0 } q.h = h; q.flags = fl; q.speed = n.vx * n.dx + n.vy * n.dy + n.vz * n.dz
    const r = q.r, s = r.st; orient(r, q.x, q.y, q.z, q.dx, q.dy, q.dz, q.ux, q.uy, q.uz)
    if (gr && !s.ground && q.air > .15) { r.land(cl(q.air * .7, .1, 1)); const d = Math.hypot(q.x - C.x, q.y - C.y, q.z - C.z); if (d < 60) this.fx.land(q.x, q.y, q.z, cl(q.air * .5, .1, .8), !!(fl & FL.OFF)) }
    q.air = gr ? 0 : q.air + dt; const tl = (fl & FL.TR1 ? 1 : 0) + (fl & FL.TR2 ? 2 : 0); q.trickT += dt
    s.speed = q.speed; s.steer = n.steer; s.drift = fl & FL.DR_R ? 1 : fl & FL.DR_L ? -1 : 0; s.driftYaw += (n.driftYaw - s.driftYaw) * ez(14, dt); s.driftLv = (fl & FL.LV1 ? 1 : 0) + (fl & FL.LV2 ? 2 : 0); s.ground = gr; s.air = q.air; s.boost += ((fl & FL.BOOST ? 1 : 0) - s.boost) * ez(12, dt); s.boostKind = n.boostKind; s.trick = tl; s.trickT = q.trickT; s.trickId = n.trickId; mixQ(s.fq, s.fq, n, ez(18, dt)); { const id = n.trickId & 15, a = (id - 1) * Math.PI / 4, on = tl && id < 9 && n.qw < .99 ? 1 : 0; s.fwx += (Math.cos(a) * on - s.fwx) * ez(10, dt); s.fwz += (Math.sin(a) * on - s.fwz) * ez(10, dt) } s.spinKind = n.spinKind; s.spinT = Math.max(0, n.spinT - age); s.shrink += ((fl & FL.SHRINK ? 1 : 0) - s.shrink) * ez(7, dt); s.star = !!(fl & FL.COMET); s.inv = !!(fl & FL.INV) && n.spinT <= 0 && !this.camFn; s.idleRev = this.phase === 'count' ? .25 + .2 * Math.sin(this.t * 5 + q.slot) : 0; if (fl & FL.FIN) r.pose = q.place <= 3 ? 'win' : 'race'
    // mirar al jugador si está cerca
    { const k = this.me, lx = k.x - q.x, ly = k.y - q.y, lz = k.z - q.z, d = Math.hypot(lx, ly, lz); if (d < 9) { const e2 = r.root.matrixWorld.elements, side = lx * e2[0] + ly * e2[1] + lz * e2[2], fw = lx * e2[8] + ly * e2[9] + lz * e2[10]; r.look = -Math.atan2(side, fw + 2) * .6 } else r.look = NaN }
    const d = Math.hypot(q.x - C.x, q.y - C.y, q.z - C.z), T = this.o.e.q.tier, L = T >= 2 ? [15, 55] : T === 1 ? [0, 34] : [0, 16], l = d < L[0] ? 0 : d < L[1] ? 1 : 2; r.setLod(l); r.alpha = this.camFn ? 1 : .1 + .9 * cl((d - 2.3) / 1.9); r.update(dt); r.root.updateMatrixWorld(); const near = d < 45 ? 1 : d < 110 ? .45 : 0
    this.fx.kart(q.fx, dt, n.vx, n.vy, n.vz, !!(fl & FL.OFF), 0, near, !!(fl & FL.SHIELD), Math.max(0, h))
  }
  private ghostStep(dt: number) { const G = this.ghost!, D = this.o.ghost!.d, t = Math.max(0, this.t) * 10, i = Math.floor(t), a = t - i, n = D.length / 10; if (i >= n - 1) { G.r.root.visible = false; return } const o = i * 10, L = (k: number) => D[o + k] + (D[o + 10 + k] - D[o + k]) * a; orient(G.r, L(0), L(1), L(2), L(3), L(4), L(5), L(6), L(7), L(8)); G.r.st.driftYaw = L(9); G.r.st.speed = 40; G.r.st.ghost = .55; G.r.update(dt); G.r.root.updateMatrixWorld(); this.fx.kart(G.fx, dt, 0, 0, 0, false, 0, 0, false, 5) }
  private uv = V()
  incoming = 0
  private items(dt: number) {
    this.incoming = 0; const now = this.o.e.time
    for (let i = 0; i < this.entN; i++) {
      const e = this.ents[i]; let a = this.entAge.get(e.id); if (!a || a.rama !== e.rama) { a = { rama: e.rama, s: e.s, lat: e.lat, h: e.h, ps: e.s, vs: 0, t: 0, seen: now }; this.entAge.set(e.id, a) }
      a.t += dt; a.seen = now; const v = e.type === ITEM.DISCO ? 66 : e.type === ITEM.COMETA ? 64 : 0, T = this.tr.via(e.rama), ex = T.delta(a.s, e.s); if (Math.abs(ex) > 12) a.s = e.s; else a.s = T.wrap(a.s + ex * ez(18, dt)); a.lat += (e.lat - a.lat) * ez(18, dt); a.h += (e.h - a.h) * ez(18, dt); void v
      const s = T.wrap(a.s), g = T.at(s, this.g), h = a.h + T.surfH(s, a.lat); this.uv.set(g.ux, g.uy, g.uz); this.fx.item(e.type, g.px + g.rx * a.lat + g.ux * h, g.py + g.ry * a.lat + g.uy * h, g.pz + g.rz * a.lat + g.uz * h, g.fx, g.fy, g.fz, this.uv, a.t, e.aux, dt)
      if (e.type === ITEM.COMETA && e.owner !== this.mySlot && this.place >= 1) { const es = this.tr.comun(e.rama, e.s), d = this.tr.delta(es, this.me.s); if (d > 0 && d < 170) { let nx = true; for (const q of this.rem) { const dd = this.tr.delta(es, q.s); if (dd > 0 && dd < d && q.slot !== e.owner) nx = false } if (nx) this.incoming = Math.max(this.incoming, 1 - d / 170) } }
    }
    if (this.entAge.size > 60) for (const [k, v] of this.entAge) if (now - v.seen > 2) this.entAge.delete(k)
  }
  // ---------- cámara ----------
  private a = V(); private b = V(); private c = V()
  /** vuelo de presentación, k 0..1 */
  introCam(k: number) {
    const tr = this.tr, e = this.o.e, shot = Math.min(1, Math.floor(k * 2)), u = k * 2 - shot, f = this.f
    if (shot === 0) { tr.at(tr.length - 60 + u * 40, f); const L = 9 - u * 5; this.a.set(f.px + f.rx * L + f.ux * (7 - u * 3), f.py + f.ry * L + f.uy * (7 - u * 3), f.pz + f.rz * L + f.uz * (7 - u * 3)); tr.at(tr.length + 26, f); this.b.set(f.px + f.ux * 3, f.py + f.uy * 3, f.pz + f.uz * 3); e.cam.fov = 58 - u * 8 }
    else { const m = this.me, w = u * u * (3 - 2 * u), an = 2.5 - w * 2.5, d = 5.6 - w * .5; tr.at(m.s, f); const c = Math.cos(an), s = Math.sin(an); this.a.set(m.x + (-f.fx * c + f.rx * s) * d + f.ux * (1.15 + w * .95), m.y + (-f.fy * c + f.ry * s) * d + f.uy * (1.15 + w * .95), m.z + (-f.fz * c + f.rz * s) * d + f.uz * (1.15 + w * .95)); this.b.set(m.x + f.ux + f.fx * w * 3, m.y + f.uy + f.fy * w * 3, m.z + f.uz + f.fz * w * 3); e.cam.fov = 48 + 20 * w }
    e.cam.position.copy(this.a); e.cam.up.set(f.ux, f.uy, f.uz); e.cam.lookAt(this.b); this.cam.init = false
  }
  private prevShot = -1; finT = 0; private lag = 0; private lastOv = ''; private ovT = -9
  camera(dt: number, inp: Input) {
    this.brakeIn = inp.brake; const e = this.o.e, k = this.me, c = this.cam, R = this.meR.root, S = this.o.settings()
    e.shadowFocus.set(k.x + k.dx * 13, k.y + k.dy * 13, k.z + k.dz * 13); if (this.camFn && this.camFn(dt)) return
    if (this.phase === 'load' || (this.phase === 'count' && this.t < -3.3)) { const q = this.phase === 'load' ? 0 : cl((this.t + 6.4) / 3.1), sh = Math.min(1, Math.floor(q * 2)); if (sh !== this.prevShot) { e.cut(); this.prevShot = sh } this.introCam(Math.min(.9999, q)); e.radial = 0; this.fovFit(); return }
    if (this.phase === 'end') { this.finT += dt; if (this.finT > .9) { const T = this.finT - .9, an = Math.PI - .5 * Math.cos(T * .42) - .12, d = 5 + Math.sin(T * .5) * .5, tr = this.tr, g = this.g; if (T - dt <= 0) e.cut()
      // en coordenadas de pista: nunca atraviesa los muros
      const ds = -Math.cos(an) * d, s = tr.wrap(k.s + ds), i = tr.idx(s), lat = Math.max(1.1 - tr.limL(i), Math.min(tr.limR(i) - 1.1, k.lat + Math.sin(an) * d)), h = 1.5 + Math.max(tr.surfH(s, lat), k.h * .9); tr.at(s, g)
      e.cam.position.set(g.px + g.rx * lat + g.ux * h, g.py + g.ry * lat + g.uy * h, g.pz + g.rz * lat + g.uz * h); e.cam.up.set(k.ux * .3, 1, k.uz * .3).normalize(); e.cam.lookAt(R.position.x + k.ux * .85, R.position.y + k.uy * .85, R.position.z + k.uz * .85); e.cam.fov = 46; e.radial = 0; this.fovFit(); return } }
    // rumbo de cámara: entre el morro y la velocidad; en derrape mira hacia el interior
    const sp = cl(k.speed / BASE_SPEED, 0, 1.5), bo = k.boostT > 0 ? Math.min(1, k.boostT * 3) : 0, vl = Math.hypot(k.vx, k.vy, k.vz)
    this.a.set(k.dx, k.dy, k.dz); if (vl > 6) this.a.addScaledVector(this.b.set(k.vx, k.vy, k.vz).multiplyScalar(1 / vl), k.ground ? .7 : 1.1).normalize()
    if (!c.init) { c.t.copy(this.a); c.u.set(k.ux, k.uy, k.uz) }
    c.t.lerp(this.a, ez(k.ground ? 7.5 : 4.2, dt)).normalize(); this.b.set(k.ux, k.uy, k.uz); c.u.lerp(this.b, ez(k.ground ? 7 : 3, dt)).normalize()
    const big = !k.ground && k.air > .28 && (k.h > 2.2 || k.rama < 0 && !this.tr.solid[this.tr.idx(k.s)]) ? 1 : 0; this.jumpCam += (big - this.jumpCam) * ez(big ? 2.6 : 5, dt); const J = this.jumpCam
    c.kick = Math.max(0, c.kick - dt * 1.9); const wd = 4.75 + sp * .55 + bo * .75 + c.kick * .5 + J * 2.1, wh = 1.95 - bo * .12 + J * .2 + sp * .04; if (!c.init) { c.dist = wd; c.h = wh } c.dist += (wd - c.dist) * ez(5, dt); c.h += (wh - c.h) * ez(5, dt); c.init = true
    // vertical extra: la cámara va con retardo al saltar
    const back = inp.lookBack ? -1 : 1, P = e.cam.position; P.set(R.position.x - c.t.x * c.dist * back + c.u.x * c.h, R.position.y - c.t.y * c.dist * back + c.u.y * c.h, R.position.z - c.t.z * c.dist * back + c.u.z * c.h)
    { const vu = k.vx * c.u.x + k.vy * c.u.y + k.vz * c.u.z, w = k.ground ? 0 : cl(-vu * .062, -1.05, .75); this.lag += (w - this.lag) * ez(k.ground ? 9 : 5, dt); P.addScaledVector(c.u, this.lag) }
    // no atravesar suelo ni muros
    { const T = this.tr.via(k.rama), ks = k.rama < 0 ? k.s : k.rs, s = T.wrap(ks - c.dist * back), f = T.at(s, this.f), i = T.idx(s), ox = P.x - f.px, oy = P.y - f.py, oz = P.z - f.pz; let h = ox * f.ux + oy * f.uy + oz * f.uz, l = ox * f.rx + oy * f.ry + oz * f.rz; if (Math.abs(T.delta(ks, s)) < 14) { const mh = 1.05 + (T.solid[i] ? T.surfH(s, l) : 0); if (T.solid[i] && h < mh && h > -3) { const d = mh - h; P.x += f.ux * d; P.y += f.uy * d; P.z += f.uz * d } if (T.solid[i] && !(this.tr.atajos.length && this.enJunta(k))) { const L = T.limL(i) - .45, Rr = T.limR(i) - .45, d = l < -L ? -L - l : l > Rr ? Rr - l : 0; if (d && Math.abs(d) < 6 && h < 4) { P.x += f.rx * d; P.y += f.ry * d; P.z += f.rz * d } } } }
    const la = 5.2 + sp * 2.2; this.b.set(R.position.x + c.t.x * la * back + c.u.x * (.92 - J * .3), R.position.y + c.t.y * la * back + c.u.y * (.92 - J * .3), R.position.z + c.t.z * la * back + c.u.z * (.92 - J * .3)).addScaledVector(c.u, this.lag * .55)
    // balanceo sutil
    const wr = (k.steer * .018 + k.drift * .038) * sp; c.roll += (wr - c.roll) * ez(4, dt); this.c.crossVectors(c.t, c.u); e.cam.up.copy(c.u).addScaledVector(this.c, c.roll * back)
    c.shake = Math.max(0, c.shake - dt * 2.4); if (S.shake) { const q = c.shake * c.shake * .32 + (k.offroad && k.ground ? .018 * sp : 0) + bo * .008, t = e.time; P.x += Math.sin(t * 71) * q; P.y += Math.sin(t * 83 + 1) * q; P.z += Math.sin(t * 77 + 2) * q }
    e.cam.lookAt(this.b)
    const wf = 68 + sp * 7 + bo * 11 + c.kick * 5 + J * 4; c.fov += (wf - c.fov) * ez(6, dt); e.cam.fov = c.fov; this.fovFit()
    e.radial += ((S.blur ? bo * .055 + (k.cometT > 0 ? .05 : 0) + cl(sp - .95) * .04 : 0) - e.radial) * ez(8, dt); e.blurOn = S.blur
    if ((bo > .2 || sp > 1.08) && k.fallT <= 0) { const n = (bo * 40 + cl(sp - 1.05) * 60) * dt * this.fx.p.rate; for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) this.fx.streak(e.cam, k.vx, k.vy, k.vz, cl(bo + .3)) }
  }
  /** cerca de un muro de atajo la cámara no se retiene: el muro puede estar roto y el kart al otro lado */
  private enJunta(k: Kart) { for (const a of this.tr.atajos) for (let j = 0; j < 2; j++) { const d = j ? this.tr.delta(k.s, a.s1) : this.tr.delta(a.s0, k.s); if (d > 0 && d < 100 && (k.rama === a.i || k.atajoT > 0 || Math.abs(k.lat) > this.tr.limR(this.tr.idx(k.s)) - 1.5)) return true } return false }
  /** en vertical se abre el campo para que quepa el circuito */
  private fovFit() { const e = this.o.e, a = e.cam.aspect; if (a < 1.5) { const v = e.cam.fov * Math.PI / 180, h = 2 * Math.atan(Math.tan(v / 2) * Math.min(1.78, 1.5)), min = h * (a < 1 ? .72 : .9); const v2 = 2 * Math.atan(Math.tan(min / 2) / a) * 180 / Math.PI; e.cam.fov = cl(Math.max(e.cam.fov, v2), 30, 100) } }
  // ---------- sonido ----------
  private audio(dt: number, inp: Input) {
    const k = this.me, sp = cl(k.speed / BASE_SPEED, 0, 1.5), bo = k.boostT > 0 ? 1 : 0; // caja de cambios simulada
    const G = [0, .26, .5, .76, 1.02, 9], hys = .03; if (sp > G[this.gear + 1] + hys && this.gear < 4) this.gear++; else if (this.gear > 0 && sp < G[this.gear] - hys) this.gear--
    const lo = G[this.gear], hi = Math.min(1.45, G[this.gear + 1]), w = this.phase === 'count' ? this.rev * 1.05 + .08 : .42 + .56 * cl((sp - lo) / (hi - lo)) + (k.ground ? 0 : .18) + bo * .16; this.rpm += (w - this.rpm) * ez(w > this.rpm ? 9 : 13, dt)
    this.ev?.set(cl(this.rpm, 0, 1.3), this.phase === 'count' ? inp.gas : k.ground ? Math.max(.25, inp.gas) : .5, bo, k.drift && k.ground ? .6 + k.driftLv * .1 : k.spinT > 0 ? 1 : 0, k.ground ? 0 : 1, 0, 0, 1)
    const e = this.o.e.cam.matrixWorld.elements, C = this.o.e.cam.position
    for (const q of this.rem) { if (!q.ev) continue; const dx = q.x - C.x, dy = q.y - C.y, dz = q.z - C.z, d = Math.hypot(dx, dy, dz), dv = (d - q.prevD) / Math.max(dt, .004); q.prevD = d; const s = cl(q.speed / BASE_SPEED, 0, 1.4), gr = (s * 4) % 1; q.ev.set(this.phase === 'count' ? .3 : .45 + .5 * gr, .7, q.r.st.boost > .5 ? 1 : 0, q.r.st.drift ? .6 : 0, q.r.st.ground ? 0 : 1, d, cl((dx * e[0] + dy * e[1] + dz * e[2]) / (d + 3), -1, 1), cl(1 - dv / 260, .8, 1.25)) }
    this.o.audio.ambience(this.tr.def.free ? 0 : cl(.18 + this.crowdNear() * .6 + this.cheer * .3), cl(sp * .7 + (k.ground ? 0 : .3))); this.o.audio.intensity(cl(bo * .6 + (this.place === 1 ? .3 : 0) + (k.cometT > 0 ? .6 : 0)))
    this.warn -= dt; if (this.incoming > .15 && this.warn <= 0) { this.o.audio.play('missile_warn', { vol: .4 + this.incoming * .6 }); this.warn = .55 - this.incoming * .4 }
  }
  private warn = 0; private crowdNear() { if (this.tr.def.free) return 0; const s = this.me.s, L = this.tr.length, d = Math.min(Math.abs(s - 40), Math.abs(L - s + 40)); return cl(1 - d / 220) }
  // ---------- HUD ----------
  private gapT = 0
  private fillHud(dt: number) {
    this.tagPos()
    const h = this.hud, k = this.me, L = this.tr.length; if (h.place !== this.place) { if (this.place < h.place && this.phase === 'race' && this.t > 3) { this.o.audio.play('overtake', { vol: .5 }); const q = this.rem.find(r => r.place === this.place + 1); if (q && (q.row.name !== this.lastOv || this.t - this.ovT > 6) && this.t - this.ovT > 1.4) { this.lastOv = q.row.name; this.ovT = this.t; this.o.event({ t: 'overtake', name: q.row.name }) } } h.place = this.place }
    h.lap = Math.min(h.laps, this.lap + 1); h.timeMs = Math.max(0, this.t * 1000); if (this.phase === 'end') h.timeMs = this.finMs || (this.finMs = h.timeMs); h.lapStartMs = this.lapStart * 1000; h.bestLapMs = this.bestLap || this.o.bestLap; const sn = k.speed / BASE_SPEED; h.speed = Math.max(0, k.speed * 7.4); h.speedNorm = cl(sn, 0, 1.45); h.boost = k.boostT > 0 ? Math.min(1, k.boostT * 2) : k.cometT > 0 ? 1 : 0
    h.item = this.item; h.itemCount = this.itemN; h.itemRoll = Math.max(0, this.roll); h.nuts = k.nuts; h.driftLevel = k.driftLv; h.driftCharge = !k.drift ? 0 : k.driftLv >= 3 ? 1 : cl((k.driftT - (k.driftLv ? DRIFT_T[k.driftLv - 1] : 0)) / (DRIFT_T[k.driftLv] - (k.driftLv ? DRIFT_T[k.driftLv - 1] : 0))); h.drafting = k.draft; h.wrongWay = k.wrongT > .8; this.avisoAtajo(); h.countdown = this.phase === 'count' ? (this.t > -3 ? Math.ceil(-this.t) : -1) : this.t >= 0 && this.t < 1 && this.phase === 'race' ? 0 : -1; h.startRev = this.phase === 'count' ? this.rev : 0; h.incoming = this.incoming; h.airtime = k.ground ? 0 : k.air; h.visible = this.phase === 'race' || (this.phase === 'count' && this.t > -3.3)
    this.gapT -= dt; const T = this.rows; const upd = this.gapT <= 0; if (upd) this.gapT = .25
    let lead = -1e9; const pr = (sl: number) => { if (sl === this.mySlot) return this.lap * L + (this.tr.wrap(k.s)); const r = this.rem.find(q => q.slot === sl)!; return r.lap * L + r.s }; if (upd) for (const r of T) lead = Math.max(lead, pr(r.slot))
    for (let i = 0; i < T.length; i++) { const r = T[i], q = r.isMe ? null : this.rem.find(w => w.slot === r.slot)!; const pl = r.isMe ? this.place : q!.place; h.tower[pl - 1] = r; r.finished = r.isMe ? this.phase === 'end' : !!q!.fin; if (upd) { let g = lead - pr(r.slot); if (g > L * .9) g -= L; r.gapMs = Math.max(0, g / 40 * 1000) } const m = h.mapKarts[i]; m.place = pl; this.mapPt(r.isMe ? k.x : q!.x, r.isMe ? k.z : q!.z, m) }
    if (upd) for (let i = 1; i < h.tower.length; i++) h.tower[i].gapMs = Math.max(h.tower[i].gapMs, h.tower[i - 1].gapMs)
  }
  /** el atajo que viene: a qué lado, a cuántos metros y si el kart ya puede romper el muro */
  private avisoAtajo() {
    const h = this.hud, k = this.me; h.atajo = 0; if (this.phase !== 'race' || k.rama >= 0 || k.wrongT > .3) return
    for (const a of this.tr.atajos) { const J = a.a.junta ?? 78, d = this.tr.delta(k.s, a.s0 + J * .3); if (d > 210 || d < -J * .5) continue; const s = a.s0 + J * .55, i = this.tr.idx(s), p = this.tr.point(s, a.a.l0 * ((a.a.l0 < 0 ? this.tr.limL(i) : this.tr.limR(i)) + 1.15), .5); h.atajo = a.a.l0 * Math.max(1, d); h.atajoOk = k.boostT > 0 || k.cometT > 0 || k.speed > ROMPE || this.w.ruina.ru.hueco(p.x, p.y, p.z); return }
  }
  /** Proyecta los nicks de los rivales. La cámara ya está puesta en este fotograma, pero el motor aún no ha rehecho sus matrices: se usa su giro tal cual. */
  nicks = false /* el tráiler los pide en los planos con marcador */
  private tagPos() {
    const c = this.o.e.cam, C = c.position, L = this.tr.length, f = 1 / Math.tan(c.fov * Math.PI / 360), tags = this.hud.tags, q0 = TQ.copy(c.quaternion).invert(), big = f / 1.376
    for (let i = 0; i < tags.length; i++) {
      const T = tags[i], q = this.rem[i], up = 2.35 * (1 - q.r.st.shrink * .4); T.a = 0; if (this.camFn && !this.nicks || !q.r.root.visible) continue
      const v = TV.set(q.x + q.ux * up - C.x, q.y + q.uy * up - C.y, q.z + q.uz * up - C.z), d = T.d = v.length(), far = T.isBot ? 62 : 115; v.applyQuaternion(q0); if (v.z > -1 || d > far) continue
      // otro tramo de pista que pasa por detrás (o por encima): cerca en el aire, lejos por la carretera
      let s = Math.abs(q.s - this.tr.wrap(this.me.s)); if (s > L / 2) s = L - s; if (s > d + 45) continue
      T.x = .5 - v.x / v.z * f / c.aspect * .5; T.y = .5 + v.y / v.z * f * .5; if (T.x < -.05 || T.x > 1.05 || T.y < .02 || T.y > 1) continue
      T.k = cl(15 / d * big, T.isBot ? .66 : .78, 1); T.a = cl((far - d) / 12) * cl((d - 3.6) / 1.6)
    }
  }
  private finMs = 0
}
void hitKart
