/** Motor de audio. Implementación: client/audio/index.ts → `export function createAudio(): GameAudio` */
export type Sfx =
  | 'ui_move' | 'ui_ok' | 'ui_back' | 'ui_error' | 'ui_whoosh' | 'ui_start'
  | 'count' | 'go' | 'lap' | 'final_lap' | 'finish_win' | 'finish_lose'
  | 'boost1' | 'boost2' | 'boost3' | 'pad' | 'hop' | 'land_soft' | 'land_hard' | 'trick1' | 'trick2' | 'trick3'
  | 'charge1' | 'charge2' | 'charge3' | 'nut' | 'nut_lose' | 'itembox' | 'roulette_tick' | 'item_get'
  | 'throw' | 'disco_bounce' | 'missile_launch' | 'missile_warn' | 'explosion' | 'plasma_drop' | 'plasma_hit'
  | 'shield_up' | 'shield_pop' | 'blackhole' | 'pulse' | 'comet_mode' | 'spinout' | 'bump' | 'wall' | 'fall' | 'respawn' | 'overtake' | 'crowd_cheer' | 'splash'
export type Voice = 'happy' | 'hit' | 'taunt' | 'trick' | 'win' | 'lose'
export type Music = 'menu' | 'saturno' | 'glacial' | 'fragua' | 'kuiper' | 'infinita' | 'results' | null

export interface EngineVoice {
  /** Llamado cada fotograma. rpm 0..1.3, load 0..1, boost 0..1, drift 0..1 (chirrido), air 0/1; dist en metros (0 = kart propio), pan -1..1, doppler factor ~0.8..1.25 */
  set(rpm: number, load: number, boost: number, drift: number, air: number, dist: number, pan: number, doppler: number): void
  stop(): void
}
export interface GameAudio {
  /** Llamar en el primer gesto del usuario */
  unlock(): void
  load(onProgress?: (p: number) => void): Promise<void>
  setVolumes(master: number, music: number, sfx: number): void
  play(name: Sfx, o?: { vol?: number; pitch?: number; pan?: number; dist?: number }): void
  voice(char: number, v: Voice, o?: { vol?: number; pan?: number; dist?: number }): void
  music(m: Music, o?: { fade?: number }): void
  /** Última vuelta: sube tempo/tono y capa extra */
  finalLap(on: boolean): void
  /** 0..1 capa de intensidad (turbo, cabeza de carrera) */
  intensity(v: number): void
  engine(char: number, kart: number, isMe: boolean): EngineVoice
  /** ambiente: público, viento. crowd 0..1, wind 0..1 */
  ambience(crowd: number, wind: number): void
  pause(on: boolean): void
}
