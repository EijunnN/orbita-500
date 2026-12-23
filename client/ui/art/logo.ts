import { CREAM, INK, MANGO, RED, TEAL, offsetPath, rr, svg } from './svg.ts'

// Letras propias: caja ultra-ancha, contraformas de ranura, A de arco. Alto de caja 100.
const O = rr(0, 0, 152, 100, 40) + rr(44, 34, 64, 32, 15)
const R = 'M0 0H112Q152 0 152 33Q152 58 130 66L155 100H103L84 70H44V100H0Z' + rr(44, 28, 62, 17, 8)
const B = 'M0 0H110Q147 0 147 27Q147 43 133 48.500Q153 54 153 74Q153 100 114 100H0Z' + rr(44, 23, 56, 14, 7) + rr(44, 62, 60, 15, 7)
const I = 'M0 0H45V100H0Z'
const T = 'M0 0H142V33H93.500V100H48.500V33H0Z'
const A = 'M0 100V40Q0 0 40 0H112Q152 0 152 40V100H107V78H45V100Z' + rr(45, 31, 62, 18, 9)
const WORD: [string, number][] = [[O, 152], [R, 155], [B, 153], [I, 45], [T, 142], [A, 152]]

const GAP = 11
function word(): { d: string; w: number } {
  let x = 0, d = ''
  for (const [p, w] of WORD) { d += `<path transform="translate(${x} 0)" d="${p}"/>`; x += w + GAP }
  return { d, w: x - GAP }
}

const BAND = 25, SEP = 5
function digits(tail: number) {
  // Ejes: la banda central; las otras dos corren paralelas.
  const h = 280, half = (BAND * 3 + SEP * 2) / 2, t = half, b = h - half
  const w5 = 285, w0 = 285, g = 13, m = 140, r5 = (b - m) / 2 - 0.01
  // El 5 se recorre desde el remate superior derecho; la cola inferior sale disparada hacia la izquierda.
  const five = (ext: number): [number, number, number?][] => [[w5 - 6 + ext, t], [half, t, 14], [half, m, 14], [w5 - half, m, r5], [w5 - half, b, r5], [-tail - ext, b]]
  const zero = (x: number): [number, number, number?][] => [[x + half, t, 56], [x + w0 - half, t, 56], [x + w0 - half, b, 56], [x + half, b, 56]]
  const z1 = zero(w5 + g), z2 = zero(w5 + w0 + g * 2)
  const cols = [RED, MANGO, TEAL], step = BAND + SEP
  let base = '', bands = ''
  // El 5 gira al revés que los ceros: se invierte el orden para que el bermellón quede siempre por fuera.
  base += `<path d="${offsetPath(five(13), 0)}"/>`
  for (const z of [z1, z2]) base += `<path d="${offsetPath(z, 0, true)}"/>`
  cols.forEach((c, i) => {
    const d = (1 - i) * step
    bands += `<path stroke="${c}" d="${offsetPath(five(0), -d)}"/>`
    for (const z of [z1, z2]) bands += `<path stroke="${c}" d="${offsetPath(z, d, true)}"/>`
  })
  return { base, bands, full: half * 2, w: w5 + w0 * 2 + g * 2 }
}

/** Logotipo completo. `tail`: largo de las franjas que salen por la izquierda. */
export function logo(tail = 420, cls = 'logo'): string {
  const w = word(), dg = digits(tail)
  const k = dg.w / w.w
  const dy = 100 * k + 22
  const body = `<g transform="translate(120 74) skewX(-11.310)" fill-rule="evenodd">
    <g class="logo-500" transform="translate(-30 ${dy})" fill="none" stroke-linejoin="round">
      <g stroke="${INK}" stroke-width="${dg.full + 26}">${dg.base}</g>
      <g stroke-width="${BAND}">${dg.bands}</g>
    </g>
    <g class="logo-word" transform="scale(${k.toFixed(4)})">
      <g stroke="${INK}" stroke-width="27" stroke-linejoin="round" fill="${INK}">${w.d}<path d="M62 -26L92 -62H146L104 -26Z"/></g>
      <g fill="${CREAM}">${w.d}</g>
      <path fill="${RED}" d="M64 -24L94 -58H142L104 -24Z"/>
    </g></g>`
  return svg(`${-tail * 0.9} -14 ${tail * 0.9 + 1010} ${dy + 280 + 110}`, body, cls)
}

/** Versión de una línea para cabeceras: solo el 500 a franjas. */
export function mark(cls = 'mark'): string {
  const dg = digits(40)
  return svg('-30 -14 960 312', `<g transform="translate(50 0) skewX(-11.310)" fill="none" stroke-linejoin="round"><g stroke="${INK}" stroke-width="${dg.full + 24}">${dg.base}</g><g stroke-width="${BAND}">${dg.bands}</g></g>`, cls)
}
