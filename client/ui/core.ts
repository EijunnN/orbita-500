import type { GameHost, Screen } from './contract.ts'
import type { LobbyState, Mode, ResultRow } from '../../shared/types.ts'

export type Nav = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'tabL' | 'tabR'
export type Results = { rows: ResultRow[]; track: number; mode: Mode; race: number; races: number; isRecord: boolean; canContinue: boolean }

export interface View {
  el: HTMLElement
  /** Elemento con foco inicial */
  first?(): HTMLElement | null
  enter?(from: Screen): void
  leave?(): void
  /** true = consumido */
  nav?(a: Nav): boolean
  back?(): void
}

export interface Ctx {
  host: GameHost
  root: HTMLElement
  /** Datos del recorrido por los menús */
  flow: { mode: Mode; driverFrom: Screen; optFrom: Screen; track: number; diff: 0 | 1 | 2 }
  lobby: LobbyState | null
  results: Results | null
  current(): Screen
  go(s: Screen, dir?: 1 | -1): void
  focus: Focus
  toast(m: string, kind?: 'info' | 'error'): void
}

const tpl = document.createElement('template')
export function h<T extends HTMLElement = HTMLElement>(html: string): T { tpl.innerHTML = html.trim(); return tpl.content.firstElementChild as T }
export const $ = <T extends HTMLElement = HTMLElement>(r: ParentNode, s: string) => r.querySelector(s) as T
export const $$ = <T extends HTMLElement = HTMLElement>(r: ParentNode, s: string) => [...r.querySelectorAll(s)] as T[]
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const esc = (s: string) => s.replace(/[&<>"]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'))
export const calm = matchMedia('(prefers-reduced-motion: reduce)')

export function fmt(ms: number): string {
  if (!(ms > 0)) return '–:––.–––'
  ms = Math.round(ms)
  const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, k = ms % 1000
  return `${m}:${s < 10 ? '0' : ''}${s}.${k < 10 ? '00' : k < 100 ? '0' : ''}${k}`
}

/** Contorno 0..1 → atributo d en caja 100x100 */
export function outlinePath(p: Float32Array, abierto = false): string {
  let s = ''
  for (let i = 0; i + 1 < p.length; i += 2) s += `${i ? 'L' : 'M'}${(p[i] * 100).toFixed(1)} ${(p[i + 1] * 100).toFixed(1)}`
  return s ? s + (abierto ? '' : 'Z') : ''
}

interface Bind { /** enfocarlo ya lo elige: con el ratón hace falta clic, pasar por encima no cuenta */ pick?: boolean; ok?: () => void; adj?: (d: 1 | -1) => void; focus?: () => void }
const binds = new WeakMap<HTMLElement, Bind>()

/** Foco espacial para mando, teclado y ratón. Trabaja con offsets, así no le afectan las animaciones. */
export class Focus {
  cur: HTMLElement | null = null
  scope: HTMLElement | null = null
  private cursor = h('<div class="cur" aria-hidden="true"><i></i></div>')
  constructor(private host: GameHost) {
    window.addEventListener('resize', () => this.place(true))
  }
  bind(e: HTMLElement, b: Bind): void {
    binds.set(e, b)
    e.dataset.f = ''
    e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && !b.pick) this.set(e) })
    e.addEventListener('focus', () => this.set(e, true))
    if (b.ok) e.addEventListener('click', () => { this.set(e, true); b.ok!() })
  }
  enter(scope: HTMLElement, first: HTMLElement | null): void {
    this.scope = scope
    this.cur?.classList.remove('is-f')
    this.cur = null
    this.cursor.remove()
    if (first) this.set(first, true)
  }
  items(): HTMLElement[] {
    return this.scope ? $$(this.scope, '[data-f]').filter(e => e.offsetParent !== null && !(e as HTMLButtonElement).disabled) : []
  }
  set(e: HTMLElement | null, quiet = false): void {
    if (!e || e === this.cur || !this.scope?.contains(e)) return
    this.cur?.classList.remove('is-f')
    this.cur = e
    e.classList.add('is-f')
    if (document.activeElement !== e) e.focus({ preventScroll: true })
    const sc = e.closest('.scroll')
    if (sc) e.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' })
    if (!quiet) this.host.sfx('move')
    this.place(false)
    binds.get(e)?.focus?.()
  }
  private pos(e: HTMLElement): { x: number; y: number; w: number; h: number } {
    let x = 0, y = 0
    for (let n: HTMLElement | null = e; n && n !== this.scope; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop }
    return { x, y, w: e.offsetWidth, h: e.offsetHeight }
  }
  place(jump: boolean): void {
    const e = this.cur, c = this.cursor
    if (!e || !this.scope || !e.classList.contains('tape')) { c.remove(); return }
    const p = this.pos(e), fresh = c.parentElement !== this.scope
    if (fresh) this.scope.append(c)
    c.style.transitionDuration = jump || fresh ? '0s' : ''
    c.style.cssText += `;width:${p.w}px;height:${p.h}px;transform:translate(${p.x}px,${p.y}px)`
    c.classList.toggle('flat', e.classList.contains('noskew'))
  }
  ok(): void { const e = this.cur; if (e) { const b = binds.get(e); if (b?.ok) { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); b.ok() } else if (e instanceof HTMLInputElement) e.focus() } }
  move(a: 'up' | 'down' | 'left' | 'right'): void {
    const list = this.items()
    if (!this.cur || !list.includes(this.cur)) { this.set(list[0] ?? null); return }
    if ((a === 'left' || a === 'right') && binds.get(this.cur)?.adj) { binds.get(this.cur)!.adj!(a === 'left' ? -1 : 1); return }
    const o = this.pos(this.cur), ox = o.x + o.w / 2, oy = o.y + o.h / 2
    let best: HTMLElement | null = null, bs = 1e9
    for (const e of list) {
      if (e === this.cur) continue
      const p = this.pos(e), x = p.x + p.w / 2, y = p.y + p.h / 2
      const v = a === 'up' || a === 'down'
      const main = a === 'up' ? o.y - (p.y + p.h) : a === 'down' ? p.y - (o.y + o.h) : a === 'left' ? o.x - (p.x + p.w) : p.x - (o.x + o.w)
      const ctr = a === 'up' ? oy - y : a === 'down' ? y - oy : a === 'left' ? ox - x : x - ox
      if (ctr <= 1 || main < -Math.min(v ? o.h : o.w, v ? p.h : p.w) * 0.5) continue
      // hueco en el eje cruzado: 0 si se solapan
      const side = v ? Math.max(0, p.x - (o.x + o.w), o.x - (p.x + p.w)) : Math.max(0, p.y - (o.y + o.h), o.y - (p.y + p.h))
      const s = Math.max(0, main) + side * 3 + Math.abs(v ? x - ox : y - oy) * 0.25
      if (s < bs) { bs = s; best = e }
    }
    if (best) this.set(best)
  }
}

/** Botón-cinta: placa que sangra por el borde izquierdo con las tres franjas detrás. */
export const ribbon = (label: string, i: number, n: number, cls = '', extra = '') =>
  h<HTMLButtonElement>(`<button type="button" class="rib in ${cls}" style="--i:${i};--ri:${n - 1 - i}"><span class="rib-s"></span><span class="rib-p"></span><span class="rib-t">${label}</span>${extra}</button>`)
export const goBtn = (label: string, cls = '') => h<HTMLButtonElement>(`<button type="button" class="go in ${cls}"><span class="rib-s"></span><span class="go-p"></span><span class="go-t">${label}</span></button>`)

export function header(title: string, back: (() => void) | null): HTMLElement {
  const e = h(`<header class="hd">${back ? `<button type="button" class="hd-b" aria-label="Volver"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M44 14L8 50L44 86V62H92V38H44Z" fill="currentColor"/></svg></button>` : ''}<h1>${title}</h1></header>`)
  if (back) $(e, '.hd-b').addEventListener('click', back)
  return e
}

/** El juego escucha el teclado en window: mientras se escribe, las teclas no deben salir del campo. */
export function typing(inp: HTMLInputElement, c: Ctx, ok: () => void): void {
  inp.addEventListener('keydown', e => {
    const at = inp.selectionStart === inp.selectionEnd ? inp.selectionStart : -1
    const a = e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : e.key === 'ArrowLeft' && at === 0 ? 'left' : e.key === 'ArrowRight' && at === inp.value.length ? 'right' : ''
    if (a || e.key === 'Escape') { inp.blur(); if (a) c.focus.move(a); e.preventDefault() }
    if (e.key === 'Enter') { ok(); e.preventDefault() }
    e.stopPropagation()
  })
  inp.addEventListener('keyup', e => e.stopPropagation())
}

/** Campo del nick (pantalla de piloto y En línea). Devuelve la función que guarda lo escrito. */
export function nickInput(inp: HTMLInputElement, c: Ctx): () => void {
  const save = () => { const v = inp.value.replace(/[<>&"'`]/g, '').trim(); if (v && v !== c.host.playerName) c.host.setPlayerName(v); inp.value = c.host.playerName }
  typing(inp, c, () => { save(); c.host.sfx('ok'); inp.blur() })
  inp.addEventListener('blur', save)
  c.focus.bind(inp, {})
  return save
}
