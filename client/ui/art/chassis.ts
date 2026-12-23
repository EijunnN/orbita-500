import { CREAM, INK, svg } from './svg.ts'

// Siluetas de perfil mirando a la derecha. c1/c2 salen de --k1/--k2 para que la pintura se vea al vuelo.
const A = 'var(--k1,#F0432A)', B = 'var(--k2,#F7E8CC)'
const wheel = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="${CREAM}"/><circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="${INK}"/>`
const S = (b: string) => `<g stroke="${INK}" stroke-width="6" stroke-linejoin="round">${b}</g>`

const stocker = S(`<path fill="${A}" d="M14 74L12 50L20 34L8 32V22L44 24L62 40L86 18H140L172 42L214 48Q232 52 232 66V80H14Z"/><path fill="${B}" stroke="none" d="M15 58H230Q232 62 232 68H15Z"/><path fill="${INK}" stroke="none" d="M74 40L91 25H112V40ZM119 25H137L158 40H119Z"/><circle cx="112" cy="60" r="14" fill="${CREAM}" stroke-width="4"/>`) + wheel(52, 80, 21) + wheel(188, 80, 21)
const cohete = S(`<path fill="${B}" d="M54 44L10 6L8 44L26 60Z"/><path fill="#FFB01F" d="M20 48L2 56L16 62L4 72L24 74Z"/><path fill="${A}" d="M22 46C70 30 160 26 200 40Q230 50 238 62Q226 78 196 80H30Q16 64 22 46Z"/><path fill="${B}" stroke="none" d="M196 42Q226 50 234 62Q224 74 196 77Q206 60 196 42Z"/><path fill="${INK}" d="M92 34Q104 12 128 14Q142 16 150 33Z"/><path fill="#9FD9E8" stroke="none" d="M112 30Q118 20 128 20Q136 21 142 30Z"/><path fill="${B}" d="M60 64L30 84H78L104 64Z"/>`) + wheel(70, 84, 17) + wheel(180, 84, 17)
const rover = S(`<path fill="none" stroke-width="16" d="M60 48L84 10H150L176 48M84 10L110 48"/><path fill="none" stroke="${B}" stroke-width="6" d="M60 48L84 10H150L176 48M84 10L110 48"/><path fill="${A}" d="M20 44H212L228 58L220 72H26L16 58Z"/><path fill="${B}" stroke="none" d="M120 47H146L136 69H110Z"/><path fill="${CREAM}" d="M200 26H218V42H200Z"/><path fill="none" d="M24 44L14 8" stroke-width="5"/><circle cx="14" cy="8" r="6" fill="${A}" stroke-width="4"/>`) + wheel(48, 74, 28) + wheel(196, 74, 28)
const manta = S(`<path fill="${B}" d="M4 14H60L70 34H34L44 56H20Z"/><path fill="${A}" d="M12 56L60 40L110 24Q132 22 150 34L238 70L232 82H16Z"/><path fill="${INK}" stroke="none" d="M96 38L114 29Q130 28 146 39L158 45H88Z"/><path fill="${B}" d="M54 62H150L196 78L190 84H40Z"/>`) + wheel(58, 84, 17) + wheel(186, 84, 15)

export const CHASSIS_ART = [stocker, cohete, rover, manta]
export const chassis = (k: number, cls = 'chassis') => svg('-4 -2 248 108', CHASSIS_ART[k] ?? '', cls)
