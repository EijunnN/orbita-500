import { CHARS, TRACKS } from '../../../shared/types.ts'
import type { LobbyPlayer, LobbyState } from '../../../shared/types.ts'
import { icon } from '../art/icons.ts'
import { PORTRAIT_BG, portrait } from '../art/portraits.ts'
import { $, $$, type Ctx, type Nav, type View, esc, goBtn, h, header, ribbon } from '../core.ts'
import { trackSvg } from './setup.ts'

const ABC = 'BCDFGHJKLMNPQRSTVWXZ23456789' // el alfabeto de códigos del servidor

/** El juego escucha el teclado en window: mientras se escribe, las teclas no deben salir del campo. */
function typing(inp: HTMLInputElement, c: Ctx, ok: () => void): void {
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Escape') { inp.blur(); if (e.key !== 'Escape') c.focus.move(e.key === 'ArrowUp' ? 'up' : 'down'); e.preventDefault() }
    if (e.key === 'Enter') { ok(); e.preventDefault() }
    e.stopPropagation()
  })
  inp.addEventListener('keyup', e => e.stopPropagation())
}

export function onlineView(c: Ctx): View {
  const el = h(`<section class="scr onl">
    <nav class="ribs"></nav>
    <div class="code in" style="--i:3"><span class="code-l">Entrar con código</span>
      <label class="slots tape" aria-label="Código de sala, cuatro letras">${'<b></b>'.repeat(4)}<input class="slots-i" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go"></label></div>
    <div class="lic in" style="--i:2"><div class="lic-h">Licencia de piloto<b class="lic-n"></b></div><div class="lic-b"><span class="lic-f"></span><div class="lic-d"><label>Nombre<input class="lic-i tape noskew" maxlength="12" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><p class="lic-c"></p><button type="button" class="lic-x tape">Cambiar piloto</button></div></div></div></section>`)
  const back = () => { c.host.sfx('back'); c.go('mode', -1) }
  el.prepend(header('En línea', back))
  const list = $(el, '.ribs')
  const wait = (b: HTMLElement, f: () => void) => () => { c.host.sfx('ok'); if (el.classList.contains('busy')) return; busy(b); f() }
  let bt = 0
  const busy = (b: HTMLElement | null) => { el.classList.toggle('busy', !!b); $$(el, '.wait').forEach(e => e.classList.remove('wait')); b?.classList.add('wait'); clearTimeout(bt); if (b) bt = window.setTimeout(() => busy(null), 8000) }
  const q = ribbon('Partida rápida', 0, 2), r = ribbon('Crear sala', 1, 2)
  list.append(q, r)
  c.focus.bind(q, { ok: wait(q, () => c.host.quickMatch()) })
  c.focus.bind(r, { ok: wait(r, () => c.host.createRoom()) })
  const goC = goBtn('Entrar', 'sm'); $(el, '.code').append(goC)

  const slots = $(el, '.slots'), inp = $<HTMLInputElement>(el, '.slots-i'), cells = $$(slots, 'b')
  let edit = -1
  const show = () => { cells.forEach((b, i) => { b.textContent = inp.value[i] ?? ''; b.classList.toggle('at', edit >= 0 ? i === edit : document.activeElement === inp && i === Math.min(3, inp.value.length)) }); goC.classList.toggle('off', inp.value.length < 4) }
  const join = () => { if (inp.value.length < 4) { c.host.sfx('error'); slots.classList.remove('no'); void slots.offsetWidth; slots.classList.add('no'); c.focus.set(slots, true); return } inp.blur(); wait(goC, () => c.host.joinRoom(inp.value))() }
  inp.addEventListener('input', () => { const p = inp.value.length; inp.value = inp.value.toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '').slice(0, 4); edit = -1; show(); if (p >= 4 && inp.value.length === 4) { c.host.sfx('ok'); c.focus.set(goC, true) } })
  for (const e of ['focus', 'blur']) inp.addEventListener(e, () => { if (e === 'focus') c.focus.set(slots, true); show() })
  typing(inp, c, join)
  c.focus.bind(slots, { ok: () => { if (inp.value.length === 4 && edit < 0) join(); else if (c.root.classList.contains('by-ptr')) inp.focus(); else { edit = Math.min(3, inp.value.length); if (!inp.value[edit]) inp.value += ABC[0]; show() } } })
  c.focus.bind(goC, { ok: join })

  const name = $<HTMLInputElement>(el, '.lic-i')
  typing(name, c, () => name.blur())
  name.addEventListener('change', () => { const v = name.value.trim(); if (v) c.host.setPlayerName(v); name.value = c.host.playerName })
  c.focus.bind(name, {})
  name.addEventListener('blur', () => name.dispatchEvent(new Event('change')))
  const chg = $(el, '.lic-x')
  c.focus.bind(chg, { ok: () => { c.host.sfx('ok'); c.flow.driverFrom = 'online'; c.go('driver') } })
  return {
    el, first: () => inp.value.length === 4 ? goC : q, back() { if (edit >= 0) { edit = -1; show(); return } back() },
    enter() {
      busy(null); edit = -1
      const k = CHARS[c.host.loadout.char]
      name.value = c.host.playerName; $(el, '.lic-f').innerHTML = portrait(c.host.loadout.char); $(el, '.lic-f').style.background = PORTRAIT_BG[c.host.loadout.char]
      $(el, '.lic-n').textContent = k.num; $(el, '.lic-c').textContent = `${k.name}. ${k.title}`
      const u = new URLSearchParams(location.search).get('sala'); if (u && !inp.value) inp.value = u.toUpperCase().slice(0, 4)
      show()
    },
    leave() { busy(null); inp.blur(); name.blur() },
    nav(a: Nav) {
      if (edit < 0) return false
      const v = inp.value.split('')
      if (a === 'up' || a === 'down') { v[edit] = ABC[(Math.max(0, ABC.indexOf(v[edit])) + (a === 'up' ? 1 : ABC.length - 1)) % ABC.length]; c.host.sfx('move') }
      else if (a === 'right' || a === 'ok') { if (edit < 3) { edit++; v[edit] ??= ABC[0]; c.host.sfx('move') } else if (a === 'ok') { inp.value = v.join(''); edit = -1; show(); join(); return true } }
      else if (a === 'left') { if (edit > 0) edit-- } else if (a === 'back') edit = -1
      inp.value = v.join(''); show(); return true
    },
  }
}

export function lobbyView(c: Ctx): View & { set(l: LobbyState): void } {
  const el = h(`<section class="scr lob">
    <div class="lob-l">
      <div class="lob-c in" style="--i:0"><p class="lob-k"></p><div class="tiles">${'<b></b>'.repeat(4)}</div><div class="lob-s"><button type="button" class="sb tape">${icon('copy')}<span>Copiar enlace</span></button><button type="button" class="sb tape">${icon('share')}<span>Compartir</span></button></div></div>
      <div class="lob-t in" style="--i:1"><button type="button" class="ar tape" aria-label="Circuito anterior">${icon('left')}</button><div class="lob-m"></div><button type="button" class="ar tape" aria-label="Circuito siguiente">${icon('right')}</button></div>
    </div>
    <ol class="grid"></ol>
    <div class="lob-f"><p class="lob-w"></p></div>
    <div class="lob-n" hidden><b></b></div></section>`)
  const back = () => { c.host.sfx('back'); c.host.leaveRoom(); if (c.current() === 'lobby') c.go('online', -1) }
  const hd = header('Sala', back); el.prepend(hd)
  const foot = $(el, '.lob-f'), rdy = goBtn('Listo', 'rdy'), start = goBtn('Arrancar', 'arr'), drv = h<HTMLButtonElement>('<button type="button" class="sb tape">Cambiar piloto</button>')
  foot.append(drv, rdy, start)
  const [cp, sh] = $$(el, '.lob-s .sb'), [pl, pr] = $$(el, '.ar'), grid = $(el, '.grid'), big = $(el, '.lob-n')
  const url = () => `${location.origin}${location.pathname}?sala=${c.lobby?.code ?? ''}`
  const copy = async () => { try { await navigator.clipboard.writeText(url()); c.host.sfx('ok'); c.toast('Enlace copiado') } catch { c.host.sfx('error'); c.toast(`No se pudo copiar. El código es ${c.lobby?.code}`, 'error') } }
  c.focus.bind(cp, { ok: copy })
  c.focus.bind(sh, { ok: () => { navigator.share ? navigator.share({ title: 'Órbita 500', text: `Corre conmigo en la sala ${c.lobby?.code}`, url: url() }).catch(() => {}) : copy() } })
  const trk = (d: number) => () => { c.host.sfx('ok'); c.host.hostSetTrack(((c.lobby?.track ?? 0) + d + 4) % 4) }
  c.focus.bind(pl, { ok: trk(-1) }); c.focus.bind(pr, { ok: trk(1) })
  const me = () => c.lobby?.players.find(p => p.isMe)
  c.focus.bind(rdy, { ok: () => { c.host.sfx('ok'); c.host.setReady(!me()?.ready) } })
  c.focus.bind(start, { ok: () => { c.host.sfx('start'); c.host.hostStart() } })
  c.focus.bind(drv, { ok: () => { c.host.sfx('ok'); c.flow.driverFrom = 'lobby'; c.flow.mode = 'online'; c.go('driver') } })

  const rows: { key: string; el: HTMLElement }[] = []
  let ends = 0, tick = 0, lastN = -1, trackShown = -1
  const cell = (p: LobbyPlayer | undefined, i: number) => p
    ? `<span class="g-f" style="background:${PORTRAIT_BG[p.loadout.char]}">${portrait(p.loadout.char)}</span><span class="g-n"><b>${esc(p.name)}</b><small>${p.isMe ? (p.isHost ? 'Eres anfitrión' : 'Eres tú') : `${p.isHost ? 'Anfitrión. ' : ''}${p.ping} ms`}</small></span><span class="g-r">${p.ready ? icon('check') : ''}</span><em>${i + 1}</em>`
    : `<span class="g-n"><small>${c.lobby?.bots ? 'Libre o bot' : 'Plaza libre'}</small></span><em>${i + 1}</em>`
  const count = () => {
    const s = ends ? Math.ceil((ends - performance.now()) / 1000) : -1
    if (s === lastN) return
    lastN = s
    big.hidden = s < 0 || s > 10
    if (s >= 0 && s <= 10) { const b = $(big, 'b'); b.textContent = String(s); b.classList.remove('sw'); void b.offsetWidth; b.classList.add('sw'); if (s <= 3 && s > 0) c.host.sfx('count') }
    status()
  }
  const status = () => {
    const l = c.lobby; if (!l) return
    const w = l.players.filter(p => !p.ready).length
    $(el, '.lob-w').textContent = l.phase === 'race' ? 'Hay carrera en marcha. Entras en la siguiente' : ends && lastN >= 0 ? `Salida en ${lastN} s` : w ? `Falta${w > 1 ? 'n' : ''} ${w} por confirmar` : 'Parrilla completa'
  }
  return {
    el, back, first: () => rdy,
    enter() { tick = window.setInterval(count, 100); if (c.lobby) this.set(c.lobby) },
    leave() { clearInterval(tick) },
    set(l) {
      const host = !!l.players.find(p => p.isMe)?.isHost, m = l.players.find(p => p.isMe)
      $(hd, 'h1').textContent = l.isPublic ? 'Partida rápida' : 'Tu sala'
      $(el, '.lob-k').textContent = l.isPublic ? 'Pilotos en la sala' : 'Código de la sala'
      el.classList.toggle('pub', l.isPublic)
      $$(el, '.tiles b').forEach((b, i) => { const x = l.isPublic ? String(l.players.length).padStart(2, '0')[i] ?? '' : l.code[i] ?? ''; if (b.textContent !== x) b.textContent = x })
      for (let i = 0; i < l.maxPlayers; i++) {
        const p = l.players[i], key = p ? `${p.slot}|${p.name}|${p.loadout.char}|${p.ready}|${p.isHost}|${p.isMe}` : `-${l.bots}`
        let r = rows[i]
        if (!r) { r = rows[i] = { key: '', el: h(`<li class="gs in" style="--i:${i}"></li>`) }; grid.append(r.el) }
        if (r.key !== key) {
          const was = r.key; r.key = key; r.el.className = `gs in${p ? ' full' : ''}${p?.isMe ? ' me' : ''}${p?.ready ? ' ok' : ''}`; r.el.innerHTML = cell(p, i)
          if (was && p && was[0] === '-') { r.el.classList.add('new'); c.host.sfx('whoosh') }
        } else if (p && !p.isMe) { const s = $(r.el, 'small'), t = `${p.isHost ? 'Anfitrión. ' : ''}${p.ping} ms`; if (s.textContent !== t) s.textContent = t }
      }
      if (trackShown !== l.track) { trackShown = l.track; const t = TRACKS[l.track]; const b = $(el, '.lob-m'); b.style.setProperty('--tc', t.color); b.innerHTML = `<span>${trackSvg(c.host.trackOutline(l.track))}</span><b>${t.name}</b>` }
      pl.hidden = pr.hidden = !host || l.isPublic
      $(rdy, '.go-t').textContent = m?.ready ? 'Esperad' : 'Listo'; rdy.classList.toggle('on', !!m?.ready)
      start.hidden = !host || l.isPublic
      ends = l.startsInMs > 0 ? performance.now() + l.startsInMs : 0
      count(); status()
      if (c.current() === 'lobby' && c.focus.cur && c.focus.cur.offsetParent === null) c.focus.set(rdy, true)
    },
  }
}
