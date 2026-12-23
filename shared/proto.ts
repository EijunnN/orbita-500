// Protocolo binario compacto para estados; los sucesos van en JSON.
import type { Kart } from './kart'
import type { Golpe } from './ruina'
export const MSG_STATE = 1, MSG_SNAP = 2
export const KART_BYTES = 50, ENT_BYTES = 14, SNAP_HEAD = 9
export const FL = { GROUND: 1, DR_R: 2, DR_L: 4, LV1: 8, LV2: 16, BOOST: 32, SHIELD: 64, COMET: 128, SHRINK: 256, RESP: 512, FIN: 1024, TR1: 2048, TR2: 4096, INV: 8192, BRAKE: 16384, OFF: 32768 } as const

/** Estado remoto de un kart tal y como llega por la red */
export interface NetKart {
  slot: number; flags: number; x: number; y: number; z: number; vx: number; vy: number; vz: number
  dx: number; dy: number; dz: number; ux: number; uy: number; uz: number; s: number
  driftYaw: number; steer: number; trickId: number; boostKind: number; lap: number; place: number; item: number; spinT: number; spinKind: number; rama: number; draft: number; qx: number; qy: number; qz: number; qw: number
}
export const newNet = (): NetKart => ({ slot: 0, flags: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dx: 0, dy: 0, dz: 1, ux: 0, uy: 1, uz: 0, s: 0, driftYaw: 0, steer: 0, trickId: 0, boostKind: 0, lap: 0, place: 0, item: 0, spinT: 0, spinKind: 0, rama: -1, draft: 0, qx: 0, qy: 0, qz: 0, qw: 1 })
export interface Ent { rama: number; id: number; type: number; owner: number; s: number; lat: number; h: number; aux: number }

export function flagsOf(k: Kart, fin: boolean): number {
  return (k.ground ? FL.GROUND : 0) | (k.drift > 0 ? FL.DR_R : 0) | (k.drift < 0 ? FL.DR_L : 0) | (k.driftLv & 1 ? FL.LV1 : 0) | (k.driftLv & 2 ? FL.LV2 : 0) | (k.boostT > 0 ? FL.BOOST : 0) | (k.shield > 0 ? FL.SHIELD : 0) | (k.cometT > 0 ? FL.COMET : 0) |
    (k.shrinkT > 0 ? FL.SHRINK : 0) | (k.respT > 0 || k.fallT > 0 ? FL.RESP : 0) | (fin ? FL.FIN : 0) | (k.trick & 1 ? FL.TR1 : 0) | (k.trick & 2 ? FL.TR2 : 0) | (k.invT > 0 ? FL.INV : 0) | (k.offroad ? FL.OFF : 0)
}
const c16 = (v: number) => v < -32767 ? -32767 : v > 32767 ? 32767 : Math.round(v)
const c8 = (v: number) => v < 0 ? 0 : v > 255 ? 255 : Math.round(v)
export function writeKart(d: DataView, o: number, k: Kart, lap: number, place: number, item: number, fin: boolean): number {
  d.setUint8(o, k.slot); d.setUint16(o + 1, flagsOf(k, fin)); d.setFloat32(o + 3, k.x); d.setFloat32(o + 7, k.y); d.setFloat32(o + 11, k.z)
  d.setInt16(o + 15, c16(k.vx * 200)); d.setInt16(o + 17, c16(k.vy * 200)); d.setInt16(o + 19, c16(k.vz * 200))
  d.setInt16(o + 21, c16(k.dx * 32767)); d.setInt16(o + 23, c16(k.dy * 32767)); d.setInt16(o + 25, c16(k.dz * 32767))
  d.setInt16(o + 27, c16(k.ux * 32767)); d.setInt16(o + 29, c16(k.uy * 32767)); d.setInt16(o + 31, c16(k.uz * 32767))
  d.setFloat32(o + 33, k.s); d.setInt8(o + 37, Math.round(Math.max(-1, Math.min(1, k.driftYaw)) * 120)); d.setInt8(o + 38, Math.round(k.steer * 120))
  d.setUint8(o + 39, k.trickId); d.setUint8(o + 40, k.boostKind); d.setUint8(o + 41, lap); d.setUint8(o + 42, place); d.setUint8(o + 43, item); d.setUint8(o + 44, c8(k.spinT * 100)); d.setUint8(o + 45, k.spinKind | (k.rama + 1) << 4); d.setUint8(o + 46, c8(k.draft * 200))
  d.setInt8(o + 47, Math.round(k.qx * 127)); d.setInt8(o + 48, Math.round(k.qy * 127)); d.setInt8(o + 49, Math.round(k.qz * 127))   // qw >= 0 se deduce
  return o + KART_BYTES
}
export function readKart(d: DataView, o: number, n: NetKart): number {
  n.slot = d.getUint8(o); n.flags = d.getUint16(o + 1); n.x = d.getFloat32(o + 3); n.y = d.getFloat32(o + 7); n.z = d.getFloat32(o + 11)
  n.vx = d.getInt16(o + 15) / 200; n.vy = d.getInt16(o + 17) / 200; n.vz = d.getInt16(o + 19) / 200
  n.dx = d.getInt16(o + 21) / 32767; n.dy = d.getInt16(o + 23) / 32767; n.dz = d.getInt16(o + 25) / 32767
  n.ux = d.getInt16(o + 27) / 32767; n.uy = d.getInt16(o + 29) / 32767; n.uz = d.getInt16(o + 31) / 32767
  n.s = d.getFloat32(o + 33); n.driftYaw = d.getInt8(o + 37) / 120; n.steer = d.getInt8(o + 38) / 120
  n.trickId = d.getUint8(o + 39); n.boostKind = d.getUint8(o + 40); n.lap = d.getUint8(o + 41); n.place = d.getUint8(o + 42); n.item = d.getUint8(o + 43); n.spinT = d.getUint8(o + 44) / 100; n.spinKind = d.getUint8(o + 45) & 15; n.rama = (d.getUint8(o + 45) >> 4) - 1; n.draft = d.getUint8(o + 46) / 200
  n.qx = d.getInt8(o + 47) / 127; n.qy = d.getInt8(o + 48) / 127; n.qz = d.getInt8(o + 49) / 127; n.qw = Math.sqrt(Math.max(0, 1 - n.qx * n.qx - n.qy * n.qy - n.qz * n.qz))
  return o + KART_BYTES
}
export function writeEnt(d: DataView, o: number, e: Ent) { d.setUint16(o, e.id); d.setUint8(o + 2, e.type); d.setUint8(o + 3, e.owner | (e.rama + 1) << 4); d.setFloat32(o + 4, e.s); d.setInt16(o + 8, c16(e.lat * 100)); d.setInt16(o + 10, c16(e.h * 100)); d.setUint8(o + 12, c8(e.aux * 20)); return o + ENT_BYTES }
export function readEnt(d: DataView, o: number, e: Ent) { e.id = d.getUint16(o); e.type = d.getUint8(o + 2); e.owner = d.getUint8(o + 3) & 15; e.rama = (d.getUint8(o + 3) >> 4) - 1; e.s = d.getFloat32(o + 4); e.lat = d.getInt16(o + 8) / 100; e.h = d.getInt16(o + 10) / 100; e.aux = d.getUint8(o + 12) / 20; return o + ENT_BYTES }

/** Sucesos servidor -> cliente */
export type SMsg =
  | { e: 'welcome'; slot: number; code: string }
  | { e: 'lobby'; code: string; isPublic: boolean; track: number; startsInMs: number; phase: 'lobby' | 'race' | 'results'; players: { slot: number; name: string; load: { char: number; kart: number; paint: number }; ready: boolean; host: boolean; ping: number; bot: boolean }[] }
  | { e: 'load'; track: number; laps: number; mode: string; race: number; races: number; grid: { slot: number; name: string; load: { char: number; kart: number; paint: number }; bot: boolean; pos: number }[] }
  | { e: 'start'; inMs: number }
  | { e: 'item'; item: number; count: number; roll: number }
  | { e: 'box'; i: number; slot: number }
  | { e: 'use'; slot: number; item: number; back: boolean }
  | { e: 'hit'; slot: number; by: number; item: number; kind: number; blocked: boolean }
  | { e: 'golpe'; g: Golpe }
  | { e: 'boom'; r: number; s: number; lat: number; item: number }
  | { e: 'lap'; slot: number; lap: number; ms: number }
  | { e: 'fin'; slot: number; place: number; ms: number }
  | { e: 'results'; rows: ResRow[]; race: number; races: number }
  | { e: 'pong'; t: number; now: number }
  | { e: 'err'; msg: string } | { e: 'taken'; slot: number }
export interface ResRow { slot: number; name: string; char: number; ms: number; bestLapMs: number; points: number; total: number; bot: boolean; dnf: boolean }
export type CMsg =
  | { c: 'loadout'; load: { char: number; kart: number; paint: number } } | { c: 'name'; name: string }
  | { c: 'ready'; r: boolean } | { c: 'track'; track: number } | { c: 'start' } | { c: 'loaded' }
  | { c: 'use'; back: boolean } | { c: 'atajo'; n: number } | { c: 'golpe'; x: number; y: number; z: number; r: number; p: number; m: number; k: number } | { c: 'next' } | { c: 'ping'; t: number }
