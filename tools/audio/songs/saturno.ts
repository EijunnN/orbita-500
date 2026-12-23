// SATURNO — himno de grada: funk-rock a 150 con guitarra surf y metales.
// Mi blues (estrofa) → Sol mayor (estribillo) → el último estribillo sube un tono a La mayor y cae en Mi.
import { ampHi, ampSurf } from '../inst'
import { bell, brass, clav, ebass, gang, heavy, KIT, lead, organP, twang } from '../patches'
import { Song, bass, chords, comp4, harmC, line, scale, shift, snap, transpose, voicing, type Ev } from '../song'
import { comp, leslie, pump, sat, spring } from '../dsp'

const A = 'E7#9 | E7#9 | E7#9 | E7#9 | A7 | A7 | C6 | D6', B = 'G | D/F# | Em7 | Cmaj7 | G | D | C6 | D'
const MEL_A = `E4!:2 G4:2 A4:2 B4:4 A4:2 B4:2 D5:2 | B4:6 A4:2 G4:2 A4:2 G4:2 E4:2 | E4!:2 G4:2 A4:2 B4:4 D5:2 E5:4 | D5:2 E5:2 D5:2 B4v:6 -:4 |
  C#5!:4 E5:2 C#5:4 A4:2 C#5:4 | G4:2 A4:2 C#5:2 A4v:6 -:4 | C5!:4 E5:4 G5:4 E5:4 | F#5:6 D5:2 A4:4 B4:2 D5:2`
const MEL_A2 = `E4!:2 G4:2 A4:2 B4:4 A4:2 B4:2 D5:2 | B4:2 D5:2 E5:4 D5:2 B4:2 A4:2 G4:2 | E4!:2 G4:2 A4:2 B4:4 D5:2 E5:4 | G5:4 F#5:2 E5:2 D5:4 B4:4 |
  C#5!:4 E5:2 G5:4 E5:2 C#5:4 | A5:6 G5:2 E5:4 C#5:4 | G5!:4 E5:4 C5:4 E5:4 | F#5:4 A5v:8 -:4`
const MEL_B = `D5!:6 B4:2 D5:4 G5:4 | F#5:6 E5:2 D5:4 A4:4 | G5!:6 F#5:2 E5:4 B4:4 | E5:10 D5:2 C5:2 D5:2 |
  D5!:6 B4:2 D5:4 G5:4 | A5:6 G5:2 F#5:4 D5:4 | G5!:4 E5:4 C5:4 E5:4 | F#5:6 G5:2 A5:8`
const MEL_C = `A3*:4 C4*:4 E4*:4 C4*:4 | B3*:4 D4*:4 F#4*:4 D4*:4 | C4*:4 E4*:4 G4*:4 B4*:4 | A4*:8 F#4*:8 |
  E4*:4 A4*:4 C5*:4 A4*:4 | F#4*:4 B4*:4 D5*:4 B4*:4 | G4*:4 C5*:4 E5*:4 G5*:4 | F#5*:8 D#5*:8`
const TURN = `E5!:2 D5:2 B4:2 A4:2 G4:2 A4:2 G4:2 E4:2 | -:2 E4:2 G4:2 A4:2 A#4:2 B4:2 D5:4 | E5!:2 D5:2 B4:2 A4:2 G4:2 A4:2 G4:2 E4:2 | C5!:4 E5:4 D5!:4 F#5:4`
// contestaciones de metales en los huecos de la melodía
const STAB_A = `-:16 | -:10 G#4+D5+G5.!:2 -:2 G#4+D5+G5.!:2 | -:16 | -:8 E5.:1 G5.:1 -:2 G#4+D5+E5v!:4 | -:16 | -:10 G4+C#5+E5.:2 G4+C#5+E5!:4 | G4+C5+E5!:12 -:4 | A4+D5+F#5!:6 A4+D5+F#5.:2 A4+D5+F#5!:8`
const CNT_B = `-:8 B3:4 D4:4 | A3:8 F#3:4 A3:4 | B3:8 G3:8 | G3:4 C4:4 E4:4 G4:4 | B3:8 D4:4 B3:4 | D4:8 A3:4 F#3:4 | E4:4 C4:4 G3:4 C4:4 | D4:4 F#4:4 A4:8`
const RIFF = ['1!:2 -:1 1:1 -:2 b3:2 4:2 -:2 #4:2 5:2', 'b7:2 -:1 5.:1 -:2 4:2 b3:2 -:2 -b7:2 -7:2']
const BASS_A = [...RIFF, ...RIFF, '1!:2 -:1 1:1 -:2 b3:2 3:2 -:2 5:2 6:2', '8:2 -:1 5.:1 -:2 b7:2 5:2 -:2 3:2 b3:2', '1!:2 1:1 1:1 8.:2 1:2 5:2 1:2 6:2 5:2', '1!:2 1:1 1:1 8.:2 1:2 5:2 6:2 8:2 -7:2']
const BASS_B = ['1!:2 1:2 8:2 1:2 5:2 1:2 8.:1 8.:1 5:2', '1!:2 1:2 8:2 1:2 5:2 6:2 5:2 3:2']
// capa de última vuelta: carreras agudas en los huecos + tercera por encima del estribillo
const X_A = `-:12 E5:1 G5:1 A5:1 B5:1 | D6!:2 B5:2 A5:1 G5:1 E5:2 -:8 | -:12 B5:1 A5:1 G5:1 E5:1 | G5!:2 A5:2 B5:2 D6:2 E6!:4 D6:2 B5:2 |
  C#6!:2 A5:2 E5:2 G5:2 A5:2 C#6:2 E6:4 | D6:1 C#6:1 A5:2 G5:2 E5:2 A5!:4 G5:1 A5:1 C#6:2 | E6!:2 D6:1 C6:1 G5:2 C6:2 E6:4 G5:4 | F#6!:2 E6:1 D6:1 A5:2 D6:2 F#6:4 A5:1 B5:1 D6:1 F#6:1`

export function saturno() {
  const s = new Song('saturno', 150, 48, 0.04), x = new Song('saturno_x', 150, 48, 0.04), k = KIT.funk(), rk = KIT.rock(), p = KIT.perc()
  const pB2 = transpose(chords(B), 2), secs = [chords('E7#9 | E7#9 | E7#9 | D6'), chords(A), chords(B), chords(A), chords('Am7 | Bm7 | Cmaj7 | D | Am7 | Bm7 | Cmaj7 | B7'), pB2, chords('E7#9 | E7#9 | E7#9 | C6 D6')], at = [0, 4, 12, 20, 28, 36, 44]
  const eb = scale('E', 'dorian'), gM = scale('G', 'major'), aM = scale('A', 'major')
  const S = (bar: number, n: number, o: { k: string; s: string; h: string; ho?: string; g?: string }, hg = 0.42) => { s.drum('kit', 'k', rk.k, o.k, bar, n); s.drum('kit', 's', k.s, o.s, bar, n, { gain: 0.95 }); s.drum('kit', 's', rk.s, o.s, bar, n, { gain: 0.35 }); if (o.g) s.drum('kit', 'g', k.g, o.g, bar, n, { gain: 1.2 }); s.drum('kit', 'h', k.h, o.h, bar, n, { gain: hg, pan: 0.35 }); if (o.ho) s.drum('kit', 'o', k.o, o.ho, bar, n, { gain: 0.36, pan: 0.35 }) }
  const crash = (b: number) => s.drum('kit', 'c', rk.c, 'X...............', b, 1, { gain: 0.5, pan: b % 8 ? 0.4 : -0.4 })
  const fill = (b: number, a: string, m: string, l: string, sn: string) => { s.drum('kit', 't1', rk.t1, a, b, 1, { gain: 0.8, pan: 0.45 }); s.drum('kit', 't2', rk.t2, m, b, 1, { gain: 0.85 }); s.drum('kit', 't3', rk.t3, l, b, 1, { gain: 0.95, pan: -0.45 }); s.drum('kit', 's', k.s, sn, b, 1, { gain: 0.9 }) }
  // bum-bum-palma de grada
  S(0, 3, { k: 'X.X.....X.X.....', s: '................', h: '................' }); s.drum('kit', 'k', rk.k, 'X.X.....X.X.X.X.', 3, 1); s.drum('claps', 'cl', p.clap, '....X.......X...', 0, 4, { pan: -0.5 }); s.drum('claps', 'cl', p.clap, '....X.......X...', 0, 4, { pan: 0.5 })
  const GA = { k: 'X..x..x...xx..x. X..x..x.x..x....', s: '....X.......X... ....X.......X..x', g: '.......g.g.....g .......g.g....g.', h: 'x.xgx.xgx.xgx... x.xgx.xgx.xgx.x.', ho: '..............x. ................' }
  S(4, 7, GA); S(11, 1, { ...GA, s: '....X...........' }); S(20, 7, GA); S(27, 1, { ...GA, s: '....X...........' })
  const GB = { k: 'X.....x.X.x..... X.....x.X.x...x.', s: '....X.......X...', h: 'x...x...x...x...', ho: '..x...x...x...x.', g: '..............g.' }
  S(12, 7, GB, 0.36); S(19, 1, { ...GB, s: '....X...........' }, 0.36); S(36, 8, GB, 0.36); s.drum('kit', 'r', rk.c, 'o...o...o...o...', 36, 8, { gain: 0.16, pan: -0.4 })
  S(28, 4, { k: 'X.........x.....', s: '........X.......', h: 'x.x.x.x.x.x.x.xr' }, 0.3); S(32, 2, { k: 'X...X...X...X...', s: 'x...x...x...x...', h: '................' }); S(34, 1, { k: 'X...X...X...X...', s: 'o.o.o.o.x.x.x.x.', h: '................' }); S(35, 1, { k: 'X...X...X.......', s: 'oooooooxxxxxXXXX', h: '................' })
  s.drum('claps', 'cl', p.clap, '........X.......', 28, 4, { pan: 0.4 }); s.drum('claps', 'cl', p.clap, '....x.......x...', 36, 8, { gain: 0.7, pan: -0.4 })
  S(44, 3, GA); S(47, 1, { k: 'X...X...X.X.X.X.', s: '................', h: '................' })
  fill(11, '........xx......', '..........xx....', '............XxX.', '................'); fill(19, '......xx........', '........xx......', '..........xx....', '............XXXX'); fill(27, '........x.x.....', '...........xx...', '..............XX', '....X...........'); fill(47, '..x.xx..........', '......x.xx......', '..........x.xx..', 'X.............XX')
  ;[4, 12, 16, 20, 28, 32, 36, 40, 44].forEach(crash)
  s.drum('perc', 'cow', p.cow, 'x...x...x...x.x.', 4, 8, { gain: 0.7, pan: -0.35 }); s.drum('perc', 'cow', p.cow, 'x...x...x...x.x.', 20, 8, { gain: 0.7, pan: -0.35 }); s.drum('perc', 'tmb', p.tmb, '..x...x...x...x.', 12, 8, { gain: 0.8, pan: 0.5 }); s.drum('perc', 'tmb', p.tmb, '..x...x...x...x.', 36, 8, { gain: 0.8, pan: 0.5 }); s.drum('perc', 'shk', p.shk, 'xgogxgogxgogxgog', 0, 48, { gain: 0.5, pan: -0.55 })
  // bajo con pulgar
  const bz = ebass({ bright: 0.55, slap: true, sub: 0.7 }), pl = (c: ReturnType<typeof chords>, pat: string[], sc: number[], b: number) => s.play('bass', snap(bass(c, pat), c, sc), b, bz)
  const blues = [...eb, 10]
  pl(secs[0]!, [...RIFF, ...RIFF], blues, 0); pl(secs[1]!, BASS_A, blues, 4); pl(secs[2]!, BASS_B, gM, 12); pl(secs[3]!, BASS_A, blues, 20)
  pl(secs[4]!, ['1!:6 1.:2 -:4 5:2 b7:2', '1!:6 1.:2 -:4 8:2 5:2', '1!:6 1.:2 -:4 5:2 6:2', '1!:6 1.:2 -:2 5:2 8:2 5:2', '1:2 1:2 1:2 1:2 1:2 1:2 1:2 1:2'].concat(['1:2 1:2 1:2 1:2 1:2 1:2 1:2 1:2', '1:2 1:2 1:2 1:2 1:2 1:2 1:2 1:2', '1:2 1:2 1:2 1:2 3:2 3:2 5:2 5:2']), eb, 28)
  pl(secs[5]!, BASS_B, aM, 36); pl(secs[6]!, [RIFF[0]!, RIFF[1]!, RIFF[0]!, '1!:2 1:2 8:2 1:2 1!:2 1:2 5:2 3:2'], blues, 44)
  // clavinete con wah en estrofas, órgano en estribillos, muro de guitarras
  for (const i of [0, 1, 3, 6]) s.play('clav', comp4(secs[i]!, voicing(secs[i]!, 60, true), 'x..xx.x...x.xx.x', true), at[i]!, clav())
  for (const i of [2, 4, 5]) s.play('organ', comp4(secs[i]!, voicing(secs[i]!, 65), i === 4 ? 'x---------------' : 'x-----x---x-----'), at[i]!, organP('full'))
  const power = (c: ReturnType<typeof chords>, rh: string): Ev[] => comp4(c, c.map(q => { const r = 40 + ((q.root - 4 + 12) % 12); const b = r > 46 ? r - 12 + 0 : r; const rr = b < 40 ? r : b; return [rr, rr + 7, rr + 12] }), rh)
  for (const [i, rh] of [[2, 'X-----x-x---x-x-'], [5, 'X-----x-x---x-x-'], [6, 'X---------------'], [1, '................'], [4, 'x---------------']] as const) if (i !== 1) for (const side of [0, 1]) s.play(side ? 'pwrR' : 'pwrL', power(secs[i]!, rh), at[i]!, heavy(side * 500 + 9), { late: side * 0.009, hum: 0.004 })
  // melodías
  const g = twang({ pickEvery: s.spb, bright: 0.85 })
  s.play('gtr', line(`-:16 | -:16 | -:16 | -:8 E4:2 D4:2 B3:2 D4:2`), 0, g); s.play('gtr', line(MEL_A), 4, g); s.play('gtr', line(MEL_A2), 20, g); s.play('gtr', line(MEL_C), 28, g); s.play('gtr', line(TURN), 44, g)
  s.play('gtr', shift(line(MEL_A2), -12).filter(e => e.t < 64), 20, g, { gain: 0.5 })
  s.play('gtr', line(CNT_B), 12, g, { gain: 0.6 }); s.play('gtr', shift(line(CNT_B), 2), 36, g, { gain: 0.6 })
  const br = brass(), bl = brass({ low: false })
  s.play('brass', line(MEL_B), 12, br); s.play('brass', shift(line(MEL_B), 2), 36, br); s.play('brass2', harmC(line(MEL_B), secs[2]!, gM, -1), 12, bl); s.play('brass2', harmC(shift(line(MEL_B), 2), pB2, aM, -1), 36, bl)
  s.play('brass', line(STAB_A), 4, bl, { gain: 0.7 }); s.play('brass', line(STAB_A), 20, bl, { gain: 0.8 })
  s.play('brass', line(`-:16 | -:16 | -:16 | -:16 | A4+C5+E5:16 | B4+D5+F#5:16 | C5+E5+G5:16 | B4+D#5+F#5:8 B4+D#5+A5!:8`), 28, bl, { gain: 0.6 }); s.play('brass', line(TURN), 44, br, { gain: 0.75 })
  s.play('gang', line(`E4:4 -:12 | -:16 | E4:4 -:12 | -:12 E4:4`), 0, gang()); s.play('gang', line(`-:12 E4:4 | -:16 | -:12 E4:4 | -:16`), 28, gang()); s.play('gang', line(`-:12 E4:4 | -:16 | -:12 E4:4 | -:16`), 44, gang())

  ampSurf(s.tr('gtr'), 2.2); s.tr('gtr').mix(spring(s.tr('gtr')), 0.34)
  ampHi(s.tr('pwrL').l, true, 9, 90); ampHi(s.tr('pwrR').l, true, 9, 95); s.tr('pwrL').r.fill(0); s.tr('pwrR').r.set(s.tr('pwrR').l); s.tr('pwrR').l.fill(0)
  leslie(s.tr('organ')); comp(s.tr('bass'), { th: -22, ratio: 4, at: 0.01, rel: 0.08 }); sat(s.tr('bass'), 1.6); pump(s.tr('bass'), s.hits['k']!, 0.4, 0.05)
  // wah: banda que sigue la negra
  { const c = s.tr('clav'); for (const ch of [c.l, c.r]) { let lo = 0, bd = 0; for (let i = 0; i < c.n; i++) { const f = 900 + 1500 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (s.spb * 8))), w = 2 * Math.sin(Math.PI * f / 48000), hi = ch[i]! - lo - 0.35 * bd; bd += w * hi; lo += w * bd; ch[i] = bd * 0.8 + ch[i]! * 0.2 } } }
  s.mix('kit', { lufs: -17.5, bus: 'drums', rev: 0.09 }); s.mix('claps', { lufs: -25, bus: 'drums', rev: 0.35 }); s.mix('perc', { lufs: -30, bus: 'drums', rev: 0.15 }); s.mix('gang', { lufs: -24, rev: 0.4 })
  s.mix('bass', { lufs: -19.5, eq: [['hp', 36], ['peak', 900, 0.9, 3], ['peak', 250, 1, -2]] }); s.mix('gtr', { lufs: -18.5, pan: -0.06, rev: 0.14, dly: 0.1, eq: [['hp', 150], ['peak', 3200, 1, -1]] })
  s.mix('brass', { lufs: -18, rev: 0.2, eq: [['hp', 150], ['peak', 1100, 0.8, 1.5], ['hs', 7000, 0.7, 2]] }); s.mix('brass2', { lufs: -22, rev: 0.22, pan: 0.3, eq: [['hp', 200]] })
  s.mix('organ', { lufs: -25.5, rev: 0.15, eq: [['hp', 220]] }); s.mix('clav', { lufs: -26, pan: -0.45, rev: 0.08, eq: [['hp', 280]] }); s.mix('pwrL', { lufs: -24.5, rev: 0.06 }); s.mix('pwrR', { lufs: -24.5, rev: 0.06 })
  const main = s.master({ rev: { t60: 1.7, damp: 5600, size: 1.1 }, dlySteps: 3, eq: [['peak', 300, 0.9, -1.5], ['hs', 8500, 0.7, 2.5]] })

  // --- capa última vuelta
  x.drum('perc', 'tmb', p.tmb, 'XgxgXgxgXgxgXgxg', 0, 48, { gain: 0.8, pan: 0.3 }); x.drum('perc', 'h', k.h, 'xxxxxxxxxxxxxxxx', 0, 48, { gain: 0.4 }); x.drum('perc', 'cl', p.clap, '....X.......X..o', 0, 48, { gain: 0.7 }); x.drum('perc', 'cow', p.cow2, 'x..x..x.x..x..x.', 4, 44, { gain: 0.5 })
  const L = lead({ t: 'pulse', cut: 1800, env: 1.2, sub: 0 }), bb = bell('bell'), ln = (e: Ev[], b: number) => { x.play('lead', e, b, L); x.play('bells', e, b, bb) }
  ln(line(`-:8 B5:1 D6:1 E6:2 -:4 | -:16 | -:8 B5:1 D6:1 E6:2 -:4 | -:8 D5:1 E5:1 F#5:1 G5:1 A5:1 B5:1 C#6:1 D6:1`), 0); ln(line(X_A), 4); ln(harmC(line(MEL_B, 12), secs[2]!, gM, -1), 12); ln(line(X_A), 20)
  ln(line(`E6:2 -:2 E6:2 -:2 C6:4 A5:4 | F#6:2 -:2 F#6:2 -:2 D6:4 B5:4 | G6:2 -:2 G6:2 -:2 E6:4 C6:4 | F#6:4 E6:2 D6:2 A5:8 | A5:2 C6:2 E6:4 C6:2 E6:2 A6:4 | B5:2 D6:2 F#6:4 D6:2 F#6:2 B6:4 | C6:2 E6:2 G6:4 E6:2 G6:2 C7:4 | B6:4 A6:4 F#6:4 D#6:4`), 28)
  ln(harmC(line(MEL_B, 14), pB2, aM, -1), 36); ln(line(TURN, 12), 44)
  comp(x.tr('perc'), { th: -20, ratio: 3 }); x.mix('perc', { lufs: -20, bus: 'drums', rev: 0.1 }); x.mix('lead', { lufs: -22, rev: 0.2, dly: 0.2, eq: [['hp', 500], ['peak', 3000, 0.8, -3]] }); x.mix('bells', { lufs: -24, rev: 0.25, eq: [['hp', 500]] })
  return { song: s, x, main, stem: x.master({ target: -20, rev: { t60: 1.5 } }), prog: secs.flatMap((c, i) => c.map(q => ({ ...q, t: q.t + at[i]! * 16 }))) }
}
