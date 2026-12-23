import type { GameHost } from './contract.ts'
import type { HudEvent, HudState, TowerRow } from '../../shared/types.ts'
import { ITEM } from '../../shared/types.ts'
import { icon, itemIcon } from './art/icons.ts'
import { $, $$, calm, fmt, h, outlinePath } from './core.ts'

// ---------- Tablas: todo lo que hud() escribe en el DOM ya existe como cadena ----------
const tab = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i))
const NUM = tab(1000, String)
const S2 = tab(60, i => (i < 10 ? '0' : '') + i)
const GAP = tab(1000, i => `+${Math.floor(i / 10)}.${i % 10}`)
const PCT = tab(101, i => String(i / 100))
const SCX = tab(101, i => `scaleX(${i / 100})`)
const ROT = tab(361, i => `rotate(${i / 2}deg)`)            // 0..180 en medios grados
const ROW = tab(16, i => `translate3d(0,${i * 100}%,0)`)
const MAPN = 480, MAPR = 2.4                                 // lado del minimapa en rem (el móvil lo escala entero)
const MX = tab(MAPN + 1, i => `translateX(${((i / MAPN) * MAPR).toFixed(4)}rem)`)
const MY = tab(MAPN + 1, i => `0 ${((i / MAPN) * MAPR).toFixed(4)}rem`)
const ROLLN = 180
const ROLL = tab(ROLLN, i => `translate3d(0,${(-(i / ROLLN) * 90).toFixed(3)}%,0)`)  // 9 iconos + el primero repetido
const REV = tab(201, i => `translate3d(${(i / 200) * 100}%,0,0)`)
const COM = tab(51, i => `translate3d(0,${((1 - i / 50) * 0.5).toFixed(3)}rem,0)`)

const MAXR = 12
const SPRING: KeyframeAnimationOptions = { duration: 420, easing: 'cubic-bezier(.2,1.7,.4,1)' }

interface Row { el: HTMLElement; st: CSSStyleDeclaration; gap: Text; name: Text; num: HTMLElement; pos: number; slot: number; gapV: number; label: string; me: boolean; color: string; flash: HTMLElement }

export interface Hud {
  el: HTMLElement
  frame(s: HudState): void
  event(e: HudEvent): void
  setTrack(outline: Float32Array, cuts?: Float32Array[]): void
  reset(): void
}

export function createHud(host: GameHost): Hud {
  const el = h(`<div class="hud" aria-hidden="true"><div class="nps"></div>
    <div class="tw"><div class="tw-h"><span class="tw-l">Vuelta <b>1</b><i>/3</i></span><span class="tw-c"><b class="c1">0</b><u>:</u><b class="c2">00</b><u>.</u><b class="c1">0</b></span></div><div class="tw-b"><div class="tw-p"></div><div class="tw-r"></div></div></div>
    <div class="pl"><b class="pl-n">1</b><span class="pl-o">º</span><span class="pl-t">/8</span></div>
    <div class="it"><div class="it-b"></div><div class="it-w"><div class="it-r">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 1].map(i => `<span>${itemIcon(i)}</span>`).join('')}</div><div class="it-i">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<span>${itemIcon(i)}</span>`).join('')}</div></div><b class="it-c">3</b></div>
    <div class="mp"><svg viewBox="0 0 100 100"><path class="m0"/><path class="m2"/><path class="m1"/></svg><div class="mp-k"></div></div>
    <div class="nt">${icon('nut')}<b>0</b></div>
    <div class="sp"><div class="sp-x"></div><div class="sp-a"><svg class="sp-s" viewBox="0 0 200 100"></svg><div class="sp-c"></div><svg class="sp-o" viewBox="0 0 200 100"></svg></div><div class="sp-h"></div><b class="sp-n">0</b><span class="sp-k">km/h</span></div>
    <div class="df"><span class="df-l">Rebufo</span><i><u></u></i></div><div class="lo"><div class="dr"><i class="d1"><u></u></i><i class="d2"><u></u></i><i class="d3"><u></u></i></div></div>
    <div class="cm"><div class="cm-b"></div><div class="cm-i">${itemIcon(ITEM.COMETA)}</div></div>
    <div class="ww"><div class="ww-p"></div>${icon('uturn')}<span>Dirección contraria</span></div>
    <div class="aj"><div class="aj-p"></div><i>${'<svg viewBox="0 0 10 16"><path d="M0 0h4l6 8-6 8H0l6-8z"/></svg>'.repeat(3)}</i><b>Atajo</b><span><u>120</u> m</span><em class="aj-a">Coge turbo</em><em class="aj-b">¡Embístelo!</em></div>
    <div class="st"><div class="st-t"><div class="st-l"><i><u></u></i><i><u></u></i><i><u></u></i></div></div><div class="st-r"><span class="st-z">Turbo</span><div class="st-n"><i></i></div></div></div>
    <div class="fd"><div class="fd-i"></div><div class="fd-i"></div></div>
    <div class="ev"></div>
    <div class="fps">60</div></div>`)

  // ---------- Torre ----------
  const tw = $(el, '.tw'), posBox = $(el, '.tw-p'), rowBox = $(el, '.tw-r')
  posBox.innerHTML = tab(MAXR, i => `<b>${i + 1}</b>`).join('')
  const posN = $$(posBox, 'b')
  const rows: Row[] = [], bySlot: (Row | undefined)[] = []
  let shown = -1
  const mkRow = (slot: number): Row => {
    const e = h('<div class="tr"><span class="tr-n"></span><span class="tr-m"> </span><span class="tr-g"> </span><i class="tr-f"></i></div>')
    rowBox.append(e)
    const r: Row = { el: e, st: e.style, gap: $(e, '.tr-g').firstChild as Text, name: $(e, '.tr-m').firstChild as Text, num: $(e, '.tr-n'), pos: -1, slot, gapV: -9, label: '', me: false, color: '', flash: $(e, '.tr-f') }
    rows.push(r); bySlot[slot] = r
    return r
  }
  const flashK = [{ opacity: 0.5 }, { opacity: 0 }]
  let rr = 0
  const tower = (t: TowerRow[]) => {
    const n = t.length < MAXR ? t.length : MAXR
    if (n !== shown) { shown = n; for (let i = 0; i < MAXR; i++) posN[i].hidden = i >= n; for (const r of rows) r.el.hidden = true; for (const r of rows) r.pos = -1; tw.style.setProperty('--n', NUM[n]) }
    for (let i = 0; i < n; i++) {
      const d = t[i], r = bySlot[d.slot] ?? mkRow(d.slot)
      if (r.pos !== i) {
        if (r.pos < 0) { r.st.transition = 'none'; r.el.hidden = false; r.st.transform = ROW[i]; void r.el.offsetWidth; r.st.transition = '' }
        else { r.st.transform = ROW[i]; r.flash.className = i < r.pos ? 'tr-f up' : 'tr-f'; r.flash.animate(flashK, 420); r.st.zIndex = i < r.pos ? '2' : '1' }
        r.pos = i
      }
      if (r.label !== d.name) { r.label = d.name; r.name.nodeValue = d.name; r.num.textContent = d.num }
      if (r.color !== d.color) { r.color = d.color; r.num.style.background = d.color; r.num.style.color = lum(d.color) > 0.5 ? '#1B1A2E' : '#F7E8CC' }
      if (r.me !== d.isMe) { r.me = d.isMe; r.el.classList.toggle('me', d.isMe) }
    }
    // Una fila de diferencias por fotograma: nadie lee 60 decimales por segundo.
    if (n) {
      rr = rr + 1 < n ? rr + 1 : 0
      const d = t[rr], r = bySlot[d.slot]!
      const v = d.finished ? -2 : rr === 0 ? -1 : d.gapMs < 0 ? 0 : d.gapMs >= 99900 ? 999 : (d.gapMs / 100) | 0
      if (v !== r.gapV) { r.gapV = v; r.gap.nodeValue = v === -2 ? 'Meta' : v === -1 ? 'Líder' : GAP[v] }
    }
  }

  // ---------- Nicks sobre los karts ----------
  // Primero las personas y luego de cerca a lejos: el que pisaría a otro ya puesto se desvanece, para que nunca haya dos letreros encima.
  interface Tag { e: HTMLElement; st: CSSStyleDeclaration; tx: Text; key: string; w: number; h: number; a: number; o: number; on: boolean; tf: string; x: number; y: number; z: number }
  const npBox = $(el, '.nps'), tags: Tag[] = [], ord: number[] = [], OP = tab(21, i => String(i / 20))
  let vw = 0, vh = 0, meas = true
  const pri = (d?: HudState['tags'][0]) => d ? d.d + (d.isBot ? 1000 : 0) : 1e9
  addEventListener('resize', () => { meas = true })
  const names = (t: HudState['tags']) => {
    const n = t.length
    for (let i = 0; i < n; i++) {
      let g = tags[i]
      if (!g) { const e = h('<div class="np"><i></i><span> </span></div>'); npBox.append(e); g = tags[i] = { e, st: e.style, tx: $(e, 'span').firstChild as Text, key: '', w: 0, h: 0, a: 0, o: -1, on: true, tf: '', x: 0, y: 0, z: -1 }; ord[i] = i }
      const d = t[i]
      if (g.key !== d.name + d.color + d.isBot) { g.key = d.name + d.color + d.isBot; g.tx.nodeValue = d.name; ($(g.e, 'i') as HTMLElement).style.background = d.color; g.e.className = d.isBot ? 'np' : 'np hu'; meas = true }
    }
    if (meas) { meas = false; vw = innerWidth; vh = innerHeight; for (const g of tags) { g.w = g.e.offsetWidth; g.h = g.e.offsetHeight } }
    if (ord.length > tags.length) ord.length = tags.length
    for (let i = 1; i < n; i++) { const o = ord[i]; let j = i - 1; while (j >= 0 && pri(t[ord[j]]) > pri(t[o])) { ord[j + 1] = ord[j]; j-- } ord[j + 1] = o }
    for (let i = 0; i < tags.length; i++) {
      const k = ord[i], g = tags[k], d = t[k]
      let to = d ? d.a : 0
      if (to > 0) {
        g.x = d.x * vw; g.y = d.y * vh; const m = g.a < 0.5 ? 6 : 0
        for (let j = 0; j < i; j++) { const q = tags[ord[j]], b = t[ord[j]]; if (!b || !q.on || b.a <= 0) continue; if (Math.abs(q.x - g.x) < (q.w * b.k + g.w * d.k) / 2 + m && Math.abs((q.y - q.h * b.k / 2) - (g.y - g.h * d.k / 2)) < (q.h * b.k + g.h * d.k) / 2 + m) { to = 0; break } }
      }
      g.on = to > 0
      g.a += (to - g.a) * (to > g.a ? 0.16 : 0.3); if (g.a < 0.02) g.a = 0
      const o = (g.a * 20 + 0.5) | 0
      if (o !== g.o) { g.o = o; g.st.opacity = OP[o] }
      if (o && d) { const f = `translate3d(${(g.x - g.w / 2).toFixed(1)}px,${(g.y - g.h).toFixed(1)}px,0) scale(${d.k.toFixed(2)})`; if (f !== g.tf) { g.tf = f; g.st.transform = f } }
    }
  }

  // ---------- Referencias y último valor escrito ----------
  const T = (s: string) => $(el, s).firstChild as Text
  const S = (s: string) => $(el, s).style
  const lapN = T('.tw-l b'), lapT = T('.tw-l i'), [tm, ts, td] = $$(el, '.tw-c b').map(b => b.firstChild as Text)
  const plEl = $(el, '.pl'), plN = T('.pl-n'), plNe = $(el, '.pl-n'), plT = T('.pl-t')
  const itEl = $(el, '.it'), itR = S('.it-r'), itW = $(el, '.it-w'), itSp = $$(el, '.it-i span'), itC = $(el, '.it-c'), itCt = itC.firstChild as Text
  const spN = T('.sp-n'), spC = S('.sp-c'), spH = S('.sp-h'), spX = S('.sp-x')
  const nt = $(el, '.nt'), ntN = $(nt, 'b').firstChild as Text
  const dr = $(el, '.dr'), dU = $$(dr, 'u').map(u => u.style), dI = $$(dr, 'i')
  const df = S('.df'), dfU = S('.df u')
  const cm = $(el, '.cm'), cmS = cm.style, cmI = S('.cm-i')
  const aj = $(el, '.aj'), ajN = T('.aj u'), ww = $(el, '.ww'), st = $(el, '.st'), stL = $$(el, '.st-l i'), stN = S('.st-n')
  const fps = $(el, '.fps'), fpsT = fps.firstChild as Text
  const mk = $(el, '.mp-k'), m0 = $(el, '.m0'), m1 = $(el, '.m1'), m2 = $(el, '.m2')

  arcs($(el, '.sp-s'), $(el, '.sp-o'))

  let L: Record<string, number>
  const fresh = () => ({ lap: -1, laps: -1, m: -1, s: -1, d: -1, place: -1, total: -1, item: -1, count: -1, roll: 0, rollI: -1, kmh: -1, arc: -1, boost: -1, nuts: -1, dl: -1, dc: -1, dOn: 0, draft: -1, inc: -1, incL: -1, ww: 0, aj: 0, ajM: -1, cd: -9, rev: -1, fps: -1, tick: 0, frame: 0, vis: 1 })
  L = fresh()

  // ---------- Minimapa ----------
  interface Dot { st: CSSStyleDeclaration; el: HTMLElement; x: number; y: number; c: string; me: boolean }
  const dots: Dot[] = []
  const map = (k: HudState['mapKarts']) => {
    for (let i = 0; i < k.length; i++) {
      const q = k[i]
      let d = dots[i]
      if (!d) { const e = h('<i></i>'); mk.append(e); d = dots[i] = { st: e.style, el: e, x: -1, y: -1, c: '', me: false } }
      const x = q.x <= 0 ? 0 : q.x >= 1 ? MAPN : (q.x * MAPN) | 0, y = q.y <= 0 ? 0 : q.y >= 1 ? MAPN : (q.y * MAPN) | 0
      if (x !== d.x) { d.x = x; d.st.transform = MX[x] }
      if (y !== d.y) { d.y = y; d.st.translate = MY[y] }
      if (q.color !== d.c) { d.c = q.color; d.st.backgroundColor = q.color }
      if (q.isMe !== d.me) { d.me = q.isMe; d.el.className = q.isMe ? 'me' : '' }
    }
    for (let i = k.length; i < dots.length; i++) if (dots[i].x !== -2) { dots[i].x = -2; dots[i].st.transform = 'scale(0)' }
  }

  const frame = (s: HudState) => {
    const l = L
    if (s.visible !== (l.vis === 1)) { l.vis = s.visible ? 1 : 0; el.classList.toggle('off', !s.visible) }
    if (!s.visible) return
    l.frame = (l.frame + 1) & 1023

    if (s.lap !== l.lap) { l.lap = s.lap; lapN.nodeValue = NUM[s.lap < s.laps ? s.lap : s.laps] }
    if (s.laps !== l.laps) { l.laps = s.laps; lapT.nodeValue = '/' + s.laps }
    const t = s.timeMs > 0 ? s.timeMs : 0, d = ((t / 100) | 0) % 10
    if (d !== l.d) {
      l.d = d; td.nodeValue = NUM[d]
      const sec = ((t / 1000) | 0) % 60; if (sec !== l.s) { l.s = sec; ts.nodeValue = S2[sec] }
      const m = (t / 60000) | 0; if (m !== l.m) { l.m = m; tm.nodeValue = NUM[m] }
    }

    if (s.place !== l.place) {
      const up = s.place < l.place, first = l.place < 0
      l.place = s.place; plN.nodeValue = NUM[s.place]; plEl.classList.toggle('p1', s.place === 1)
      if (!first) placeAnim(up)
    }
    if (s.total !== l.total) { l.total = s.total; plT.nodeValue = '/' + s.total; el.classList.toggle('alone', s.total <= 1) }

    tower(s.tower)
    names(s.tags)
    map(s.mapKarts)

    // Objeto
    if (s.itemRoll > 0) {
      if (!l.roll) { l.roll = 1; itEl.classList.add('roll'); itEl.classList.remove('has') }
      // Rápida al principio, frena al final
      const left = s.itemRoll, i = (((left * left * 1.1 + left * 1.3) * ROLLN / 2.2) | 0) % ROLLN
      if (i !== l.rollI) { l.rollI = i; itR.transform = ROLL[i] }
    } else {
      const was = l.roll
      if (was) { l.roll = 0; itEl.classList.remove('roll') }
      if (s.item !== l.item || was) {
        if (l.item > 0) itSp[l.item - 1].className = ''
        l.item = s.item
        if (s.item > 0) itSp[s.item - 1].className = 'on'
        itEl.classList.toggle('has', s.item > 0)
        if (s.item > 0) itW.animate(popK, SPRING)
      }
    }
    if (s.itemCount !== l.count) { l.count = s.itemCount; itC.classList.toggle('on', s.itemCount > 1); if (s.itemCount > 1) itCt.nodeValue = NUM[s.itemCount] }

    // Velocidad: el número a ~20 Hz, el arco siempre
    if ((l.frame & 3) === 0) { const k = s.speed <= 0 ? 0 : s.speed > 999 ? 999 : s.speed | 0; if (k !== l.kmh) { l.kmh = k; spN.nodeValue = NUM[k] } }
    const a = s.speedNorm <= 0 ? 0 : s.speedNorm >= 1.4 ? 360 : (s.speedNorm * (360 / 1.4)) | 0
    if (a !== l.arc) { l.arc = a; spC.transform = ROT[a]; spH.transform = ROT[a > 344 ? 344 : a] }
    const b = s.boost <= 0 ? 0 : s.boost >= 1 ? 100 : (s.boost * 100) | 0
    if (b !== l.boost) { l.boost = b; spX.opacity = PCT[b] }
    if (s.nuts !== l.nuts) { const more = s.nuts > l.nuts && l.nuts >= 0; l.nuts = s.nuts; ntN.nodeValue = NUM[s.nuts]; nt.classList.toggle('max', s.nuts >= 10); if (more) nt.animate(popK, SPRING) }

    // Derrape
    const on = s.driftLevel > 0 || s.driftCharge > 0 ? 1 : 0
    if (on !== l.dOn) { l.dOn = on; dr.classList.toggle('on', on === 1) }
    if (on) {
      const c = s.driftCharge <= 0 ? 0 : s.driftCharge >= 1 ? 100 : (s.driftCharge * 100) | 0
      if (c !== l.dc || s.driftLevel !== l.dl) {
        for (let i = 0; i < 3; i++) dU[i].transform = SCX[i < s.driftLevel ? 100 : i === s.driftLevel ? c : 0]
        if (s.driftLevel > l.dl && s.driftLevel > 0) dI[s.driftLevel - 1].animate(cellK, SPRING)
        l.dc = c; l.dl = s.driftLevel
      }
    } else if (l.dl !== 0) l.dl = 0

    const w = s.drafting <= 0 ? 0 : s.drafting >= 1 ? 100 : (s.drafting * 100) | 0
    if (w !== l.draft) { if ((w > 4) !== (l.draft > 4)) df.opacity = w > 4 ? '1' : '0'; l.draft = w; dfU.transform = SCX[w] }

    const inc = s.incoming <= 0 ? 0 : s.incoming >= 1 ? 50 : (s.incoming * 50) | 0
    if (inc !== l.inc) {
      l.inc = inc; cmI.transform = COM[inc]
      const lv = inc === 0 ? 0 : inc < 20 ? 1 : inc < 36 ? 2 : 3
      if (lv !== l.incL) { l.incL = lv; cmS.opacity = lv ? '1' : '0'; cm.className = CMC[lv] }
    }
    const wr = s.wrongWay ? 1 : 0
    if (wr !== l.ww) { l.ww = wr; ww.classList.toggle('on', wr === 1) }

    // Atajo a la vista: lado, metros (de cinco en cinco) y si ya llevas velocidad para romper el muro
    const aw = s.atajo === 0 ? 0 : (s.atajo < 0 ? 1 : 2) + (s.atajoOk ? 2 : 0)
    if (aw !== l.aj) { if (!l.aj) host.sfx('whoosh'); l.aj = aw; aj.className = AJC[aw]; m2.classList.toggle('on', aw > 0) }
    if (aw) { const m = Math.min(995, Math.ceil(Math.abs(s.atajo) / 5) * 5); if (m !== l.ajM) { l.ajM = m; ajN.nodeValue = NUM[m] } }

    // Salida
    if (s.countdown !== l.cd) {
      const c = s.countdown, was = l.cd; l.cd = c
      el.classList.toggle('cd', c > 0)
      st.className = c > 0 ? 'st on' : c === 0 ? 'st on gg' : 'st'
      for (let i = 0; i < 3; i++) stL[i].className = c === 0 ? 'g' : c > 0 && i <= 3 - c ? 'r' : ''
      if (c > 0 && c <= 3) { host.sfx('count'); evCount.className = 'ec nu'; show(evCount, NUM[c]); stL[3 - c].animate(cellK, SPRING) }
      else if (c === 0 && was !== -9) { host.sfx('go'); evCount.className = 'ec'; show(evCount, 'Ya') }
    }
    if (s.countdown > 0) { const v = s.startRev <= 0 ? 0 : s.startRev >= 1 ? 200 : (s.startRev * 200) | 0; if (v !== l.rev) { l.rev = v; stN.transform = REV[v] } }

    if (host.settings.showFps) { if ((l.frame & 31) === 0) { const f = s.fps > 999 ? 999 : Math.round(s.fps); if (f !== l.fps) { l.fps = f; fps.classList.add('on'); fpsT.nodeValue = NUM[f] } } }
    else if (l.fps !== -1) { l.fps = -1; fps.classList.remove('on') }
  }
  const AJC = ['aj', 'aj on iz', 'aj on', 'aj on iz ok', 'aj on ok']
  const CMC = ['cm', 'cm l1', 'cm l2', 'cm l3']
  const popK = [{ transform: 'scale(.4) rotate(-14deg)' }, { transform: 'none' }]
  const cellK = [{ transform: 'scale(1.7)' }, { transform: 'none' }]
  const placeAnim = (up: boolean) => {
    if (calm.matches) return
    plNe.animate(up ? [{ transform: 'translateY(60%) scale(1.5) rotate(-6deg)', color: '#7BF0D8' }, { color: '#7BF0D8', offset: 0.6 }, { transform: 'none' }] : [{ transform: 'translateY(-45%) scale(.75)', color: '#F0432A' }, { color: '#F0432A', offset: 0.6 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,1.6,.4,1)' })
  }

  // ---------- Carteles ----------
  const evBox = $(el, '.ev'), feed = $$(el, '.fd-i')
  const mkEv = (cls: string, html: string) => { const e = h(`<div class="${cls}" hidden>${html}</div>`); evBox.append(e); e.addEventListener('animationend', x => { if (x.target === e) e.hidden = true }); return e }
  const evBand = mkEv('eb', '<div class="eb-s"></div><div class="eb-p"></div><b class="eb-t"></b>')
  const evTrick = mkEv('ek', '<b class="ek-m"></b><b class="ev-t"></b><span class="ek-s"><i></i><i></i><i></i></span>')
  const evCount = mkEv('ec', '<b class="ev-t"></b>')
  const evLap = mkEv('el', '<span class="el-p"></span><b class="ev-t"></b><span class="el-n num"></span>')
  const evFin = mkEv('ef', '<div class="ef-c"></div><div class="ef-p"></div><b class="ef-t">Meta</b><b class="ef-n"></b>')
  /** Reinicia la animación CSS del cartel */
  function show(e: HTMLElement, txt?: string) {
    if (txt !== undefined) (e.querySelector('.ev-t,.eb-t') as HTMLElement).textContent = txt
    e.hidden = true; void evBox.offsetWidth; e.hidden = false
  }
  let fi = 0
  const say = (html: string, kind = '') => {
    const e = feed[fi], o = feed[fi ^= 1]
    o.classList.add('old')
    e.className = `fd-i ${kind}`; e.innerHTML = `<span class="fd-p"></span>${html}`; void e.offsetWidth; e.classList.add('run')
  }
  let preT = 0
  const TRK = ['', 'k1', 'k2', 'k3']
  const BST: Record<string, string> = { start: 'Salida turbo', drift3: 'Derrape perfecto' }

  return {
    el, frame,
    setTrack(o, c) { const d = outlinePath(o); m2.setAttribute('d', (c ?? []).map(q => outlinePath(q, true)).join('')); m0.setAttribute('d', d); m1.setAttribute('d', d) },
    reset() {
      // todo el HUD se pinta una vez, invisible, mientras aún tapa la carga: si no, el primer cartel cuesta un tirón
      if (!evCount.textContent) { for (const e of [evBand, evTrick, evCount, evLap]) e.querySelector('b.ev-t,b.eb-t')!.textContent = e === evCount ? 'Ya' : '¡Mortal!'; for (const f of feed) f.innerHTML = `<span class="fd-p"></span>${icon('nut')}Adelantas a Rexa` }
      evCount.className = 'ec'; el.classList.add('pre'); cancelAnimationFrame(preT)
      // dura 700 ms y al menos 14 fotogramas pintados: cargando se atascan, y contar solo tiempo lo quitaba sin haberlo dibujado
      const t0 = performance.now(), lat = $(el, '.sp').animate([{ scale: 1.12 }, { scale: 1.01 }], { duration: 300, iterations: Infinity }); let n = 0
      const sig = () => { if (++n < 14 || performance.now() - t0 < 700) preT = requestAnimationFrame(sig); else { el.classList.remove('pre'); lat.cancel() } }; preT = requestAnimationFrame(sig)      // (el latido del velocímetro estrena capa propia en la gráfica: 40 ms que aquí no se notan)
      meas = true; for (const g of tags) { g.a = 0; g.o = 0; g.st.opacity = '0' }
      L = fresh(); for (const r of rows) { r.pos = -1; r.gapV = -9 } for (const e of $$(evBox, ':scope > div')) e.hidden = true; for (const f of feed) f.className = 'fd-i'; dr.classList.remove('on'); ww.classList.remove('on'); aj.className = 'aj'; m2.classList.remove('on'); itEl.classList.remove('has', 'roll'); for (const x of itSp) x.className = ''; df.opacity = '0'; cmS.opacity = '0' },
    event(e) {
      switch (e.t) {
        case 'finalLap': show(evBand, 'Última vuelta'); break
        case 'lap': evLap.classList.toggle('best', e.best); $(evLap, '.el-n').textContent = fmt(e.ms); show(evLap, e.best ? 'Vuelta rápida' : `Vuelta ${e.lap}`); break
        case 'finish': $(evFin, '.ef-n').textContent = `${e.place}º`; show(evFin); break
        case 'trick': { const i = /^¡(Doble|Triple|Cuádruple|Quíntuple|x\d+) /.exec(e.name), w = i ? e.name.slice(i[0].length) : e.name; evTrick.className = `ek ${TRK[e.level] ?? 'k1'}${w.length > 9 ? ' lg' : ''}`; $(evTrick, '.ek-m').textContent = i ? '¡' + i[1] : ''; show(evTrick, w); break }
        case 'boost': { const b = BST[e.kind]; if (b) { evTrick.className = `ek ${e.kind === 'start' ? 'k0' : 'k3 nk'} lg`; $(evTrick, '.ek-m').textContent = ''; show(evTrick, b) } const x = $(el, '.sp'); if (!calm.matches) x.animate([{ scale: 1.12 }, { scale: 1 }], SPRING); break }
        case 'hitBy': say(`${itemIcon(e.item)}<span><b>${safe(e.name)}</b> te ha dado</span>`, 'bad'); break
        case 'youHit': say(`${itemIcon(e.item)}<span>Le has dado a <b>${safe(e.name)}</b></span>`, 'good'); break
        case 'overtake': say(`${icon('up')}<span>Adelantas a <b>${safe(e.name)}</b></span>`, 'good'); break
        case 'fell': say(`${icon('rotate')}<span>La grúa te devuelve a la pista</span>`, 'bad'); break
      }
    },
  }
}
const safe = (s: string) => s.replace(/[<&]/g, '')
export function lum(hex: string): number { const n = parseInt(hex.slice(1), 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255 }

/** Segmentos del velocímetro: 21 cuñas inclinadas; las del final (a partir de la punta) en bermellón. */
function arcs(under: HTMLElement, over: HTMLElement): void {
  const N = 21, R0 = 66, R1 = 95
  let a = '', o = ''
  const p = (r: number, g: number) => `${(100 - Math.cos(g) * r).toFixed(1)} ${(100 - Math.sin(g) * r).toFixed(1)}`
  for (let i = 0; i < N; i++) {
    const g0 = (i / N) * Math.PI, g1 = ((i + 1) / N) * Math.PI, hot = i / N >= 1 / 1.4
    a += `<path fill="${hot ? '#F0432A' : i / N > 0.42 ? '#FFB01F' : '#12A7A0'}" d="M${p(R0, g0)}L${p(R1, g0)}A${R1} ${R1} 0 0 1 ${p(R1, g1)}L${p(R0, g1)}Z"/>`
    if (i) o += `<path d="M${p(R0 - 3, g0 - 0.03)}L${p(R1 + 3, g0 + 0.05)}"/>`
  }
  under.innerHTML = a
  over.innerHTML = `<g stroke="#1B1A2E" stroke-width="3.500">${o}</g>`
}
