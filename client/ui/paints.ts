import { CHARS } from '../../shared/types.ts'
/** Las 8 pinturas. La 0 usa los colores del piloto. [carrocería, franja] */
export const PAINTS: { name: string; c: [string, string] | null }[] = [
  { name: 'De fábrica', c: null },
  { name: 'Bermellón', c: ['#F0432A', '#F7E8CC'] },
  { name: 'Turquesa', c: ['#12A7A0', '#FFB01F'] },
  { name: 'Cobalto', c: ['#2B4BD8', '#F7F7F7'] },
  { name: 'Mango', c: ['#FFB01F', '#1B1A2E'] },
  { name: 'Chicle', c: ['#FF7DA8', '#2B4BD8'] },
  { name: 'Crema', c: ['#F7E8CC', '#F0432A'] },
  { name: 'Medianoche', c: ['#1B1A2E', '#FFB01F'] },
]
export function paintColors(char: number, paint: number): [string, string] {
  return PAINTS[paint]?.c ?? [CHARS[char].c1, CHARS[char].c2]
}
