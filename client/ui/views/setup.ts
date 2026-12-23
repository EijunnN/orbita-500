import { CHARS, KARTS, TRACKS } from '../../../shared/types.ts'
import { chassis } from '../art/chassis.ts'
import { PORTRAIT_BG, portrait } from '../art/portraits.ts'
import { $, $$, type Ctx, type View, clamp, esc, fmt, goBtn, h, header, nickInput, outlinePath } from '../core.ts'
import { PAINTS, paintColors } from '../paints.ts'

const STATS: ['speed' | 'accel' | 'handling' | 'weight', string][] = [['speed', 'Punta'], ['accel', 'Aceleración'], ['handling', 'Manejo'], ['weight', 'Peso']]

export function driverView(c: Ctx): View {
  const el = h(`<section class="scr drv">
    <div class="drv-g">${CHARS.map((p, i) => `<button type="button" class="pt tape in" style="--i:${(i >> 1) + (i & 1)};--bg:${PORTRAIT_BG[i]}" aria-label="${p.name}">${portrait(i)}<b>${p.num}</b></button>`).join('')}</div>
    <div class="drv-n"><b class="drv-d"></b><h2></h2><p></p></div>
    <label class="nick in" style="--i:4"><span>Tu nick</span><input class="nick-i tape noskew" maxlength="12" placeholder="Escríbelo" autocomplete="off" spellcheck="false" enterkeyhint="done"></label>
    <div class="drv-i">
      <div class="bars">${STATS.map(([, l], i) => `<div class="bar in" style="--i:${i}"><span>${l}</span><i><u></u></i></div>`).join('')}</div>
      <div class="pick"><p class="pick-t"><b class="k-n"></b><span class="k-d"></span></p><div class="ks">${KARTS.map((k, i) => `<button type="button" class="kt tape in" style="--i:${i + 2}" aria-label="${k.name}">${chassis(i)}</button>`).join('')}</div></div>
      <div class="pick"><p class="pick-t"><b class="p-n"></b></p><div class="ps">${PAINTS.map((p, i) => `<button type="button" class="pn tape in" style="--i:${i / 2 + 4}" aria-label="${p.name}"><i></i></button>`).join('')}</div></div>
    </div></section>`)
  const back = () => { c.host.sfx('back'); c.go(c.flow.driverFrom, -1) }
  el.prepend(header('Elige piloto', back))
  const go = goBtn('Listo'); $(el, '.drv-i').append(go)
  const pts = $$(el, '.pt'), kts = $$(el, '.kt'), pns = $$(el, '.pn')
  const nameBox = $(el, '.drv-n'), num = $(el, '.drv-d'), nm = $(nameBox, 'h2'), tt = $(nameBox, 'p')
  const bars = $$(el, '.bar u'), nick = $<HTMLInputElement>(el, '.nick-i'), saveNick = nickInput(nick, c)
  const l = { ...c.host.loadout }
  const paint = (from: 'char' | 'kart' | 'paint' | '') => {
    const p = CHARS[l.char], k = KARTS[l.kart], [a, b] = paintColors(l.char, l.paint)
    el.style.setProperty('--k1', a); el.style.setProperty('--k2', b); el.style.setProperty('--c1', PORTRAIT_BG[l.char])
    pts.forEach((e, i) => e.classList.toggle('on', i === l.char)); kts.forEach((e, i) => e.classList.toggle('on', i === l.kart)); pns.forEach((e, i) => e.classList.toggle('on', i === l.paint))
    pns.forEach((e, i) => { const [x, y] = paintColors(l.char, i); e.style.setProperty('--a', x); e.style.setProperty('--b', y) })
    num.textContent = p.num; nm.textContent = p.name; nm.style.fontStretch = p.name.length > 4 ? '92%' : ''; tt.textContent = p.title
    $(el, '.k-n').textContent = k.name; $(el, '.k-d').textContent = k.title; $(el, '.p-n').textContent = PAINTS[l.paint].name
    STATS.forEach(([s], i) => { bars[i].style.transform = `scaleX(${clamp((p.stats[s] + k.mod[s]) / 6, 0.09, 1)})` })
    if (from === 'char') { nameBox.classList.remove('sw'); void nameBox.offsetWidth; nameBox.classList.add('sw') }
    if (from) c.host.previewLoadout({ ...l })
  }
  const done = () => { saveNick(); c.host.sfx('ok'); c.host.previewLoadout({ ...l }); c.go(c.flow.mode === 'online' ? c.flow.driverFrom : 'track') }
  pts.forEach((e, i) => c.focus.bind(e, { pick: true, focus: () => { if (l.char !== i) { l.char = i; paint('char') } }, ok: () => { c.host.sfx('ok'); if (l.char !== i) { l.char = i; paint('char') } if (!coarse()) c.focus.set(kts[l.kart], true) } }))
  kts.forEach((e, i) => c.focus.bind(e, { pick: true, focus: () => { if (l.kart !== i) { l.kart = i; paint('kart') } }, ok: () => { c.host.sfx('ok'); if (l.kart !== i) { l.kart = i; paint('kart') } if (!coarse()) c.focus.set(pns[l.paint], true) } }))
  pns.forEach((e, i) => c.focus.bind(e, { pick: true, focus: () => { if (l.paint !== i) { l.paint = i; paint('paint') } }, ok: () => { c.host.sfx('ok'); if (l.paint !== i) { l.paint = i; paint('paint') } if (!coarse()) c.focus.set(go, true) } }))
  c.focus.bind(go, { ok: done })
  const coarse = () => c.root.classList.contains('by-ptr')
  return {
    el, first: () => pts[l.char], back,
    leave() { saveNick(); nick.blur() },
    enter() { nick.value = c.host.playerName; Object.assign(l, c.host.loadout); go.querySelector('.go-t')!.textContent = c.flow.mode === 'online' ? 'Listo' : 'Al circuito'; paint('') ; c.host.previewLoadout({ ...l }) },
    nav(a) { if (a !== 'tabL' && a !== 'tabR') return false; const i = (l.char + (a === 'tabL' ? 7 : 1)) % 8; if (pts.includes(c.focus.cur!)) c.focus.set(pts[i]); else { l.char = i; c.host.sfx('move'); paint('char') } return true },
  }
}

export const DIFFS = ['Tranquila', 'Reñida', 'Feroz']

export function trackSvg(p: Float32Array, cls = ''): string {
  const d = outlinePath(p)
  // Meta: cuadros perpendiculares al primer tramo
  const ang = p.length > 3 ? Math.atan2(p[3] - p[1], p[2] - p[0]) * 57.3 : 0
  return `<svg class="tsvg ${cls}" viewBox="-9 -9 118 118" aria-hidden="true"><path class="t0" d="${d}"/><path class="t1" d="${d}" pathLength="1"/><path class="t2" d="${d}" pathLength="1"/><g transform="translate(${(p[0] * 100).toFixed(1)} ${(p[1] * 100).toFixed(1)}) rotate(${ang.toFixed(1)})"><path fill="#1B1A2E" d="M-4 -8H4V8H-4Z"/><path fill="#F7E8CC" d="M-3 -7H0V-3.500H-3ZM0 -3.500H3V0H0ZM-3 0H0V3.500H-3ZM0 3.500H3V7H0Z"/></g></svg>`
}

export function trackView(c: Ctx): View {
  const el = h(`<section class="scr trk">
    <div class="tk-d"><h2></h2><p class="tk-p"></p><dl class="tk-m"><div><dt>Tu mejor tiempo</dt><dd class="num"></dd></div></dl></div>
    <aside class="lb"><h3>Los más rápidos</h3><ol></ol></aside>
    <div class="tks">${TRACKS.map((t, i) => `<button type="button" class="tk tape in" style="--i:${i};--tc:${t.color}"><span class="tk-o">${trackSvg(c.host.trackOutline(i))}</span><span class="tk-n"><em>${i + 1}.ª</em>${t.name}</span></button>`).join('')}</div>
    <div class="tk-f"><div class="seg in" role="group" aria-label="Dificultad" style="--i:3"><span class="seg-l">Rivales</span>${DIFFS.map(d => `<button type="button" class="sg">${d}</button>`).join('')}</div></div></section>`)
  const back = () => { c.host.sfx('back'); c.go('driver', -1) }
  const hd = header('Elige circuito', back); el.prepend(hd)
  const go = goBtn('Correr'); $(el, '.tk-f').append(go)
  const tks = $$(el, '.tk'), sgs = $$(el, '.sg'), d = $(el, '.tk-d'), lb = $(el, '.lb ol')
  let req = 0
  const sel = (i: number, anim = true) => {
    c.flow.track = i
    const t = TRACKS[i]
    tks.forEach((e, k) => e.classList.toggle('on', k === i))
    el.style.setProperty('--tc', t.color)
    const sp = t.name.indexOf(' ')
    $(d, 'h2').innerHTML = `<span>${t.name.slice(0, sp)}</span><span>${t.name.slice(sp + 1)}</span>`
    $(d, '.tk-p').textContent = `${t.place}. ${t.laps} vueltas`
    const b = c.host.bestTime(i); $(d, 'dd').textContent = b ? fmt(b) : 'Sin estrenar'
    if (anim) { d.classList.remove('sw'); void d.offsetWidth; d.classList.add('sw') }
    if (c.flow.mode === 'trial') {
      const r = ++req; lb.innerHTML = '<li class="lb-e">Consultando la torre…</li>'
      c.host.leaderboard(i).then(rows => { if (r === req) lb.innerHTML = rows.length ? rows.slice(0, 5).map((x, k) => `<li style="--i:${k}"><b>${k + 1}</b><span class="lb-f" style="background:${PORTRAIT_BG[x.char] ?? ''}">${portrait(x.char)}</span><span class="lb-n">${esc(x.name)}</span><span class="num">${fmt(x.ms)}</span></li>`).join('') : '<li class="lb-e">Nadie ha marcado tiempo aquí. Todavía.</li>' }, () => { if (r === req) lb.innerHTML = '<li class="lb-e">Sin conexión con la torre.</li>' })
    }
  }
  const diff = (i: number) => { c.flow.diff = clamp(i, 0, 2) as 0 | 1 | 2; sgs.forEach((e, k) => { e.classList.toggle('on', k === c.flow.diff); e.setAttribute('aria-pressed', String(k === c.flow.diff)) }) }
  const start = () => { c.results = null; c.host.sfx('start'); c.host.startSolo({ mode: c.flow.mode as 'gp' | 'quick' | 'trial', track: c.flow.mode === 'gp' ? 0 : c.flow.track, difficulty: c.flow.diff }) }
  tks.forEach((e, i) => c.focus.bind(e, { pick: true, focus: () => { if (c.flow.track !== i) sel(i) }, ok: () => { if (c.root.classList.contains('by-ptr')) { c.host.sfx('ok'); sel(i) } else start() } }))
  sgs.forEach((e, i) => c.focus.bind(e, { ok: () => { c.host.sfx('ok'); diff(i) } }))
  c.focus.bind(go, { ok: start })
  return {
    el, back,
    first: () => (c.flow.mode === 'gp' ? go : tks[c.flow.track]),
    enter() {
      const gp = c.flow.mode === 'gp', trial = c.flow.mode === 'trial'
      el.classList.toggle('gp', gp); el.classList.toggle('trial', trial)
      $(hd, 'h1').textContent = gp ? 'Copa Órbita' : trial ? 'Contrarreloj' : 'Elige circuito'
      tks.forEach(e => { (e as HTMLButtonElement).disabled = gp })
      if (gp) c.flow.track = 0
      sel(c.flow.track, false); diff(c.flow.diff)
      if (gp) { $(d, 'h2').innerHTML = '<span>Cuatro</span><span>carreras</span>'; $(d, '.tk-p').textContent = 'Puntos en cada meta. Al final, podio.' }
    },
    nav(a) { if ((a !== 'tabL' && a !== 'tabR') || c.flow.mode === 'trial') return false; diff((c.flow.diff + (a === 'tabL' ? 2 : 1)) % 3); c.host.sfx('move'); return true },
  }
}
