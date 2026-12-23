// bun tools/audio/render.ts [menu saturno ... sfx voices amb]   → public/audio + client/audio/manifest.ts
import { mkdirSync } from 'node:fs'
import { bands, writeWav } from './dsp'
import { check } from './harmony'
import type { St } from './dsp'
import type { Chord, Song } from './song'
export const TMP = process.env.AUDIO_TMP ?? 'tools/audio/.cache'
const SONGS: Record<string, () => Promise<{ song: Song; main: St; stem?: St; x?: Song; prog?: Chord[] }>> = {
  menu: async () => (await import('./songs/menu')).menu(),
  saturno: async () => (await import('./songs/saturno')).saturno(),
  glacial: async () => (await import('./songs/glacial')).glacial(),
  fragua: async () => (await import('./songs/fragua')).fragua(),
  kuiper: async () => (await import('./songs/kuiper')).kuiper(),
  infinita: async () => (await import('./songs/infinita')).infinita(),
  results: async () => (await import('./songs/results')).results(),
}
if (import.meta.main) {
  mkdirSync(TMP, { recursive: true })
  for (const n of process.argv.slice(2)) {
    const t = performance.now(), r = await SONGS[n]!()
    writeWav(`${TMP}/${n}.wav`, r.main); if (r.stem) writeWav(`${TMP}/${n}_x.wav`, r.stem)
    console.log(n, ((performance.now() - t) / 1000).toFixed(1) + 's', (r.song.n / 48000).toFixed(2) + 's de música'); console.log(r.song.report.join('\n')); if (r.prog) console.log(check(r.song, r.prog).join('\n')); if (r.stem && r.prog) { const x = (r as { x?: Song }).x; if (x) console.log('CAPA\n' + check(x, r.prog).join('\n')) }
    console.log('bandas', bands(r.main).join(' '))
  }
}
