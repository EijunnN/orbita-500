import { COBALT, CREAM, INK, MANGO, PINK, RED, TEAL, svg } from './svg.ts'

// Tinta plana + contorno grueso + una sola sombra dura: se leen a 40 px y aguantan a 160.
const W = 8
const bottle = (x: number, y: number, rot: number, s = 1, c = RED, dark = '#B4261A') => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round">
  <path fill="${MANGO}" d="M-19 46C-30 66 -16 72 -17 90C-6 84 -4 80 0 98C5 80 8 84 18 89C16 72 30 66 19 46Z"/>
  <path fill="${CREAM}" stroke="none" d="M-8 48C-12 62 -4 64 0 80C5 64 12 62 8 48Z"/>
  <path fill="${INK}" d="M-9 -62H9V-46H-9Z"/>
  <path fill="${CREAM}" d="M-20 -72H20V-60H-20Z"/>
  <path fill="${c}" d="M-26 -22Q-26 -48 0 -48Q26 -48 26 -22V40Q26 50 16 50H-16Q-26 50 -26 40Z"/>
  <path fill="${dark}" stroke="none" d="M8 -43Q22 -38 22 -22V40Q22 46 16 46H8Z"/>
  <path fill="${CREAM}" stroke="none" d="M-22 -10H22V20H-22Z"/>
  <path fill="${INK}" stroke="none" d="M6 -10L-13 8H-2L-6 20L13 2H2Z"/>
</g>`

const nitro = bottle(84, 70, 28, 0.98)
const nitro3 = bottle(38, 80, -24, 0.72, TEAL, '#0B6F72') + bottle(122, 80, 24, 0.72, MANGO, '#D47E08') + bottle(80, 72, 0, 0.84)

const slots = (n: number, r0: number, r1: number, w: number) => { let s = ''; for (let i = 0; i < n; i++) s += `<path transform="rotate(${(360 / n) * i})" d="M${-w * 0.62} ${-r0}L${-w} ${-r1}Q0 ${-r1 - 8} ${w} ${-r1}L${w * 0.62} ${-r0}Q0 ${-r0 - 4} ${-w * 0.62} ${-r0}Z"/>`; return s }
const tapacubos = `<g stroke="${INK}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <path stroke="${INK}" stroke-width="20" d="M10 52H44M4 82H40M14 112H46"/><path stroke="${MANGO}" stroke-width="9" d="M10 52H44M4 82H40M14 112H46"/>
  <g transform="translate(92 80)"><circle r="60" fill="${CREAM}"/><path stroke="none" fill="#BFA98F" d="M42 -42A60 60 0 0 1 -42 42A64 64 0 0 0 42 -42Z" /><circle r="47" fill="#DCC7A6" stroke-width="5"/>
  <g fill="${INK}" stroke="none">${slots(5, 21, 38, 9.5)}</g>
  <circle r="17" fill="${RED}" stroke-width="6"/><circle r="5" fill="${CREAM}" stroke="none"/>
  <path stroke="#FFF9EC" stroke-width="6" d="M-50 -22A54 54 0 0 1 -22 -50"/></g></g>`

const cometa = `<g stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path stroke="${INK}" stroke-width="29" d="M12 104Q52 92 84 52M12 128Q66 116 100 66M36 144Q82 132 116 80"/>
  <path stroke="${RED}" stroke-width="14" d="M12 104Q52 92 84 52"/><path stroke="${MANGO}" stroke-width="14" d="M12 126Q66 114 100 66"/><path stroke="${TEAL}" stroke-width="14" d="M36 146Q82 134 116 80"/>
  <circle cx="106" cy="54" r="44" fill="${RED}" stroke="${INK}" stroke-width="${W}"/>
  <path fill="#B4261A" stroke="none" d="M142 34A40 40 0 1 1 76 80A46 46 0 0 0 142 34Z"/>
  <path fill="${CREAM}" stroke="${INK}" stroke-width="5" d="M80 38L108 54A15 15 0 0 1 82 62ZM138 22L117 46A15 15 0 0 0 141 52Z"/>
  <circle cx="95" cy="55" r="5.500" fill="${INK}"/><circle cx="131" cy="44" r="5.500" fill="${INK}"/>
  <path stroke="${INK}" stroke-width="6" d="M98 80Q116 84 128 70"/></g>`

const plasma = `<g stroke="${INK}" stroke-width="${W}" stroke-linejoin="round" stroke-linecap="round">
  <path fill="${PINK}" d="M30 78C38 62 60 68 78 62C98 56 128 60 132 78C140 82 156 86 154 100C152 112 138 110 136 118C138 132 132 142 122 140C112 138 116 124 104 124C94 124 96 150 82 152C68 152 72 128 62 124C50 120 46 134 34 130C24 126 30 114 22 110C10 108 4 102 8 92C12 82 22 84 30 78Z"/>
  <path fill="#D93E78" stroke="none" d="M12 98C24 100 32 112 46 108C62 104 72 112 82 114C96 116 108 108 122 110C136 110 142 96 150 98C148 106 134 104 132 116C134 130 130 137 123 136C117 134 120 120 104 120C90 120 92 146 82 148C74 148 76 126 64 120C48 114 44 130 35 126C29 122 36 110 24 106C16 104 12 102 12 98Z"/>
  <circle cx="58" cy="60" r="25" fill="${PINK}"/><circle cx="104" cy="44" r="18" fill="${PINK}"/><circle cx="76" cy="16" r="11" fill="${PINK}"/>
  <path fill="none" stroke="#FFF" stroke-width="7" d="M44 58A15 15 0 0 1 56 46M94 42A11 11 0 0 1 102 34"/>
  <path fill="${MANGO}" stroke-width="6" d="M132 14L116 38H128L120 58L146 30H132L142 14Z"/></g>`

const burbuja = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="80" cy="80" r="62" fill="${TEAL}" fill-opacity=".42" stroke="${INK}" stroke-width="22"/>
  <circle cx="80" cy="80" r="62" stroke="#7BE3D6" stroke-width="9"/>
  <path fill="${CREAM}" stroke="${INK}" stroke-width="${W}" d="M80 42Q96 52 110 52Q112 96 80 118Q48 96 50 52Q64 52 80 42Z"/>
  <path fill="${TEAL}" d="M80 53Q92 60 101 61Q101 90 80 106Z"/>
  <path stroke="#fff" stroke-width="9" d="M34 62A50 50 0 0 1 54 38"/><path stroke="#fff" stroke-width="8" d="M124 106A52 52 0 0 1 112 119"/></g>`

const ARM = 'M72 52C48 50 32 66 28 92C12 52 38 8 88 10C122 12 146 36 148 64C128 40 98 38 88 54Z'
const singularidad = `<g stroke-linejoin="round">
  <g fill="${INK}" stroke="${INK}" stroke-width="17">${[0, 120, 240].map(a => `<path transform="rotate(${a} 80 80)" d="${ARM}"/>`).join('')}</g>
  ${[[0, '#8A4FE0'], [120, PINK], [240, MANGO]].map(([a, c]) => `<path fill="${c}" transform="rotate(${a} 80 80)" d="${ARM}"/>`).join('')}
  <circle cx="80" cy="80" r="43" fill="${INK}"/><circle cx="80" cy="80" r="27" fill="none" stroke="#8A4FE0" stroke-width="7"/><circle cx="80" cy="80" r="10" fill="${CREAM}"/>
  <circle cx="22" cy="28" r="6" fill="${CREAM}" stroke="${INK}" stroke-width="5"/><circle cx="142" cy="138" r="7" fill="${CREAM}" stroke="${INK}" stroke-width="5"/></g>`

const pulso = `<g fill="none" stroke-linejoin="round" stroke-linecap="round">
  <g stroke="${INK}" stroke-width="22"><path d="M40 28A66 66 0 0 0 40 132M120 28A66 66 0 0 1 120 132"/><path d="M54 52A38 38 0 0 0 54 108M106 52A38 38 0 0 1 106 108"/></g>
  <g stroke-width="9"><path stroke="${COBALT}" d="M40 28A66 66 0 0 0 40 132M120 28A66 66 0 0 1 120 132"/><path stroke="${TEAL}" d="M54 52A38 38 0 0 0 54 108M106 52A38 38 0 0 1 106 108"/></g>
  <path fill="${MANGO}" stroke="${INK}" stroke-width="${W}" d="M96 8L46 88H76L60 152L116 66H86Z"/><path fill="${CREAM}" d="M86 34L62 78H78Z"/></g>`

const modo = `<g stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path stroke="${INK}" stroke-width="30" d="M18 52H70M8 80H70M22 108H70"/>
  <path stroke="${RED}" stroke-width="15" d="M18 52H80"/><path stroke="${MANGO}" stroke-width="15" d="M8 80H80"/><path stroke="${TEAL}" stroke-width="15" d="M22 108H80"/>
  <path fill="${CREAM}" stroke="${INK}" stroke-width="${W}" d="M44 82C44 44 68 22 100 22C136 22 154 48 154 78V104C154 124 144 134 126 134H74C54 132 44 108 44 82Z"/>
  <path fill="#DCC7A6" d="M48 92C50 114 60 129 76 130H126C140 130 150 122 150 106Q134 118 104 116C76 114 56 108 48 92Z"/>
  <path fill="${RED}" d="M72 34Q82 27 96 26L90 60L78 112H60Q52 102 49 90Q60 58 72 34Z"/>
  <path fill="${INK}" stroke="${INK}" stroke-width="6" d="M154 54H112Q94 54 94 72V82Q94 98 112 98H154Z"/>
  <path fill="${MANGO}" d="M150 61H114Q102 61 102 73V80Q102 85 106 89L150 66Z"/><path fill="#D47E08" d="M150 72L112 91H150Z"/></g>`

const NONE = ''
export const ITEM_ART = [NONE, nitro, nitro3, tapacubos, cometa, plasma, burbuja, singularidad, pulso, modo]
export const itemIcon = (id: number, cls = 'ico') => svg('-6 -6 172 172', ITEM_ART[id] || '', cls)

// ---------- Iconos de interfaz (geometría propia, inclinada como todo lo demás) ----------
const ui: Record<string, string> = {
  nut: `<path fill="${INK}" d="M50 -2L95 24V76L50 102L5 76V24Z"/><path fill="${MANGO}" d="M50 9L86 30V70L50 91L14 70V30Z"/><path fill="#D47E08" d="M50 91L14 70V60L50 80L86 60V70Z"/><circle cx="50" cy="50" r="17" fill="${INK}"/>`,
  back: '<path d="M44 14L8 50L44 86V62H92V38H44Z" fill="currentColor"/>',
  up: '<path d="M50 16L90 76H10Z" fill="currentColor"/>', down: '<path d="M50 84L90 24H10Z" fill="currentColor"/>',
  left: '<path d="M16 50L78 10V90Z" fill="currentColor"/>', right: '<path d="M84 50L22 10V90Z" fill="currentColor"/>',
  check: '<path d="M6 54L26 34L42 52L76 12L96 30L43 90Z" fill="currentColor"/>',
  pause: '<path d="M22 12H44L36 88H14ZM62 12H84L76 88H54Z" fill="currentColor"/>',
  copy: '<path d="M8 28H60V96H8Z" fill="currentColor"/><path d="M30 4H92V74H70V18H30Z" fill="currentColor"/>',
  share: '<path d="M50 2L82 36H62V66H38V36H18Z" fill="currentColor"/><path d="M8 50H26V80H74V50H92V98H8Z" fill="currentColor"/>',
  uturn: '<path d="M10 96V42Q10 8 42 8Q74 8 74 42V52H96L62 92L28 52H50V42Q50 32 42 32Q34 32 34 42V96Z" fill="currentColor"/>',
  brake: '<path d="M18 14H82L74 86H26Z" fill="none" stroke="currentColor" stroke-width="10" stroke-linejoin="round"/><path d="M34 32H67M32 50H68M31 68H69" stroke="currentColor" stroke-width="9"/>',
  drift: '<path d="M4 92C4 48 26 30 56 30V6L98 44L56 82V56C40 56 32 66 30 92Z" fill="currentColor"/><path d="M42 92C43 80 46 74 56 90L58 92Z" fill="none"/>',
  bot: '<path d="M46 4H54V20H84V84H16V20H46ZM30 38V54H44V38ZM56 38V54H70V38ZM32 64V72H68V64Z" fill="currentColor" fill-rule="evenodd"/>',
  crown: '<path d="M6 24L30 46L50 12L70 46L94 24L84 86H16Z" fill="currentColor"/>',
  rotate: '<path d="M8 34H56V96H8Z" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round"/><path d="M62 6C82 8 94 22 94 44H100L86 62L72 44H80C80 28 74 22 62 20Z" fill="currentColor"/>',
}
export const icon = (k: string, cls = 'gl') => svg('0 0 100 100', ui[k] || '', cls)

export const PLACE_WORDS = ['', 'primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo']
