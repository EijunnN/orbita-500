import { Room } from '../shared/room'
import { DT } from '../shared/kart'
// Atajos: bots obligados a intentarlo (o a evitarlo, con «no»). bun tools/atajos.ts <pista> [no]
const q = +process.argv[2], quiere = process.argv[3] !== 'no', H: any = {}
for (let sd = 0; sd < 2; sd++) { const r = new Room({ code: 'X', track: q, laps: 3, seed: 77 + sd * 991, difficulty: 1 }) as any; r.begin(); for (const s of r.slots) Object.defineProperty(s.brain, 'va', { get: () => quiere, set() {} })
  const P = Array(8).fill(null); let n = 0; while (r.phase !== 'results' && n++ < 26000) { r.tick(DT); r.slots.forEach((s: any, i: number) => { const k = s.kart, tr = r.tr
    for (const a of tr.atajos) { const d = tr.delta(k.s, a.s0), J = a.a.junta ?? 78, h = H[a.i] ??= { pasa: 0, entra: 0, pad: 0, turboMuro: 0, lat: {} as any, air: 0 }
      if (d < 40 && d > 30 && !P[i]) P[i] = { a: a.i, pad: false, b: false, m: 99, air: false }
      const p = P[i]; if (!p || p.a !== a.i) continue
      if (k.boostT > .9) p.pad = true; if (d < 0 && d > -J && k.rama < 0) { const L = a.a.l0 < 0 ? tr.limL(tr.idx(k.s)) : tr.limR(tr.idx(k.s)); p.m = Math.min(p.m, L - Math.abs(k.lat) * Math.sign(k.lat * a.a.l0)); if (k.boostT > 0) p.b = true; if (!k.ground) p.air = true }
      if (d < -J || k.rama === a.i) { h.pasa++; if (k.rama === a.i) h.entra++; else { if (p.pad) h.pad++; if (p.b) h.turboMuro++; if (p.air) h.air++; const c = Math.round(p.m); h.lat[c] = (h.lat[c] ?? 0) + 1 } P[i] = null } } }) } }
for (const i in H) console.log(`pista ${q} atajo ${i}: ${H[i].entra} de ${H[i].pasa} entran; los que no, ${H[i].turboMuro} llevaban turbo`, JSON.stringify(H[i].lat))
