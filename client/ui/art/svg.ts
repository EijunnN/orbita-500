// Utilidades mínimas para dibujar SVG a mano desde TS.
export const INK = '#1B1A2E', CREAM = '#F7E8CC', RED = '#F0432A', MANGO = '#FFB01F', TEAL = '#12A7A0', COBALT = '#2B4BD8', PINK = '#FF7DA8'

const n = (v: number) => +v.toFixed(2)

/** Rectángulo de esquinas redondas como subtrayecto (para contraformas con evenodd). */
export function rr(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
}

type Pt = [number, number, number?] // x, y, radio de la esquina en el eje

/**
 * Paralela exacta de una polilínea con esquinas en arco: es lo que permite que las franjas
 * de carrera corran juntas por las curvas de los números como en una pintura de los 70.
 */
export function offsetPath(pts: Pt[], d: number, closed = false): string {
  const L = pts.length
  const dir = (a: Pt, b: Pt): [number, number] => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [x / l, y / l] }
  const out: { x: number; y: number; r: number; a: [number, number]; b: [number, number]; s: number }[] = []
  for (let i = 0; i < L; i++) {
    const p = pts[i], prev = pts[(i - 1 + L) % L], next = pts[(i + 1) % L]
    const hasPrev = closed || i > 0, hasNext = closed || i < L - 1
    const a = hasPrev ? dir(prev, p) : dir(p, next), b = hasNext ? dir(p, next) : a
    // normal izquierda (y hacia abajo)
    const cross = a[0] * b[1] - a[1] * b[0], dot = a[0] * b[0] + a[1] * b[1]
    const na: [number, number] = [a[1], -a[0]], nb: [number, number] = [b[1], -b[0]]
    const k = d / (1 + dot)
    const turn = Math.sign(cross)
    out.push({ x: p[0] + (na[0] + nb[0]) * k, y: p[1] + (na[1] + nb[1]) * k, r: Math.max(0, (p[2] ?? 0) + d * turn), a, b, s: turn })
  }
  let s = ''
  for (let i = 0; i < L; i++) {
    const o = out[i]
    if (!o.r || (!closed && (i === 0 || i === L - 1))) { s += `${s ? 'L' : 'M'}${n(o.x)} ${n(o.y)}`; continue }
    const dot = o.a[0] * o.b[0] + o.a[1] * o.b[1]
    const t = o.r * Math.tan(Math.acos(Math.max(-1, Math.min(1, dot))) / 2)
    s += `${s ? 'L' : 'M'}${n(o.x - o.a[0] * t)} ${n(o.y - o.a[1] * t)}A${n(o.r)} ${n(o.r)} 0 0 ${o.s > 0 ? 1 : 0} ${n(o.x + o.b[0] * t)} ${n(o.y + o.b[1] * t)}`
  }
  return s + (closed ? 'Z' : '')
}

export function svg(vb: string, body: string, cls = ''): string {
  return `<svg class="${cls}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`
}
