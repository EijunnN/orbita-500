// MENÚ — "Sala de espera, puerta 7": surf-rock de salón espacial. La menor dórico, 124 bpm, semicorcheas con swing.
// Aquí nace el motivo ÓRBITA (1-5-b7 | 6-5-4 | 5-4-b3-1, ritmo 6+6+4) que reaparece en `results`.
import { ampSurf } from '../inst'
import { bell, brass, ebass, KIT, organP, rhodes, theremin, twang, vibes } from '../patches'
import { Song, bass, chords, harmC, line, scale, voicing, chorus } from '../song'
import { comp, leslie, pump, sat, spring } from '../dsp'

const A = 'Am9 | D9 | Am9 | D9 | Fmaj7 | E7 | Am9 | E7#9', B = 'Fmaj7 | G6 | Em7 | Am9 | Dm9 | G13 | Cmaj9 | E7b9'
const MEL_A = `A4!:6 E5:6 G5:4 | F#5:6 E5:6 D5:4 | E5:6 D5:2 C5:4 A4:4 | B4:4 C5:2 B4:2 A4:8 |
  A4!:6 C5:6 E5:4 | D5:6 B4:6 G#4:4 | A4v:10 -:2 E4.:2 G4.:2 | B4:4 D5:4 G5~:4 G#5~:4`
const MEL_A2 = `A4!:6 E5:6 G5:4 | F#5:6 E5:6 D5:4 | E5:6 G5:2 A5:4 E5:4 | F#5:4 E5:2 D5:2 E5:8 |
  C5!:6 A4:6 F5:4 | E5:6 D5:6 B4:4 | A4v:12 C5.:2 B4.:2 | -:4 E4.:2 E4.:2 G4:4 G#4~:4`
const MEL_B = `C5:12 A4~:4 | B4~:12 D5~:4 | G5~:10 E5~:6 | E5:8 C5~:4 B4~:4 | A4~:6 D5~:6 F5~:4 | E5~:6 D5~:6 B4~:4 | G5~:12 E5~:4 | F5~:4 E5~:4 D5~:4 G#4~:4`
const VIB_B = `-:8 E5:2 A5:2 C6:4 | -:8 D5:2 G5:2 B5:4 | -:8 G5:2 B5:2 D6:4 | -:8 E5:2 G5:2 C6:4 | -:8 F5:2 A5:2 C6:4 | -:8 F5:2 B5:2 E6:4 | -:8 E5:2 G5:2 D6:4 | -:8 G#5:2 B5:2 F6:4`
const ANS = `-:16 | -:8 A5:2 F#5:2 -:4 | -:16 | -:8 -:2 F#5:2 A5:2 C6:2 | -:16 | -:8 -:2 G#5:2 B5:2 D6:2 | -:4 E5:2 A5:2 C6:4 B5:4 | -:16`
const BA = ['1:4 -:2 5:2 1:2 8:2 b7:2 5:2', '1:4 -:2 5:2 1:2 6:2 5:2 3:2']

export function menu() {
  const s = new Song('menu', 124, 36, 0.13), k = KIT.funk(), p = KIT.perc(), sc = scale('A', 'dorian')
  const prog = chords(`Am9 | D9 | Am9 | E7#9 | ${A} | ${A} | ${B} | ${A}`)
  // batería: caja con aro suave, plato en corcheas, bombo con síncopa
  s.drum('kit', 'k', k.k, 'X.....x.x....... X.....x.x..x....', 0, 36, { gain: 1 })
  s.drum('kit', 's', k.s, '....x.......x...', 4, 16, { gain: 0.8 }); s.drum('kit', 's', k.s, '....X..g.g..X..g', 20, 16, { gain: 0.9 })
  s.drum('kit', 'g', k.g, '..g....g.g....g.', 4, 32)
  s.drum('kit', 'h', k.h, 'x.oxx.oxx.oxx.ox', 4, 16, { gain: 0.36, pan: 0.3 }); s.drum('kit', 'h', k.h, '..x...x...x...x.', 0, 4, { gain: 0.4, pan: 0.3 })
  s.drum('kit', 'r', k.r, 'x...x..xx...x..x', 20, 16, { gain: 0.42, pan: 0.35 }); s.drum('kit', 'o', k.o, '..............x.', 7, 29, { gain: 0.24, pan: 0.3 })
  s.drum('kit', 'c', k.c, `X${'.'.repeat(127)}`, 4, 32, { gain: 0.4, pan: -0.3 })
  for (const b of [11, 19, 27, 35]) { s.drum('kit', 't1', k.t1, '........xx......', b, 1, { gain: 0.7, pan: 0.3 }); s.drum('kit', 't2', k.t2, '..........xx....', b, 1, { gain: 0.75 }); s.drum('kit', 't3', k.t3, '............X.x.', b, 1, { gain: 0.8, pan: -0.3 }) }
  s.drum('perc', 'clo', p.clo, 'o......xo.....g.', 0, 36, { gain: 0.45, pan: -0.45 }); s.drum('perc', 'chi', p.chi, '...x..g....o..g.', 0, 36, { gain: 0.4, pan: -0.3 }); s.drum('perc', 'cs', p.cs, '....x.......x...', 0, 36, { gain: 0.5, pan: -0.38 })
  s.drum('perc', 'shk', p.shk, 'xgogxgogxgogxgog', 0, 36, { gain: 0.6, pan: 0.5 }); s.drum('perc', 'tmb', p.tmb, '....o.......o...', 20, 16, { gain: 0.35, pan: 0.45 })
  // bajo
  s.play('bass', bass(prog, [...BA, ...BA, ...BA, '1:4 -:2 5:2 1:2 8:2 5:2 3:2', '1:4 -:2 5:2 8:4 b7:2 5:2']), 0, ebass({ bright: 0.35 }))
  // órgano a contratiempo y piano eléctrico sostenido
  const vo = voicing(prog, 62, true), vh = voicing(prog, 57, true)
  prog.forEach((c, i) => {
    const bar = c.t / 16, inB = bar >= 20 && bar < 28
    if (!inB) s.play('organ', line(`-:4 C4.:2 -:4 C4.:2 -:4`).map(e => ({ ...e, n: vo[i]!, v: 0.7 })), bar, organP('jazz'))
    s.play('ep', inB ? [{ t: 0, d: 7, n: vh[i]!, v: 0.8, m: '', from: 0 }, { t: 7, d: 9, n: vh[i]!, v: 0.6, m: '', from: 0 }] : [{ t: 0, d: 6, n: vh[i]!, v: 0.7, m: '', from: 0 }, { t: 6, d: 10, n: vh[i]!, v: 0.55, m: '', from: 0 }], bar, rhodes())
  })
  // entrada: gancho grave de guitarra
  s.play('gtr', line(`A3m:2 A3m:2 C4:2 A3m:2 E4:2 D4:2 C4:2 G3:2 | A3m:2 A3m:2 D4:2 A3m:2 F#4:2 E4:2 D4:2 C4:2 | A3m:2 A3m:2 C4:2 A3m:2 E4:2 D4:2 C4:2 G3:2 | E4*:8 G4*:4 G#4*:4`), 0, twang({ pickEvery: s.spb }))
  const g = twang({ pickEvery: s.spb })
  s.play('gtr', line(MEL_A), 4, g); s.play('gtr', line(MEL_A2), 12, g)
  s.play('gtr', line(`F3*:8 -:8 | G3*:8 -:8 | E3*:8 -:8 | A3*:8 -:8 | D3*:8 -:8 | G3*:8 -:8 | C3*:8 -:8 | E3*:8 G#3*:4 B3*:4`), 20, g, { gain: 0.5 })
  s.play('gtr', line(MEL_A), 28, g); s.play('gtr2', harmC(line(MEL_A), chords(A), sc, 1).filter(e => e.t < 112), 28, g)
  s.play('ther', line(MEL_B), 20, theremin()); s.play('ther', line(`E5:16 | F#5~:16 | G5~:16 | F#5~:8 A5~:8 | A5~:16 | G#5~:8 B5~:8 | A5~:16 | -:16`), 28, theremin(), { gain: 0.45 })
  s.play('vibes', line(VIB_B), 20, vibes(), { pan: -0.35 }); s.play('vibes', line(ANS), 12, vibes(), { pan: -0.35 }); s.play('vibes', line(ANS), 28, vibes(), { pan: -0.35 })
  s.play('brass', line(`-:16 | -:10 F#4+A4+C5.:2 F#4+A4+C5.:4 | -:16 | -:16 | -:16 | -:10 G#4+B4+D5.:2 G#4+B4+D5.:4 | -:16 | G4+B4+D5:6 G#4+B4+E5v:10`), 28, brass({ low: false, bright: 0.7 }))
  s.play('bells', line(`A5:16 | -:16 | -:16 | -:16`), 0, bell('glass'))

  ampSurf(s.tr('gtr'), 1.5); s.tr('gtr').mix(spring(s.tr('gtr')), 0.42); ampSurf(s.tr('gtr2'), 1.5); s.tr('gtr2').mix(spring(s.tr('gtr2')), 0.42)
  leslie(s.tr('organ'), 6.2); chorus(s.tr('ep'), { rate: 0.8, mix: 0.45 }); comp(s.tr('bass'), { th: -20, ratio: 4, at: 0.015 }); sat(s.tr('bass'), 1.4); pump(s.tr('bass'), s.hits['k']!, 0.3, 0.05)
  s.mix('kit', { lufs: -19, bus: 'drums', rev: 0.1 }); s.mix('perc', { lufs: -27, bus: 'drums', rev: 0.15 })
  s.mix('bass', { lufs: -20, eq: [['hp', 36], ['peak', 750, 1, 3], ['peak', 260, 1, -2]] })
  s.mix('gtr', { lufs: -18.5, pan: 0.08, rev: 0.12, dly: 0.12, eq: [['hp', 140], ['peak', 2600, 0.8, -1.5]] }); s.mix('gtr2', { lufs: -23, pan: -0.5, rev: 0.15 })
  s.mix('ther', { lufs: -20.5, rev: 0.4, dly: 0.22, pan: -0.1 }); s.mix('vibes', { lufs: -26, rev: 0.35, dly: 0.25 }); s.mix('bells', { lufs: -30, rev: 0.5 })
  s.mix('organ', { lufs: -27, rev: 0.15, pan: -0.25, eq: [['hp', 250]] }); s.mix('ep', { lufs: -25, rev: 0.15, eq: [['hp', 160]] }); s.mix('brass', { lufs: -25, rev: 0.25, pan: 0.2 })
  return { song: s, main: s.master({ rev: { t60: 1.9, damp: 5200 }, dlySteps: 6, dlyFb: 0.34, eq: [['peak', 330, 0.8, -1.5], ['hs', 8000, 0.7, 2]] }), prog }
}
