// Mezcla compartida por el juego (index.ts) y el mezclador offline del tráiler (tools/audio/mix.ts).
import type { Sfx } from './contract'
/** Ganancias de bus con los volúmenes del usuario al máximo */
export const BUS = { music: 0.8, stem: 0.95, sfx: 1, voice: 1.05, engine: 0.29, crowd: 1.1, wind: 0.5 }
export interface SfxCfg { p: number; max: number; gap: number; rnd: number; duck?: number }
const D: SfxCfg = { p: 5, max: 3, gap: 0.03, rnd: 0.04 }
const C: Partial<Record<Sfx, Partial<SfxCfg>>> = {
  ui_move: { p: 3, rnd: 0.03 }, ui_ok: { p: 7, rnd: 0 }, ui_back: { p: 7, rnd: 0 }, ui_error: { p: 7, rnd: 0 }, ui_whoosh: { p: 4, rnd: 0.06 }, ui_start: { p: 9, rnd: 0, max: 1, duck: 0.45 },
  count: { p: 10, rnd: 0, max: 2, duck: 0.35 }, go: { p: 10, rnd: 0, max: 1, duck: 0.4 }, lap: { p: 8, rnd: 0, max: 1 }, final_lap: { p: 10, rnd: 0, max: 1, duck: 0.72 }, finish_win: { p: 10, rnd: 0, max: 1, duck: 0.8 }, finish_lose: { p: 10, rnd: 0, max: 1, duck: 0.75 },
  boost1: { p: 7, max: 3, duck: 0.12 }, boost2: { p: 8, max: 3, duck: 0.2 }, boost3: { p: 9, max: 2, duck: 0.3 }, pad: { p: 7, max: 3, duck: 0.12 }, land_hard: { p: 6 }, trick1: { p: 6, rnd: 0.01 }, trick2: { p: 7, rnd: 0.01 }, trick3: { p: 8, rnd: 0.01 },
  charge1: { p: 7, rnd: 0.01, max: 2 }, charge2: { p: 7, rnd: 0.01, max: 2 }, charge3: { p: 8, rnd: 0.01, max: 2 }, nut: { p: 5, max: 4, gap: 0.02, rnd: 0.01 }, roulette_tick: { p: 3, max: 2, rnd: 0.02 }, item_get: { p: 7, rnd: 0 },
  missile_launch: { p: 7, max: 3 }, missile_warn: { p: 9, rnd: 0, max: 1, gap: 0.09, duck: 0.15 }, explosion: { p: 9, max: 3, gap: 0.05, rnd: 0.07, duck: 0.45 }, blackhole: { p: 8, max: 2, duck: 0.35 }, pulse: { p: 9, max: 2, duck: 0.4 }, comet_mode: { p: 9, max: 2, duck: 0.3 },
  bump: { max: 4, gap: 0.05, rnd: 0.09 }, wall: { p: 6, gap: 0.09, rnd: 0.08 }, spinout: { p: 7 }, crowd_cheer: { p: 4, max: 2, rnd: 0.05 }, hop: { p: 4, rnd: 0.06 }, land_soft: { p: 4, rnd: 0.08 },
}
export const sfxCfg = (n: string): SfxCfg => { const c = C[n as Sfx]; return c ? { ...D, ...c } : D }
/** Caída con la distancia (m) de efectos y voces */
export const falloff = (d: number) => (d > 0 ? 1 / (1 + Math.pow(d / 13, 1.4)) : 1)
export const FINAL_RATE = 1.0595 // un semitono justo: la tonalidad sube con el tempo
