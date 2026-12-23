// KUIPER — synthwave sobre drum'n'bass a 172, Do menor. Melodía en frases de 4 compases con ritmo 6+6+4 (primo del motivo ÓRBITA).
import { bell, choir, KIT, lead, pad, reese, synBass } from '../patches'
import { Song, bass, chords, comp4, harmC, line, scale, shift, snap, voicing, type Ev } from '../song'
import { chorus, comp, pump, sat } from '../dsp'

const A = 'Cm9 | % | G#maj7 | % | D# | % | A# | % | Cm9 | % | G#maj7 | % | Fm7 | % | G | G7', B = 'G#maj7 | % | A# | % | Gm7 | % | Cm7 | % | G# | % | A# | % | D# | % | G | G7'
const MEL_A = `G4!:6 C5:6 D5:4 | Eb5:8 D5:4 C5:4 | C5!:6 Eb5:6 F5:4 | G5v:12 Eb5:4 | Bb4!:6 Eb5:6 F5:4 | G5:8 F5:4 Eb5:4 | F5!:6 D5:6 C5:4 | D5v:12 Bb4:4 |
  G4!:6 C5:6 D5:4 | Eb5:8 D5:4 C5:4 | C5!:6 Eb5:6 G5:4 | Ab5v:12 G5:4 | F5!:6 Ab5:6 G5:4 | F5:8 Eb5:4 C5:4 | D5!:6 B4:6 D5:4 | G5v:16`
const MEL_B = `Eb5!:12 C5:4 | Eb5:6 F5~:6 G5:4 | F5!:12 D5:4 | Bb4:8 D5~:8 | D5!:12 Bb4:4 | D5:6 F5:6 G5:4 | Eb5!:12 D5:4 | C5:8 G4~:8 |
  C5!:6 Eb5:6 Ab5:4 | G5:8 F5:4 Eb5:4 | F5!:6 D5:6 Bb5:4 | Ab5:8 G5:4 F5:4 | G5!:12 Bb5:4 | G5:8 Eb5:8 | D5!:6 F5:6 B5:4 | D6v:8 B5:8`
const MEL_B2 = `Eb5!:12 C5:4 | Eb5:6 F5~:6 G5:4 | F5!:12 D5:4 | F5:8 Bb5~:8 | Bb5!:12 G5:4 | D5:6 F5:6 G5:4 | G5!:12 F5:4 | Eb5:8 C5:8 | C5!:6 Eb5:6 Ab5:4 | C6:8 Bb5:4 Ab5:4 | G5!:6 F5:6 D5:4 | B4:4 D5:4 F5:4 B5:4`
const CNT_B = `-:8 C4:4 G4:4 | Ab4:8 -:8 | -:8 Bb3:4 F4:4 | D4:8 -:8 | -:8 G3:4 D4:4 | Bb4:8 -:8 | -:8 C4:4 G4:4 | Eb4:8 -:8 | -:8 Ab3:4 Eb4:4 | C5:8 -:8 | -:8 Bb3:4 F4:4 | D5:8 -:8 | -:8 Eb4:4 Bb4:4 | G4:8 -:8 | -:8 B3:4 G4:4 | F4:8 D4:8`
const HOOK = `-:16 | -:8 G5:2 Bb5:2 C6:4 | -:16 | -:8 C6:2 Bb5:2 G5:4 | -:16 | -:8 Bb5:2 G5:2 F5:4 | -:16 | -:8 D6:2 Bb5:2 F5:4 | -:16 | -:8 G5:2 Bb5:2 C6:4 | -:16 | -:8 C6:2 Eb6:2 G6:4 | -:16 | -:8 Ab5:2 C6:2 Eb6:4 | -:16 | -:8 B5:2 D6:2 F6:4`
const X_B = `C6!:2 Eb6:2 G6:2 Eb6:2 -:8 | C6:2 Eb6:2 Ab6:4 -:8 | D6!:2 F6:2 Bb6:2 F6:2 -:8 | D6:2 F6:2 D6:4 -:8 | Bb5!:2 D6:2 G6:2 D6:2 -:8 | Bb5:2 D6:2 F6:4 -:8 | C6!:2 Eb6:2 G6:2 Eb6:2 -:8 | G6:2 Eb6:2 C6:4 -:8`
const BA = ['1!:4 -:2 1:2 -:4 8.:2 b7:2', '1:2 -:2 5:4 -:2 1:2 b7:2 5:2'], BB = ['1!:6 1:4 5:4 8:2', '1:6 5:2 8~:4 b7:2 5:2']

export function kuiper() {
  const s = new Song('kuiper', 172, 56), x = new Song('kuiper_x', 172, 56), k = KIT.brk(), p = KIT.perc(), Cm = scale('C', 'minor')
  const secs = [chords('Cm9 | % | G#maj7 | G7'), chords(A), chords(B), chords('Fm7 | % | Cm7 | % | G#maj7 | % | G7sus4 | G7'), chords('G#maj7 | % | A# | % | Gm7 | % | Cm7 | % | G# | % | G | G7')], at = [0, 4, 20, 36, 44]
  const dnb = (b: number, n: number, v = 0) => {
    const K = ['X.........X..... X.....x...X.....', 'X.X.......X..... X..x......X..x..'][v]!, S = ['....X..g.g..X... ....X..g.g..X.g.', '....X..g.g..X..g .g..X..g.gg.X.gx'][v]!
    s.drum('kit', 'k', k.k, K, b, n); s.drum('kit', 's', k.s, S.replace(/g/g, '.'), b, n); s.drum('kit', 'g', k.g, S.replace(/[^g ]/g, '.'), b, n, { gain: 1.4 }); s.drum('kit', 'h', k.h, 'x.xgx.xgx.xgx.xg', b, n, { gain: 0.42, pan: 0.3 }); s.drum('kit', 'r', k.r, v ? 'x.x.x.x.x.x.x.x.' : 'x...x...x...x...', b, n, { gain: 0.3, pan: -0.3 })
  }
  const fill = (b: number, sn = '....X..x..x.xxXX') => { s.drum('kit', 'k', k.k, 'X.....x.........', b, 1); s.drum('kit', 's', k.s, sn, b, 1); s.drum('kit', 't1', k.t1, '......x.x.......', b, 1, { pan: 0.5, gain: 0.8 }); s.drum('kit', 't2', k.t2, '.........x.x....', b, 1, { gain: 0.8 }); s.drum('kit', 't3', k.t3, '............x.X.', b, 1, { pan: -0.5, gain: 0.9 }); s.drum('kit', 'h', k.h, 'x.x.x.x.........', b, 1, { gain: 0.4, pan: 0.3 }) }
  s.drum('kit', 'k', k.k, 'X.........X.....', 0, 3); s.drum('kit', 'h', k.h, 'x.xgx.xgx.xgx.xg', 0, 4, { gain: 0.42, pan: 0.3 }); fill(3, '........o.x.xXXX')
  dnb(4, 7); fill(11); dnb(12, 7); fill(19); dnb(20, 7, 1); fill(27, '....X..x.x..XX.X'); dnb(28, 7, 1); fill(35, '....X...X.X.XXXX'); dnb(44, 11, 1); fill(55)
  s.drum('kit', 'k', k.k, 'X...............', 36, 6); s.drum('kit', 's', k.s, '........X.......', 36, 5); s.drum('kit', 'h', k.h, 'x...x...x...x...', 36, 7, { gain: 0.35 }); s.drum('kit', 't1', k.t1, '................ ...........x.x..', 36, 4, { pan: 0.5 }); s.drum('kit', 't2', k.t2, '................ .............x..', 36, 4); s.drum('kit', 't3', k.t3, '................ ..............X.', 36, 4, { pan: -0.5 }); s.drum('kit', 's', k.s, 'o...o...o...o... oooooooorrrrrrXX', 42, 2); s.drum('kit', 'k', k.k, 'X...X...X...X...', 42, 2)
  s.drum('gate', 'clp', p.clap, '........X.......', 36, 5, { pan: 0.3 }); s.drum('gate', 'clp', p.clap, '....X.......X...', 20, 16, { gain: 0.7 }); s.drum('gate', 'clp', p.clap, '....X.......X...', 44, 12, { gain: 0.7 })
  for (const b of [4, 12, 20, 28, 36, 44, 52]) s.drum('kit', 'c', k.c, 'X...............', b, 1, { gain: 0.42, pan: b & 8 ? 0.4 : -0.4 }); s.drum('perc', 'shk', p.shk, 'gxgogxgogxgogxgo', 0, 56, { gain: 0.6, pan: 0.5 }); s.drum('perc', 'tmb', p.tmb, '..x...x...x...x.', 20, 16, { gain: 0.6, pan: -0.5 }); s.drum('perc', 'tmb', p.tmb, '..x...x...x...x.', 44, 12, { gain: 0.6, pan: -0.5 })
  const pb = (i: number, pat: string[], pt: Parameters<typeof s.play>[3]) => s.play('bass', snap(bass(secs[i]!, pat, 29), secs[i]!, Cm), at[i]!, pt), rs = reese({ cut: 480, lfoHz: 1.43 }), sy = synBass({ cut: 230, env: 2.8, q: 1.5, sub: 0.95, drive: 1.8 })
  pb(0, ['1:16'], rs); pb(1, BA, sy); pb(2, BB, rs); pb(3, ['1:16', '1:10 5:2 8~:4'], rs); pb(4, BB, rs)
  // armonía: colchón ancho + acordes sincopados tipo poli de los 80
  secs.forEach((c, i) => s.play('pad', comp4(c, voicing(c, 60), 'x-------------------------------'), at[i]!, pad({ cut: 750, a: 0.2, rel: 0.5, env: 1 })))
  for (const i of [1, 2, 4]) s.play('poly', comp4(secs[i]!, voicing(secs[i]!, 66, true, 3), i === 1 ? 'x--.....x--..... ...x--....x--...' : 'x--x--x-..x--.x-', true), at[i]!, lead({ t: 'saw', cut: 800, env: 2.4, det: 14, sub: 0, rel: 0.18 }))
  s.play('choir', comp4(secs[3]!, voicing(secs[3]!, 66, false, 3), 'x-------------------------------'), 36, choir(['a'])); s.play('choir', comp4(secs[4]!, voicing(secs[4]!, 68, false, 3), 'x---------------'), 44, choir(['a'], { a: 0.08 }))
  const L = lead({ t: 'saw', cut: 1500, env: 1.5, glide: 0.08, det: 11, sub: 0.3, drive: 0.8 }), P = lead({ t: 'pulse', cut: 1300, env: 1.6, glide: 0.06, pw: 0.3 }), por = (e: Ev[]) => e.map((q, i) => ({ ...q, from: i ? e[i - 1]!.n[0]! : 0 }))
  s.play('lead', line(MEL_A), 4, P); s.play('lead', line(MEL_B), 20, L); s.play('lead', line(MEL_B2), 44, L); s.play('lead2', harmC(line(MEL_B), secs[2]!, Cm, -1).filter(e => e.t < 224), 20, P); s.play('lead2', harmC(line(MEL_B2), secs[4]!, Cm, -1).filter(e => e.t < 160), 44, P)
  s.play('lead', por(line(`C5:16 | -:4 C5:4 Eb5:4 F5:4 | G5:16 | -:4 G5:4 F5:4 Eb5:4 | C5:8 Eb5:8 | G5:8 Ab5:8 | G5:16 | F5:8 D5:8`)), 36, lead({ t: 'saw', cut: 900, env: 0.8, glide: 0.15, a: 0.05 }), { gain: 0.8 })
  s.play('cnt', line(CNT_B), 20, lead({ t: 'pulse', cut: 700, env: 1.8, pw: 0.45 })); s.play('cnt', line(CNT_B).filter(e => e.t < 160), 44, lead({ t: 'pulse', cut: 700, env: 1.8, pw: 0.45 }))
  s.play('bells', line(HOOK), 4, bell('glass'), { pan: 0.35 }); s.play('bells', line(`G5:6 C6:6 D6:4 | Eb6:16 | C6:6 Eb6:6 G6:4 | F6:8 B5:8`), 0, bell('glass')); s.play('bells', line(`-:16 | -:8 Ab5:2 C6:2 Eb6:4 | -:16 | -:8 G5:2 C6:2 D6:4 | -:16 | -:8 G5:2 C6:2 Eb6:4 | -:16 | -:16`), 36, bell('glass'), { pan: -0.3 })

  comp(s.tr('bass'), { th: -20, ratio: 3 }); sat(s.tr('bass'), 1.4); const K = s.hits['k']!; pump(s.tr('bass'), K, 0.5, 0.06); pump(s.tr('pad'), [...K, ...s.hits['s']!], 0.45, 0.1); chorus(s.tr('pad'), { rate: 0.5, depth: 0.003, mix: 0.7 }); chorus(s.tr('poly'), { rate: 0.7, mix: 0.5 }); chorus(s.tr('choir'), { mix: 0.4 }); chorus(s.tr('lead'), { rate: 0.6, mix: 0.2 })
  s.mix('kit', { lufs: -17.5, bus: 'drums', rev: 0.08 }); s.mix('gate', { lufs: -26, bus: 'drums', rev: 0.5 }); s.mix('perc', { lufs: -29, bus: 'drums', rev: 0.1 }); s.mix('bass', { lufs: -18, eq: [['hp', 34], ['peak', 230, 1, -2], ['peak', 900, 0.8, 2]] })
  s.mix('lead', { lufs: -17.5, rev: 0.2, dly: 0.22, eq: [['hp', 200], ['peak', 3000, 0.8, -1.5]] }); s.mix('lead2', { lufs: -23, rev: 0.2, dly: 0.2, pan: 0.4, eq: [['hp', 250]] }); s.mix('cnt', { lufs: -25, rev: 0.2, dly: 0.25, pan: -0.45, eq: [['hp', 200]] }); s.mix('bells', { lufs: -25, rev: 0.35, dly: 0.35 })
  s.mix('pad', { lufs: -24.5, rev: 0.25, width: 1.4, eq: [['hp', 200], ['hs', 5000, 0.7, 3]] }); s.mix('poly', { lufs: -25.5, rev: 0.25, dly: 0.15, width: 1.3, eq: [['hp', 250]] }); s.mix('choir', { lufs: -24, rev: 0.4, eq: [['hp', 250]] })
  const main = s.master({ rev: { t60: 2.2, damp: 6500, size: 1.25 }, dlySteps: 3, dlyFb: 0.42, drumSat: 1.4, eq: [['peak', 300, 0.9, -1.5], ['hs', 9000, 0.7, 2.5]] })

  x.drum('perc', 'h', k.h, 'xoxoxoxoxoxoxoxo', 0, 56, { gain: 0.45 }); x.drum('perc', 'o', k.o, '..x...x...x...x.', 0, 56, { gain: 0.45 }); x.drum('perc', 'cl', p.clap, '....X.......X...', 0, 56, { gain: 0.7 }); x.drum('perc', 'g', k.g, 'g.gxg.xg.gxgg.xg', 0, 56, { gain: 0.8 }); x.drum('perc', 'cow', p.cow2, 'x..x..x...x..x..', 4, 52, { gain: 0.3 })
  const Lx = lead({ t: 'pulse', cut: 2000, env: 1, sub: 0, pw: 0.22 }), gl = bell('glass'), both = (e: Ev[], b: number, g = 1) => { x.play('lead', e, b, Lx, { gain: g }); x.play('gl', e, b, gl, { gain: g }) }
  both(line(`G5:6 C6:6 D6:4 | Eb6:8 D6:4 C6:4 | C6:6 Eb6:6 G6:4 | F6:4 D6:4 B5:4 G5:4`), 0); both(harmC(line(MEL_A, 12), secs[1]!, Cm, -1), 4, 0.8); both(line(HOOK), 4); both(line(X_B), 20); both(line(`C6!:2 Eb6:2 Ab6:4 -:8 | G6:2 Eb6:2 C6:4 -:8 | D6!:2 F6:2 Bb6:4 -:8 | Ab6:2 F6:2 D6:4 -:8 | Eb6!:2 G6:2 Bb6:4 -:8 | G6:2 Eb6:2 Bb5:4 -:8 | D6!:2 G6:2 B6:4 -:8 | F6:2 D6:2 B5:4 G6:4 F6:4`), 28)
  both(line(`Ab5:4 C6:4 F6:8 | -:16 | G5:4 C6:4 Eb6:8 | -:16 | C6:4 Eb6:4 G6:8 | -:8 Ab6:4 G6:4 | F6:4 D6:4 C6:4 D6:4 | B5:2 D6:2 F6:2 G6:2 B6:8`), 36); both(line(X_B), 44); both(line(`C6!:2 Eb6:2 Ab6:4 -:8 | C7:8 Bb6:4 Ab6:4 | G6!:4 D6:4 B5:4 D6:4 | F6:4 D6:4 B5:4 G5:4`), 52)
  x.mix('perc', { lufs: -20, bus: 'drums', rev: 0.08 }); x.mix('lead', { lufs: -22.5, rev: 0.2, dly: 0.2, eq: [['hp', 500], ['peak', 3200, 0.8, -3]] }); x.mix('gl', { lufs: -24, rev: 0.3, dly: 0.2 })
  return { song: s, x, main, stem: x.master({ target: -20, rev: { t60: 1.8 } }), prog: secs.flatMap((c, i) => c.map(q => ({ ...q, t: q.t + at[i]! * 16 }))) }
}
