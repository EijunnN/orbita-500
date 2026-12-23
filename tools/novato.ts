// Jugador novato con teclado: teclas todo/nada, 0,2 s de reacción, sin derrapes ni trazada. bun tools/novato.ts
import { getTrack } from '../shared/tracks'
import { makeKart, placeKart, stepKart, EV, DT } from '../shared/kart'
import { Track } from '../shared/track'
for (const drift of [false, true]) for (const q of [0, 1, 2, 3]) {
  const tr = getTrack(q), k = makeKart(0, { char: 0, kart: 0, paint: 0 }); placeKart(k, tr, 0, 0); k.locked = false
  const inp = { steer: 0, gas: 1, brake: 0, drift: false, item: false, itemBack: false, lookBack: false, flipX: 0, flipY: 0 }, f = Track.frame(), lag: number[] = [], dl: boolean[] = []
  let falls: number[] = [], walls: number[] = [], laps: number[] = [], t = 0, lap = 0, key = 0, wt = 0, dr = false
  const on = (e: number) => { if (e === EV.FALL) falls.push(k.s | 0); if (e === EV.WALL) walls.push(k.s | 0) }
  while (t < 240 && lap < 3) {
    // mira al centro de la pista unos metros por delante
    const la = 10 + k.speed * .42; tr.at(tr.wrap(k.s + la), f); const dx = f.px - k.x, dy = f.py - k.y, dz = f.pz - k.z, rx = k.uy * k.dz - k.uz * k.dy, ry = k.uz * k.dx - k.ux * k.dz, rz = k.ux * k.dy - k.uy * k.dx
    const side = -(dx * rx + dy * ry + dz * rz) / la // + = derecha
    if (key === 0 && Math.abs(side) > .13) key = Math.sign(side); else if (key && side * key < .03) key = 0
    dr = drift && (dr ? Math.abs(side) > .02 : Math.abs(side) > .3); lag.push(key); dl.push(dr); inp.steer = lag.length > 12 ? lag.shift()! : 0; inp.drift = dl.length > 12 ? dl.shift()! : false
    stepKart(k, inp, tr, on); t += DT; if (k.scrape > 0) wt += DT; if (k.prog > (lap + 1) * tr.length) { lap++; laps.push(t) }
  }
  console.log(drift ? 'derrapa' : 'básico ', tr.def.id, 'vueltas', laps.map((v, i) => (v - (laps[i - 1] ?? 0)).toFixed(1)).join(' ') || '—', 'caídas', falls.join(','), 'muros', walls.length, '[' + [...new Set(walls.map(s => Math.round(s / 40) * 40))].join(' ') + ']')
}
