import { Room } from '../shared/room'
const q = +(process.argv[2] ?? 0), t0 = performance.now(); const ev: Record<string, number> = {}
const r = new Room({ code: 'T', track: q, solo: true, difficulty: +(process.argv[3] ?? 1), mode: 'quick', seed: 7 })
r.join({ send(d) { if (typeof d === 'string') { const m = JSON.parse(d); ev[m.e] = (ev[m.e] ?? 0) + 1; if (m.e === 'fin') console.log('fin', r.slots[m.slot].name, m.place, (m.ms / 1000).toFixed(2)); if (m.e === 'results') console.log(m.rows.map((x: any) => x.name + ' ' + (x.ms / 1000).toFixed(1)).join(', ')) } } }, 'yo', { char: 0, kart: 0, paint: 0 })
r.begin(); r.slots[0].loaded = true; let n = 0
import { newBrain } from '../shared/bot'
r.slots[0].brain = newBrain(0.9, 1)
while (r.phase !== 'results' && n < 60 * 300) { r.tick(); n++ }
console.log(ev, 'ticks', n, 'ms/tick', ((performance.now() - t0) / n).toFixed(4))
