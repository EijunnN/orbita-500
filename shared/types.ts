// Contratos compartidos entre cliente, servidor, UI y audio.
export interface Loadout { char: number; kart: number; paint: number }

export interface CharInfo {
  id: string; name: string; num: string; title: string
  c1: string; c2: string
  /** 1..5 */
  stats: { speed: number; accel: number; handling: number; weight: number }
}
export const CHARS: CharInfo[] = [
  { id: 'kiro', name: 'Kiro', num: '08', title: 'Ajolote de pruebas', c1: '#FF7DA8', c2: '#12A7A0', stats: { speed: 3, accel: 3, handling: 4, weight: 2 } },
  { id: 'inti', name: 'Inti', num: '17', title: 'Llama de altos vuelos', c1: '#FFB01F', c2: '#F0432A', stats: { speed: 4, accel: 3, handling: 3, weight: 3 } },
  { id: 'tuerca', name: 'Tuerca', num: '55', title: 'Televisor con licencia', c1: '#8FE0C2', c2: '#F7E8CC', stats: { speed: 4, accel: 2, handling: 3, weight: 4 } },
  { id: 'rexa', name: 'Rexa', num: '66', title: 'Brazos cortos, pie pesado', c1: '#5DBB3F', c2: '#FF8A1F', stats: { speed: 5, accel: 1, handling: 2, weight: 5 } },
  { id: 'pulpa', name: 'Pulpa', num: '88', title: 'Ocho manos al volante', c1: '#8A4FE0', c2: '#FFD23F', stats: { speed: 2, accel: 4, handling: 5, weight: 2 } },
  { id: 'bongo', name: 'Bongo', num: '99', title: 'Gorila en órbita', c1: '#2B4BD8', c2: '#F7F7F7', stats: { speed: 5, accel: 2, handling: 1, weight: 5 } },
  { id: 'nebula', name: 'Nébula', num: '21', title: 'Siete vidas, una marcha', c1: '#1F2A5C', c2: '#FFE14A', stats: { speed: 4, accel: 4, handling: 3, weight: 2 } },
  { id: 'pip', name: 'Pip', num: '03', title: 'Recién salido del cascarón', c1: '#FFE14A', c2: '#F0432A', stats: { speed: 2, accel: 5, handling: 4, weight: 1 } },
]
export interface KartInfo { id: string; name: string; title: string; mod: { speed: number; accel: number; handling: number; weight: number } }
export const KARTS: KartInfo[] = [
  { id: 'stocker', name: 'Stocker', title: 'Stock car de toda la vida', mod: { speed: 0, accel: 0, handling: 0, weight: 0 } },
  { id: 'cohete', name: 'Cohete', title: 'Aletas, cromo y prisa', mod: { speed: 1, accel: -1, handling: 0, weight: 0 } },
  { id: 'rover', name: 'Rover', title: 'Buggy lunar', mod: { speed: -1, accel: 1, handling: 0, weight: 1 } },
  { id: 'manta', name: 'Manta', title: 'Una cuña con alas', mod: { speed: 0, accel: 0, handling: 1, weight: -1 } },
]
export interface TrackInfo { id: string; name: string; place: string; laps: number; color: string }
/** versión de los trazados: al cambiarlos sube, y los tiempos y fantasmas de los anteriores dejan de contar (no se borran) */
export const TRAZADO = 2
export const TRACKS: TrackInfo[] = [
  { id: 'saturno', name: 'Superóvalo Saturno', place: 'Colonia 7, anillo interior', laps: 3, color: '#12A7A0' },
  { id: 'glacial', name: 'Cometa Glacial', place: 'Cometa 41P, cara oculta', laps: 3, color: '#2B4BD8' },
  { id: 'fragua', name: 'Fragua de Ío', place: 'Astilleros de Ío', laps: 3, color: '#F0432A' },
  { id: 'kuiper', name: 'Neón Kuiper', place: 'Ciudad Kuiper, nivel 500', laps: 3, color: '#FF7DA8' },
  { id: 'infinita', name: 'Cinta Infinita', place: 'Donde se acaba el espacio', laps: 3, color: '#9B7BFF' },
]
export const ITEM = { NONE: 0, NITRO: 1, NITRO3: 2, DISCO: 3, COMETA: 4, PLASMA: 5, BURBUJA: 6, SINGULARIDAD: 7, PULSO: 8, MODO_COMETA: 9 } as const
export const ITEM_NAMES = ['', 'Nitro', 'Triple nitro', 'Tapacubos', 'Cometa', 'Plasma', 'Burbuja', 'Singularidad', 'Pulso', 'Modo cometa']

export interface Input { steer: number; gas: number; brake: number; drift: boolean; item: boolean; itemBack: boolean; lookBack: boolean
  /** hacia dónde voltear en el aire, sin suavizar: x derecha, y adelante (-1/0/1) */
  flipX: number; flipY: number }

export type Mode = 'gp' | 'quick' | 'trial' | 'online'
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra'
  master: number; music: number; sfx: number           // 0..1
  shake: boolean; blur: boolean; autoGas: boolean; tilt: boolean; showFps: boolean; mirror: boolean
}

// ---------- HUD (el juego lo rellena cada fotograma; objeto reutilizado, no guardar referencias) ----------
export interface TowerRow { slot: number; num: string; name: string; color: string; gapMs: number; isMe: boolean; finished: boolean; isBot: boolean }
export interface HudState { track: number;
  visible: boolean
  mode: Mode
  place: number; total: number
  lap: number; laps: number            // lap: 1..laps
  timeMs: number; bestLapMs: number; lapStartMs: number
  speed: number                        // km/h para mostrar
  speedNorm: number                    // 0..1.4 (1 = punta sin turbo)
  boost: number                        // 0..1 intensidad de turbo actual
  item: number; itemCount: number
  itemRoll: number                     // >0 mientras gira la ruleta (segundos que quedan)
  nuts: number                         // 0..10
  driftLevel: number; driftCharge: number  // nivel 0..3 ya alcanzado, y 0..1 hacia el siguiente
  drafting: number                     // 0..1 rebufo
  wrongWay: boolean
  atajo: number                        // metros hasta el muro del próximo atajo, con signo (- izquierda, + derecha); 0 = no hay
  atajoOk: boolean                     // llevas velocidad para romperlo, o ya está abierto
  countdown: number                    // 3,2,1 · 0 = GO recién dado · -1 = nada
  startRev: number                     // 0..1 aguja de la salida; ventana buena 0.62..0.82
  incoming: number                     // 0..1 proximidad de un cometa que te persigue
  airtime: number                      // segundos en el aire (0 en el suelo)
  tower: TowerRow[]                    // ordenada por puesto
  mapKarts: { x: number; y: number; color: string; isMe: boolean; place: number }[]  // coords normalizadas del minimapa
  /** nicks sobre los karts rivales: x,y 0..1 de pantalla, k escala, a opacidad (0 = fuera), d distancia a la cámara */
  tags: NameTag[]
  fps: number
}
export interface NameTag { slot: number; name: string; color: string; isBot: boolean; x: number; y: number; k: number; a: number; d: number }

export type HudEvent =
  | { t: 'finalLap' } | { t: 'lap'; lap: number; ms: number; best: boolean }
  | { t: 'finish'; place: number }
  | { t: 'trick'; name: string; level: number }           // 1..3
  | { t: 'boost'; kind: 'start' | 'drift1' | 'drift2' | 'drift3' | 'trick' | 'pad' | 'draft' | 'nitro' }
  | { t: 'hitBy'; name: string; item: number } | { t: 'youHit'; name: string; item: number }
  | { t: 'overtake'; name: string } | { t: 'fell' }

// ---------- Resultados / sala ----------
export interface ResultRow { slot: number; num: string; name: string; color: string; char: number; ms: number; bestLapMs: number; points: number; total: number; isMe: boolean; isBot: boolean; dnf: boolean }
export interface LobbyPlayer { slot: number; name: string; loadout: Loadout; ready: boolean; isMe: boolean; isHost: boolean; ping: number }
export interface LobbyState { code: string; isPublic: boolean; track: number; players: LobbyPlayer[]; maxPlayers: number; bots: boolean; startsInMs: number; phase: 'lobby' | 'race' | 'results' }
