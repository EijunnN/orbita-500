// Destrucción: el espacio entero está partido en celdas irregulares (Voronoi sobre una rejilla girada). Un golpe agrieta o rompe las celdas de una esfera;
// pasado un tiempo vuelven a su sitio. La misma función de celda corre en el sombreador (client/render/ruina.ts): el agujero que se ve es el agujero por el que se cae.
// Es determinista: la sala emite los golpes en orden y cada cliente los aplica igual.
export const CEL = 1.35, JIT = .36
/** giro de la rejilla, para que los cortes no sigan los ejes del mundo (filas ortonormales) */
export const RM = (() => { const a = .71, b = 1.13, c = .39, [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]; return [ca * cb, ca * sb * sc - sa * cc, ca * sb * cc + sa * sc, sa * cb, sa * sb * sc + ca * cc, sa * sb * cc - ca * sc, -sb, cb * sc, cb * cc].map(v => +v.toFixed(8)) })()
const T = [RM[0] / CEL, RM[1] / CEL, RM[2] / CEL, RM[3] / CEL, RM[4] / CEL, RM[5] / CEL, RM[6] / CEL, RM[7] / CEL, RM[8] / CEL]
export const hashC = (i: number, j: number, k: number) => { let h = Math.imul(i, 0x8da6b343) ^ Math.imul(j, 0xd8163841) ^ Math.imul(k, 0xcb1ab31f); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); return (h ^ h >>> 12) >>> 0 }
export const llave = (i: number, j: number, k: number) => ((i + 512) & 1023) | ((j + 512) & 1023) << 10 | ((k + 512) & 1023) << 20
export const TAM = 64                                                        // la tabla de la GPU es TAM×TAM; cada celda prueba 8 huecos seguidos
export const ranura = (k: number) => { let h = Math.imul(k, 0x9e3779b1); return (h ^ h >>> 16) >>> 0 }

export interface Golpe {
  x: number; y: number; z: number; r: number
  /** daño en el centro (rompe con 1) y tope: por debajo de 1 solo agrieta */
  p: number; m: number
  /** segundo de carrera en que ocurre y cuánto tarda en volver */
  t: number; d: number
  /** 0 estallido · 1 implosión (singularidad) · 2 derrumbe suave · 3 reventón de un muro hacia fuera */
  k: number
}
export interface Celda { k: number; i: number; j: number; l: number; d: number; td: number; tb: number; tr: number; ev: number }
/** daño que queda: a los 5 s empieza a curarse */
export const queda = (c: Celda, t: number) => Math.max(0, c.d - Math.max(0, t - c.td - 5) * .11)
const r2 = (v: number) => Math.round(v * 100) / 100
export const golpe = (x: number, y: number, z: number, r: number, p: number, t: number, o: { m?: number; d?: number; k?: number } = {}): Golpe => ({ x: r2(x), y: r2(y), z: r2(z), r: r2(r), p: r2(p), m: o.m ?? 9, t: Math.round(t * 1000) / 1000, d: o.d ?? 14, k: o.k ?? 0 })

export class Ruina {
  /** reloj de carrera: lo pone el dueño en cada paso */
  t = 0
  celdas = new Map<number, Celda>()
  /** zonas con algo roto, para descartar rápido */
  zonas: { x: number; y: number; z: number; r: number; fin: number }[] = []
  private n = 0
  /** última celda calculada por `celda` */
  ci = 0; cj = 0; ck = 0
  reset() { this.celdas.clear(); this.zonas.length = 0; this.t = 0; this.n = 0 }
  celda(x: number, y: number, z: number): number {
    const a = T[0] * x + T[1] * y + T[2] * z - .5, b = T[3] * x + T[4] * y + T[5] * z - .5, c = T[6] * x + T[7] * y + T[8] * z - .5, i0 = Math.floor(a), j0 = Math.floor(b), k0 = Math.floor(c), u = a - i0, v = b - j0, w = c - k0
    let bd = 9; for (let q = 0; q < 8; q++) { const di = q & 1, dj = q >> 1 & 1, dk = q >> 2, h = hashC(i0 + di, j0 + dj, k0 + dk), X = di + ((h & 1023) / 1023 - .5) * 2 * JIT - u, Y = dj + ((h >>> 10 & 1023) / 1023 - .5) * 2 * JIT - v, Z = dk + ((h >>> 20 & 1023) / 1023 - .5) * 2 * JIT - w, d = X * X + Y * Y + Z * Z; if (d < bd) { bd = d; this.ci = i0 + di; this.cj = j0 + dj; this.ck = k0 + dk } }
    return llave(this.ci, this.cj, this.ck)
  }
  /** centro de una celda en el mundo */
  static centro(i: number, j: number, k: number, o: number[]) {
    const h = hashC(i, j, k), a = (i + .5 + ((h & 1023) / 1023 - .5) * 2 * JIT) * CEL, b = (j + .5 + ((h >>> 10 & 1023) / 1023 - .5) * 2 * JIT) * CEL, c = (k + .5 + ((h >>> 20 & 1023) / 1023 - .5) * 2 * JIT) * CEL
    o[0] = RM[0] * a + RM[3] * b + RM[6] * c; o[1] = RM[1] * a + RM[4] * b + RM[7] * c; o[2] = RM[2] * a + RM[5] * b + RM[8] * c; return o
  }
  /** aplica un golpe; devuelve las celdas que se rompen con él */
  golpear(g: Golpe): Celda[] {
    const rot: Celda[] = [], o = [0, 0, 0], id = ++this.n; this.limpiar(g.t)
    const a = Math.floor(T[0] * g.x + T[1] * g.y + T[2] * g.z), b = Math.floor(T[3] * g.x + T[4] * g.y + T[5] * g.z), c = Math.floor(T[6] * g.x + T[7] * g.y + T[8] * g.z), R = Math.ceil(g.r / CEL) + 1; let toca = false
    for (let i = a - R; i <= a + R; i++) for (let j = b - R; j <= b + R; j++) for (let k = c - R; k <= c + R; k++) {
      Ruina.centro(i, j, k, o); const e = Math.sqrt((o[0] - g.x) ** 2 + (o[1] - g.y) ** 2 + (o[2] - g.z) ** 2) / g.r, h = hashC(i, j, k), az = (h >>> 5 & 255) / 255; if (e > .84 + .16 * az) continue
      const key = llave(i, j, k); let q = this.celdas.get(key); if (q && q.tr > g.t) continue                          // ya está rota
      const d = Math.min(g.m, (q ? queda(q, g.t) : 0) + g.p * (1 - .5 * e * e)); if (!q) this.celdas.set(key, q = { k: key, i, j, l: k, d: 0, td: 0, tb: -1e6, tr: -1e6, ev: 0 })
      q.d = d; q.td = g.t; toca = true; if (d >= 1) { q.d = 0; q.tb = g.t; q.tr = g.t + g.d + az * 1.6; q.ev = id; rot.push(q) }
    }
    if (rot.length) this.zonas.push({ x: g.x, y: g.y, z: g.z, r: g.r + 1.6, fin: g.t + g.d + 1.7 }); void toca
    return rot
  }
  private limpiar(t: number) { for (const [k, c] of this.celdas) if (c.tr + 1.5 < t && queda(c, t) <= 0) this.celdas.delete(k); this.zonas = this.zonas.filter(z => z.fin > t) }
  cerca(x: number, y: number, z: number, m = 0): boolean { for (const q of this.zonas) { const r = q.r + m; if (this.t < q.fin && (x - q.x) ** 2 + (y - q.y) ** 2 + (z - q.z) ** 2 < r * r) return true } return false }
  /** ¿falta el trozo de mundo que hay en este punto? */
  hueco(x: number, y: number, z: number): boolean { if (!this.zonas.length || !this.cerca(x, y, z)) return false; const c = this.celdas.get(this.celda(x, y, z)); return !!c && this.t >= c.tb && this.t < c.tr }
}
