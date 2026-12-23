import { createAudio } from '../../client/audio/index'
import type { Music, Sfx, Voice } from '../../client/audio/contract'
import { MANIFEST } from '../../client/audio/manifest'
import { CHARS, KARTS } from '../../shared/types'
const a = createAudio(); (globalThis as unknown as { A: unknown }).A = a
const $ = (h: string, p: Element) => { const d = document.createElement('div'); d.innerHTML = h; const e = d.firstElementChild!; p.append(e); return e as HTMLElement }, root = document.body
const sec = (t: string) => { $(`<h2>${t}</h2>`, root); return $('<div class="g"></div>', root) }, btn = (p: Element, t: string, f: () => void) => { $(`<button>${t}</button>`, p).addEventListener('click', f) }
const rng = (p: Element, t: string, v: number, f: (v: number) => void, max = 1, min = 0) => { const e = $(`<label>${t}<input type="range" min="${min}" max="${max}" step="0.01" value="${v}"></label>`, p).querySelector('input')!; e.addEventListener('input', () => f(+e.value)); return e }
$('<h1>Órbita 500 · audio</h1>', root); const st = $('<p id="st">Pulsa en cualquier parte para activar</p>', root)
addEventListener('pointerdown', () => a.unlock(), { once: true }); a.load(p => { st.textContent = `cargando ${(p * 100) | 0}%` }).then(() => { st.textContent = 'listo' })
const m = sec('Música'); for (const n of [...Object.keys(MANIFEST.music), 'silencio']) btn(m, n, () => a.music((n === 'silencio' ? null : n) as Music))
btn(m, 'última vuelta', () => a.finalLap(true)); btn(m, 'vuelta normal', () => a.finalLap(false)); btn(m, 'pausa', () => a.pause(true)); btn(m, 'seguir', () => a.pause(false)); rng(m, 'intensidad', 0, v => a.intensity(v)); rng(m, 'público', 0, v => { cr = v; a.ambience(cr, wi) }); rng(m, 'viento', 0, v => { wi = v; a.ambience(cr, wi) }); let cr = 0, wi = 0
const vol = [0.9, 0.8, 0.9]; ['maestro', 'música', 'efectos'].forEach((n, i) => rng(m, n, vol[i]!, v => { vol[i] = v; a.setVolumes(vol[0]!, vol[1]!, vol[2]!) }))
const e = sec('Motor propio'), S = { rpm: 0.2, load: 0.5, boost: 0, drift: 0, air: 0 }; let ch = 1, ka = 0, me = a.engine(1, 0, true), on = false
CHARS.forEach((c, i) => btn(e, c.name, () => { ch = i; me.stop(); me = a.engine(ch, ka, true); on = true })); KARTS.forEach((c, i) => btn(e, c.name, () => { ka = i; me.stop(); me = a.engine(ch, ka, true); on = true })); btn(e, 'apagar', () => { on = false; me.stop() })
for (const k of Object.keys(S) as (keyof typeof S)[]) rng(e, k, S[k], v => { S[k] = v }, k === 'rpm' ? 1.3 : 1)
let riv: ReturnType<typeof a.engine>[] = []; btn(e, '7 rivales dando vueltas', () => { riv.forEach(r => r.stop()); riv = riv.length ? [] : [0, 2, 3, 4, 5, 6, 7].map((c, i) => a.engine(c, i & 3, false)) })
const loop = (ms: number) => { if (on) me.set(S.rpm, S.load, S.boost, S.drift, S.air, 0, 0, 1); riv.forEach((r, i) => { const x = Math.sin(ms / 2600 + i * 0.9) * 55; r.set(0.85 + 0.12 * Math.sin(ms / 900 + i), 1, 0, 0, 0, Math.hypot(x, 5), x / 40, 1 - Math.cos(ms / 2600 + i * 0.9) * 0.07) }); requestAnimationFrame(loop) }; requestAnimationFrame(loop)
const f = sec('Efectos'); for (const n of Object.keys(MANIFEST.sfx.map)) btn(f, n, () => a.play(n as Sfx))
CHARS.forEach((c, i) => { const v = sec('Voz · ' + c.name); for (const k of ['happy', 'hit', 'taunt', 'trick', 'win', 'lose']) btn(v, k, () => a.voice(i, k as Voice)) })
