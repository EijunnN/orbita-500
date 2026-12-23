import { getTrack } from '../shared/tracks'
let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1500" style="background:#fff" font-family="sans-serif" font-size="11">'
for (let q = 0; q < 4; q++) {
  const t = getTrack(q); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9
  for (let i = 0; i < t.n; i++) { const x = t.P[i * 3], y = t.P[i * 3 + 1], z = t.P[i * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const S = Math.min(820 / (x1 - x0), 560 / (z1 - z0)), ox = 30 + (q % 2) * 900, oz = 40 + (q >> 1) * 740
  console.log(t.def.id, 'len', t.length.toFixed(0), 'err', t.closeErr.toFixed(2), 'ext', (x1 - x0).toFixed(0), (z1 - z0).toFixed(0), 'y', y0.toFixed(1), y1.toFixed(1))
  svg += `<text x="${ox}" y="${oz - 15}" font-size="16">${t.def.id} ${t.length | 0}m</text>`
  for (let i = 0; i < t.n; i += 2) {
    const a = i * 3, x = t.P[a], z = t.P[a + 2], h = (t.P[a + 1] - y0) / (y1 - y0 + 0.01), w = t.W[i] / 2
    const X = (la: number) => ox + (x + t.R[a] * la - x0) * S, Z = (la: number) => oz + (z + t.R[a + 2] * la - z0) * S
    svg += `<line x1="${X(-w)}" y1="${Z(-w)}" x2="${X(w)}" y2="${Z(w)}" stroke="${t.solid[i] ? `hsl(${240 - h * 240},70%,50%)` : '#ddd'}" stroke-width="2"/>`
  }
  t.segStart.forEach((s, i) => { const f = t.point(s, 0, 0); svg += `<circle cx="${ox + (f.x - x0) * S}" cy="${oz + (f.z - z0) * S}" r="3"/><text x="${ox + (f.x - x0) * S + 5}" y="${oz + (f.z - z0) * S}">${i} ${t.def.segs[i].zone}</text>` })
  // perfil
  for (let i = 0; i < t.n; i += 2) svg += `<rect x="${ox + i / t.n * 800}" y="${oz + 690 - (t.P[i * 3 + 1] - y0) * 3}" width="1" height="2" fill="${t.solid[i] ? '#000' : 'red'}"/>`
}
await Bun.write('.cap/plot.svg', svg + '</svg>')
