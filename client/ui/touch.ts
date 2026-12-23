import type { GameUI } from './contract.ts'
import { icon } from './art/icons.ts'
import { $, clamp, h } from './core.ts'

export interface TouchUI { el: HTMLElement; state: GameUI['touch']; release(): void }

/** Volante flotante a la izquierda, botones a la derecha. Todo con Pointer Events y un dedo por control. */
export function createTouch(onPause: () => void): TouchUI {
  const el = h(`<div class="tc" aria-hidden="true">
    <div class="tc-l"><div class="wh"><div class="wh-t"></div><div class="wh-k">${icon('left')}${icon('right')}</div><div class="wh-v">${icon('up')}${icon('down')}</div></div></div>
    <button type="button" tabindex="-1" class="tb-p">${icon('pause')}</button>
    <button type="button" tabindex="-1" class="tb-b">Freno</button>
    <button type="button" tabindex="-1" class="tb-i"><span class="tb-a">${icon('down')}</span></button>
    <button type="button" tabindex="-1" class="tb-d">${icon('drift')}</button></div>`)
  const state: GameUI['touch'] = { active: false, steer: 0, brake: false, drift: false, item: false, itemBack: false, flipX: 0, flipY: 0 }
  const zone = $(el, '.tc-l'), wh = $(el, '.wh'), knob = $(el, '.wh-k').style
  let id = -1, x0 = 0, y0 = 0, rad = 70
  const steer = (x: number, y: number) => {
    let dx = x - x0
    // Si el pulgar se pasa del tope, el centro le sigue: cambiar de lado siempre es inmediato.
    if (dx > rad) { x0 = x - rad; dx = rad } else if (dx < -rad) { x0 = x + rad; dx = -rad }
    // Arriba y abajo no conducen: eligen hacia dónde voltea el kart en el aire (ocho direcciones).
    let dy = y - y0; if (dy > rad) { y0 = y - rad; dy = rad } else if (dy < -rad) { y0 = y + rad; dy = -rad }
    const m = Math.hypot(dx, dy), on = m > rad * 0.38
    state.flipX = on && Math.abs(dx) > m * 0.383 ? Math.sign(dx) : 0; state.flipY = on && Math.abs(dy) > m * 0.383 ? -Math.sign(dy) : 0
    const n = dx / rad, a = Math.abs(n), dead = 0.07
    state.steer = a < dead ? 0 : Math.sign(n) * Math.pow((a - dead) / (1 - dead), 1.25)
    knob.transform = `translate3d(${dx.toFixed(1)}px,${(dy * 0.45).toFixed(1)}px,0)`
  }
  zone.addEventListener('pointerdown', e => {
    if (id !== -1) return
    e.preventDefault(); id = e.pointerId; zone.setPointerCapture(id)
    const r = zone.getBoundingClientRect()
    rad = clamp(Math.min(innerWidth, innerHeight) * 0.18, 56, 104)
    x0 = clamp(e.clientX, r.left + rad * 0.9, r.right - rad * 0.4)
    const y = clamp(e.clientY, r.top + 40, r.bottom - 34); y0 = e.clientY
    wh.style.transform = `translate3d(${x0 - r.left}px,${y - r.top}px,0)`
    wh.classList.add('on'); steer(e.clientX, e.clientY)
  })
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) steer(e.clientX, e.clientY) })
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; state.steer = state.flipX = state.flipY = 0; knob.transform = ''; wh.classList.remove('on'); wh.style.transform = '' }
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(t, up)

  const holds: (() => void)[] = []
  const hold = (b: HTMLElement, set: (v: boolean) => void) => {
    let pid = -1
    const end = () => { pid = -1; b.classList.remove('dn'); set(false) }
    b.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; b.setPointerCapture(pid); b.classList.add('dn'); set(true); navigator.vibrate?.(8) })
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, e => { if (e.pointerId === pid) end() })
    holds.push(end)
  }
  hold($(el, '.tb-d'), v => { state.drift = v })
  hold($(el, '.tb-b'), v => { state.brake = v })

  // Objeto: toque = hacia delante; mantener o deslizar hacia abajo = hacia atrás. Se dispara al soltar (o al cumplirse el gesto).
  const it = $(el, '.tb-i')
  let ip = -1, iy = 0, ht = 0
  const pulse = (k: 'item' | 'itemBack') => { state[k] = true; setTimeout(() => { state[k] = false }, 90); navigator.vibrate?.(14) }
  const idone = () => { ip = -1; clearTimeout(ht); it.classList.remove('dn', 'bk') }
  const backw = () => { if (ip === -1) return; it.classList.add('bk'); pulse('itemBack'); ip = -1; clearTimeout(ht); setTimeout(idone, 160) }
  it.addEventListener('pointerdown', e => { e.preventDefault(); ip = e.pointerId; iy = e.clientY; it.setPointerCapture(ip); it.classList.add('dn'); ht = window.setTimeout(backw, 380) })
  it.addEventListener('pointermove', e => { if (e.pointerId === ip && e.clientY - iy > 26) backw() })
  it.addEventListener('pointerup', e => { if (e.pointerId === ip) { pulse('item'); idone() } })
  it.addEventListener('pointercancel', idone)

  $(el, '.tb-p').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation() })
  // Con otro dedo en el volante el navegador no genera «click»: se pausa al levantar el dedo.
  $(el, '.tb-p').addEventListener('pointerup', e => { e.stopPropagation(); onPause() })
  el.addEventListener('contextmenu', e => e.preventDefault())

  return { el, state, release() { id = -1; state.steer = state.flipX = state.flipY = 0; knob.transform = ''; wh.classList.remove('on'); wh.style.transform = ''; holds.forEach(f => f()); idone(); state.item = state.itemBack = false } }
}
