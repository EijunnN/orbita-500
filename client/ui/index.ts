import type { GameHost, GameUI, Screen } from './contract.ts'
import type { HudEvent, HudState, LobbyState } from '../../shared/types.ts'
import css from './ui.css' with { type: 'text' }
import { $, type Ctx, Focus, type Nav, type Results, type View, calm, h } from './core.ts'
import { createHud } from './hud.ts'
import { createTouch } from './touch.ts'
import { bootView, modeView, pauseView, titleView } from './views/start.ts'
import { driverView, trackView } from './views/setup.ts'
import { lobbyView, onlineView } from './views/online.ts'
import { howtoView, settingsView } from './views/options.ts'
import { cupView, resultsView } from './views/results.ts'

export { PAINTS, paintColors } from './paints.ts'

const FONTS = ['/fonts/anybody-italic-var.woff2', '/fonts/sofia-sans-xcond-var.woff2']
const BANDS = 7, STEP = 9, SLIDE = 125 // ms; tapa en 179, destapa en 179
const COVER = SLIDE + STEP * (BANDS - 1)
/** Orden de las pantallas: decide hacia dónde corre la cortinilla */
const DEPTH: Record<Screen, number> = { boot: 0, title: 1, mode: 2, online: 3, driver: 4, track: 5, lobby: 5, settings: 9, howto: 9, race: 6, pause: 7, results: 8, cupResults: 10 }

export function createUI(root: HTMLElement, host: GameHost): GameUI {
  for (const href of FONTS) if (!document.querySelector(`link[href="${href}"]`)) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous', href }))
  const style = document.createElement('style'); style.textContent = css; document.head.append(style)
  root.classList.add('orb')
  if (matchMedia('(pointer: coarse)').matches) root.classList.add('by-ptr')

  let current: Screen = 'boot', shown: Screen | null = null
  let lastTrack = -1

  const focus = new Focus(host)
  const ctx: Ctx = {
    host, root, focus, lobby: null, results: null,
    flow: { mode: 'gp', driverFrom: 'mode', optFrom: 'mode', track: 0, diff: 1 },
    current: () => current, go: (s, d) => show(s, d), toast: (m, k) => toast(m, k),
  }

  const hud = createHud(host)
  const askPause = () => { if (current !== 'race') return; host.sfx('back'); show('pause'); root.dispatchEvent(new CustomEvent('orbita:pause', { bubbles: true })) }
  const touch = createTouch(askPause)
  const race = h('<div class="race" hidden></div>')
  const turn = h('<div class="turn"><svg viewBox="0 0 100 100"><path d="M8 34H56V96H8Z" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round"/><path d="M62 6C82 8 94 22 94 44H100L86 62L72 44H80C80 28 74 22 62 20Z" fill="currentColor"/></svg><span>Gira el móvil para ver más pista</span></div>')
  race.append(touch.el, hud.el, turn)
  const stage = h('<div class="stage"></div>'), wipe = h(`<div class="wipe" aria-hidden="true">${'<i></i>'.repeat(BANDS)}</div>`)
  const tip = h('<div class="tip" aria-hidden="true"><span class="kb"><kbd>Intro</kbd>Elegir<kbd>Esc</kbd>Volver</span><span class="gp"><kbd class="a">A</kbd>Elegir<kbd class="b">B</kbd>Volver</span></div>')
  const toasts = h('<div class="toasts" role="status" aria-live="polite"></div>')
  root.append(race, stage, tip, wipe, toasts)

  const boot = bootView(), lobby = lobbyView(ctx), results = resultsView(ctx)
  const views: Partial<Record<Screen, View>> = {
    boot, title: titleView(ctx), mode: modeView(ctx), driver: driverView(ctx), track: trackView(ctx), online: onlineView(ctx), lobby,
    settings: settingsView(ctx), howto: howtoView(ctx), pause: pauseView(ctx), results, cupResults: cupView(ctx),
  }
  for (const v of Object.values(views)) { v.el.hidden = true; stage.append(v.el) }

  // ---------- Cambio de pantalla ----------
  const swap = () => {
    clearTimeout(swapT); swapT = 0
    if (shown === current) return
    const from = shown ?? 'boot', old = shown && views[shown], v = views[current]
    if (old) { old.leave?.(); old.el.hidden = true }
    shown = current
    root.dataset.s = current
    const inRace = current === 'race'
    race.hidden = !inRace
    if (!inRace) touch.release()
    if (inRace && from !== 'pause' && from !== 'settings' && from !== 'howto') { hud.reset(); lastTrack = -1; turn.classList.remove('run'); void turn.offsetWidth; turn.classList.add('run') }
    if (v) { v.enter?.(from); v.el.hidden = false; focus.enter(v.el, v.first?.() ?? null) } else { focus.enter(race, null); (document.activeElement as HTMLElement | null)?.blur?.() }
  }
  let swapT = 0, offT = 0
  const show = (s: Screen, dir?: 1 | -1) => {
    if (s === current && shown !== null) return
    const was = current
    current = s
    if (shown === null || was === 'boot' && s === 'boot') { swap(); return }
    // La pausa no espera a nadie: entra y sale sin cortinilla.
    if (was === 'pause' && s === 'race' || s === 'pause' && was === 'race') { swap(); return }
    if (s === 'race' && ctx.lobby && ctx.flow.mode !== 'online' && was === 'lobby') ctx.flow.mode = 'online'
    const d = dir ?? (DEPTH[s] < DEPTH[was] ? -1 : 1)
    wipe.dataset.d = String(d)
    wipe.classList.toggle('flag', s === 'race' || s === 'results' || s === 'cupResults')
    host.sfx('whoosh')
    clearTimeout(offT)
    // Si aún se está destapando, las franjas vuelven desde donde estén: son transiciones CSS.
    if (wipe.dataset.p !== 'in') { if (!wipe.dataset.p) { wipe.dataset.p = 'pre'; void wipe.offsetWidth } wipe.dataset.p = 'in' }
    const cover = calm.matches ? 90 : COVER
    if (!swapT) swapT = window.setTimeout(() => {
      swap()
      // Un par de fotogramas para que la pantalla nueva se pinte tapada
      window.setTimeout(() => {
        if (swapT) return
        wipe.dataset.p = 'out'
        offT = window.setTimeout(() => { delete wipe.dataset.p }, cover + 30)
      }, 24)
    }, cover)
  }

  const toast = (m: string, kind: 'info' | 'error' = 'info') => {
    const e = h(`<div class="toast ${kind}"><span class="to-p"></span><span class="to-t"></span></div>`); $(e, '.to-t').textContent = m
    while (toasts.children.length > 2) toasts.firstElementChild!.remove()
    toasts.append(e); setTimeout(() => e.classList.add('bye'), 3200); setTimeout(() => e.remove(), 3500)
    if (kind === 'error') host.sfx('error')
  }

  // ---------- Qué está usando el jugador ----------
  let lastKey = 0
  const mode = (m: 'by-ptr' | 'by-key' | 'by-pad') => { if (!root.classList.contains(m)) { root.classList.remove('by-ptr', 'by-key', 'by-pad'); root.classList.add(m) } }
  window.addEventListener('keydown', () => { lastKey = performance.now(); touch.state.active = false; root.classList.remove('is-touch'); mode('by-key') }, true)
  window.addEventListener('pointerdown', e => { mode('by-ptr'); const t = e.pointerType !== 'mouse'; if (t !== touch.state.active) { touch.state.active = t; root.classList.toggle('is-touch', t) } }, true)
  if (matchMedia('(pointer: coarse)').matches) { touch.state.active = true; root.classList.add('is-touch') }
  // Intro/Espacio llegan por nav(); el clic nativo del botón duplicaría la acción.
  const noClick = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLInputElement)) e.preventDefault() }
  root.addEventListener('keydown', noClick); root.addEventListener('keyup', noClick)
  root.addEventListener('contextmenu', e => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault() })
  for (const t of ['gesturestart', 'dblclick']) root.addEventListener(t, e => e.preventDefault())

  const nav = (a: Nav) => {
    if (performance.now() - lastKey > 120) { mode('by-pad'); touch.state.active = false; root.classList.remove('is-touch') }
    if (swapT) swap() // la pulsación es para la pantalla nueva
    const v = views[current]
    if (current === 'race') { if (a === 'back') askPause(); return }
    if (!v || v.nav?.(a)) return
    if (a === 'back') v.back?.()
    else if (a === 'ok') focus.ok()
    else if (a !== 'tabL' && a !== 'tabR') focus.move(a)
  }

  swap()
  return {
    get current() { return current }, set current(s) { show(s) },
    show, nav, toast, touch: touch.state,
    setLoading: boot.load,
    setLobby(l: LobbyState) { ctx.lobby = l; ctx.flow.mode = 'online'; lobby.set(l); if (current === 'online') show('lobby') },
    setResults(r: Results) { ctx.results = r; if (current === 'results') results.set(r) },
    hud(s: HudState) { if (current === 'race' && shown === 'race') { if (lastTrack < 0) { ctx.flow.mode = s.mode; lastTrack = 0; hud.setTrack(host.trackOutline(trackNow())) } hud.frame(s) } },
    event(e: HudEvent) { if (shown === 'race') hud.event(e) },
  }
  function trackNow(): number { return ctx.flow.mode === 'online' ? ctx.lobby?.track ?? 0 : ctx.flow.mode === 'gp' ? gpTrack() : ctx.flow.track }
  /** En copa la pista avanza con cada carrera; los resultados dicen por cuál íbamos. */
  function gpTrack(): number { const r = ctx.results; return r && r.mode === 'gp' && r.race < r.races ? (r.track + 1) % 4 : ctx.flow.track }
}
