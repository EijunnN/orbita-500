// FRAGUA — rock industrial a 140 en Re menor con toques frigios (Mib) y tritono; guitarras dobladas, yunques y máquinas.
import { ampHi, ANVIL, modal } from '../inst'
import { bell, choir, ebass, heavy, KIT, lead, leadGtr, pad, synBass } from '../patches'
import { Song, bass, chords, comp4, harmC, line, scale, shift, snap, vary, voicing, type Ev } from '../song'
import { comp, drive, eq, pump, sat, sec, SR, Svf, rng } from '../dsp'

const A = 'D5 | D5 | D5 | D5 | A#5 | C5 | Dm | A', B = 'Dm | A# | F | C | Gm | Dm/F | D# | A'
const R1 = `D2+A2m!:2 D2+A2m:1 D2+A2m:1 F2+C3:2 D2+A2m:2 D2+A2m:1 D2+A2m:1 G#2+D#3:2 G2+D3:2 F2+C3:2`, R2 = `D2+A2m!:2 D2+A2m:1 D2+A2m:1 F2+C3:2 D2+A2m:2 C2+G2:2 D2+A2m:2 D#2+A#2:4`
const chug = (r: string, f: string) => `${r}+${f}!:4 ${r}+${f}m:1 ${r}+${f}m:1 ${r}+${f}:2 ${r}+${f}m:2 ${r}+${f}m:1 ${r}+${f}m:1 ${r}+${f}:4`
const RIFF_A = `${R1} | ${R2} | ${R1} | ${R2} | ${chug('A#2', 'F3')} | ${chug('C3', 'G3')} | ${chug('D3', 'A3')} | A2+E3!:6 A2+E3m:2 A2+E3!:4 C#3+A3:4`
const RIFF_B = [['D3', 'A3'], ['A#2', 'F3'], ['F2', 'C3'], ['C3', 'G3'], ['G2', 'D3'], ['F2', 'C3'], ['D#3', 'A#3'], ['A2', 'E3']].map(([a, b]) => `${a}+${b}!:6 ${a}+${b}m:2 ${a}+${b}:4 ${a}+${b}m:1 ${a}+${b}m:1 ${a}+${b}:2`).join(' | ')
const MEL_A = `D5!:6 C5~:2 A4:4 C5:4 | A4:6 G4~:2 F4:8 | D5!:6 C5~:2 A4:4 D5:4 | F5:6 D#5~:2 D5:8 |
  F5!:4 D5:4 A#4:4 D5:4 | E5:6 G5~:2 E5:4 C5:4 | F5!:6 E5:2 D5:4 A4:4 | C#5:6 E5~:2 A4:8`
const MEL_A2 = `A5!:6 G5~:2 F5:4 D5:4 | D5:6 D#5:2 D5~:2 A4:6 | A5!:6 G5~:2 F5:4 A5:4 | C6:4 A#5~:4 A5:8 |
  F5!:4 D5:4 F5:4 A#5~:4 | G5:6 A5~:2 G5:4 E5:4 | F5!:4 G5:2 F5:2 D5:4 A4:4 | C#5:4 E5:4 A5~:8`
const MEL_B = `A5!:6 G5:2 F5:4 D5:4 | F5:8 D5:4 F5:4 | A5!:6 G5:2 F5:4 C5:4 | G5:8 E5:4 C5:4 | A#5!:6 A5:2 G5:4 D5:4 | A5:6 G5:2 F5:4 A5:4 | G5!:6 F5:2 D#5:4 G5:4 | A5:4 G5:4 E5:4 C#5:4`
const CALL = `-:16 | -:8 D3+A3:2 F3+C4:2 G#3+D#4!:4 | -:16 | -:8 D3+A3:2 C3+G3:2 D#3+A#3!:4 | -:16 | -:16 | -:16 | -:16`
const X_A = `D6!:2 -:2 D6:1 D#6:1 D6:2 A5:2 -:2 G#5:2 A5:2 | D6!:2 -:2 F6:1 D#6:1 D6:2 A5:4 -:4 | D6!:2 -:2 D6:1 D#6:1 D6:2 F6:2 -:2 D6:2 A5:2 | G#5!:2 A5:2 D6:2 D#6:2 D6:8 |
  A#5!:2 D6:2 F6:2 D6:2 A#5:2 D6:2 F6:4 | C6!:2 E6:2 G6:2 E6:2 C6:2 E6:2 G6:4 | A5!:2 D6:2 F6:2 D6:2 A5:2 D6:2 F6:4 | A5!:2 C#6:2 E6:2 C#6:2 A5:1 C#6:1 E6:1 G6:1 A6:4`

/** Golpe de forja: yunque modal + chasquido saturado */
const anvil = (f: number, len: number, seed: number, g = 1.6) => drive(modal(f, sec(len), ANVIL, { strike: 1.2, seed }), false, v => Math.tanh(v * g))
/** Vapor / pistón */
const steam = (len: number, seed: number) => { const x = new Float32Array(sec(len)), R = rng(seed), b = new Svf(3000, 0.6); for (let i = 0; i < x.length; i++) { const t = i / SR; if (!(i & 31)) b.set(2200 + 5200 * Math.exp(-t / 0.08), 0.7); b.run(R() * 2 - 1); x[i] = b.band * Math.min(1, t / 0.01) * Math.exp(-t / (len * 0.28)) } return x }

export function fragua() {
  const s = new Song('fragua', 140, 44), x = new Song('fragua_x', 140, 44), k = KIT.rock(), p = KIT.perc(), Dm = scale('D', 'minor')
  const C = 'D5 | D5 | A#maj7 | C6 | D5 | D5 | D# | A7', secs = [chords('D5 | D5 | D5 | D5'), chords(A), chords(B), chords(A), chords(C), chords(B)], at = [0, 4, 12, 20, 28, 36]
  const an = vary(3, q => anvil(587.3, 0.7, q)), an2 = vary(3, q => anvil(880, 0.4, q)), pipe = vary(3, q => anvil(220, 0.6, q, 2.2)), st = vary(3, q => steam(0.5, q))
  const beat = (b: number, n: number, K: string, S: string, H: string, o = '') => { s.drum('kit', 'k', k.k, K, b, n); s.drum('kit', 's', k.s, S.replace(/g/g, '.'), b, n); s.drum('kit', 'g', k.g, S.replace(/[^g ]/g, '.'), b, n, { gain: 1.2 }); s.drum('kit', 'h', k.h, H, b, n, { gain: 0.42, pan: 0.35 }); if (o) s.drum('kit', 'o', k.o, o, b, n, { gain: 0.34, pan: 0.35 }) }
  beat(0, 3, 'X..x..x.X..x..x.', '................', '................'); beat(3, 1, 'X..x..x.X.......', '........x.x.xxXX', '................')
  const KA = 'X.xx..x.X.xx..x. X.xx..x.X..x..X.', KB = 'X.....x.X.x...x. X..x..x.X.x.....'
  beat(4, 7, KA, '....X.......X... ....X.......X.g.', 'x.x.x.x.x.x.x.x.'); beat(11, 1, 'X.....X.X.......', '....X...........', 'x.x.x.x.........'); beat(12, 7, KB, '....X.......X..g', '................', 'x...x...x...x...'); beat(19, 1, 'X...X...X...X...', '....X.....x.x.xx', '................')
  beat(20, 7, KA, '....X.......X... ....X..g....X.x.', 'x.xgx.xgx.xgx.xg'); beat(27, 1, 'X.....X.........', '....X...X...XXXX', '................'); beat(28, 4, 'X.....X.........', '........X.......', 'x...x...x...x...'); beat(32, 2, 'X...X...X...X...', '................', 'x.x.x.x.x.x.x.x.'); beat(34, 1, 'X...X...X...X...', 'o...o...o.o.o.o.', '................'); beat(35, 1, 'X.X.X.X.XXXXX...', 'xxxxxxxxXXXX....', '................')
  beat(36, 7, KB, '....X.......X..g', '................', 'x...x...x...x...'); beat(43, 1, 'X...X...X.......', '....X...X.......', '................')
  for (const [b, r] of [[11, 1], [19, 0], [27, 0], [43, 1]] as const) { s.drum('kit', 't1', k.t1, r ? '........xxx.....' : 'x.x.............', b, 1, { gain: 0.8, pan: 0.45 }); s.drum('kit', 't2', k.t2, r ? '...........xx...' : '....x.x.........', b, 1, { gain: 0.85 }); s.drum('kit', 't3', k.t3, r ? '.............XXX' : '........x.......', b, 1, { gain: 1, pan: -0.4 }) }
  for (const b of [4, 8, 12, 16, 20, 24, 28, 36, 40]) s.drum('kit', 'c', k.c, 'X...............', b, 1, { gain: 0.5, pan: b & 4 ? -0.45 : 0.45 }); s.drum('kit', 'c', k.c, 'x.......x.......', 36, 8, { gain: 0.22, pan: 0.4 })
  // la fundición: yunque en 2 y 4, tubo en tresillo cruzado, vapor
  s.drum('metal', 'an', an, '....X.......X...', 0, 28, { gain: 0.8, pan: -0.25 }); s.drum('metal', 'an', an, '....X.......X...', 36, 8, { gain: 0.7, pan: -0.25 }); s.drum('metal', 'a2', an2, '..x..x..x..x..x.', 0, 12, { gain: 0.35, pan: 0.6 }); s.drum('metal', 'a2', an2, '..x..x..x..x..x.', 20, 16, { gain: 0.35, pan: 0.6 }); s.drum('metal', 'pp', pipe, 'x..x..x...x..x..', 0, 4, { gain: 0.6, pan: 0.2 }); s.drum('metal', 'pp', pipe, 'X..x..x...x.x...', 28, 7, { gain: 0.8, pan: 0.2 })
  s.drum('metal', 'st', st, '..............X.', 0, 44, { gain: 0.5, pan: -0.55 }); s.drum('metal', 'an', an, 'X...............', 28, 8, { gain: 0.9 })
  // guitarras dobladas
  const gt = (e: Ev[], b: number) => { s.play('gL', e, b, heavy(11), { hum: 0.003 }); s.play('gR', e, b, heavy(907), { hum: 0.004, late: 0.007 }) }
  gt(line(`${R1} | ${R2} | ${R1} | D2+A2m!:2 D2+A2m:1 D2+A2m:1 F2+C3:2 D2+A2m:2 D#2+A#2~!:8`), 0); gt(line(RIFF_A), 4); gt(line(RIFF_B), 12); gt(line(RIFF_A), 20); gt(line(RIFF_B), 36)
  gt(line(`D2+A2!:14 D2+A2m:2 | D2+A2!:8 G#2+D#3:4 G2+D3:4 | A#2+F3!:14 A#2+F3m:2 | C3+G3!:8 C3+G3:8 | ${R1} | ${R1} | D#2+A#2!:4 D#2+A#2m:2 D#2+A#2m:2 D#2+A#2:4 F2+C3:4 | A2+E3!:16`), 28)
  // bajo: dobla la raíz del riff con púa y un sub sintetizado
  const low = (t: string): Ev[] => line(t).map(e => { let n = e.n[0]!; while (n > 42) n -= 12; return { ...e, n: [n], m: e.m.replace('m', '') } }), bs = ebass({ bright: 0.7, sub: 0.9 }), sb = synBass({ cut: 240, env: 2.6, drive: 2.4, q: 1.2, sub: 0.3 })
  for (const [t, b] of [[`${R1} | ${R2} | ${R1} | ${R2}`, 0], [RIFF_A, 4], [RIFF_B, 12], [RIFF_A, 20], [RIFF_B, 36]] as const) { s.play('bass', low(t), b, bs); s.play('sbass', low(t), b, sb) }
  { const c = secs[4]!, e = snap(bass(c, ['1!:6 1:2 -:8', '1!:6 1:2 -:4 b5:2 4:2', '1!:6 1:2 -:8', '1!:6 1:2 -:4 5:2 1:2', '1!:2 1:1 1:1 b3:2 1:2 1:1 1:1 b5:2 4:2 b3:2', '1!:2 1:1 1:1 b3:2 1:2 1:1 1:1 b5:2 4:2 b3:2', '1!:2 1:2 1:2 1:2 1:2 1:2 1:2 1:2', '1!:2 1:2 1:2 1:2 3:2 3:2 5:2 5:2'], 26), c, [...Dm, 8, 3]); s.play('bass', e, 28, bs); s.play('sbass', e, 28, sb) }
  // solista
  const L = leadGtr(3), L2 = leadGtr(77), H = scale('D', 'minor')
  s.play('lead', line(MEL_A), 4, L); s.play('lead', line(MEL_B), 12, L); s.play('lead', line(MEL_A2), 20, L); s.play('lead', line(MEL_B), 36, L); s.play('lead2', harmC(line(MEL_A2), secs[3]!, H, -1), 20, L2); s.play('lead2', harmC(line(MEL_B), secs[5]!, H, -1), 36, L2)
  s.play('lead', line(`-:16 | -:8 D4:4 D#4~:4 | F4:12 D4~:4 | E4:8 G4~:8 | A4:12 G#4~:4 | A4:12 C5~:4 | A#4:8 G4:4 A#4:4 | C#5:8 E5~:8`), 28, L)
  s.play('syn', line(CALL), 0, lead({ cut: 700, env: 2.5, drive: 1.5 })); s.play('syn', line(CALL), 28, lead({ cut: 700, env: 2.5, drive: 1.5 }))
  s.play('choir', comp4(secs[2]!, voicing(secs[2]!, 60, false, 3), 'x---------------'), 12, choir(['o', 'a'], { a: 0.1 })); s.play('choir', comp4(secs[5]!, voicing(secs[5]!, 64, false, 3), 'x---------------'), 36, choir(['o', 'a'], { a: 0.1 })); s.play('choir', comp4(secs[4]!, voicing(secs[4]!, 57, false, 3), 'x---------------'), 28, choir(['u', 'o']))
  s.play('pad', comp4(secs[4]!, voicing(secs[4]!, 57), 'x---------------'), 28, pad({ cut: 500 })); s.play('pad', comp4(secs[2]!, voicing(secs[2]!, 57), 'x---------------'), 12, pad({ cut: 700, a: 0.05 })); s.play('pad', comp4(secs[5]!, voicing(secs[5]!, 57), 'x---------------'), 36, pad({ cut: 800, a: 0.05 }))

  for (const [n, R] of [['gL', 0], ['gR', 1]] as const) { const t = s.tr(n); ampHi(t.l, true, 30, 105); if (R) { t.r.set(t.l); t.l.fill(0) } else t.r.fill(0) }
  for (const n of ['lead', 'lead2']) { const t = s.tr(n); ampHi(t.l, true, 20, 160); t.r.set(t.l) }
  drive(s.tr('bass').l, true, v => Math.tanh(v * 2.6) * 0.7 + v * 0.3); s.tr('bass').r.set(s.tr('bass').l); comp(s.tr('bass'), { th: -20, ratio: 4 }); const K = s.hits['k']!; pump(s.tr('sbass'), K, 0.5, 0.06); pump(s.tr('bass'), K, 0.3, 0.05); sat(s.tr('metal'), 1.5); eq(s.tr('metal'), ['peak', 3300, 0.8, -4])
  s.mix('kit', { lufs: -17, bus: 'drums', rev: 0.12 }); s.mix('metal', { lufs: -23.5, bus: 'drums', rev: 0.25 }); s.mix('gL', { lufs: -20.5, rev: 0.05 }); s.mix('gR', { lufs: -20.5, rev: 0.05 }); s.mix('bass', { lufs: -20, eq: [['hp', 34], ['peak', 700, 0.8, 2], ['lp', 5000]] }); s.mix('sbass', { lufs: -23, eq: [['hp', 32]] })
  s.mix('lead', { lufs: -18, rev: 0.16, dly: 0.2, eq: [['hp', 220], ['peak', 1500, 0.8, 1.5], ['peak', 3200, 1, -2]] }); s.mix('lead2', { lufs: -22.5, rev: 0.2, dly: 0.15, pan: 0.4, eq: [['hp', 220], ['peak', 3200, 1, -2]] })
  s.mix('syn', { lufs: -26, rev: 0.2, dly: 0.3, pan: -0.3 }); s.mix('choir', { lufs: -24, rev: 0.4, eq: [['hp', 200]] }); s.mix('pad', { lufs: -28, rev: 0.2, width: 1.4, eq: [['hp', 160]] })
  const main = s.master({ rev: { t60: 1.9, damp: 4800, size: 1.3 }, dlySteps: 6, dlyFb: 0.32, drumSat: 1.5, eq: [['peak', 380, 0.8, -2], ['hs', 7500, 0.7, 3], ['peak', 2900, 1, -1]] })

  x.drum('perc', 'h', k.h, 'xxxxxxxxxxxxxxxx', 0, 44, { gain: 0.4 }); x.drum('perc', 'a2', an2, 'X..x..x.X..x..x.', 0, 44, { gain: 0.45 }); x.drum('perc', 'o', k.o, '..x...x...x...x.', 0, 44, { gain: 0.4 }); x.drum('perc', 't', k.t2, 'x..x..x...x...xx', 0, 44, { gain: 0.45 }); x.drum('perc', 'cl', p.clap, '....X.......X...', 0, 44, { gain: 0.7 })
  const Lx = lead({ t: 'pulse', cut: 1700, env: 1.6, sub: 0, drive: 1.6, pw: 0.2 }), bb = bell('bell'), both = (e: Ev[], b: number, g = 1) => { x.play('lead', e, b, Lx, { gain: g }); x.play('bells', e, b, bb, { gain: g }) }
  both(line(X_A).filter(e => e.t < 64), 0); both(line(X_A), 4); both(harmC(line(MEL_B, 12), secs[2]!, H, -1), 12, 0.9); both(line(X_A), 20); both(line(`D6:2 D6:2 -:4 D6:2 D#6:2 -:4 | D6:2 D6:2 -:4 G#5:4 A5:4 | D6:2 D6:2 -:4 F6:4 D6:4 | C6:2 E6:2 G6:4 E6:4 C6:4 | D6:1 D6:1 D6:2 A5:4 D6:1 D6:1 D6:2 F6:4 | D6:1 D6:1 D6:2 A5:4 G#5:2 A5:2 D6:4 | D#6:2 G6:2 A#6:4 G6:2 D#6:2 A#5:4 | A5:2 C#6:2 E6:2 G6:2 A6:8`), 28)
  both(shift(line(MEL_B), 12), 36, 0.8)
  x.mix('perc', { lufs: -20, bus: 'drums', rev: 0.12 }); x.mix('lead', { lufs: -22.5, rev: 0.2, dly: 0.2, eq: [['hp', 500], ['peak', 3000, 0.8, -4]] }); x.mix('bells', { lufs: -24, rev: 0.3, eq: [['hp', 500], ['peak', 3000, 0.8, -2]] })
  return { song: s, x, main, stem: x.master({ target: -20, rev: { t60: 1.6 } }), prog: secs.flatMap((c, i) => c.map(q => ({ ...q, t: q.t + at[i]! * 16 }))) }
}
