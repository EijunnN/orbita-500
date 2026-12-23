// RESULTADOS — el motivo ÓRBITA en Re mayor, charanga espacial con palmas, 132 bpm, 16 compases.
import { ampSurf } from '../inst'
import { bell, brass, ebass, gang, KIT, organP, twang } from '../patches'
import { Song, bass, chords, comp4, harmC, line, scale, snap, voicing } from '../song'
import { comp, leslie, sat, spring } from '../dsp'

const P = 'D | D/F# | G | A | G | Bm7 | Em7 | A7 | D | D/F# | G | F#m7 | Em7 | A7 | G A | D A7'
const MEL = `D5!:6 A5:6 B5:4 | A5:6 G5:2 F#5:4 D5:4 | E5!:6 F#5:2 G5:4 B5:4 | A5v:12 -:4 | B5!:6 A5:2 G5:4 D5:4 | F#5:6 E5:2 D5:4 A4:4 | G4!:4 B4:4 E5:4 G5:4 | A5:4 F#5:4 E5:4 C#5:4 |
  D5!:6 A5:6 B5:4 | A5:6 G5:2 F#5:4 D5:4 | E5!:6 F#5:2 G5:4 B5:4 | A5:8 F#5:4 A5:4 | G5!:6 F#5:2 E5:4 B4:4 | C#5:6 D5:2 E5:4 G5:4 | B5!:4 G5:4 A5:4 E5:4 | D5v:8 A5.!:2 -:2 A5.!:4`
const ANS = `-:16 | -:16 | -:16 | -:4 A4:2 C#5:2 E5:2 A5:2 C#6:4 | -:16 | -:16 | -:16 | -:16 | -:16 | -:16 | -:16 | -:8 F#5:2 A5:2 C#6:4 | -:16 | -:16 | -:16 | -:4 D5:1 F#5:1 A5:1 D6:1 F#6:2 -:2 -:4`
export function results() {
  const s = new Song('results', 132, 16, 0.12), k = KIT.funk(), p = KIT.perc(), D = scale('D', 'major'), c = chords(P)
  s.drum('kit', 'k', k.k, 'X..x..x.X..x..x.', 0, 15); s.drum('kit', 's', k.s, '....X..g....X..g', 0, 7, { gain: 0.9 }); s.drum('kit', 's', k.s, '....X..x.xx.xxXX', 7, 1, { gain: 0.9 }); s.drum('kit', 's', k.s, '....X..g....X..g', 8, 7, { gain: 0.9 }); s.drum('kit', 's', k.s, 'X..xx.xxX...X.XX', 15, 1); s.drum('kit', 'k', k.k, 'X.......X...X...', 15, 1)
  s.drum('kit', 'h', k.h, 'x.xgx.xgx.xgx.xg', 0, 16, { gain: 0.42, pan: 0.3 }); s.drum('kit', 'o', k.o, '..x...x...x...x.', 8, 7, { gain: 0.35, pan: 0.3 }); for (const b of [0, 8, 12]) s.drum('kit', 'c', k.c, 'X...............', b, 1, { gain: 0.45, pan: -0.3 })
  s.drum('perc', 'cl', p.clap, '....X.......X...', 0, 16, { pan: -0.3 }); s.drum('perc', 'tmb', p.tmb, 'x.gxx.gxx.gxx.gx', 0, 16, { gain: 0.8, pan: 0.4 }); s.drum('perc', 'cow', p.cow, 'x..x..x.x..x..x.', 8, 7, { gain: 0.5, pan: -0.4 })
  s.play('bass', snap(bass(c, ['1!:3 1:1 5:2 1:2 8:2 5:2 6:2 5:2', '1!:3 1:1 3:2 5:2 8:2 6:2 5:2 3:2']), c, D), 0, ebass({ bright: 0.5, sub: 0.7 }))
  s.play('organ', comp4(c, voicing(c, 64), '..x...x...x...x.', true), 0, organP('full')); const g = twang({ pickEvery: s.spb }); s.play('gtr', comp4(c, voicing(c, 57, false, 3), '..x...x...x...xx', true), 0, g); s.play('gl', line(ANS), 0, bell('bell')); s.play('gl', harmC(line(MEL), c, D, 1).filter(e => e.t >= 128 && e.t < 240), 0, bell('bell'), { gain: 0.5 })
  s.play('brass', line(MEL), 0, brass()); s.play('brass2', harmC(line(MEL), c, D, -1).filter(e => e.t >= 64), 0, brass({ low: false })); s.play('gang', line(`${'-:16 | '.repeat(3)}-:12 E4:4 | ${'-:16 | '.repeat(11)}-:8 E4:4 E4:4`), 0, gang())
  ampSurf(s.tr('gtr'), 1.8); s.tr('gtr').mix(spring(s.tr('gtr')), 0.3); leslie(s.tr('organ')); comp(s.tr('bass'), { th: -20, ratio: 4 }); sat(s.tr('bass'), 1.4)
  s.mix('kit', { lufs: -18, bus: 'drums', rev: 0.1 }); s.mix('perc', { lufs: -25, bus: 'drums', rev: 0.25 }); s.mix('bass', { lufs: -19.5, eq: [['hp', 36], ['peak', 800, 0.9, 3]] }); s.mix('organ', { lufs: -25, rev: 0.15, eq: [['hp', 220]] }); s.mix('gtr', { lufs: -25, pan: -0.4, rev: 0.12, eq: [['hp', 200]] }); s.mix('gl', { lufs: -24, rev: 0.3, dly: 0.2 })
  s.mix('brass', { lufs: -18, rev: 0.22, eq: [['hp', 150], ['hs', 7000, 0.7, 2]] }); s.mix('brass2', { lufs: -22, rev: 0.22, pan: 0.3 }); s.mix('gang', { lufs: -25, rev: 0.4 })
  return { song: s, main: s.master({ rev: { t60: 1.8, damp: 5600 }, dlySteps: 3, eq: [['peak', 320, 0.9, -1.5], ['hs', 8500, 0.7, 2.5]] }), prog: c }
}
