// vuelta de prueba con bots: tiempos, caídas, saltos
import { getTrack } from '../shared/tracks'
import { makeKart, placeKart, stepKart, EV, DT } from '../shared/kart'
import { drive, newBrain } from '../shared/bot'
const which = process.argv[2] ? [+process.argv[2]] : [0, 1, 2, 3, 4], dbg = !!process.argv[3]
for (const q of which) for (const skill of [0.5, 0.95]) {
  const tr = getTrack(q), k = makeKart(0, { char: 0, kart: 0, paint: 0 }); placeKart(k, tr, 0, 0); k.locked = false
  const b = newBrain(skill, 3), inp = { steer: 0, gas: 0, brake: 0, drift: false, item: false, itemBack: false, lookBack: false, flipX: 0, flipY: 0 }
  let falls = 0, walls = 0, tricks = 0, boosts: Record<string, number> = {}, laps: number[] = [], t = 0, lap = 0, jumps: string[] = [], js = 0, vmax = 0
  const on = (e: number, _: any, a: number) => { if (e === EV.FALL) { falls++; if (dbg) console.log('FALL s', k.s | 0, 'lat', k.lat.toFixed(1)) } if (e === EV.WALL) { walls++; if (dbg) console.log('wall s', k.s | 0, a.toFixed(1)) } if (e === EV.TRICK) tricks++; if (e === EV.BOOST) boosts[a] = (boosts[a] ?? 0) + 1; if (e === EV.JUMP) js = k.s; if (e === EV.LAND && k.air > 0.45) jumps.push(`${js | 0}->${k.s | 0} ${k.air.toFixed(2)}s v${k.speed | 0} imp${a.toFixed(2)}`) }
  while (t < 200 && lap < 3) { drive(k, b, tr, inp, [], t, DT); stepKart(k, inp, tr, on); t += DT; vmax = Math.max(vmax, k.speed); if (k.prog > (lap + 1) * tr.length) { lap++; laps.push(t) } if (!isFinite(k.x)) { console.log('NaN', t, k); break } }
  console.log(tr.def.id, 'skill', skill, 'laps', laps.map((v, i) => (v - (laps[i - 1] ?? 0)).toFixed(1)).join(' '), 'falls', falls, 'walls', walls, 'tricks', tricks, 'vmax', vmax.toFixed(1), 'boosts', JSON.stringify(boosts)); if (dbg || which.length === 1) console.log('  ', jumps.join(' | '))
}
