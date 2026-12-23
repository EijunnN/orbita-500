import { TRACKS } from '../../../shared/types.ts'
import { icon } from '../art/icons.ts'
import { PORTRAIT_BG, portrait } from '../art/portraits.ts'
import { $, $$, type Ctx, type Results, type View, calm, esc, fmt, goBtn, h } from '../core.ts'

/** Cuenta los puntos hacia arriba, fila a fila */
function countUp(els: HTMLElement[], delay: number): () => void {
  let raf = 0
  const t0 = performance.now() + delay
  const f = (now: number) => {
    let more = false
    els.forEach((e, i) => { const to = +e.dataset.to!, from = +(e.dataset.from ?? 0), k = Math.min(1, Math.max(0, (now - t0 - i * 45) / 520)); if (k < 1) more = true; const v = String(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (e.textContent !== v) e.textContent = v })
    if (more) raf = requestAnimationFrame(f)
  }
  if (calm.matches) els.forEach(e => { e.textContent = e.dataset.to! }); else raf = requestAnimationFrame(f)
  return () => cancelAnimationFrame(raf)
}

export function resultsView(c: Ctx): View & { set(r: Results): void } {
  const el = h('<section class="scr res"><div class="res-h in" style="--i:0"><h1></h1><p></p></div><div class="res-me"></div><div class="res-t"></div><div class="res-f"></div></section>')
  const foot = $(el, '.res-f'), go = goBtn('Continuar'), again = goBtn('Repetir', 'sec'), quit = goBtn('Salir', 'sec'), wait = h('<p class="res-w">El anfitrión decide la siguiente</p>')
  foot.append(quit, again, wait, go)
  let stop = () => {}
  const last = () => c.results?.mode === 'gp' && c.results.race >= c.results.races
  c.focus.bind(go, { ok: () => { c.host.sfx('ok'); if (last()) c.go('cupResults'); else c.host.continueFromResults() } })
  c.focus.bind(again, { ok: () => { c.host.sfx('ok'); c.host.restart() } })
  c.focus.bind(quit, { ok: () => { c.host.sfx('back'); if (c.results?.mode === 'online') c.host.leaveRoom(); c.host.quitToMenu() } })
  const set = (r: Results) => {
    const t = TRACKS[r.track], me = r.rows.findIndex(x => x.isMe), m = r.rows[me], trial = r.mode === 'trial', pts = r.mode === 'gp' || r.rows.some(x => x.points > 0)
    el.className = `scr res${trial ? ' trial' : ''}${pts ? ' pts' : ''}`
    el.style.setProperty('--tc', t.color)
    $(el, 'h1').textContent = t.name
    $(el, '.res-h p').textContent = r.mode === 'gp' ? `Carrera ${r.race} de ${r.races}` : trial ? 'Contrarreloj' : r.mode === 'online' ? 'Carrera en línea' : 'Carrera rápida'
    $(el, '.res-me').innerHTML = !m ? '' : trial
      ? `<span class="me-f in" style="--i:1;background:${PORTRAIT_BG[m.char]}">${portrait(m.char)}</span><p class="me-t num in" style="--i:2">${fmt(m.ms)}</p><p class="me-b in" style="--i:3">Mejor vuelta <b class="num">${fmt(m.bestLapMs)}</b></p>${r.isRecord ? '<p class="me-r in" style="--i:4">Récord personal</p>' : ''}`
      : `<span class="me-f in" style="--i:1;background:${PORTRAIT_BG[m.char]}">${portrait(m.char)}</span><p class="me-p in" style="--i:2">${m.dnf ? '<span>Sin meta</span>' : `${me + 1}<sup>º</sup>`}</p>${r.isRecord ? '<p class="me-r in" style="--i:4">Récord personal</p>' : ''}`
    const box = $(el, '.res-t')
    if (trial) {
      box.innerHTML = '<h3 class="in" style="--i:1">Los más rápidos</h3><ol class="lbx"><li class="lb-e">Consultando la torre…</li></ol>'
      c.host.leaderboard(r.track).then(rows => { $(box, 'ol').innerHTML = rows.slice(0, 7).map((x, k) => `<li class="rr in" style="--i:${k}"><b class="rr-p">${k + 1}</b><span class="rr-f" style="background:${PORTRAIT_BG[x.char] ?? ''}">${portrait(x.char)}</span><span class="rr-n">${esc(x.name)}</span><span class="rr-t num">${fmt(x.ms)}</span></li>`).join('') || '<li class="lb-e">Tu tiempo es el primero de la lista.</li>' }, () => { $(box, 'ol').innerHTML = '<li class="lb-e">Sin conexión con la torre.</li>' })
    } else {
      const lead = r.rows[0]?.ms ?? 0, best = Math.min(...r.rows.map(x => x.bestLapMs || 1e9))
      box.innerHTML = `<div class="rr-h" aria-hidden="true"><span class="rr-t">Tiempo</span><span class="rr-l">Mejor vuelta</span>${pts ? `<span class="rr-s">Puntos</span>${r.mode === 'gp' ? '<span class="rr-s">Total</span>' : ''}` : ''}</div><ol>${r.rows.map((x, k) => `<li class="rr in${x.isMe ? ' me' : ''}" style="--i:${k + 1};--rc:${x.color}"><b class="rr-p">${k + 1}</b><span class="rr-f" style="background:${PORTRAIT_BG[x.char]}">${portrait(x.char)}</span><b class="rr-d">${x.num}</b><span class="rr-n">${esc(x.name)}</span><span class="rr-t num">${x.dnf ? 'Sin meta' : k ? `+${((x.ms - lead) / 1000).toFixed(3)}` : fmt(x.ms)}</span><span class="rr-l num${x.bestLapMs === best ? ' bl' : ''}">${fmt(x.bestLapMs)}</span>${pts ? `<span class="rr-s num" data-to="${x.points}">0</span>${r.mode === 'gp' ? `<span class="rr-s tot num" data-from="${x.total - x.points}" data-to="${x.total}">${x.total - x.points}</span>` : ''}` : ''}</li>`).join('')}</ol>`
    }
    $(go, '.go-t').textContent = last() ? 'Ver podio' : r.mode === 'gp' ? 'Siguiente carrera' : r.mode === 'online' ? 'Volver a la sala' : 'Continuar'
    go.hidden = !r.canContinue && !last(); again.hidden = r.mode === 'gp' || r.mode === 'online'
    wait.hidden = r.canContinue || last() || r.mode !== 'online'
  }
  return {
    el, set, first: () => (go.hidden ? (again.hidden ? quit : again) : go), back() {},
    enter() { if (c.results) set(c.results); stop(); stop = countUp($$(el, '.rr-s[data-to]'), 700) },
    leave() { stop() },
  }
}

export function cupView(c: Ctx): View {
  const el = h('<section class="scr cup"><div class="res-h in" style="--i:0"><h1>Copa Órbita</h1><p></p></div><div class="pod"></div><ol class="cup-r" start="4"></ol><div class="res-f"></div></section>')
  const go = goBtn('Terminar'); $(el, '.res-f').append(go)
  c.focus.bind(go, { ok: () => { c.host.sfx('ok'); c.host.quitToMenu() } })
  let stop = () => {}
  return {
    el, first: () => go, back() {},
    enter() {
      const rows = [...(c.results?.rows ?? [])].sort((a, b) => b.total - a.total), me = rows.findIndex(r => r.isMe)
      $(el, '.res-h p').textContent = me === 0 ? 'La copa es tuya' : me > 0 && me < 3 ? 'Has subido al podio' : me > 0 ? `Acabas ${me + 1}.º. El podio estaba a ${rows[2].total - rows[me].total} puntos` : ''
      $(el, '.pod').innerHTML = [1, 0, 2].filter(i => rows[i]).map(i => { const r = rows[i]; return `<div class="pd pd${i + 1}${r.isMe ? ' me' : ''}"><span class="pd-f" style="background:${PORTRAIT_BG[r.char]}">${portrait(r.char)}${i ? '' : icon('crown', 'pd-c')}</span><b class="pd-n">${esc(r.name)}</b><div class="pd-b"><b>${i + 1}</b><span><i class="num" data-to="${r.total}">0</i> puntos</span></div></div>` }).join('')
      $(el, '.cup-r').innerHTML = rows.slice(3).map((r, k) => `<li class="rr in${r.isMe ? ' me' : ''}" style="--i:${k + 6};--rc:${r.color}"><b class="rr-p">${k + 4}</b><span class="rr-f" style="background:${PORTRAIT_BG[r.char]}">${portrait(r.char)}</span><span class="rr-n">${esc(r.name)}</span><span class="rr-s tot num">${r.total}</span></li>`).join('')
      stop(); stop = countUp($$(el, '[data-to]'), 650)
    },
    leave() { stop() },
  }
}
