import { COBALT, CREAM, INK, MANGO, RED, TEAL, svg } from './svg.ts'

// Dibujos de "Cómo se juega". Cada zona lleva el color de su acción:
// girar turquesa, acelerar mango, frenar crema oscuro, derrape bermellón, objeto cobalto.
const F = 'font-family="Sofia XC" font-weight="800" text-anchor="middle"'
const key = (x: number, y: number, t: string, c = CREAM, w = 58, tc = INK) => `<g transform="translate(${x} ${y})"><path d="M8 0H${w - 8}Q${w} 0 ${w} 8V52Q${w} 62 ${w - 9} 62H9Q0 62 0 52V8Q0 0 8 0Z" fill="${INK}"/><path d="M10 5H${w - 10}Q${w - 5} 5 ${w - 5} 10V44Q${w - 5} 49 ${w - 10} 49H10Q5 49 5 44V10Q5 5 10 5Z" fill="${c}"/><text x="${w / 2}" y="36" font-size="${t.length > 1 ? 24 : 30}" ${F} fill="${tc}">${t}</text></g>`
const arrow = (x: number, y: number, r: number, c: string, tc = INK) => key(x, y, '', c) + `<path transform="translate(${x + 29} ${y + 27}) rotate(${r})" d="M0 -14L14 8H-14Z" fill="${tc}"/>`
const lab = (x: number, y: number, t: string, c: string, a = 'middle', tc = INK, s = 26) => { const w = t.length * s * 0.41 + 26, x0 = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x; return `<g transform="translate(${x0.toFixed(1)} ${y})"><path transform="skewX(-11.3)" d="M4 0H${(w + 4).toFixed(1)}V${s + 10}H4Z" fill="${c}"/><text x="${(w / 2).toFixed(1)}" y="${s}" font-size="${s}" ${F} fill="${tc}">${t}</text></g>` }

export const keyboard = () => svg('0 0 860 330', `
  ${lab(130, 6, 'Girar y acelerar', INK, 'middle', CREAM)}
  ${key(101, 56, 'W', MANGO)}${key(38, 122, 'A', TEAL, 58, CREAM)}${key(101, 122, 'S', '#D9C6A3')}${key(164, 122, 'D', TEAL, 58, CREAM)}
  ${arrow(701, 56, 0, MANGO)}${arrow(638, 122, -90, TEAL, CREAM)}${arrow(701, 122, 180, '#D9C6A3')}${arrow(764, 122, 90, TEAL, CREAM)}
  ${lab(730, 6, 'O con las flechas', INK, 'middle', CREAM)}
  ${key(300, 206, 'Espacio', RED, 260, CREAM)}${lab(430, 280, 'Derrape, salto y truco', RED, 'middle', CREAM)}
  ${key(261, 122, 'E', COBALT, 58, CREAM)}${lab(290, 72, 'Objeto', COBALT, 'middle', CREAM)}
  ${key(401, 122, 'Q', COBALT, 58, CREAM)}${lab(430, 72, 'Tirar atrás', COBALT, 'middle', CREAM)}
  ${key(541, 122, 'C', CREAM)}${lab(570, 72, 'Ver atrás', INK, 'middle', CREAM)}
  ${key(38, 206, 'Esc', CREAM, 74)}${lab(76, 280, 'Pausa', INK, 'middle', CREAM)}`)

export const gamepad = () => svg('0 0 910 310', `
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
  <path fill="${COBALT}" d="M292 74Q296 44 330 42H362Q376 44 378 62ZM568 74Q564 44 530 42H498Q484 44 482 62Z"/>
  <path fill="${MANGO}" d="M526 36Q530 10 552 8Q572 12 574 48L560 40Z"/><path fill="#D9C6A3" d="M334 36Q330 10 308 8Q288 12 286 48L300 40Z"/>
  <path fill="${CREAM}" d="M318 60H542C594 60 618 96 634 160C650 224 650 288 610 296C576 302 556 258 532 224H328C304 258 284 302 250 296C210 288 210 224 226 160C242 96 266 60 318 60Z"/>
  <circle cx="318" cy="128" r="34" fill="${INK}"/><circle cx="318" cy="126" r="23" fill="${TEAL}"/>
  <circle cx="490" cy="196" r="28" fill="#D9C6A3"/><path fill="#D9C6A3" d="M360 172H380V188H396V208H380V224H360V208H344V188H360Z"/>
  <circle cx="548" cy="154" r="17" fill="${RED}"/><circle cx="582" cy="122" r="17" fill="#D9C6A3"/><circle cx="514" cy="122" r="17" fill="${COBALT}"/><circle cx="548" cy="90" r="17" fill="#D9C6A3"/>
  <path fill="${INK}" d="M410 110H424V124H410ZM438 110H452V124H438Z"/></g>
  <g font-size="22" ${F}><text x="548" y="162" fill="${CREAM}">A</text><text x="514" y="130" fill="${CREAM}">X</text></g>
  <g fill="none" stroke="${INK}" stroke-width="5"><path d="M210 128H284M650 26H578M210 26H284M650 60H566M565 154H660M514 105V96H494V20H470"/></g>
  ${lab(208, 108, 'Girar', TEAL, 'end', CREAM)}${lab(208, 8, 'Frenar', '#D9C6A3', 'end')}${lab(652, 6, 'Acelerar', MANGO, 'start')}${lab(652, 46, 'Derrape', RED, 'start', CREAM)}
  ${lab(662, 136, 'Derrape, salto y truco', RED, 'start', CREAM, 22)}${lab(468, 2, 'Objeto', COBALT, 'end', CREAM)}`)

export const phone = () => svg('112 16 636 298', `
  <path d="M150 26H710Q738 26 738 54V276Q738 304 710 304H150Q122 304 122 276V54Q122 26 150 26Z" fill="${INK}"/>
  <path d="M160 42H700Q722 42 722 64V266Q722 288 700 288H160Q138 288 138 266V64Q138 42 160 42Z" fill="#8FD3E8"/>
  <path d="M138 176H722V266Q722 288 700 288H160Q138 288 138 266Z" fill="#6D6A86"/><path d="M400 176H460L560 288H300Z" fill="#4B4968"/><path d="M426 176H434L446 288H414Z" fill="${MANGO}"/>
  <g transform="translate(262 206)"><path transform="skewX(-11.3)" d="M-84 -20H84V20H-84Z" fill="${INK}"/><path transform="skewX(-11.3)" d="M-24 -30H24V30H-24Z" fill="${TEAL}" stroke="${INK}" stroke-width="6"/><path d="M-38 -9L-54 0L-38 9ZM38 -9L54 0L38 9Z" fill="${CREAM}"/></g>
  <circle cx="654" cy="222" r="46" fill="${RED}" stroke="${INK}" stroke-width="7"/><path transform="translate(630 198) scale(.48)" d="M4 92C4 48 26 30 56 30V6L98 44L56 82V56C40 56 32 66 30 92Z" fill="${CREAM}"/>
  <circle cx="562" cy="196" r="34" fill="${COBALT}" stroke="${INK}" stroke-width="7"/><path d="M562 180V208M552 200L562 212L572 200" stroke="${CREAM}" stroke-width="6" fill="none"/>
  <circle cx="548" cy="262" r="19" fill="#D9C6A3" stroke="${INK}" stroke-width="6"/>
  <path d="M690 58H706V78H690Z" fill="${INK}"/>
  ${lab(262, 246, 'Gira y apunta el truco', TEAL, 'middle', CREAM, 24)}
  ${lab(712, 124, 'Derrape y truco', RED, 'end', CREAM, 24)}${lab(518, 172, 'Objeto', COBALT, 'end', CREAM, 24)}${lab(518, 244, 'Freno', '#D9C6A3', 'end', INK, 22)}
  ${lab(430, 62, 'El gas va solo', MANGO, 'middle', INK, 28)}`)

/** Cuatro viñetas de técnica, 200x120 */
export const TIPS: [string, string, string][] = [
  ['Salida turbo', 'Pisa el gas para llevar la aguja a la zona turquesa y sales disparado.',
    `<path fill="${INK}" d="M16 60H184V100H16Z" transform="skewX(-11.3) translate(16 0)"/><path fill="${RED}" d="M146 66H178V94H146Z" transform="skewX(-11.3) translate(16 0)"/><path fill="${TEAL}" d="M112 66H144V94H112Z" transform="skewX(-11.3) translate(16 0)"/><path fill="${MANGO}" d="M22 66H110V94H22Z" transform="skewX(-11.3) translate(16 0)"/><path d="M142 50L128 108" stroke="${INK}" stroke-width="13"/><path d="M142 50L128 108" stroke="${CREAM}" stroke-width="6"/><g stroke="${INK}" stroke-width="5"><circle cx="62" cy="28" r="17" fill="${RED}"/><circle cx="102" cy="28" r="17" fill="${RED}"/><circle cx="142" cy="28" r="17" fill="${RED}"/></g>`],
  ['Derrape', 'Mantén derrape en la curva: azul, naranja, violeta. Suelta y corre.',
    `<path d="M14 116C20 40 90 14 190 14" stroke="${INK}" stroke-width="44" fill="none"/><path d="M14 116C20 40 90 14 190 14" stroke="${CREAM}" stroke-width="4" stroke-dasharray="14 12" fill="none"/><path d="M8 104C12 74 26 48 44 34" stroke="#3FA9FF" stroke-width="9" fill="none"/><path d="M44 34C62 18 84 8 108 4" stroke="#FF8A1F" stroke-width="9" fill="none"/><path d="M108 4C130 0 150 -2 160 -2" stroke="#B45CFF" stroke-width="9" fill="none"/><g transform="translate(140 26) rotate(-24)"><path d="M-26 -13H26V13H-26Z" fill="${RED}" stroke="${INK}" stroke-width="6"/><path d="M-8 -13H4V13H-8Z" fill="${CREAM}"/></g>`],
  ['Trucos', 'En el aire, mantén derrape y mueve el kart: gira hacia donde apuntes y suma vueltas.',
    `<path d="M4 112H78L110 78V112Z" fill="${INK}"/><path d="M12 106H76L104 78" stroke="${MANGO}" stroke-width="6" fill="none"/><path d="M104 68C124 34 160 28 188 58" stroke="${TEAL}" stroke-width="7" stroke-dasharray="12 9" fill="none"/><g transform="translate(140 34) rotate(150)"><path d="M-28 -12H30V12H-28Z" fill="${RED}" stroke="${INK}" stroke-width="6"/><circle cx="-14" cy="14" r="10" fill="${INK}"/><circle cx="17" cy="14" r="10" fill="${INK}"/><path d="M-6 -24H8V-12H-6Z" fill="${CREAM}" stroke="${INK}" stroke-width="5"/></g>`],
  ['Rebufo', 'Pégate detrás de otro coche y deja que te arrastre.',
    `<g stroke="${INK}" stroke-width="6"><path d="M126 40H190V84H126Z" fill="${COBALT}"/><path d="M12 40H76V84H12Z" fill="${RED}"/><path d="M144 40H156V84H144ZM30 40H42V84H30Z" fill="${CREAM}"/></g><path d="M118 34L90 40M118 62H86M118 90L90 84" stroke="${TEAL}" stroke-width="9" stroke-linecap="round"/><path d="M8 24H70M20 102H84" stroke="${MANGO}" stroke-width="7" stroke-linecap="round"/>`],
  ['Atajos', 'Donde pone ATAJO, embiste el muro con turbo: revienta y te abre paso.',
    `<path d="M6 104H196" stroke="${INK}" stroke-width="34"/><path d="M6 104H196" stroke="${CREAM}" stroke-width="4" stroke-dasharray="14 12"/><path d="M96 78L188 14" stroke="${INK}" stroke-width="32"/><path d="M112 68L182 19" stroke="${MANGO}" stroke-width="7" stroke-dasharray="13 9"/><g fill="${CREAM}" stroke="${INK}" stroke-width="5"><path d="M4 66H66V86H4Z"/><path d="M142 66H194V86H142Z"/><path fill="${RED}" d="M78 40L98 46L88 62ZM104 22L122 24L112 40ZM66 14L82 20L70 32Z"/></g><g transform="translate(88 82) rotate(-32)"><path d="M-24 -12H24V12H-24Z" fill="${TEAL}" stroke="${INK}" stroke-width="6"/><path d="M-6 -12H6V12H-6Z" fill="${CREAM}"/></g>`],
  ['Todo se rompe', 'Cometas, plasma y choques abren agujeros. Esquívalos o sáltalos: la pista se rehace sola.',
    `<path d="M4 62H66L76 78L62 92L74 116H4ZM134 62H196V116H128L140 98L126 84Z" fill="${INK}"/><path d="M12 88H54M146 88H190" stroke="${CREAM}" stroke-width="5" stroke-dasharray="13 9"/><g stroke="${INK}" stroke-width="5"><path fill="${CREAM}" d="M84 60L104 66L92 82Z"/><path fill="${MANGO}" d="M108 40L126 50L108 60Z"/><path fill="${RED}" d="M74 28L94 32L80 46Z"/><path fill="${CREAM}" d="M96 94L114 92L108 110Z"/><path fill="${TEAL}" d="M116 14L132 20L120 30Z"/></g><circle cx="100" cy="0" r="9" fill="${MANGO}" stroke="${INK}" stroke-width="5"/>`],
]
