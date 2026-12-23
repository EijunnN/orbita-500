// Afinación de los timbres: mide la fundamental por autocorrelación e informa del error en cents.
import { mtof, SR, St } from './dsp'
import * as P from './patches'
const mono = (x: Float32Array | St) => (x instanceof St ? x.l.map((v, i) => v + x.r[i]!) : x)
function pitch(x: Float32Array, f: number) {
  const a = Math.round(0.18 * SR), n = 8192, p0 = SR / f; let best = 0, bl = 0; const ac = (l: number) => { let s = 0, e1 = 0, e2 = 0; for (let i = 0; i < n; i++) { const u = x[a + i]!, v = x[a + i + l]!; s += u * v; e1 += u * u; e2 += v * v } return s / Math.sqrt(e1 * e2 + 1e-12) }
  const m = Math.max(1, Math.round(4 * f / 200)) // varios periodos para más resolución
  for (let l = Math.floor(p0 * m * 0.97); l <= p0 * m * 1.03; l++) { const v = ac(l); if (v > best) { best = v; bl = l } }
  const y0 = ac(bl - 1), y1 = ac(bl), y2 = ac(bl + 1), d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2)); return 1200 * Math.log2(SR * m / (bl + d) / f)
}
const L: Record<string, [P.Patch, number[]]> = {
  twang: [P.twang(), [40, 52, 64, 76]], heavy: [P.heavy(), [38, 50, 62]], leadGtr: [P.leadGtr(), [62, 74, 81]], ebass: [P.ebass(), [28, 36, 43]], clav: [P.clav(), [48, 60, 72]], brass: [P.brass({ low: false }), [60, 72, 79]], rhodes: [P.rhodes(), [57, 69]],
  vibes: [P.vibes(), [72, 84]], bell: [P.bell(), [78]], lead: [P.lead({ sub: 0 }), [60, 72]], synBass: [P.synBass(), [28, 38]], theremin: [P.theremin(), [69]], organ: [P.organP('jazz'), [60]], choir: [P.choir(), [60]],
}
for (const [k, [p, ns]] of Object.entries(L)) console.log(k.padEnd(9), ns.map(n => { const x = mono(p({ t: 0, d: 8, n: [n], v: 0.8, m: '', from: 0 }, SR * 0.8, 1)); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); return `${n}: ${pitch(x, mtof(n)).toFixed(1)}c pk${pk.toFixed(2)}` }).join('  '))
