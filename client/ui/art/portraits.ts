import { COBALT, CREAM, INK, MANGO, PINK, RED, TEAL, svg } from './svg.ts'

// Ocho cabezas en caja 200x200. Tinta plana, contorno de 7, sombra dura siempre a la derecha.
const G = (b: string, w = 7) => `<g stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${b}</g>`
const mirror = (b: string) => b + `<g transform="translate(200 0) scale(-1 1)">${b}</g>`
/** Cuello de mono de carreras con franja central */
const suit = (c: string, s: string, y = 158) => `<path fill="${c}" d="M22 206C26 ${y + 14} 58 ${y} 100 ${y}C142 ${y} 174 ${y + 14} 178 206Z"/><path fill="${s}" stroke="none" d="M86 ${y + 4}H114L118 206H82Z"/>`

// 0 KIRO: ajolote. Cara ancha, ojos separados, tres branquias plumosas por lado.
const gill = (r: number, l: number) => `<g transform="translate(46 96) rotate(${r})"><path fill="#E23C76" d="M4 -11L${-l * 0.3} -20L${-l * 0.36} -12L${-l * 0.6} -20L${-l * 0.66} -11L${-l * 0.92} -15Q${-l - 8} 0 ${-l * 0.92} 15L${-l * 0.66} 11L${-l * 0.6} 20L${-l * 0.36} 12L${-l * 0.3} 20L4 11Z"/><path stroke="#FFC2D5" stroke-width="6" fill="none" d="M0 0H${-l * 0.8}"/></g>`
const kiro = `<g transform="translate(13 28) scale(.87)">` + G(`${mirror(gill(52, 62) + gill(-24, 56) + gill(14, 60))}
  ${suit(TEAL, CREAM)}
  <path fill="#FF7DA8" d="M100 48C150 48 178 74 178 108C178 146 144 168 100 168C56 168 22 146 22 108C22 74 50 48 100 48Z"/>
  <path fill="#E85C8C" stroke="none" d="M152 64C182 92 176 150 108 164C160 150 170 104 152 64Z"/>
  <path fill="#FFD3DF" stroke="none" d="M40 124C52 112 148 112 160 124C152 150 128 161 100 161C72 161 48 150 40 124Z"/>
  <path fill="#7A1840" d="M58 124Q100 134 142 124Q134 152 100 152Q66 152 58 124Z"/><path fill="${PINK}" stroke="none" d="M76 143Q100 132 124 143Q114 149 100 149Q86 149 76 143Z"/>
  <path fill="none" d="M48 118Q54 126 60 124M152 118Q146 126 140 124" stroke-width="6"/>
  <g stroke="none"><ellipse cx="54" cy="94" rx="13" ry="16" fill="${INK}"/><ellipse cx="146" cy="94" rx="13" ry="16" fill="${INK}"/><circle cx="58" cy="87" r="5.500" fill="#fff"/><circle cx="150" cy="87" r="5.500" fill="#fff"/>
  <g fill="#E23C76"><circle cx="88" cy="68" r="4"/><circle cx="102" cy="62" r="4"/><circle cx="114" cy="70" r="4"/></g></g>
  <path fill="${INK}" stroke="none" d="M91 104h5v5h-5zM106 104h5v5h-5z"/>`, 8) + '</g>'

// 1 INTI: llama. Orejas de plátano, flequillo, gafas de aviador y hocico ancho con el belfo partido.
const inti = G(`${mirror('<path fill="#FFF3DC" d="M62 64C36 50 22 22 34 4C58 8 78 32 82 56Z"/><path fill="#FF9A8B" stroke="none" d="M62 50C46 41 38 27 41 16C54 22 66 37 69 50Z"/>')}
  <path fill="#F3DDB8" d="M52 206V110H148V206Z"/>
  <path fill="${RED}" d="M36 184C54 162 146 162 164 184C172 196 168 206 160 212H40C32 206 28 196 36 184Z"/><path fill="${MANGO}" stroke="none" d="M40 194Q100 170 160 194L161 205Q100 181 39 205Z"/>
  <path fill="#FFF3DC" d="M46 82C46 50 68 40 100 40C132 40 154 50 154 82C154 104 146 112 148 132C150 160 128 172 100 172C72 172 50 160 52 132C54 112 46 104 46 82Z"/>
  <path fill="#E8CFA6" stroke="none" d="M140 58C160 90 142 108 144 132C145 156 126 168 104 168C136 156 126 124 134 104Z"/>
  <path fill="#FFFBF2" stroke-width="6" d="M100 116C126 112 140 124 138 142C136 158 118 166 100 158C82 166 64 158 62 142C60 124 74 112 100 116Z"/>
  <path fill="${INK}" stroke="none" d="M80 126C88 124 94 128 93 134C87 136 81 133 80 126ZM120 126C112 124 106 128 107 134C113 136 119 133 120 126Z"/>
  <path fill="#fff" stroke-width="4.500" d="M102 156V169Q109 172 116 168L115 154Z"/><path fill="none" stroke-width="6" d="M100 134V148M76 146Q88 158 100 148Q112 158 124 146"/>
  <path fill="${MANGO}" d="M54 62C40 48 56 32 68 38C66 20 90 12 100 24C110 12 134 20 132 38C144 32 160 48 146 62C136 74 124 60 116 68C108 78 92 78 84 68C76 60 64 74 54 62Z"/>
  <path fill="${INK}" d="M36 76H164V98H36Z"/>
  ${mirror(`<path fill="#8A4B22" d="M46 90C46 72 60 67 74 67C90 67 96 76 96 90C96 108 86 114 72 114C56 114 46 108 46 90Z"/><path fill="${TEAL}" stroke-width="5" d="M56 91C56 80 63 77 73 77C84 77 87 83 87 91C87 101 82 105 72 105C62 105 56 101 56 91Z"/>`)}
  <path stroke="#D8FFF7" stroke-width="6" fill="none" d="M62 93L72 82M118 93L128 82"/>`)

// 2 TUERCA: televisor con antenas de cuernos.
const tuerca = G(`<path fill="none" stroke-width="13" d="M92 40L62 6M108 40L146 10"/><path fill="none" stroke="${CREAM}" stroke-width="4" d="M92 40L62 6M108 40L146 10"/><circle cx="60" cy="8" r="8" fill="${RED}"/><circle cx="148" cy="10" r="8" fill="${RED}"/>
  <path fill="#5B6B78" d="M74 160H126V184H74Z"/>${suit(CREAM, RED, 174)}
  <path fill="#5B6B78" d="M80 30H120L126 46H74Z"/>
  <path fill="#8FE0C2" d="M36 42H164Q182 42 182 60V148Q182 166 164 166H36Q18 166 18 148V60Q18 42 36 42Z"/>
  <path fill="#4FB596" stroke="none" d="M22 140H178V148Q178 162 164 162H36Q22 162 22 148Z"/>
  <path fill="${CREAM}" d="M44 54H124Q138 54 138 68V136Q138 150 124 150H44Q30 150 30 136V68Q30 54 44 54Z"/>
  <path fill="#14323B" stroke-width="5" d="M50 64Q84 58 118 64Q128 66 128 76Q131 102 128 128Q127 138 118 140Q84 145 50 140Q41 138 40 128Q37 102 40 76Q41 66 50 64Z"/>
  <g stroke="none" fill="${MANGO}"><path d="M54 80H70V104H54ZM98 80H114V104H98Z"/></g><path stroke="${MANGO}" stroke-width="8" fill="none" d="M58 118Q84 138 110 118"/>
  <path stroke="#3E7680" stroke-width="5" fill="none" d="M52 74Q60 71 70 70"/>
  <circle cx="160" cy="76" r="13" fill="${RED}"/><path stroke-width="5" d="M160 76L166 68"/><circle cx="160" cy="108" r="10" fill="${CREAM}"/><path stroke-width="5" d="M151 130H169M151 142H169"/>`)

// 3 REXA: T-rex de tres cuartos, todo mandíbula, casco abierto naranja y bracitos.
const rexa = G(`<path fill="#5DBB3F" d="M20 206C10 150 20 96 60 82L120 120C112 150 122 180 134 206Z"/>
  <path fill="#C7E88A" stroke="none" d="M92 150C94 170 104 190 112 206H128C118 186 110 166 110 146Z"/>
  <path fill="none" stroke-width="24" d="M108 184Q134 192 150 176"/><path fill="none" stroke="#5DBB3F" stroke-width="12" d="M108 184Q134 192 149 177"/><path fill="${CREAM}" stroke-width="5" d="M146 180L164 170L160 184ZM142 172L152 158L158 172Z"/>
  <path fill="#7A1420" d="M74 104H176C178 128 166 142 136 146L84 150Z"/>
  <path fill="#48992F" d="M70 116C96 132 140 134 182 124C186 146 168 160 138 162C108 166 78 160 68 144Z"/>
  <path fill="#FFF9EC" stroke-width="4" d="M106 131L113 114L121 132ZM126 133L133 116L141 133ZM146 132L153 115L160 130ZM164 129L170 114L177 126Z"/>
  <path fill="#5DBB3F" d="M42 78C42 50 66 36 98 40C124 42 130 56 148 60C174 62 194 74 194 94C194 110 184 114 170 114H92C62 118 42 104 42 78Z"/>
  <path fill="#48992F" stroke="none" d="M190 92C190 106 182 110 170 110H92C70 113 54 106 49 92C76 104 130 96 190 92Z"/>
  <path fill="#FFF9EC" stroke-width="4" d="M96 113L104 132L112 113ZM118 113L126 130L134 113ZM140 113L147 129L155 113ZM162 113L169 127L176 112Z"/>
  <ellipse cx="176" cy="78" rx="6" ry="4.500" fill="${INK}" stroke="none"/>
  <path fill="#FF8A1F" d="M22 92C14 46 48 16 92 18C116 20 130 30 134 46C122 40 104 42 96 54C88 66 88 84 78 98C62 108 34 108 22 92Z"/>
  <path fill="${CREAM}" stroke="none" d="M48 34C56 27 66 23 76 22C58 42 52 72 58 102C50 103 44 102 38 100C30 74 34 50 48 34Z"/>
  <path fill="#FFF9EC" d="M98 60C108 52 124 54 128 66C130 78 122 86 112 86C102 86 94 74 98 60Z"/><circle cx="116" cy="70" r="7" fill="${INK}" stroke="none"/>
  <path fill="none" stroke-width="10" d="M94 54L130 62"/>`)

// 4 PULPA: cúpula enorme, ojos de susto permanente, tentáculos con ventosas y gafas de natación subidas.
const suck = (pts: number[][]) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFD23F" stroke-width="4"/>`).join('')
const pulpa = G(`${mirror(`<path fill="none" stroke-width="37" d="M66 150C46 168 22 160 20 138C19 124 32 118 38 128"/><path fill="none" stroke="#8A4FE0" stroke-width="23" d="M66 150C46 168 22 160 20 138C19 124 32 118 38 128"/>${suck([[52, 160, 6], [34, 158, 6], [21, 146, 5]])}
  <path fill="none" stroke-width="35" d="M84 160C80 184 60 186 48 200"/><path fill="none" stroke="#7440C4" stroke-width="21" d="M84 160C80 184 60 186 46 204"/>`)}
  <path fill="#8A4FE0" d="M100 10C150 10 172 46 168 82C166 104 152 112 150 128C148 154 128 172 100 172C72 172 52 154 50 128C48 112 34 104 32 82C28 46 50 10 100 10Z"/>
  <path fill="#6A34BA" stroke="none" d="M142 28C172 60 164 88 154 102C146 114 148 126 144 138C138 156 122 168 104 168C136 142 126 116 138 92C146 74 150 50 142 28Z"/>
  <path fill="#FFD23F" d="M33 66C54 52 146 52 167 66L168 80C146 68 54 68 32 80Z"/>
  ${mirror(`<path fill="${CREAM}" d="M44 58C48 38 88 36 94 54C96 70 84 78 70 78C54 78 44 72 44 58Z"/><path fill="${RED}" stroke-width="5" d="M54 58C57 48 80 47 84 57C84 66 78 69 70 69C60 69 54 66 54 58Z"/>`)}
  <path stroke="#FFC9B8" stroke-width="5" fill="none" d="M61 60L69 52M123 60L131 52"/>
  <ellipse cx="76" cy="108" rx="19" ry="21" fill="#FFF9EC"/><ellipse cx="124" cy="108" rx="19" ry="21" fill="#FFF9EC"/><path fill="${INK}" stroke="none" d="M68 108a10 12 0 1 0 20 0a10 12 0 1 0 -20 0M112 108a10 12 0 1 0 20 0a10 12 0 1 0 -20 0"/><circle cx="82" cy="103" r="4" fill="#fff" stroke="none"/><circle cx="126" cy="103" r="4" fill="#fff" stroke="none"/>
  <ellipse cx="100" cy="146" rx="13" ry="11" fill="#FFD23F"/><ellipse cx="100" cy="146" rx="5" ry="4" fill="${INK}" stroke="none"/>
  <g fill="#B98AF5" stroke="none"><circle cx="80" cy="28" r="6"/><circle cx="96" cy="22" r="4"/><circle cx="68" cy="38" r="4"/></g>`)

// 5 BONGO: gorila dentro de casco de astronauta.
const bongo = G(`<path fill="#F7F7F7" d="M8 206C8 172 40 154 100 154C160 154 192 172 192 206Z"/><path fill="${COBALT}" stroke="none" d="M30 170L52 162L62 206H34ZM170 170L148 162L138 206H166Z"/>
  <path fill="#F7F7F7" d="M100 6C156 6 188 44 188 92C188 142 156 174 100 174C44 174 12 142 12 92C12 44 44 6 100 6Z"/>
  <path fill="#C8CCDA" stroke="none" d="M160 32C200 80 180 160 108 170C150 156 178 100 160 32Z"/>
  <path fill="${COBALT}" stroke="none" d="M86 10Q100 8 114 10L112 30H88Z"/>
  <path fill="#8FB4F2" d="M100 24C146 24 170 54 170 92C170 134 144 158 100 158C56 158 30 134 30 92C30 54 56 24 100 24Z"/>
  <path fill="#2C2B52" d="M100 32C126 32 138 46 142 64C158 68 162 92 150 104C154 140 132 158 100 158C68 158 46 140 50 104C38 92 42 68 58 64C62 46 74 32 100 32Z"/>
  <path fill="#8E8AB4" d="M62 82C64 70 84 70 100 76C116 70 136 70 138 82C140 94 132 98 134 108C142 122 138 146 100 146C62 146 58 122 66 108C68 98 60 94 62 82Z"/>
  <path fill="#2C2B52" stroke="none" d="M56 80C62 64 86 62 100 72C114 62 138 64 144 80C130 78 114 78 100 86C86 78 70 78 56 80Z"/>
  <ellipse cx="80" cy="90" rx="9" ry="8" fill="#FFF9EC" stroke-width="4"/><ellipse cx="120" cy="90" rx="9" ry="8" fill="#FFF9EC" stroke-width="4"/><circle cx="82" cy="91" r="4.500" fill="${INK}" stroke="none"/><circle cx="118" cy="91" r="4.500" fill="${INK}" stroke="none"/>
  <path fill="${INK}" stroke="none" d="M97 108C88 100 76 108 82 116C88 120 97 118 97 108ZM103 108C112 100 124 108 118 116C112 120 103 118 103 108Z"/>
  <path fill="none" stroke-width="6" d="M74 128Q100 142 126 128"/><path fill="#FFF9EC" stroke-width="4" d="M84 131L91 134L86 122ZM116 131L109 134L114 122Z"/>
  <path fill="none" stroke="#fff" stroke-width="8" d="M42 74A58 58 0 0 1 62 44M40 92V94"/>`)

// 6 NÉBULA: gata azul noche, ojos amarillos rasgados, casco con orejas y estrella.
const nebula = G(`${mirror('<path fill="#1F2A5C" d="M36 88C26 54 28 26 38 8C62 16 82 34 92 54Z"/><path fill="#FF7DA8" stroke="none" d="M46 60C41 44 41 32 45 22C58 29 68 38 74 48Z"/>')}
  ${suit('#FFE14A', INK, 160)}
  <path fill="#2F3D80" d="M100 44C146 44 174 72 174 110C174 126 182 134 186 142C170 146 164 148 154 154C140 166 122 172 100 172C78 172 60 166 46 154C36 148 30 146 14 142C18 134 26 126 26 110C26 72 54 44 100 44Z"/>
  <path fill="#1F2A5C" stroke="none" d="M150 62C182 92 168 118 180 139C160 142 148 154 134 160C124 165 112 168 102 168C150 146 156 100 150 62Z"/>
  <path fill="#FFE14A" d="M100 34C126 34 148 46 156 62C138 74 122 66 100 80C78 66 62 74 44 62C52 46 74 34 100 34Z"/>
  <path fill="${INK}" stroke="none" d="M100 42L104 52L115 52L106 58L110 69L100 62L90 69L94 58L85 52L96 52Z"/>
  ${mirror(`<path fill="#FFE14A" d="M44 98C58 86 78 90 90 110C76 122 54 120 44 98Z"/><path fill="${INK}" stroke="none" d="M70 93C78 100 78 112 71 117C64 112 63 100 70 93Z"/><path fill="none" stroke-width="9" d="M40 92C58 82 80 88 92 106"/><path fill="none" stroke="${CREAM}" stroke-width="4" d="M44 136L18 130M46 145L22 150"/>`)}
  <path fill="#E9E4F5" stroke="none" d="M100 124C122 122 138 134 132 148C126 160 110 162 100 156C90 162 74 160 68 148C62 134 78 122 100 124Z"/>
  <path fill="${PINK}" stroke-width="5" d="M89 124Q100 119 111 124L100 136Z"/><path fill="none" stroke-width="6" d="M100 136V143Q88 155 76 145M100 143Q114 156 128 140"/><path fill="#fff" stroke-width="3.500" d="M116 148L121 160L125 145Z"/>`)

// 7 PIP: pollito bajo un cascarón de huevo pintado de casco.
const pip = G(`<path fill="#FFE14A" d="M30 206C24 180 40 162 100 162C160 162 176 180 170 206Z"/>
  <path fill="#F0B818" d="M20 176C6 170 4 190 14 200L40 204V174ZM180 176C194 170 196 190 186 200L160 204V174Z"/>
  <path fill="#FFE14A" d="M100 56C148 56 172 84 172 118C172 154 142 176 100 176C58 176 28 154 28 118C28 84 52 56 100 56Z"/>
  <path fill="#F0B818" stroke="none" d="M164 94C176 132 154 168 106 172C146 158 154 128 150 92Z"/>
  <path fill="#FFF9EC" d="M22 96C20 44 54 8 100 8C146 8 180 44 178 96L160 82L144 100L126 82L108 102L90 82L72 100L54 82L38 100Z"/>
  <path fill="#DCCFB4" stroke="none" d="M150 32C166 48 175 68 174.500 88L160 76L148 90C158 72 158 50 150 32Z"/>
  <path fill="${RED}" stroke="none" d="M82 14Q92 11.500 100 11.500Q110 11.500 118 14L121 81L108 96L90 76L79 87Z"/>
  <path fill="none" stroke-width="5" d="M50 40L60 52L54 62M146 34L138 46"/>
  <circle cx="64" cy="124" r="15" fill="${INK}" stroke="none"/><circle cx="136" cy="124" r="15" fill="${INK}" stroke="none"/><circle cx="69" cy="118" r="5.500" fill="#fff" stroke="none"/><circle cx="141" cy="118" r="5.500" fill="#fff" stroke="none"/>
  <path fill="#C5260F" d="M80 132Q100 140 120 132Q116 158 100 160Q84 158 80 132Z"/><path fill="#FF8A1F" d="M74 132C82 116 118 116 126 132Q100 146 74 132Z"/>
  <ellipse cx="46" cy="144" rx="10" ry="6" fill="#FF9A5A" stroke="none"/><ellipse cx="154" cy="144" rx="10" ry="6" fill="#FF9A5A" stroke="none"/>`)

export const PORTRAIT_ART = [kiro, inti, tuerca, rexa, pulpa, bongo, nebula, pip]
/** Fondo que hace saltar a cada cabeza */
export const PORTRAIT_BG = ['#BFE8DC', TEAL, RED, '#FFD9A0', '#FFD23F', MANGO, PINK, COBALT]
export const portrait = (c: number, cls = 'face') => svg('0 0 200 206', PORTRAIT_ART[c] ?? '', cls)
