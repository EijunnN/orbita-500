import { Track, type TrackDef } from './track'
import { Atajo } from './atajo'
import { saturno } from './pistas/saturno'
import { glacial } from './pistas/glacial'
import { fragua } from './pistas/fragua'
import { kuiper } from './pistas/kuiper'
import { infinita } from './pistas/infinita'
export const TRACK_DEFS: TrackDef[] = [saturno, glacial, fragua, kuiper, infinita]
const cache: (Track | null)[] = TRACK_DEFS.map(() => null)
export function getTrack(i: number): Track { if (!cache[i]) { const t = cache[i] = new Track(TRACK_DEFS[i]); t.atajos = (t.def.atajos ?? []).map((a, q) => new Atajo(t, a, q)); for (const a of t.atajos) t.boosts.push(a.lanza) } return cache[i]! }
