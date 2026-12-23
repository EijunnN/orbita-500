// INFINITA — trance espacial a 150, Fa# menor -> Fa# lidio (la misma melodía al otro lado del agujero de gusano).
// Firma: arpegio de Shepard. Cada nota suena en varias octavas pesadas por una campana fija, así que la espiral cae
// (universo negro) o sube (universo de nácar) sin llegar nunca a ningún sitio, en grupos de 3 contra 4.
import { bell, choir, KIT, lead, pad, reese, synBass, type Patch } from '../patches'
import { kick, syn } from '../inst'
import { Song, bass, chords, comp4, harmC, line, scale, shift, vary, voicing, type Chord, type Ev } from '../song'
import { SR, chorus, comp, pump, sat } from '../dsp'

const I = 'F#m9 | % | Dmaj7 | C#7sus4', A = 'F#m9 | % | Dmaj7 | % | Bm9 | % | Esus4 | E | F#m9 | % | Dmaj7 | % | A/C# | D | C#7sus4 | C#7', G = 'Dmaj9 | % | C#7sus4 | C#7'
const B = 'F#add9 | % | G#/F# | % | D#m7 | % | Bmaj7 | C# | F#/A# | % | G#/C | % | D#m7 | F#/C# | Bmaj7 | C#7'
// hélice: la tónica sube por terceras menores (Fa# La Do) y la dominante cierra el círculo
const C = 'F#add9 | % | Aadd9 | % | Cadd9 | % | C#7sus4 | C#7'
const MEL_I = `C#6!:6 B5:2 A5:4 F#5:4 | G#5v:16 | A5!:6 B5:2 C#6:4 F#5:4 | G#5v:8 B5:4 C#6:4`
const MEL_A = `F#5!:6 G#5:2 A5:4 C#6:4 | B5:6 A5:2 G#5v:8 | F#5!:6 G#5:2 A5:4 E6:4 | C#6v:12 A5:4 | D6!:6 C#6:2 B5:4 F#5:4 | A5:8 B5:4 C#6:4 | B5!:6 A5:2 E5:8 | G#5v:12 E5:4 |
  F#5!:6 G#5:2 A5:4 C#6:4 | E6:6 D6:2 C#6v:8 | D6!:6 C#6:2 A5:4 F#5:4 | A5:8 C#6~:8 | C#6!:6 B5:2 A5:4 E6:4 | F#6v:10 E6:2 D6:4 | C#6!:6 B5:2 G#5:4 F#5:4 | F5:8 G#5:4 C#6:4`
const MEL_G = `F#5:16 | A5~:8 E6~:8 | F#6~:8 C#6~:8 | C#6:4 F6~:4 G#6~:8`
const MEL_B = `F#5!:6 G#5:2 A#5:4 C#6:4 | F#6v:10 F6:2 C#6:4 | D#6!:6 C6:2 G#5:4 C6:4 | D#6v:8 F6:4 F#6:4 | F#6!:6 F6:2 D#6:4 A#5:4 | C#6v:12 A#5:4 | D#6!:6 C#6:2 A#5:4 F#5:4 | G#5v:8 A#5:4 C#6:4 |
  F#5!:6 G#5:2 A#5:4 C#6:4 | F#6v:12 G#6:4 | G#6!:6 F#6:2 D#6:4 C6:4 | D#6v:12 F6:4 | F#6!:6 F6:2 D#6:4 C#6:4 | A#5:8 C#6:4 F#6:4 | F#6!:6 D#6:2 B5:4 A#5:4 | G#5:6 B5:2 C#6:4 F6:4`
const MEL_C = `F#5!:6 G#5:2 A#5:4 C#6:4 | F#6v:6 F6:2 C#6:4 A#5:4 | A5!:6 B5:2 C#6:4 E6:4 | A6v:6 G#6:2 E6:4 C#6:4 | C6!:6 D6:2 E6:4 G6:4 | G6v:6 F#6:2 E6:4 D6:4 | C#6!:6 F#6:2 G#6:4 F#6:4 | F6v:8 C#6:4 G#5:4`
const CNT_A = `A4:16 | C#5:16 | F#4:16 | A4:16 | E4:8 A4~:8 | F#4:8 A4~:8 | F#4:8 B4~:8 | G#4:8 F4~:8`
// contracanto: el motivo del revés (la cinta con media vuelta) en los huecos de la melodía
const CNT_B = `-:16 | -:4 C#5:6 A#4:2 F#4:4 | -:16 | D#4:6 G#4:2 C5:8 | -:16 | -:4 A#4:6 F#4:2 D#4:4 | -:16 | C#4:6 F4:2 G#4:8 | -:16 | -:4 C#5:6 A#4:2 F#4:4 | -:16 | -:4 D#5:6 C5:2 G#4:4 | -:16 | F#4:6 A#4:2 C#5:8 | -:16 | F4:6 G#4:2 B4:8`
const X_B = `A#6!:3 F#6:3 C#6:2 F#6:4 -:4 | A#6:3 F#6:3 C#6:2 G#6:4 -:4 | G#6!:3 D#6:3 C6:2 D#6:4 -:4 | G#6:3 D#6:3 C6:2 G#6:4 -:4 | A#6!:3 F#6:3 D#6:2 F#6:4 -:4 | A#6:3 F#6:3 C#6:2 F#6:4 -:4 | A#6!:3 F#6:3 D#6:2 F#6:4 -:4 | G#6:3 F6:3 C#6:2 F6:2 G#6:2 C#7:4`
const ROLL = ['-:1 1:1 1:1 1!:1 -:1 1:1 1:1 1!:1 -:1 1:1 1:1 1!:1 -:1 1:1 8:1 1!:1', '-:1 1:1 1:1 1!:1 -:1 1:1 1:1 8!:1 -:1 1:1 1:1 1!:1 -:1 5:1 1:1 8!:1']
const ROLL2 = ['-:1 1:1 8:1 1!:1 -:1 1:1 8:1 1!:1 -:1 1:1 8:1 1!:1 -:1 5:1 8:1 1!:1', '-:1 1:1 8:1 1!:1 -:1 1:1 8:1 1!:1 -:1 1:1 5:1 8!:1 -:1 8:1 5:1 1!:1']

/** Espiral sin fin: recorre las notas del acorde con pasos +1 +1 -1 en el sentido `dir` y reparte cada una entre octavas */
function spiral(ch: Chord[], dir: 1 | -1, center = 79, sd = 9.5, step = 1, moves = [1, 1, -1]): Ev[] {
  const ev: Ev[] = [], end = Math.max(...ch.map(c => c.t + c.d)); let h = center
  for (let t = 0, i = 0; t < end; t += step, i++) {
    const c = ch.find(c => t >= c.t && t < c.t + c.d)!, set = c.iv.map(x => (c.root + x) % 12), mv = moves[i % moves.length]! * dir
    do h += Math.sign(mv); while (!set.includes(((h % 12) + 12) % 12))
    while (h > center + 6) h -= 12; while (h < center - 6) h += 12
    for (let n = h - 24; n <= h + 24; n += 12) { const w = Math.exp(-0.5 * ((n - center) / sd) ** 2); if (w > 0.1) ev.push({ t, d: step, n: [n], v: w * (i % 3 ? 0.72 : 1), m: '', from: 0 }) }
  }
  return ev
}
/** Barrido de ruido: sube abriéndose o cae cerrándose */
const sweep = (up: boolean): Patch => (e, d, i) => { const D = d / SR; return syn({ f: 200, d, vel: e.v, osc: [{ t: 'noise', pan: -0.7 }, { t: 'noise', pan: 0.7 }], a: up ? D : 0.004, dcy: up ? 9 : D * 0.3, sus: up ? 1 : 0, rel: 0.05, cut: 320, env: up ? 4.6 : 4.8, fa: up ? D : 0.004, fd: up ? 9 : D * 0.4, fs: up ? 1 : 0, ftype: 'bp', q: 1.3, seed: i + 41 }) }
const boom: Patch = (e, d) => syn({ f: 440 * 2 ** ((e.n[0]! - 69) / 12), d, vel: e.v, osc: [{ t: 'sine' }], a: 0.002, dcy: 0.7, sus: 0, rel: 0.1, cut: 3000, from: 220, glide: 0.5 })

export function infinita() {
  const s = new Song('infinita', 150, 48), x = new Song('infinita_x', 150, 48), k = KIT.brk(), p = KIT.perc(), Fm = scale('F#', 'minor'), Lid = scale('C#', 'major')
  const secs = [chords(I), chords(A), chords(G), chords(B), chords(C)], at = [0, 4, 20, 24, 40], [ci, ca, cg, cb, cc] = secs as [Chord[], Chord[], Chord[], Chord[], Chord[]]
  const bd = vary(3, q => kick({ f: 49, top: 235, sweep: 0.022, len: 0.17, click: 0.85, body: 0.4, drive: 2, seed: q }))
  // batería: bombo a negras; el nácar añade plato y caja partida, la hélice timbales en 3+3+3+3+4
  const four = (b: number, n: number, v: 0 | 1 | 2) => {
    s.drum('kit', 'k', bd, v === 2 ? 'X...X...X...X... X...X...X...X.o.' : 'X...X...X...X...', b, n); s.drum('kit', 'o', k.o, '..x...x...x...x.', b, n, { gain: 0.42, pan: 0.2 }); s.drum('kit', 'h', k.h, 'xgogxgogxgogxgog', b, n, { gain: 0.42, pan: 0.3 })
    if (v) { s.drum('kit', 's', k.s, '....X.......X...', b, n, { gain: 0.9 }); s.drum('kit', 'g', k.g, v === 2 ? '.......g.g....g. .......g.gg..g.g' : '.......g.g......', b, n, { gain: 1.3 }) }
    if (v === 2) s.drum('kit', 'r', k.r, 'x.o.x.o.x.o.x.o.', b, n, { gain: 0.32, pan: -0.35 })
  }
  const toms = (b: number, n: number, g = 0.7) => { s.drum('kit', 't1', k.t1, 'x.....x.........', b, n, { pan: 0.55, gain: g }); s.drum('kit', 't2', k.t2, '...x.....x......', b, n, { gain: g }); s.drum('kit', 't3', k.t3, '............x.x.', b, n, { pan: -0.55, gain: g }) }
  const fill = (b: number, sn: string) => { s.drum('kit', 'k', bd, 'X...X...X.......', b, 1); s.drum('kit', 's', k.s, sn, b, 1); s.drum('kit', 'h', k.h, 'x.x.x.x.x.x.x.x.', b, 1, { gain: 0.4, pan: 0.3 }); toms(b, 1, 0.8) }
  four(0, 3, 0); fill(3, '........o.x.xxXX'); four(4, 7, 1); fill(11, '....X.......X.xX'); four(12, 7, 1); fill(19, '....X..x..x.xXXX'); four(24, 7, 2); fill(31, '....X..x....X.XX'); four(32, 7, 2); fill(39, '....X..x..x.xXXX'); four(40, 7, 2); toms(40, 7, 0.6); fill(47, '....X.x.X.x.XXXX')
  s.drum('kit', 'k', bd, 'X...............', 20, 2); s.drum('kit', 'h', k.h, 'x.gox.gox.gox.go', 20, 3, { gain: 0.36, pan: 0.3 }); s.drum('kit', 't3', k.t3, '................ ........x.....x.', 20, 2, { pan: -0.4 }); s.drum('kit', 'k', bd, 'X...X...X...X... X.X.X.X.........', 22, 2); s.drum('kit', 's', k.s, 'o...o...o.o.o.o. ooooxxxxrrrr....', 22, 2, { gain: 0.8 })
  s.drum('perc', 'clp', p.clap, '....X.......X...', 12, 7, { gain: 0.8 }); s.drum('perc', 'clp', p.clap, '....X.......X...', 24, 23, { gain: 0.9 }); s.drum('perc', 'shk', p.shk, 'gxogxgogxogxgogx', 0, 48, { gain: 0.8, pan: 0.5 }); s.drum('perc', 'tmb', p.tmb, '..x..x..x..x..x.', 24, 24, { gain: 0.6, pan: -0.5 })
  for (const b of [4, 12, 20, 24, 28, 32, 36, 40, 42, 44]) s.drum('kit', 'c', k.c, 'X...............', b, 1, { gain: 0.42, pan: b & 4 ? 0.4 : -0.4 })
  // bajo: rueda de semicorcheas que deja el tiempo libre al bombo, con un reese ancho detrás en la luz
  const rl = synBass({ cut: 210, env: 3.1, q: 1.7, fd: 0.09, sub: 0.95, drive: 1.6, dcy: 0.16, sus: 0.55 }), rs = reese({ cut: 430, lfoHz: 1.25, sub: 0.9 }), pb = (i: number, pat: string[], pt: Patch, tr = 'bass') => s.play(tr, bass(secs[i]!, pat, 29), at[i]!, pt, { hum: 0.001 })
  pb(0, ROLL, rl); pb(1, ROLL, rl); pb(2, ['1:16'], rs); pb(3, ROLL2, rl); pb(4, ROLL2, rl)
  s.play('reese', shift(bass(cb, ['1:16'], 29), 12), 24, rs); s.play('reese', shift(bass(cc, ['1:16'], 29), 12), 40, rs)
  // espiral de Shepard: cae, cae más despacio en el gusano, sube en el nácar
  const gl = bell('glass'), pk = lead({ t: 'pulse', cut: 900, env: 2.2, sub: 0, rel: 0.07, pw: 0.3, det: 6 }), orb = (e: Ev) => 0.75 * Math.sin(e.t / 24 * Math.PI * 2)
  const DIR = [-1, -1, -1, 1, 1] as const; secs.forEach((c, i) => { s.play('arp', spiral(c, DIR[i]!, i > 2 ? 82 : 75), at[i]!, gl, { pan: orb, hum: 0.001, gain: i > 2 ? 1 : 0.8 }); s.play('arp2', spiral(c, DIR[i]!, 67, 7), at[i]!, pk, { pan: e => -orb(e), hum: 0.001, gain: i > 2 ? 1 : 0.85 }) })
  // colchones, coro y acordes a compuerta
  secs.forEach((c, i) => s.play('pad', comp4(c, voicing(c, i > 2 ? 64 : 59), 'x---------------'), at[i]!, pad({ cut: i > 2 ? 1300 : 560, a: i === 3 ? 0.02 : 0.18, rel: 0.5, env: 1, n: 7 })))
  s.play('choir', comp4(ci, voicing(ci, 61, false, 3), 'x---------------'), 0, choir(['u']), { gain: 0.45 }); s.play('choir', comp4(ca, voicing(ca, 61, false, 3), 'x---------------'), 4, choir(['u']), { gain: 0.4 }); s.play('choir', comp4(cg, voicing(cg, 64, false, 4), 'x---------------'), 20, choir(['u', 'a']))
  s.play('choir', comp4(cb, voicing(cb, 66, false, 4), 'x---------------'), 24, choir(['a'], { a: 0.05 })); s.play('choir', comp4(cc, voicing(cc, 66, false, 4), 'x---------------'), 40, choir(['a'], { a: 0.05 }))
  const st = lead({ t: 'saw', cut: 900, env: 2.2, det: 15, sub: 0, rel: 0.14 }); s.play('poly', comp4(cb, voicing(cb, 67, false, 3), 'x--x--x--x--x-x-', true), 24, st); s.play('poly', comp4(cc, voicing(cc, 67, false, 3), 'x--x--x--x--x-x-', true), 40, st)
  // melodías
  const L1 = lead({ t: 'pulse', cut: 1500, env: 1.5, glide: 0.07, pw: 0.36, sub: 0.4, drive: 0.5 }), L2 = lead({ t: 'saw', cut: 2300, env: 1.5, glide: 0.08, det: 12, sub: 0.35, drive: 0.8 }), b1 = bell('bell')
  s.play('lead', line(MEL_I), 0, L1, { gain: 0.75 }); s.play('lead', line(MEL_A), 4, L1); s.play('lead', line(MEL_G), 20, lead({ t: 'saw', cut: 1000, env: 0.9, glide: 0.18, a: 0.05 }), { gain: 0.75 }); s.play('lead', line(MEL_B), 24, L2, { gain: 1.25 }); s.play('lead', line(MEL_C), 40, L2, { gain: 1.25 })
  s.play('bells', line(MEL_I), 0, b1); s.play('bells', line(MEL_A), 4, b1, { gain: 0.8 }); s.play('bells', line(MEL_B), 24, b1, { gain: 0.7 }); s.play('bells', line(MEL_C), 40, b1, { gain: 0.7 })
  s.play('lead2', harmC(line(MEL_B), cb, Lid, -1), 24, L1); s.play('lead2', harmC(line(MEL_C), cc, [], -1), 40, L1); s.play('cnt', line(CNT_A), 12, L1); s.play('cnt', line(CNT_B), 24, L1)
  // horizonte de sucesos: golpes graves y barridos en las puertas entre secciones
  for (const b of [4, 24, 40]) { s.play('fx', line('F#1:16'), b, boom, { gain: 1.4 }); s.play('fx', line('C#4:16 | -:16'), b, sweep(false), { gain: 0.5 }) }
  s.play('fx', line('C#4:16'), 3, sweep(true), { gain: 0.35 }); s.play('fx', line('C#4:44 -:4'), 21, sweep(true), { gain: 0.8 }); s.play('fx', line('D1:16'), 20, boom, { gain: 1.4 }); s.play('fx', line('C#4:16'), 39, sweep(true), { gain: 0.35 })

  comp(s.tr('bass'), { th: -20, ratio: 3 }); sat(s.tr('bass'), 1.3); const K = s.hits['k']!
  pump(s.tr('bass'), K, 0.35, 0.05); pump(s.tr('reese'), K, 0.6, 0.12); pump(s.tr('pad'), K, 0.6, 0.14); pump(s.tr('choir'), K, 0.35, 0.12); pump(s.tr('arp2'), K, 0.3, 0.1)
  chorus(s.tr('pad'), { rate: 0.35, depth: 0.003, mix: 0.7 }); chorus(s.tr('choir'), { rate: 0.5, mix: 0.4 }); chorus(s.tr('poly'), { rate: 0.7, mix: 0.5 }); chorus(s.tr('lead'), { rate: 0.6, mix: 0.2 })
  s.mix('kit', { lufs: -17.5, bus: 'drums', rev: 0.06 }); s.mix('perc', { lufs: -27.5, bus: 'drums', rev: 0.2 }); s.mix('fx', { lufs: -25, rev: 0.3 })
  s.mix('bass', { lufs: -18.5, eq: [['hp', 36], ['peak', 230, 1, -2], ['peak', 1000, 0.8, 2]] }); s.mix('reese', { lufs: -26, width: 1.3, eq: [['hp', 110]] })
  s.mix('lead', { lufs: -16, rev: 0.22, dly: 0.22, eq: [['hp', 220], ['peak', 3000, 0.8, -1.5]] }); s.mix('lead2', { lufs: -24.5, rev: 0.22, dly: 0.2, pan: 0.4, eq: [['hp', 250]] }); s.mix('cnt', { lufs: -25.5, rev: 0.22, dly: 0.25, pan: -0.45, eq: [['hp', 200]] }); s.mix('bells', { lufs: -23.5, rev: 0.35, dly: 0.25, eq: [['hp', 300]] })
  s.mix('arp', { lufs: -24.5, rev: 0.35, dly: 0.25, eq: [['hp', 350]] }); s.mix('arp2', { lufs: -27.5, rev: 0.2, dly: 0.2, eq: [['hp', 250]] })
  s.mix('pad', { lufs: -25, rev: 0.3, width: 1.4, eq: [['hp', 210], ['peak', 420, 0.8, -3], ['hs', 4500, 0.7, 4]] }); s.mix('choir', { lufs: -25, rev: 0.45, width: 1.2, eq: [['hp', 260], ['peak', 480, 0.8, -2.5], ['hs', 4000, 0.7, 3]] }); s.mix('poly', { lufs: -27.5, rev: 0.25, dly: 0.12, width: 1.3, eq: [['hp', 280]] })
  const main = s.master({ rev: { t60: 3, damp: 7500, size: 1.4 }, dlySteps: 3, dlyFb: 0.45, drumSat: 1.3, eq: [['peak', 300, 0.9, -1.5], ['hs', 9000, 0.7, 2.5]] })

  // última vuelta: espiral en sentido contrario al de la pista, platillos dobles y respuestas agudas
  x.drum('perc', 'h', k.h, 'xoxoxoxoxoxoxoxo', 0, 48, { gain: 0.45 }); x.drum('perc', 'o', k.o, '..x...x...x...x.', 0, 48, { gain: 0.4 }); x.drum('perc', 'cl', p.clap, '....X..o....X.o.', 0, 48, { gain: 0.7 }); x.drum('perc', 'g', k.g, 'g.gxg.xg.gxgg.xg', 0, 48, { gain: 0.8 }); x.drum('perc', 'tm', p.tmb, 'x..x..x..x..x.x.', 0, 48, { gain: 0.5 })
  const Lx = lead({ t: 'pulse', cut: 2000, env: 1, sub: 0, pw: 0.22 }), both = (e: Ev[], b: number, g = 1) => { x.play('lead', e, b, Lx, { gain: g }); x.play('gl', e, b, gl, { gain: g }) }
  secs.forEach((c, i) => x.play('arp', spiral(c, DIR[i] === 1 ? -1 : 1, 88, 6), at[i]!, gl, { hum: 0.001 }))
  both(harmC(line(MEL_I, 12), ci, Fm, -1), 0, 0.8); both(harmC(line(MEL_A, 12), ca, Fm, -1), 4, 0.8); both(line(`F#6:4 A6:4 E6:8 | A6:4 F#6:4 E6:8 | F#6:4 G#6:4 B6:8 | G#6:2 F6:2 G#6:2 B6:2 C#7:8`), 20); both(line(X_B), 24); both(line(X_B), 32); both(harmC(line(MEL_C), cc, [], 1), 40)
  x.mix('perc', { lufs: -20, bus: 'drums', rev: 0.08 }); x.mix('lead', { lufs: -22.5, rev: 0.2, dly: 0.2, eq: [['hp', 500], ['peak', 3200, 0.8, -3]] }); x.mix('gl', { lufs: -24, rev: 0.3, dly: 0.2 }); x.mix('arp', { lufs: -25, rev: 0.3, eq: [['hp', 700]] })
  return { song: s, x, main, stem: x.master({ target: -20, rev: { t60: 1.8 } }), prog: secs.flatMap((c, i) => c.map(q => ({ ...q, t: q.t + at[i]! * 16 }))) }
}
