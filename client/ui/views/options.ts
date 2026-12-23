import type { Settings } from '../../../shared/types.ts'
import { TIPS, gamepad, keyboard, phone } from '../art/devices.ts'
import { svg } from '../art/svg.ts'
import { $, $$, type Ctx, type View, clamp, h, header } from '../core.ts'

const QS: [Settings['quality'], string][] = [['auto', 'Automática'], ['low', 'Baja'], ['medium', 'Media'], ['high', 'Alta'], ['ultra', 'Ultra']]
type B = 'shake' | 'blur' | 'autoGas' | 'tilt' | 'showFps' | 'mirror'
type V = 'master' | 'music' | 'sfx'

export function settingsView(c: Ctx): View {
  const el = h('<section class="scr set"><div class="set-w scroll"></div></section>')
  const back = () => { c.host.sfx('back'); c.go(c.flow.optFrom, -1) }
  el.prepend(header('Ajustes', back))
  const w = $(el, '.set-w'), ups: (() => void)[] = []
  let i = 0
  const col = (t: string) => { const e = h(`<div class="set-c"><h2 class="in" style="--i:${i++}">${t}</h2></div>`); w.append(e); return e }
  const row = (p: HTMLElement, l: string, ctl: string) => { const e = h(`<div class="row in" role="group" aria-label="${l}" tabindex="-1" style="--i:${i++}"><span class="row-p"></span><span class="row-l">${l}</span>${ctl}</div>`); p.append(e); return e }
  const pick = (p: HTMLElement) => {
    const e = row(p, 'Calidad', '<span class="stp"><button type="button" tabindex="-1" aria-label="Menos">◀</button><b></b><button type="button" tabindex="-1" aria-label="Más">▶</button></span>')
    $$(e, 'button').forEach((b, k) => { b.innerHTML = svg('0 0 100 100', k ? '<path d="M88 50L20 8V92Z" fill="currentColor"/>' : '<path d="M12 50L80 8V92Z" fill="currentColor"/>') })
    const mv = (d: number) => { const k = QS.findIndex(q => q[0] === c.host.settings.quality); c.host.setSettings({ quality: QS[(k + d + QS.length) % QS.length][0] }); c.host.sfx('ok'); up() }
    const up = () => { $(e, 'b').textContent = QS.find(q => q[0] === c.host.settings.quality)?.[1] ?? '' }
    $$(e, 'button').forEach((b, k) => b.addEventListener('click', () => mv(k ? 1 : -1)))
    ups.push(up); c.focus.bind(e, { adj: mv })
    e.addEventListener('keydown', () => {})
  }
  const vol = (p: HTMLElement, l: string, k: V) => {
    const e = row(p, l, `<span class="vol" role="slider" aria-label="${l}">${'<i></i>'.repeat(10)}</span>`), v = $(e, '.vol'), seg = $$(v, 'i')
    const up = () => { const n = Math.round(c.host.settings[k] * 10); seg.forEach((s, j) => s.classList.toggle('on', j < n)); v.setAttribute('aria-valuenow', String(n)) }
    const set = (n: number) => { n = clamp(n, 0, 10); if (n === Math.round(c.host.settings[k] * 10)) return; c.host.setSettings({ [k]: n / 10 }); c.host.sfx('move'); up() }
    const at = (ev: PointerEvent) => { const r = v.getBoundingClientRect(); set(Math.ceil((ev.clientX - r.left) / r.width * 10 - 0.15)) }
    v.addEventListener('pointerdown', ev => { v.setPointerCapture(ev.pointerId); at(ev) }); v.addEventListener('pointermove', ev => { if (ev.buttons) at(ev) })
    ups.push(up); c.focus.bind(e, { adj: d => set(Math.round(c.host.settings[k] * 10) + d) })
  }
  const tog = (p: HTMLElement, l: string, k: B) => {
    const e = row(p, l, '<span class="tg"><i></i><b>No</b><b>Sí</b></span>')
    const up = () => { e.classList.toggle('yes', c.host.settings[k]); e.setAttribute('aria-pressed', String(c.host.settings[k])) }
    const f = () => { c.host.setSettings({ [k]: !c.host.settings[k] }); c.host.sfx('ok'); up() }
    ups.push(up); c.focus.bind(e, { ok: f, adj: f }); e.setAttribute('role', 'button')
  }
  const a = col('Imagen'); pick(a); tog(a, 'Sacudida de cámara', 'shake'); tog(a, 'Desenfoque de velocidad', 'blur'); tog(a, 'Circuitos en espejo', 'mirror'); tog(a, 'Ver fotogramas', 'showFps')
  const s = col('Sonido'); vol(s, 'General', 'master'); vol(s, 'Música', 'music'); vol(s, 'Efectos', 'sfx')
  s.append(h(`<h2 class="in" style="--i:${i++}">Control</h2>`)); tog(s, 'Gas automático', 'autoGas'); tog(s, 'Girar inclinando el móvil', 'tilt')
  return { el, back, first: () => $(el, '.row'), enter() { ups.forEach(f => f()) } }
}

export function howtoView(c: Ctx): View {
  const T: [string, string][] = [['Teclado', keyboard()], ['Mando', gamepad()], ['Táctil', phone()], ['Técnica', `<div class="tips">${TIPS.map(([t, d, a]) => `<figure>${svg('0 -8 200 128', a)}<figcaption><b>${t}</b>${d}</figcaption></figure>`).join('')}</div>`]]
  const el = h(`<section class="scr how"><div class="tabs">${T.map(([t], i) => `<button type="button" class="tb tape in" style="--i:${i}">${t}</button>`).join('')}</div><div class="sheet in" style="--i:2">${T.map(([, b]) => `<div class="pane" hidden>${b}</div>`).join('')}</div></section>`)
  const back = () => { c.host.sfx('back'); c.go(c.flow.optFrom, -1) }
  el.prepend(header('Cómo se juega', back))
  const tb = $$(el, '.tb'), pn = $$(el, '.pane')
  let cur = matchMedia('(pointer: coarse)').matches ? 2 : 0
  const sel = (i: number) => { cur = (i + 4) % 4; tb.forEach((e, k) => e.classList.toggle('on', k === cur)); pn.forEach((e, k) => { e.hidden = k !== cur }) }
  tb.forEach((e, i) => c.focus.bind(e, { pick: true, focus: () => sel(i), ok: () => { c.host.sfx('move'); sel(i) } }))
  return { el, back, first: () => tb[cur], enter() { sel(cur) }, nav(a) { if (a !== 'tabL' && a !== 'tabR') return false; c.focus.set(tb[(cur + (a === 'tabL' ? 3 : 1)) % 4]); return true } }
}
