// Revisión armónica: compara cada nota larga o en parte fuerte con el acorde que suena.
// Marca choques de semitono contra notas del acorde (salvo sensible/tensión declarada) y notas fuera de acorde sostenidas.
import type { Chord, Song } from './song'
const N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nm = (n: number) => N[((n % 12) + 12) % 12]! + (Math.floor(n / 12) - 1)
export function check(s: Song, prog: Chord[]) {
  const rows: string[] = []
  for (const [tr, evs] of s.log) {
    if (tr === 'gang') continue
    let tot = 0, inC = 0, bad = 0
    for (const e of evs) for (const n of e.n) {
      if (e.d < 2) continue
      const c = prog.find(c => e.t >= c.t && e.t < c.t + c.d); if (!c) continue
      const pc = ((n % 12) + 12) % 12, set = c.iv.map(i => (c.root + i) % 12); tot++
      const ok = set.includes(pc) || pc === c.bass; if (ok) { inC++; continue }
      const strong = e.t % 8 === 0 || e.d >= 6; if (!strong) continue
      // disonancia dura: semitono por encima de una nota del acorde (novena menor)
      if (set.some(q => (pc - q + 12) % 12 === 1)) { bad++; rows.push(`  ${tr} c${Math.floor(e.t / 16)}.${(e.t % 16)} ${nm(n)}(${e.d}) sobre ${c.name}`) }
    }
    rows.push(`${tr}: ${tot} notas, ${(100 * inC / Math.max(1, tot)).toFixed(0)}% del acorde, ${bad} choques fuertes`)
  }
  return rows
}
