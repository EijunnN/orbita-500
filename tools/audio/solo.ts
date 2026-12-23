// Tira con cada timbre a solas (y la batería) para inspeccionar aliasing, envolventes y ruido → .cache/solo.wav
import { SR, St, writeWav, sec, db, lufs } from './dsp'
import { ampHi, ampSurf } from './inst'
import * as P from './patches'
import { spring } from './dsp'
import { TMP } from './render'
const L: [string, P.Patch, number, ((s: St) => void)?][] = [['twang', P.twang({ pickEvery: 5000 }), 64, s => { ampSurf(s, 2); s.mix(spring(s), 0.4) }], ['leadGtr', P.leadGtr(), 69, s => { ampHi(s.l, false, 20, 160); s.r.set(s.l) }], ['heavy', P.heavy(), 38, s => { ampHi(s.l, false, 30); s.r.set(s.l) }], ['ebass', P.ebass({ slap: true }), 40], ['brass', P.brass(), 74], ['theremin', P.theremin(), 72], ['lead', P.lead(), 74], ['synBass', P.synBass(), 35], ['reese', P.reese(), 35], ['bell', P.bell(), 78], ['choir', P.choir(), 62], ['gang', P.gang(), 64], ['organ', P.organP(), 62], ['rhodes', P.rhodes(), 62], ['pad', P.pad(), 62]]
const out = new St(sec(L.length + 6)); L.forEach(([n, p, k, fx], i) => { const s = new St(sec(1)), a = p({ t: 0, d: 8, n: [k], v: 0.85, m: n === 'twang' ? '' : '', from: 0 }, sec(0.6), 3); a instanceof St ? s.mix(a) : s.add(a, 0); fx?.(s); s.gain(db(-18 - lufs(s))); out.mix(s, 1, sec(i)); console.log(i, n) })
const K = [P.KIT.funk(), P.KIT.rock(), P.KIT.brk()]; K.forEach((k, i) => { [k.k, k.s, k.h, k.o, k.g, k.t1, k.t2, k.t3, k.c].forEach((x, j) => out.add(x[0]!, sec(L.length + i * 2 + j * 0.2), 0.6)) }); writeWav(`${TMP}/solo.wav`, out)
void SR
