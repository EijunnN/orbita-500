import { $, $$, type Ctx, type Nav, type View, h, ribbon } from '../core.ts'
import { logo } from '../art/logo.ts'

export function bootView(): View & { load(p: number, label?: string): void } {
  const el = h(`<section class="scr boot"><div class="boot-l">${logo(900)}</div><div class="boot-b"><span class="boot-t">Montando el circuito</span><b class="boot-n num">0 %</b><div class="boot-r"><i></i></div></div></section>`)
  const bar = $(el, '.boot-r i'), n = $(el, '.boot-n'), t = $(el, '.boot-t')
  return { el, load(p, label) { p = Math.max(0, Math.min(1, p)); bar.style.transform = `scaleX(${p})`; n.textContent = `${Math.round(p * 100)} %`; if (label) t.textContent = label } }
}

export function titleView(c: Ctx): View {
  const el = h(`<section class="scr title"><div class="title-l">${logo(1500)}</div><button type="button" class="press"><span class="press-p"></span><span class="press-t">Pulsa para correr</span></button></section>`)
  const start = () => { if (c.current() !== 'title') return; c.host.sfx('start'); c.go('mode') }
  el.addEventListener('click', start)
  return { el, nav: (a: Nav) => { if (a !== 'back') start(); return true }, back() {} }
}

export function modeView(c: Ctx): View {
  const el = h(`<section class="scr mode"><div class="mode-l in" style="--i:0">${logo(400)}</div><nav class="ribs"></nav><p class="desc in" style="--i:7"><span></span></p></section>`)
  const list = $(el, '.ribs'), desc = $(el, '.desc span')
  const defs: [string, string, () => void][] = [
    ['Copa', 'Cuatro circuitos seguidos. Gana quien suma más puntos.', () => solo('gp')],
    ['Carrera rápida', 'Eliges circuito y rivales. Tres vueltas y a otra cosa.', () => solo('quick')],
    ['Contrarreloj', 'Tú, la pista y el crono. Sin objetos ni excusas.', () => solo('trial')],
    ['En línea', 'Hasta ocho pilotos, con amigos o con quien aparezca.', () => { c.flow.mode = 'online'; c.go('online') }],
    ['Ajustes', 'Imagen, sonido y control.', () => { c.flow.optFrom = 'mode'; c.go('settings') }],
    ['Cómo se juega', 'Los controles y los cuatro trucos que ganan carreras.', () => { c.flow.optFrom = 'mode'; c.go('howto') }],
  ]
  const solo = (m: 'gp' | 'quick' | 'trial') => { c.flow.mode = m; c.flow.driverFrom = 'mode'; c.go('driver') }
  defs.forEach(([l, d, f], i) => {
    const b = ribbon(l, i, defs.length, i > 3 ? 'sm' : '')
    c.focus.bind(b, { ok: () => { c.host.sfx('ok'); f() }, focus: () => { desc.textContent = d; desc.classList.remove('sw'); void desc.offsetWidth; desc.classList.add('sw') } })
    list.append(b)
  })
  let last: HTMLElement | null = null
  return { el, first: () => last ?? $(el, '.rib'), leave() { last = c.focus.cur }, back() { c.host.sfx('back'); c.go('title', -1) } }
}

export function pauseView(c: Ctx): View {
  const el = h('<section class="scr pause"><div class="slab"></div><h1 class="pause-h in" style="--i:0">Pausa</h1><nav class="ribs"></nav></section>')
  const list = $(el, '.ribs')
  const resume = () => { c.host.sfx('ok'); c.host.resume(); if (c.current() === 'pause') c.go('race') }
  const defs: [string, string, () => void][] = [
    ['Seguir', '', resume],
    ['Reiniciar', 'solo', () => { c.host.sfx('ok'); c.host.restart(); if (c.current() === 'pause') c.go('race') }],
    ['Ajustes', '', () => { c.host.sfx('ok'); c.flow.optFrom = 'pause'; c.go('settings') }],
    ['Cómo se juega', '', () => { c.host.sfx('ok'); c.flow.optFrom = 'pause'; c.go('howto') }],
    ['Abandonar', '', () => { c.host.sfx('back'); if (c.flow.mode === 'online') c.host.leaveRoom(); c.host.quitToMenu() }],
  ]
  defs.forEach(([l, k, f], i) => { const b = ribbon(l, i, defs.length, k); c.focus.bind(b, { ok: f }); list.append(b) })
  return {
    el, first: () => $(el, '.rib'),
    enter() { for (const b of $$(el, '.rib.solo')) b.hidden = c.flow.mode === 'online' },
    back: resume,
  }
}
