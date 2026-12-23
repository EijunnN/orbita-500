// GLACIAL — "Campanas en la cola del cometa": breakbeat a 138, Si menor / Re mayor, campanas FM/modales, bajo gordo.
import { bell, choir, KIT, lead, pad, reese, synBass, bell as bl } from '../patches'
import { Song, bass, chords, comp4, harmC, line, scale, shift, snap, voicing } from '../song'
import { chorus, comp, pump, sat } from '../dsp'

const A = 'Bm9 | Gmaj7 | Dadd9 | A/C# | Bm9 | Gmaj7 | Em9 | F#7', B = 'G | A | Bm7 | D/F# | G | A | F#7/A# | Bm7', C = 'Gmaj7 | % | Em9 | % | Bm9 | % | F#7sus4 | F#7'
const MEL_A = `F#5!:3 B5:3 C#6:2 D6:4 C#6:4 | B5:6 A5:2 B5:4 G5:4 | F#5!:3 A5:3 B5:2 A5:4 F#5:4 | E5:6 F#5:2 E5:4 C#5:4 |
  F#5!:3 B5:3 C#6:2 D6:4 E6:4 | F#6:6 E6:2 D6:4 B5:4 | G5!:3 B5:3 D6:2 C#6:4 B5:4 | C#6:6 B5:2 A#5:8`
const MEL_A2 = `F#5!:3 B5:3 C#6:2 D6:4 C#6:4 | B5:3 D6:3 F#6:2 E6:4 D6:4 | C#6!:3 A5:3 F#5:2 A5:4 D6:4 | C#6:6 B5:2 A5:4 E5:4 |
  F#5!:3 B5:3 C#6:2 D6:4 E6:4 | F#6:6 G6:2 F#6:4 D6:4 | E6!:3 D6:3 B5:2 G5:4 B5:4 | A#5:4 C#6:4 F#6:8`
const MEL_B = `D5!:6 B4:2 G4:4 B4:4 | C#5:6 A4:2 E4:4 A4:4 | B4!:4 C#5:4 D5:4 F#5:4 | E5~:6 D5:2 A4:8 |
  D5!:6 B4:2 G4:4 B4:4 | C#5:6 E5~:2 C#5:4 A4:4 | A#4!:4 C#5:4 F#5~:4 E5:4 | D5:6 C#5:2 B4:8`
const CNT_A = `D5:12 F#5~:4 | D5:8 B4~:8 | A4:12 F#4~:4 | E4:12 A4~:4 | D5:12 B4~:4 | B4:8 D5~:8 | G4:8 B4~:8 | A#4:8 C#5~:8`
const BOX = `D6:4 B5:4 F#5:8 | -:16 | G5:4 B5:4 D6:8 | F#6:12 -:4 | D6:4 C#6:4 F#5:8 | -:8 B5:4 D6:4 | C#6:4 B5:4 F#5:8 | A#5:4 C#6:4 F#6:8`
// eco de campanillas entre frases (no arpegio: responde a la melodía)
const RESP = `-:16 | -:8 D6:1 F#6:1 G6:2 -:4 | -:16 | -:8 A6:1 E6:1 C#6:2 -:4 | -:16 | -:12 F#6:1 B6:1 D7:2 | -:16 | -:8 F#6:2 E6:2 C#6:2 A#5:2`
const X_A = `B5:1 C#6:1 D6:1 F#6:1 -:4 B6:2 F#6:2 D6:2 F#6:2 | G6!:2 D6:2 B5:2 D6:2 -:4 F#6:1 G6:1 F#6:1 D6:1 | A6!:2 F#6:2 D6:2 F#6:2 -:4 D6:1 E6:1 F#6:1 A6:1 | E6!:2 C#6:2 A5:2 C#6:2 E6:4 -:4 |
  B5:1 C#6:1 D6:1 F#6:1 -:4 B6:2 F#6:2 D6:2 F#6:2 | D6!:2 B5:2 G5:2 B5:2 D6:2 G6:2 B6:4 | G6!:2 E6:2 B5:2 E6:2 G6:2 F#6:2 E6:2 D6:2 | C#6!:2 F#5:2 A#5:2 C#6:2 E6:2 F#6:2 A#6:4`
const BA = ['1!:3 1.:1 -:2 1:2 -:2 b7:1 1:1 -:2 5:2', '1!:3 8.:1 -:2 1:2 -:2 5:2 b7:2 8~:2'], BB = ['1!:4 1.:2 1:2 -:2 5:2 8:2 5:2', '1!:4 1.:2 1:2 -:2 8:2 5~:2 3~:2']

export function glacial() {
  const s = new Song('glacial', 138, 44, 0.1), x = new Song('glacial_x', 138, 44, 0.1), k = KIT.brk(), p = KIT.perc(), D = scale('D', 'major')
  const secs = [chords('Bm9 | Gmaj7 | Em9 | F#7'), chords(A), chords(A), chords(B), chords(C), chords(B)], at = [0, 4, 12, 20, 28, 36]
  const brk = (b: number, n: number, v: 0 | 1 | 2) => {
    const K = ['X.X.......XX.... X.X.......X..X..', 'X..x..X...x..... X.X...x...XX....', 'X.X.....x.XX.... X..x..X...x.x...'][v]!, S = ['....X..g.g..X..g ....X..g.g...gX.', '....X..g.g..X.g. ....X..g..g.X..x', '....X..g.g..X..g .g..X..g.g..X.xx'][v]!
    s.drum('kit', 'k', k.k, K, b, n); s.drum('kit', 's', k.s, S.replace(/g/g, '.'), b, n); s.drum('kit', 'g', k.g, S.replace(/[^g ]/g, '.'), b, n, { gain: 1.5 })
    s.drum('kit', 'h', k.h, 'x.xgx.x.xgx.x.xg', b, n, { gain: 0.42, pan: 0.3 }); s.drum('kit', 'r', k.r, 'x...x...x...x...', b, n, { gain: 0.32, pan: -0.35 }); s.drum('kit', 'o', k.o, '......x.........', b, n, { gain: 0.35, pan: 0.3 })
  }
  s.drum('kit', 'h', k.h, 'x.xgx.x.xgx.x.xg', 0, 4, { gain: 0.42, pan: 0.3 }); s.drum('kit', 'k', k.k, 'X.........X.....', 0, 3); s.drum('kit', 's', k.s, '................ ................ ................ ....x..x..x.xxXX', 0, 4)
  brk(4, 7, 0); brk(12, 7, 1); brk(20, 7, 2); brk(36, 8, 2)
  for (const [b, f] of [[11, 0], [19, 1], [27, 0]] as const) { s.drum('kit', 'k', k.k, 'X.X.....x.......', b, 1); s.drum('kit', 's', k.s, f ? '....X..x..x.xxxx' : '....X..x.xx..xxX', b, 1); s.drum('kit', 't1', k.t1, '........x.......', b, 1, { gain: 0.7, pan: 0.4 }); s.drum('kit', 't2', k.t2, '...........x....', b, 1, { gain: 0.8, pan: -0.3 }); s.drum('kit', 'h', k.h, 'x.x.x.x.........', b, 1, { gain: 0.42, pan: 0.3 }) }
  s.drum('kit', 'k', k.k, 'X...............', 28, 4); s.drum('kit', 's', k.s, '........x.......', 30, 3, { gain: 0.8 }); s.drum('kit', 'h', k.h, 'x...x...x...x.x.', 30, 5, { gain: 0.34 }); s.drum('kit', 'k', k.k, 'X...X...X...X...', 33, 2); s.drum('kit', 's', k.s, 'o...o...o.o.o.o. oooooooorrrrXXXX', 34, 2)
  for (const b of [4, 12, 20, 24, 28, 36, 40]) s.drum('kit', 'c', k.c, 'X...............', b, 1, { gain: 0.4, pan: b & 4 ? 0.4 : -0.4 })
  s.drum('perc', 'shk', p.shk, 'gxogxgoxgxogxgox', 4, 24, { gain: 0.7, pan: 0.5 }); s.drum('perc', 'shk', p.shk, 'gxogxgoxgxogxgox', 36, 8, { gain: 0.7, pan: 0.5 }); s.drum('perc', 'clap', p.clap, '............x...', 20, 8, { gain: 0.6 }); s.drum('perc', 'clap', p.clap, '....x.......x...', 36, 8, { gain: 0.6 })
  // bajo
  const pb = (i: number, pat: string[], pt: Parameters<typeof s.play>[3]) => s.play('bass', snap(bass(secs[i]!, pat, 33 - 5), secs[i]!, D), at[i]!, pt), fat = synBass({ cut: 190, env: 3, q: 1.8, sub: 0.95, drive: 1.6 }), rs = reese({ cut: 520, lfoHz: 2.3 })
  pb(0, ['1:16'], rs); pb(1, BA, fat); pb(2, BA, fat); pb(3, BB, rs); pb(4, ['1:16', '1:12 5:4', '1:16', '1:12 2:4', '1:16', '1:12 -4:4', '1:16', '1:8 1:2 1:2 3:2 5:2'], rs); pb(5, BB, rs)
  // armonía
  secs.forEach((c, i) => { const v = voicing(c, 62, false); s.play('pad', comp4(c, v, 'x---------------'), at[i]!, pad({ cut: 800, a: i === 0 || i === 4 ? 0.5 : 0.12, rel: 0.4, env: 0.8 })) })
  for (const i of [1, 2]) s.play('keys', comp4(secs[i]!, voicing(secs[i]!, 69, true, 3), 'x..x....x.....x.', true), at[i]!, lead({ t: 'pulse', cut: 900, env: 2, sub: 0, rel: 0.12, det: 12 }))
  s.play('choir', comp4(secs[4]!, voicing(secs[4]!, 66, false, 3), 'x---------------'), 28, choir(['u', 'a'])); s.play('choir', comp4(secs[5]!, voicing(secs[5]!, 66, false, 3), 'x---------------'), 36, choir(['a'], { a: 0.08 }))
  // melodías
  const b1 = bell('bell'), gl = bl('glass'), pan = (_: unknown, i: number) => (i % 3 - 1) * 0.3
  s.play('bells', line(`F#5!:3 B5:3 C#6:2 D6:8 | -:16 | G5!:3 B5:3 D6:2 C#6:8 | -:16`), 0, b1); s.play('bells', line(MEL_A), 4, b1, { pan }); s.play('bells', line(MEL_A2), 12, b1, { pan }); s.play('bells', shift(line(MEL_B), 12), 20, b1, { gain: 0.6, pan }); s.play('bells', line(BOX), 28, gl, { pan }); s.play('bells', shift(line(MEL_B), 12), 36, b1, { gain: 0.75, pan })
  const pk = lead({ t: 'saw', cut: 700, env: 2.2, sub: 0.35, rel: 0.12 }); s.play('dbl', line(MEL_A, -12), 4, pk); s.play('dbl', line(MEL_A2, -12), 12, pk)
  const ld = lead({ t: 'saw', cut: 1500, env: 1.2, glide: 0.09, sub: 0.35, drive: 0.8 }); s.play('lead', line(CNT_A), 12, ld, { gain: 0.45 }); s.play('lead', line(MEL_B), 20, ld); s.play('lead', line(MEL_B), 36, ld); s.play('lead2', harmC(line(MEL_B), secs[5]!, D, 1), 36, ld)
  s.play('resp', line(RESP), 4, gl, { pan: 0.5 }); s.play('resp', line(RESP), 12, gl, { pan: -0.5 }); s.play('resp', line(RESP), 36, gl, { pan: 0.5 })
  s.play('resp', line(`-:16 | -:16 | -:16 | A#5:2 C#6:2 E6:2 F#6:2 A#6:8`), 0, gl)

  comp(s.tr('bass'), { th: -20, ratio: 3, at: 0.012 }); sat(s.tr('bass'), 1.4); const K = s.hits['k']!
  pump(s.tr('bass'), K, 0.45, 0.07); pump(s.tr('pad'), K, 0.5, 0.12); chorus(s.tr('pad'), { rate: 0.4, depth: 0.003, mix: 0.6 }); chorus(s.tr('bells'), { rate: 0.5, mix: 0.25 }); chorus(s.tr('choir'), { rate: 0.6, mix: 0.4 })
  s.mix('kit', { lufs: -17.5, bus: 'drums', rev: 0.07 }); s.mix('perc', { lufs: -28, bus: 'drums', rev: 0.15 }); s.mix('bass', { lufs: -18, eq: [['hp', 34], ['peak', 220, 1, -2], ['peak', 1000, 0.8, 2.5]] })
  s.mix('bells', { lufs: -19, rev: 0.3, dly: 0.2, eq: [['hp', 300], ['peak', 2800, 0.7, -2]] }); s.mix('dbl', { lufs: -22.5, rev: 0.15, dly: 0.1, eq: [['hp', 180]] }); s.mix('lead', { lufs: -18.5, rev: 0.16, dly: 0.16, eq: [['hp', 160], ['peak', 2800, 0.8, -1.5]] }); s.mix('lead2', { lufs: -23, rev: 0.2, pan: 0.35, eq: [['hp', 220]] })
  s.mix('pad', { lufs: -25, rev: 0.25, width: 1.3, eq: [['hp', 200], ['hs', 5000, 0.7, 3]] }); s.mix('keys', { lufs: -27.5, rev: 0.2, dly: 0.25, pan: -0.35, eq: [['hp', 350]] }); s.mix('resp', { lufs: -26.5, rev: 0.4, dly: 0.35 }); s.mix('choir', { lufs: -23.5, rev: 0.4, eq: [['hp', 250]] })
  const main = s.master({ rev: { t60: 2.4, damp: 7500, size: 1.25 }, dlySteps: 3, dlyFb: 0.42, drumSat: 1.4, eq: [['peak', 280, 0.9, -1.5], ['hs', 9000, 0.7, 2.5]] })

  x.drum('perc', 'h', k.h, 'xoxoxoxoxoxoxoxo', 0, 44, { gain: 0.5 }); x.drum('perc', 'o', k.o, '..x...x...x...x.', 0, 44, { gain: 0.45 }); x.drum('perc', 'tmb', p.tmb, '....X..o....X..o', 0, 44, { gain: 0.8 }); x.drum('perc', 'g', k.g, 'g.gxg.xg.gxgg.xg', 0, 44, { gain: 0.8 })
  const L = lead({ t: 'pulse', cut: 2000, env: 1, sub: 0, pw: 0.25 }), both = (e: ReturnType<typeof line>, b: number) => { x.play('lead', e, b, L); x.play('gl', e, b, gl) }
  both(line(X_A).filter(e => e.t < 32), 0); both(line(`G6:4 E6:4 B5:4 E6:4 | F#6:4 E6:2 C#6:2 A#5:8`), 2); both(line(X_A), 4); both(line(X_A), 12); both(harmC(line(MEL_B, 12), secs[3]!, D, 1), 20); both(line(BOX), 28); both(harmC(line(MEL_B, 12), secs[5]!, D, 1), 36)
  x.mix('perc', { lufs: -20, bus: 'drums', rev: 0.08 }); x.mix('lead', { lufs: -23, rev: 0.2, dly: 0.2, eq: [['hp', 500], ['peak', 3200, 0.8, -3]] }); x.mix('gl', { lufs: -23, rev: 0.3, dly: 0.2 })
  return { song: s, x, main, stem: x.master({ target: -20, rev: { t60: 1.8 } }), prog: secs.flatMap((c, i) => c.map(q => ({ ...q, t: q.t + at[i]! * 16 }))) }
}
