// Cuando un trazado cambia, el decorado puesto a mano (metros de pista o coordenadas) se lleva al sitio equivalente del nuevo.
// Los trazados con los que se colocó están en tools/bake/viejo/.
import { Track, type TrackDef } from '../../shared/track'
/** `par[i]`: tramo nuevo que corresponde al tramo viejo i */
export function traslado(viejo: TrackDef, tr: Track, par: number[], k = 1.45) {
  const a = new Track(viejo), nx = (t: Track, i: number) => t.segStart[i + 1] ?? t.length
  /** metros de pista: mismo tramo, misma proporción */
  const s = (v: number) => { v = a.wrap(v); let i = a.segStart.length - 1; while (i > 0 && a.segStart[i] > v) i--; const u = (v - a.segStart[i]) / (nx(a, i) - a.segStart[i]), j = par[i]; return tr.segStart[j] + u * (nx(tr, j) - tr.segStart[j]) }
  const M: number[][] = [], f = Track.frame(); for (let v = 0; v < a.length; v += 12) { a.at(v, f); const l = Math.hypot(f.fx, f.fz), r = [f.px, f.pz, f.fx / l, f.fz / l]; tr.at(s(v), f); const m = Math.hypot(f.fx, f.fz); M.push([...r, f.px, f.pz, f.fx / m, f.fz / m]) }
  /** punto del mapa: media de lo que diría cada trozo de pista, pesando más los cercanos */
  const xz = (x: number, z: number): [number, number] => { let X = 0, Z = 0, W = 0; for (const m of M) { const dx = x - m[0], dz = z - m[1], w = 1 / (dx * dx + dz * dz + 60) ** 1.6, u = (dx * m[2] + dz * m[3]) * k, v = (dx * m[3] - dz * m[2]) * k; X += w * (m[4] + m[6] * u + m[7] * v); Z += w * (m[5] + m[7] * u - m[6] * v); W += w } return [X / W, Z / W] }
  return { s, xz, k }
}
