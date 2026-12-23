// Dónde vive la sala: en la página (solitario) o al otro lado de un WebSocket.
import { Room, type RoomOpts } from '../../shared/room'
import type { CMsg, SMsg } from '../../shared/proto'
import type { Loadout } from '../../shared/types'
export interface Session { slot: number; local: boolean; ping: number; onMsg: (m: SMsg) => void; onSnap: (d: DataView) => void; onClose: (why: string) => void; send(m: CMsg): void; state(b: Uint8Array): void; tick(dt: number): void; close(): void; paused: boolean }
const nop = () => { }
export class LocalSession implements Session {
  slot = 0; local = true; ping = 0; onMsg: (m: SMsg) => void = nop; onSnap: (d: DataView) => void = nop; onClose: (w: string) => void = nop; room: Room; paused = false; private acc = 0
  constructor(o: Partial<RoomOpts>, name: string, load: Loadout) {
    this.room = new Room({ code: 'SOLO', solo: true, snapEvery: 1, ...o })
    queueMicrotask(() => { this.slot = this.room.join({ send: d => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.e === 'welcome') this.slot = m.slot; this.onMsg(m) } else this.onSnap(new DataView(d.buffer, d.byteOffset, d.byteLength)) } }, name, load); this.room.begin() })
  }
  send(m: CMsg) { this.room.message(this.slot, m) }
  state(b: Uint8Array) { this.room.state(this.slot, new DataView(b.buffer, b.byteOffset, b.byteLength)) }
  tick(dt: number) { if (this.paused) return; this.acc += dt; let n = 0; while (this.acc >= 1 / 60 && n++ < 6) { this.acc -= 1 / 60; this.room.tick(1 / 60) } if (n >= 6) this.acc = 0 }
  close() { this.onMsg = nop as any; this.onSnap = nop as any }
}
export class NetSession implements Session {
  slot = -1; local = false; ping = 60; onMsg: (m: SMsg) => void = nop; onSnap: (d: DataView) => void = nop; onClose: (w: string) => void = nop; paused = false; private ws: WebSocket; private q: string[] = []; private pt = 0; private done = false
  /** hora de carrera del servidor estimada (ms) - performance.now() */
  offset = NaN
  constructor(path: string) {
    this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + path); this.ws.binaryType = 'arraybuffer'
    this.ws.onopen = () => { for (const m of this.q) this.ws.send(m); this.q.length = 0 }
    this.ws.onmessage = e => { if (typeof e.data === 'string') { const m = JSON.parse(e.data); if (m.e === 'welcome') this.slot = m.slot; if (m.e === 'pong') { const now = performance.now(), rtt = now - m.t; this.ping = this.ping * .7 + rtt * .3; const o = m.now + rtt / 2 - now; if (m.now > -90000) this.offset = isNaN(this.offset) || Math.abs(this.offset - o) > 400 ? o : this.offset * .85 + o * .15; return } this.onMsg(m) } else this.onSnap(new DataView(e.data)) }
    this.ws.onclose = e => { if (!this.done) this.onClose(e.reason || 'Se cortó la conexión') }
    this.ws.onerror = () => { }
  }
  send(m: CMsg) { const j = JSON.stringify(m); if (this.ws.readyState === 1) this.ws.send(j); else if (this.ws.readyState === 0) this.q.push(j) }
  state(b: Uint8Array) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 4096) this.ws.send(b as any) }
  tick(dt: number) { this.pt -= dt; if (this.pt <= 0) { this.pt = 1; this.send({ c: 'ping', t: performance.now() }) } }
  close() { this.done = true; this.ws.close() }
}
