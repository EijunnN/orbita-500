// Cinta Infinita: aquí solo hay turbos y rampas. La cinta, los túneles y el cosmos los genera el cliente (client/render/temas/infinita.ts).
import { buildRoad, chapaRampas } from '../geo/road'
import { C, P, PANEL, GLOW } from '../geo/kit'
import { writeWorld } from '../geo/pack'
import { getTrack } from '../../shared/tracks'
const tr = getTrack(4), st = { slab: PANEL(C.ink), under: PANEL(C.ink), wall: PANEL(C.ink), wallTop: PANEL(C.ink), stripe: P(C.cream, .4), wallH: 1, thick: 1, rib: PANEL(C.ink) }, r = buildRoad(tr, st as any), m = chapaRampas(tr, '#2A2350', '#7DE8FF').mesh()
m.col.forEach((_, i) => { if (i % 4 === 3) m.col[i] = 235 })
await writeWorld('public/gen/infinita.o5', [r.pads, { name: 'rampas', mat: 'world', mesh: m }], {}); void GLOW
