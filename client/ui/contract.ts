import type { HudEvent, HudState, LobbyState, Loadout, Mode, ResultRow, Settings } from '../../shared/types'

export type Screen = 'boot' | 'title' | 'mode' | 'driver' | 'track' | 'online' | 'lobby' | 'settings' | 'howto' | 'race' | 'pause' | 'results' | 'cupResults'

/** Lo que la UI puede pedirle al juego. Lo implementa client/main.ts (y client/ui/mock.ts para pruebas). */
export interface GameHost {
  settings: Settings
  setSettings(p: Partial<Settings>): void
  loadout: Loadout
  /** La UI lo llama al resaltar piloto/chasis/pintura: el juego muestra el kart 3D en vivo detrás de la UI. */
  previewLoadout(l: Loadout): void
  playerName: string
  setPlayerName(n: string): void
  startSolo(o: { mode: 'gp' | 'quick' | 'trial'; track: number; difficulty: 0 | 1 | 2 }): void
  quickMatch(): void
  createRoom(): void
  joinRoom(code: string): void
  leaveRoom(): void
  setReady(r: boolean): void
  hostSetTrack(track: number): void
  hostStart(): void
  resume(): void
  restart(): void
  quitToMenu(): void
  /** Tras resultados: siguiente carrera de la copa o volver a la sala. */
  continueFromResults(): void
  /** Mejor tiempo guardado en local, ms o 0 */
  bestTime(track: number): number
  /** Clasificación mundial de contrarreloj */
  leaderboard(track: number): Promise<{ name: string; ms: number; char: number }[]>
  /** Efecto de sonido de interfaz */
  sfx(name: 'move' | 'ok' | 'back' | 'error' | 'whoosh' | 'start' | 'count' | 'go'): void
  /** Contorno del circuito, puntos 0..1 normalizados, para minimapas y tarjetas */
  trackOutline(track: number): Float32Array
  /** atajos en la misma escala que el contorno */
  trackCuts?(track: number): Float32Array[]
}

export interface GameUI {
  /** Avanza de pantalla (con transición). */
  show(s: Screen): void
  current: Screen
  setLoading(p: number, label?: string): void
  setLobby(l: LobbyState): void
  setResults(r: { rows: ResultRow[]; track: number; mode: Mode; race: number; races: number; isRecord: boolean; canContinue: boolean }): void
  /** Llamado cada fotograma durante la carrera; sin asignaciones ni reflow. */
  hud(s: HudState): void
  event(e: HudEvent): void
  toast(msg: string, kind?: 'info' | 'error'): void
  /** Navegación con mando/teclado reenviada por el juego */
  nav(a: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'tabL' | 'tabR'): void
  /** Entrada táctil; el juego la lee cada fotograma */
  touch: { active: boolean; steer: number; brake: boolean; drift: boolean; item: boolean; itemBack: boolean; flipX: number; flipY: number }
}
