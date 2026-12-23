import { Track, type TrackDef } from './track'
import { saturno } from './pistas/saturno'
import { glacial } from './pistas/glacial'
import { fragua } from './pistas/fragua'
import { kuiper } from './pistas/kuiper'
import { infinita } from './pistas/infinita'
export const TRACK_DEFS: TrackDef[] = [saturno, glacial, fragua, kuiper, infinita]
const cache: (Track | null)[] = TRACK_DEFS.map(() => null)
export function getTrack(i: number): Track { return cache[i] ??= new Track(TRACK_DEFS[i]) }
