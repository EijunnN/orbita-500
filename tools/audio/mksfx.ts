// Construye los sprites (sfx, voces) y los bucles de ambiente. bun tools/audio/mksfx.ts [solo nombre...]
import { bands, eq, limit, lufs, SR, sec, St, writeWav, db, TAU, rng } from './dsp'
import { crowd, finish, loudMax, SFX, nz } from './sfx'
import { VKINDS, VOICES } from './voices'
import { writeFileSync } from 'node:fs'
import { TMP } from './render'
export type Region = [start: number, dur: number]
const GAP = 0.05, HEAD = 0.25 // s; marca de sincronía en HEAD/2
function sprite(items: [string, St][]) {
  const total = items.reduce((a, [, s]) => a + s.n + sec(GAP), sec(HEAD)) + sec(0.1), out = new St(total), map: Record<string, Region[]> = {}; let at = sec(HEAD)
  const m = sec(HEAD / 2); for (let i = -24; i <= 24; i++) out.l[m + i] = out.r[m + i] = 0.8 * Math.cos(Math.PI * i / 48) ** 2 * Math.cos(TAU * i / 24)
  for (const [k, s] of items) { out.mix(s, 1, at); (map[k] ??= []).push([+((at - m) / SR).toFixed(5), +(s.n / SR).toFixed(4)]); at += s.n + sec(GAP) } return { out, map }
}
export function buildSfx(only?: string[]) { const it: [string, St][] = []; for (const [k, d] of Object.entries(SFX)) if (!only?.length || only.includes(k)) for (let v = 0; v < (d.n ?? 1); v++) it.push([k, finish(d.mk(v), d.lv)]); return it }
const VLV = [-13, -12.5, -13.5, -11, -12.5, -12, -13, -14.5]
export function buildVoices() { const it: [string, St][] = []; VOICES.forEach((c, i) => VKINDS.forEach(k => { for (let v = 0; v < 2; v++) it.push([`${i}:${k}`, finish(c[k](v), VLV[i]!, [['hp', i === 3 || i === 5 ? 60 : 130, 0.7]], -5)]) })); return it }
export function buildAmb() {
  const a = new St(sec(11), true); crowd(a, 11, 170, { seed: 77, rise: 160, bed: 0.9, minD: 0.7 }); const R = rng(9)
  for (let i = 0; i < 5; i++) { const s = new St(sec(1)); nz(s, { d: 0.35, f: [[0, 1700], [0.1, 2500], [0.35, 2100]], q: 30, g: [[0, 0.01], [0.1, 0.5], [0.35, 0.01]], seed: i }); a.mix(s, 0.35, R() * a.n) }
  // el lecho de ruido no es circular: se funde consigo mismo en la costura
  const x = new St(sec(10), true), X = sec(1); for (let i = 0; i < x.n; i++) { const w = i < X ? i / X : 1, u = Math.sin(w * Math.PI / 2), q = Math.cos(w * Math.PI / 2); x.l[i] = a.l[i]! * u + (i < X ? a.l[i + x.n]! * q : 0); x.r[i] = a.r[i]! * u + (i < X ? a.r[i + x.n]! * q : 0) }
  eq(x, ['hp', 120, 0.7], ['lp', 7500, 0.7]); x.gain(db(-22 - lufs(x))); return limit(x, -3)
}
if (import.meta.main) {
  const what = process.argv[2] ?? 'sfx'
  if (what === 'amb') { const a = buildAmb(); writeWav(`${TMP}/crowd.wav`, a) }
  else { const { out, map } = sprite(what === 'voices' ? buildVoices() : buildSfx(process.argv.slice(3))); writeWav(`${TMP}/${what}.wav`, out); writeFileSync(`${TMP}/${what}.json`, JSON.stringify(map)); console.log(what, (out.n / SR).toFixed(1) + ' s', Object.keys(map).length, 'nombres')
    if (what === 'sfx') for (const [k, r] of Object.entries(map)) { const [t, d] = r[0]!, s = new St(sec(d)), o = sec(t + HEAD / 2); s.l.set(out.l.subarray(o, o + s.n)); s.r.set(out.r.subarray(o, o + s.n)); console.log(k.padEnd(15), d.toFixed(2), loudMax(s).toFixed(1).padStart(6), bands(s.n < 9000 ? new St(9000).mix(s) : s).map(v => Math.round(v)).join(' ')) } }
}
