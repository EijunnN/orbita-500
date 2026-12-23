// Se inyecta en la página (?cap=1): cámaras de cine, rótulos, registro de sonido y cámara lenta.
export const PAGE = String.raw`
(() => {
  let sd = 7; Math.random = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const T = window.TR = { rec: false, t: 0, shot: null, ev: [], eng: [], voices: [], seed: s => { sd = s | 0 } }
  const mix = (a, b, u) => a + (b - a) * u, ss = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u) }
  const out = u => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 4), back = u => { u = Math.max(0, Math.min(1, u)) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u }
  const EASE = { lin: u => u, ss, out }
  const v2 = (v, u) => Array.isArray(v) ? mix(v[0], v[1], u) : v
  T.init = () => {
    const o = orbita, A = o.audio, V3 = o.THREE.Vector3
    for (const n of ['play', 'voice']) { const f = A[n]; A[n] = (...a) => { if (T.rec) { const q = a[n === 'play' ? 1 : 2] || {}; const at = q.dist ? Math.max(0, 1 - q.dist / 90) ** 1.5 : 1; T.ev.push({ t: T.t, name: n === 'play' ? a[0] : 'voice:' + a[0] + ':' + a[1], vol: (q.vol ?? 1) * at, pan: q.pan ?? 0, pitch: (q.pitch ?? 1) * (T.slow < .8 ? .72 : 1) }) } } }
    A.engine = (char, kart, me) => { const v = { char, kart, me, p: null, set(rpm, load, boost, drift, air, dist, pan, doppler) { v.p = [rpm, load, boost, drift, air, dist, pan, doppler] }, stop() { v.p = null; T.voices.splice(T.voices.indexOf(v), 1) } }; T.voices.push(v); return v }
    A.music = () => { }; A.finalLap = () => { }
    T.logo = (document.querySelector('.title-l')?.innerHTML ?? '').replace(/viewBox="\S+ (\S+) \S+ (\S+)"/, 'viewBox="0 $1 1010 $2" style="overflow:visible"')
    const L = T.layer = document.createElement('div'); L.className = 'orb'; L.id = 'trl'; L.style.cssText = 'z-index:60'; document.body.append(L)
    const st = document.createElement('style'); st.textContent = '.trl-nh .orb:not(#trl){opacity:0!important}#trl .cd{position:absolute;font-family:Anybody;font-weight:900;font-stretch:140%;line-height:.92;color:var(--cream);white-space:nowrap}#trl .tri{position:absolute;background:var(--tri);transform:skewX(-11.31deg)}#trl .ol{-webkit-text-stroke:.17rem var(--ink);paint-order:stroke fill}#trl .sub{font:800 .5rem/1 "Sofia XC";letter-spacing:.01em}'; document.head.append(st)
    const c = T.acc = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:5;display:none'; document.body.append(c); T.ctx = c.getContext('2d', { alpha: false })
    T.a = new V3(); T.b = new V3(); T.f = new V3(); T.r = new V3(); T.u = new V3(); T.p = new V3(); T.lk = new V3(); T.fr = null
  }
  // ---- cámaras ----
  T.target = w => { const R = orbita.race, k = R.me; if (w === undefined || w === 'yo') return { s: k.s, p: R.meR.root.position, st: k }; if (typeof w === 'number') { const q = R.rem.find(q => q.slot === w) || R.rem[w % R.rem.length]; return { s: q.s, p: q.r.root.position, st: q } }
    let b = R.rem[0], bd = 1e9; for (const q of R.rem) { const d = Math.abs(R.tr.delta(k.s, q.s) - (w === 'delante' ? 9 : -7)); if (d < bd) { bd = d; b = q } } return { s: b.s, p: b.r.root.position, st: b } }
  T.cam = dt => {
    const S = T.shot, c = S && S.cam; if (!T.rec || !c) return false
    const o = orbita, R = o.race, e = o.e, tr = R.tr, u = (EASE[c.ease || 'ss'])(T.t / S.dur), g = T.g || (T.g = Object.assign({}, tr.at(0, { ...R.f }))), P = e.cam.position
    e.radial = 0; const n = (c.mano ?? .012), tt = T.t * 1.0
    if (c.k === 'rel') { // relativa al coche en el marco de la pista: los giros no la mueven
      if (T.first) T.tg = c.w === undefined || c.w === 'yo' ? 'yo' : (() => { const q = T.target(c.w).st; return q.slot })()
      const q = T.target(T.tg), k = R.me; tr.at(q.s, g); T.f.set(g.fx, g.fy, g.fz); T.u.set(g.ux, g.uy, g.uz); if (T.first) T.su = T.u.clone(), T.sf = T.f.clone(); else { T.sf.lerp(T.f, 1 - Math.exp(-dt * 6)).normalize(); T.su.lerp(T.u, 1 - Math.exp(-dt * 6)).normalize() }
      T.r.crossVectors(T.sf, T.su).normalize(); T.u.crossVectors(T.r, T.sf); if (!T.sg) { T.sg = 1 } ; const sr = Math.sign(T.r.x * g.rx + T.r.y * g.ry + T.r.z * g.rz) || 1
      let ang = c.ang !== undefined ? v2(c.ang, u) * Math.PI / 180 : null, F = v2(c.f ?? 0, u), Rr = v2(c.r ?? 0, u), U = v2(c.u ?? 1, u); if (ang !== null) { const d = v2(c.d, u); F = Math.cos(ang) * d; Rr = Math.sin(ang) * d }
      P.copy(q.p).addScaledVector(T.sf, F).addScaledVector(T.r, Rr * sr).addScaledVector(T.u, U)
      if (c.muro !== 0) { const s = tr.wrap(q.s + F), i = tr.idx(s); if (tr.solid[i]) { tr.at(s, g); const ox = P.x - g.px, oy = P.y - g.py, oz = P.z - g.pz; let l = ox * g.rx + oy * g.ry + oz * g.rz, h = ox * g.ux + oy * g.uy + oz * g.uz; const l2 = Math.max(.5 - tr.limL(i), Math.min(tr.limR(i) - .5, l)), h2 = Math.max(h, tr.surfH(s, l2) + .35); P.x += g.rx * (l2 - l) + g.ux * (h2 - h); P.y += g.ry * (l2 - l) + g.uy * (h2 - h); P.z += g.rz * (l2 - l) + g.uz * (h2 - h) } }
      T.b.copy(q.p).addScaledVector(T.sf, v2(c.lf ?? 0, u)).addScaledVector(T.u, v2(c.lu ?? .7, u)).addScaledVector(T.r, v2(c.lr ?? 0, u) * sr); e.cam.up.copy(T.su); if (c.rec !== undefined) e.cam.up.lerp(T.a.set(0, 1, 0), c.rec)
    } else if (c.k === 'fija') { // trípode en la pista que sigue al coche
      if (T.first) { const q = T.target(c.w); T.tg = c.w === undefined ? 'yo' : c.w; T.s0 = c.s !== undefined ? c.s : tr.wrap(q.s + (c.ds ?? 40)); T.lk.copy(q.p) }
      const q = T.target(T.tg), s = tr.wrap(T.s0 + v2(c.dds ?? 0, u)); tr.at(s, g); const L = v2(c.lat ?? 0, u), h = v2(c.h ?? 1.5, u); P.set(g.px + g.rx * L + g.ux * h, g.py + g.ry * L + g.uy * h, g.pz + g.rz * L + g.uz * h)
      T.b.copy(q.p); T.b.y += c.lu ?? .6; T.lk.lerp(T.b, T.first ? 1 : 1 - Math.exp(-dt * (c.sig ?? 16))); T.b.copy(T.lk); e.cam.up.set(0, 1, 0); if (c.zoom) e.cam.fov = Math.max(c.zoom[0], Math.min(c.zoom[1], c.zoom[2] / Math.max(6, P.distanceTo(q.p))))
    } else if (c.k === 'vuelo') { // dron por el trazado
      const s = tr.wrap(v2(c.s, u)); tr.at(s, g); const L = v2(c.lat ?? 0, u), h = v2(c.h ?? 6, u); P.set(g.px + g.rx * L + g.ux * h, g.py + g.ry * L + g.uy * h, g.pz + g.rz * L + g.uz * h); e.cam.up.set(0, 1, 0)
      const s2 = tr.wrap(s + v2(c.look ?? 30, u)); tr.at(s2, g); const l2 = v2(c.llat ?? 0, u), h2 = v2(c.lh ?? 3, u); T.b.set(g.px + g.rx * l2 + g.ux * h2, g.py + g.ry * l2 + g.uy * h2, g.pz + g.rz * l2 + g.uz * h2)
    }
    P.x += Math.sin(tt * 5.1) * n + Math.sin(tt * 11.7) * n * .4; P.y += Math.sin(tt * 6.3 + 1) * n + Math.sin(tt * 13.1) * n * .4
    for (const r of [R.meR, ...R.rem.map(q => q.r)]) { const m = r.root.matrixWorld.elements; r.root.visible = Math.hypot(m[12] - P.x, m[13] + .6 - P.y, m[14] - P.z) > 1.9 } // la cámara nunca dentro de un kart
    if (c.rell) e.cam.up.applyAxisAngle(T.a.copy(T.b).sub(P).normalize(), v2(c.rell, u) * Math.PI / 180)
    if (c.fov) e.cam.fov = v2(c.fov, u); e.cam.lookAt(T.b); e.shadowFocus.copy(T.b); T.first = false; return true
  }
  // ---- rótulos ----
  T.card = () => {
    const S = T.shot, c = S && S.card, L = T.layer; if (!c) { if (L.firstChild) L.replaceChildren(); return }
    const t = T.t - (c.at ?? 0) + (c.t0 ?? 0), rem = (c.total ?? S.dur) - (T.t + (c.t0 ?? 0)), k = JSON.stringify(c)
    if (L.dataset.k !== k) { L.dataset.k = k; L.replaceChildren()
      const mk = (cls, css, html) => { const d = document.createElement('div'); d.className = cls; d.style.cssText = css; d.innerHTML = html || ''; L.append(d); return d }
      if (c.k === 'pista') { T.el = [mk('tri', 'left:-1rem;bottom:1.02rem;height:.36rem;width:' + (c.w ?? 9) + 'rem'), mk('cd ol', 'left:.62rem;bottom:1.5rem;font-size:1.28rem', c.a), mk('cd sub', 'left:.72rem;bottom:.42rem;color:var(--cream);-webkit-text-stroke:.09rem var(--ink);paint-order:stroke fill;font-family:Sofia XC;font-size:.5rem', c.b)]; const w = T.el[1].offsetWidth, m = innerHeight / 10.8 * 17.7; if (w > m) T.el[1].style.fontSize = 1.28 * m / w + 'rem' }
      else if (c.k === 'grande') T.el = c.a.split('|').map((w, i, a) => mk('cd ol', 'left:50%;top:' + (50 + (i - (a.length - 1) / 2) * 21 + (c.y ?? 0)) + '%;font-size:' + (c.fs ?? 2.1) + 'rem' + (c.col ? ';color:' + c.col : ''), w))
      else if (c.k === 'piloto') T.el = [mk('cd ol', 'left:.75rem;bottom:1.25rem;font-size:1.6rem', c.a), mk('tri', 'left:-1rem;bottom:.86rem;height:.27rem;width:7.4rem'), mk('cd', 'left:.85rem;bottom:.3rem;font:800 .46rem/1 Sofia XC;-webkit-text-stroke:.08rem var(--ink);paint-order:stroke fill', c.b), mk('cd ol', 'right:.8rem;top:.5rem;font-size:2.6rem;color:' + c.col, c.n)]
      else if (c.k === 'final') { T.el = [mk('', 'position:absolute;left:50%;top:12%;width:' + (c.w ?? 9) + 'rem;height:' + (c.w ?? 9) * .62 + 'rem', T.logo), mk('cd ol', 'left:50%;top:78%;font-size:1.02rem', c.a || ''), mk('cd', 'left:50%;top:90%;font:800 .78rem/1 Sofia XC;-webkit-text-stroke:.08rem var(--ink);paint-order:stroke fill', c.b || '')] }
    }
    const E = T.el, off = c.sale === 0 ? 0 : 1 - out(rem / .22), sk = 'skewX(-3deg) '
    if (c.k === 'pista') { const a = out(t / .42), b = out((t - .1) / .4), d = out((t - .22) / .4); E[0].style.transform = 'translateX(' + (-(1 - a) * 110 - off * 110) + '%) skewX(-11.31deg)'; E[1].style.transform = 'translateX(' + (-(1 - b) * 130 - off * 130) + '%)'; E[2].style.transform = 'translateX(' + (-(1 - d) * 160 - off * 160) + '%)' }
    else if (c.k === 'piloto') { const a = out((t + .06) / .24), b = out((t + .02) / .24); E[0].style.transform = 'translateX(' + -(1 - a) * 130 + '%)'; E[1].style.transform = 'translateX(' + -(1 - a) * 105 + '%) skewX(-11.31deg)'; E[2].style.transform = 'translateX(' + -(1 - b) * 150 + '%)'; E[3].style.transform = 'translateX(' + (1 - b) * 130 + '%)' }
    else if (c.k === 'grande') E.forEach((d, i) => { const a = back((t - i * (c.paso ?? .1)) / .3), vis = t - i * (c.paso ?? .1) > 0; d.style.visibility = vis ? 'visible' : 'hidden'; d.style.transform = 'translate(-50%,-50%) translateX(' + (i % 2 ? -1 : 1) * off * 40 + 'rem) scale(' + (mix(1.7, 1, a) * (1 + t * .012)) + ')'; d.style.opacity = Math.min(1, (t - i * (c.paso ?? .1)) / .07) })
    else if (c.k === 'final') { const a = back(t / .42), b = out((t - (c.ta ?? .8)) / .5), d = out((t - (c.tb ?? 1)) / .5); E[0].style.transform = 'translateX(-50%) scale(' + mix(1.5, 1, a) * (1 + t * .004) + ')'; E[0].style.opacity = Math.min(1, t / .08); E[1].style.transform = 'translate(-50%,-50%) translateY(' + (1 - b) * 3 + 'rem)'; E[1].style.opacity = b; E[2].style.transform = 'translate(-50%,-50%) translateY(' + (1 - d) * 2 + 'rem)'; E[2].style.opacity = d }
  }
  // ---- avance ----
  T.skip = async (js, max) => { const o = orbita, f = new Function('o', 'r', 'k', 'return ' + js), rn = o.e.render; T.rec = false; o.e.render = () => { }; let ok = false; try { for (let i = 0; i < max * 60; i++) { o.frame(1 / 60); if (f(o, o.race, o.race && o.race.me)) { ok = true; break } if (i % 60 === 59) await new Promise(r => setTimeout(r)) } } finally { o.e.render = rn } return ok }
  T.start = S => { { const h = document.querySelector('.hud'); if (h) { h.style.transition = 'none'; h.classList.remove('pre') } } T.shot = S; T.t = 0; T.first = true; T.ev = []; T.eng = []; T.slow = S.slow ? v2(S.slow, 0) : 1; document.body.classList.toggle('trl-nh', !S.hud); T.rec = true; if (orbita.race) { orbita.race.camFn = T.cam; orbita.race.nicks = !!S.hud } orbita.e.cut(); delete T.layer.dataset.k }
  T.frame = (fps, sub) => {
    const S = T.shot, o = orbita, d = 1 / fps, u = T.t / S.dur; T.slow = S.slow ? Array.isArray(S.slow) ? mix(S.slow[0], S.slow[1], ss((u - (S.su ?? .3)) * 4)) : S.slow : 1
    if (S.pre) S.pre(T)
    if (sub > 1) { const c = T.acc, gl = o.e.r.domElement; if (c.width !== innerWidth) { c.width = innerWidth; c.height = innerHeight; T.ctx.imageSmoothingQuality = 'high' } c.style.display = 'block'
      const sh = .55 * d / (sub - 1), t0 = T.t // obturador de ~200°
      for (let i = 0; i < sub; i++) { T.t = t0 + i * sh; o.frame((i ? sh : d - .55 * d) * T.slow); T.ctx.globalAlpha = 1 / (i + 1); T.ctx.drawImage(gl, 0, 0, c.width, c.height); if (!i) T.first = false } T.t = t0
    } else o.frame(d * T.slow)
    if (o.race && o.scene === 'race') { const me = o.race.meR.root.position.distanceTo(o.e.cam.position); for (const v of T.voices) if (v.p) { const p = v.p.slice(); if (v.me && S.cam) p[5] = Math.max(0, me - 4); if (T.slow < .8) p[7] *= .8; T.eng.push([+T.t.toFixed(4), v.char, v.kart, ...p.map(x => +(+x).toFixed(3))]) } }
    T.card(); T.t += d
  }
})()`
