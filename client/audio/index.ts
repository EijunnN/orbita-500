// Motor de audio del juego. Música y efectos pregrabados (tools/audio) + motores sintetizados en un AudioWorklet.
import type { EngineVoice, GameAudio, Music, Sfx, Voice } from './contract'
import { BUS, falloff, FINAL_RATE, sfxCfg } from './config'
import { createEngineMixer, EP, MAX_ENGINES, workletSource, type EngineMixer } from './engineDsp'
import { MANIFEST, type Region } from './manifest'

const BASE = '/audio/', MAX_VOICES = 22
interface Live { name: string; pri: number; t0: number; end: number; src: AudioBufferSourceNode | null; g: GainNode | null }
interface Playing { name: string; main: AudioBufferSourceNode; extra: AudioBufferSourceNode | null; out: GainNode; ex: GainNode | null }
interface Clip { buf: AudioBuffer; sync: number }
type Track = { main: Clip; extra: Clip | null }

const clamp01 = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0) // NaN → 0
const taper = (v: number) => clamp01(v) ** 1.5

export function createAudio(): GameAudio {
  let ctx: AudioContext | null = null, dead = false, unlocked = false, paused = false
  let vMaster = 0.9, vMusic = 0.8, vSfx = 0.9
  // buses
  let master!: GainNode, musicVol!: GainNode, musicDuck!: GainNode, musicLp!: BiquadFilterNode, sfxVol!: GainNode, engineBus!: GainNode, ambBus!: GainNode

  function boot(): AudioContext | null {
    if (ctx || dead) return ctx
    try {
      const AC: typeof AudioContext | undefined = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) { dead = true; return null }
      const c = (ctx = new AC({ latencyHint: 'interactive' })), G = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }
      // limitador de seguridad; se compensa la ganancia automática del nodo (≈ 0.6 · reducción a 0 dBFS)
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 5; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14
      const trim = G(0.95, c.destination); lim.connect(trim)
      master = G(taper(vMaster), lim); musicVol = G(taper(vMusic) * BUS.music, master)
      musicDuck = G(1, musicVol); musicLp = c.createBiquadFilter(); musicLp.type = 'lowpass'; musicLp.frequency.value = 20000; musicLp.Q.value = 0.4; musicLp.connect(musicDuck)
      sfxVol = G(taper(vSfx), master); engineBus = G(BUS.engine, sfxVol); ambBus = G(1, sfxVol)
      c.addEventListener('statechange', () => { if (unlocked && !document.hidden && c.state !== 'running' && c.state !== 'closed') resume() })
    } catch (e) { dead = true; ctx = null; console.warn('[audio] sin WebAudio', e) }
    return ctx
  }
  let wokeAt = -1e9
  function resume() { const c = ctx; if (!c || !unlocked || c.state === 'running' || c.state === 'closed' || document.hidden) return; wokeAt = performance.now(); try { c.resume().catch(() => {}) } catch { /* iOS interrumpido: se reintenta en el próximo gesto */ } }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (!ctx || !unlocked) return; if (document.hidden) ctx.suspend().catch(() => {}); else resume() })
    addEventListener('pageshow', resume); addEventListener('focus', resume)
    // iOS deja el contexto "interrupted" tras una llamada o Siri: cualquier gesto lo recupera
    for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, () => { if (unlocked) resume() }, { capture: true, passive: true })
  }
  /** Congela el valor actual y descarta lo programado (cancelar una rampa a medias daría un salto) */
  const freeze = (p: AudioParam, t: number) => { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t) }
  const glide = (p: AudioParam, v: number, tc = 0.03) => { if (ctx) p.setTargetAtTime(v, ctx.currentTime, tc) }

  // ---------------------------------------------------------------- carga
  async function fetchBuf(file: string, tick?: (f: number) => void): Promise<AudioBuffer> {
    const c = ctx; if (!c) throw new Error('sin contexto')
    const r = await fetch(BASE + file); if (!r.ok) throw new Error(`${file}: ${r.status}`)
    let data: ArrayBuffer; const len = +(r.headers.get('content-length') ?? 0)
    if (tick && r.body && len) {
      const rd = r.body.getReader(), parts: Uint8Array[] = []; let n = 0
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(Math.min(0.95, n / len)) }
      const a = new Uint8Array(n); let o = 0; for (const q of parts) { a.set(q, o); o += q.length } data = a.buffer
    } else data = await r.arrayBuffer()
    return new Promise((ok, no) => { const p = c.decodeAudioData(data, ok, e => no(e ?? new Error('decodificación: ' + file))) as Promise<AudioBuffer> | undefined; p?.catch?.(() => {}) })
  }
  interface Bank extends Clip { map: Record<string, Region[]> }
  let sfx: Bank | null = null, voc: Bank | null = null, crowdBuf: Clip | null = null
  /** Localiza el pico de sincronía del principio: absorbe el retardo del códec de cada navegador */
  function sync(buf: AudioBuffer): Clip { const d = buf.getChannelData(0), n = Math.min(d.length, (buf.sampleRate * 0.23) | 0); let m = 0, k = buf.sampleRate * 0.125; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]!); if (v > m) { m = v; k = i } } return { buf, sync: k / buf.sampleRate } }

  let loading: Promise<void> | null = null
  function load(onProgress?: (p: number) => void): Promise<void> {
    if (loading) return loading.then(() => onProgress?.(1))
    if (!boot()) { onProgress?.(1); return Promise.resolve() }
    const w = [4, 2, 4, 0.5, 0.5], done = w.map(() => 0), tot = w.reduce((a, b) => a + b, 0), tick = (i: number) => (f: number) => { done[i] = f; onProgress?.(done.reduce((a, v, j) => a + v * w[j]!, 0) / tot) }
    const job = (i: number, p: Promise<unknown>) => p.catch(e => console.warn('[audio]', e)).then(() => tick(i)(1))
    return (loading = Promise.all([
      job(0, fetchBuf(MANIFEST.sfx.file, tick(0)).then(b => { sfx = { ...sync(b), map: MANIFEST.sfx.map } })),
      job(1, fetchBuf(MANIFEST.voices.file, tick(1)).then(b => { voc = { ...sync(b), map: MANIFEST.voices.map } })),
      job(2, track('menu', tick(2))),
      job(3, fetchBuf(MANIFEST.crowd.file).then(b => { crowdBuf = sync(b); viento(); ambApply(true) })),
      job(4, startEngines()),
    ]).then(() => {}))
  }

  // ---------------------------------------------------------------- música
  const tracks = new Map<string, Promise<Track>>() // decodificadas; se guardan solo las 2 últimas (≈ 40 MB cada una)
  function track(name: string, tick?: (f: number) => void): Promise<Track> {
    const old = tracks.get(name); if (old) { tracks.delete(name); tracks.set(name, old); return old }
    const m = MANIFEST.music[name]; if (!m || !ctx) return Promise.reject(new Error('pista desconocida ' + name))
    const p = Promise.all([fetchBuf(m.file, tick), m.extra ? fetchBuf(m.extra).catch(e => { console.warn('[audio]', e); return null }) : null]).then(([m, x]) => ({ main: sync(m), extra: x && sync(x) }))
    tracks.set(name, p); p.catch(() => tracks.delete(name))
    for (const k of tracks.keys()) { if (tracks.size <= 2) break; if (k !== name && k !== cur?.name) tracks.delete(k) }
    return p
  }
  let want: Music = null, cur: Playing | null = null, token = 0, final = false, inten = 0, retry = 0
  const rate = () => (final ? FINAL_RATE : 1), exGain = () => (final ? 1 : 0.4 * inten * inten) * BUS.stem
  function loopSrc(k: Clip, start: number, dur: number, to: AudioNode, at: number, r: number) { const s = ctx!.createBufferSource(); const a = k.sync + start; s.buffer = k.buf; s.loop = true; s.loopStart = a; s.loopEnd = a + dur; s.playbackRate.value = r; s.connect(to); s.start(at, a); return s }
  function halt(p: Playing, fade: number) { const c = ctx!, t = c.currentTime, f = Math.max(0.02, fade); freeze(p.out.gain, t); p.out.gain.setTargetAtTime(0, t, f / 4); for (const s of [p.main, p.extra]) try { s?.stop(t + f * 1.6) } catch { /* ya parada */ } p.main.onended = () => { p.out.disconnect(); p.main.buffer = null; if (p.extra) p.extra.buffer = null } }
  function music(m: Music, o?: { fade?: number }) {
    if (m === want || !boot()) return
    const fade = o?.fade ?? 0.8, my = ++token; want = m; final = false; retry = 0
    const old = cur; cur = null; if (old) halt(old, fade)
    if (m) start(m, my, old ? fade : Math.min(fade, 0.4))
  }
  function start(m: string, my: number, fade: number) {
    track(m).then(t => {
      const c = ctx; if (!c || my !== token) return
      const info = MANIFEST.music[m]!, at = c.currentTime + 0.06, out = c.createGain(); out.gain.setValueAtTime(0.0001, at); out.gain.linearRampToValueAtTime(1, at + Math.max(0.015, fade * 0.6)); out.connect(musicLp)
      const main = loopSrc(t.main, info.start, info.dur, out, at, rate()); let extra: AudioBufferSourceNode | null = null, ex: GainNode | null = null
      if (t.extra) { ex = c.createGain(); ex.gain.value = exGain(); ex.connect(out); extra = loopSrc(t.extra, info.start, info.dur, ex, at, rate()) }
      cur = { name: m, main, extra, out, ex }
    }).catch(e => { console.warn('[audio] música', e); if (my === token && retry++ < 3) setTimeout(() => { if (my === token) start(m, my, fade) }, 1500 * retry); else if (my === token) want = null })
  }
  function finalLap(on: boolean) {
    if (on === final) return; final = on; const c = ctx; if (!c || !cur) return
    // misma automatización en ambas fuentes: siguen en fase muestra a muestra
    const t = c.currentTime + 0.02, r = rate(); for (const s of [cur.main, cur.extra]) if (s) { freeze(s.playbackRate, t); s.playbackRate.linearRampToValueAtTime(r, t + 0.7) }
    if (cur.ex) glide(cur.ex.gain, exGain(), on ? 0.25 : 0.4)
    if (on) track('results').catch(() => {}) // se adelanta la descarga del tema de resultados
  }
  let lastInt = -1
  function intensity(v: number) { inten = clamp01(v); if (Math.abs(inten - lastInt) < 0.03 && !(inten === 0 && lastInt > 0)) return; lastInt = inten; if (cur?.ex && !final) glide(cur.ex.gain, exGain(), 0.35) }
  let duckEnd = 0, duckAmt = 0
  function duck(a: number, hold: number) { const c = ctx; if (!c || a <= 0) return; const t = c.currentTime; if (t < duckEnd && a < duckAmt) return; duckAmt = a; duckEnd = t + hold; const g = musicDuck.gain; freeze(g, t); g.setTargetAtTime(1 - a, t, 0.025); g.setTargetAtTime(1, t + hold, 0.22) }

  // ---------------------------------------------------------------- efectos y voces
  const live: Live[] = Array.from({ length: MAX_VOICES }, () => ({ name: '', pri: 0, t0: 0, end: 0, src: null, g: null })), lastAt: Record<string, number> = {}, lastVar: Record<string, number> = {}
  function fire(b: Bank | null, key: string, pri: number, max: number, gap: number, pitch: number, vol: number, pan: number, dist: number, sends: number) {
    const c = ctx; if (!b || !c || (c.state !== 'running' && performance.now() - wokeAt > 400)) return 0 // el primer gesto suena aunque el contexto aún esté despertando
    const rs = b.map[key], t = c.currentTime; if (!rs) return 0
    if (t - (lastAt[key] ?? -9) < gap) return 0
    const g = vol * falloff(dist) * sends; if (!(g > 0.008)) return 0
    // hueco libre → si no, la voz del mismo nombre más vieja (al llegar a `max`) → si no, la menos importante
    let slot: Live | null = null, same = 0, oldest: Live | null = null, weak: Live | null = null
    for (const v of live) {
      if (v.end <= t) { slot ??= v; continue }
      if (v.name === key) { same++; if (!oldest || v.t0 < oldest.t0) oldest = v }
      if (!weak || v.pri < weak.pri || (v.pri === weak.pri && v.t0 < weak.t0)) weak = v
    }
    if (same >= max) slot = oldest
    else if (!slot) { if (!weak || weak.pri > pri) return 0; slot = weak }
    const v = slot!; if (v.end > t && v.src && v.g) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.006); try { v.src.stop(t + 0.04) } catch { /* ya parada */ } }
    let i = (Math.random() * rs.length) | 0; if (rs.length > 1 && i === lastVar[key]) i = (i + 1) % rs.length; lastVar[key] = i; lastAt[key] = t
    const [off, dur] = rs[i]! as [number, number], src = c.createBufferSource(), gn = c.createGain(); src.buffer = b.buf; src.playbackRate.value = pitch; gn.gain.value = g; let head: AudioNode = src
    if (dist > 22) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(700, 14000 / (1 + (dist - 22) / 25)); lp.Q.value = 0.3; head.connect(lp); head = lp }
    head.connect(gn); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); gn.connect(p); p.connect(sfxVol) } else gn.connect(sfxVol)
    src.start(t, b.sync + off, dur); v.name = key; v.pri = pri; v.t0 = t; v.end = t + dur / pitch; v.src = src; v.g = gn
    src.onended = () => { gn.disconnect(); if (v.src === src) { v.src = null; v.g = null; v.end = 0 } }
    return g
  }
  function play(name: Sfx, o?: { vol?: number; pitch?: number; pan?: number; dist?: number }) {
    const k = sfxCfg(name), g = fire(sfx, name, k.p, k.max, k.gap, Math.max(0.25, Math.min(4, (o?.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * k.rnd))), o?.vol ?? 1, o?.pan ?? 0, o?.dist ?? 0, BUS.sfx)
    if (g && k.duck) duck(k.duck * Math.min(1, g), Math.min(2.6, (MANIFEST.sfx.map[name]?.[0]?.[1] ?? 0.5) * 0.45))
  }
  function voice(char: number, v: Voice, o?: { vol?: number; pan?: number; dist?: number }) { fire(voc, `${char & 7}:${v}`, v === 'win' || v === 'lose' ? 9 : 6, 1, 0.12, 0.96 + Math.random() * 0.08, o?.vol ?? 1, o?.pan ?? 0, o?.dist ?? 0, BUS.voice) }

  // ---------------------------------------------------------------- motores
  const P = new Float32Array(MAX_ENGINES * EP.SIZE), busy = new Uint8Array(MAX_ENGINES); let port: MessagePort | null = null, local: EngineMixer | null = null, dirty = false, meSlot = -1
  const flush = () => { dirty = false; if (port) port.postMessage(P); else if (local) local.p.set(P) }
  const touch = () => { if (!dirty) { dirty = true; queueMicrotask(flush) } } // un único mensaje por fotograma con todos los motores
  let engNode: AudioNode | null = null
  async function startEngines() {
    const c = ctx!; if (engNode) return
    if (c.audioWorklet) for (const mk of [() => URL.createObjectURL(new Blob([workletSource()], { type: 'text/javascript' })), () => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(workletSource())]) {
      try {
        const u = mk(); await c.audioWorklet.addModule(u); if (u.startsWith('blob:')) URL.revokeObjectURL(u)
        const n = new AudioWorkletNode(c, 'orbita-engines', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { slots: MAX_ENGINES } })
        n.onprocessorerror = () => { console.warn('[audio] worklet caído; paso al modo de reserva'); n.disconnect(); port = null; fallback() }
        n.connect(engineBus); port = n.port; engNode = n; flush(); return
      } catch (e) { console.warn('[audio] worklet', e) }
    }
    fallback() // http sin TLS en la red local, CSP estricta o navegador antiguo
  }
  function fallback() {
    const c = ctx!; try { const m = createEngineMixer(c.sampleRate, MAX_ENGINES), n = c.createScriptProcessor(1024, 0, 2); n.onaudioprocess = e => m.process(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1), e.outputBuffer.length); n.connect(engineBus); local = m; engNode = n; flush() } catch (e) { console.warn('[audio] sin motores', e) }
  }
  const mute: EngineVoice = { set() {}, stop() {} }
  function engine(char: number, kart: number, isMe: boolean): EngineVoice {
    let s = busy.indexOf(0); if (s < 0) return mute
    busy[s] = 1; const o = s * EP.SIZE; P.fill(0, o, o + EP.SIZE); P[o + EP.CHAR] = char & 7; P[o + EP.KART] = kart & 3; P[o + EP.ME] = isMe ? 1 : 0; P[o + EP.DOPP] = 1; P[o + EP.DIST] = isMe ? 0 : 999; if (isMe) meSlot = s
    return {
      set(rpm, load, boost, drift, air, dist, pan, doppler) {
        if (s < 0) return
        P[o] = 1; P[o + 4] = rpm === rpm ? rpm : 0; P[o + 5] = clamp01(load); P[o + 6] = clamp01(boost); P[o + 7] = clamp01(drift); P[o + 8] = clamp01(air); P[o + 9] = dist === dist ? dist : 999; P[o + 10] = pan === pan ? pan : 0; P[o + 11] = doppler > 0.3 ? (doppler < 3 ? doppler : 3) : 1
        touch()
      },
      stop() { if (s < 0) return; P[o] = 0; touch(); const k = s; s = -1; if (meSlot === k) meSlot = -1; setTimeout(() => { busy[k] = 0 }, 250) }, // el hueco se reutiliza tras el fundido
    }
  }

  // ---------------------------------------------------------------- ambiente
  let aCrowd = 0, aWind = 0, sCrowd = -1, sWind = -1, gCrowd: GainNode | null = null, gWind: GainNode | null = null, fWind: BiquadFilterNode | null = null
  function ambience(crowd: number, wind: number) { aCrowd = clamp01(crowd); aWind = clamp01(wind); ambApply(false) }
  let windBuf: AudioBuffer | null = null      // el ruido del viento se fabrica al cargar, no en la salida
  function viento() {
    const c = ctx!; if (windBuf) return windBuf
    const n = (c.sampleRate * 3) | 0, b = c.createBuffer(2, n, c.sampleRate), X = (c.sampleRate * 0.2) | 0
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), t = new Float32Array(n + X); let l = 0; for (let i = 0; i < n + X; i++) { l += 0.12 * (Math.random() * 2 - 1 - l); t[i] = l * 2.2 } for (let i = 0; i < n; i++) { const w = i < X ? i / X : 1; d[i] = t[i]! * Math.sqrt(w) + (i < X ? t[i + n]! * Math.sqrt(1 - w) : 0) } }
    return windBuf = b
  }
  function ambApply(force: boolean) {
    const c = ctx; if (!c) return
    if (aCrowd > 0.004 && !gCrowd && crowdBuf) { gCrowd = c.createGain(); gCrowd.gain.value = 0; gCrowd.connect(ambBus); loopSrc(crowdBuf, MANIFEST.crowd.start, MANIFEST.crowd.dur, gCrowd, c.currentTime, 1); sCrowd = -1 }
    if (aWind > 0.004 && !gWind) {
      gWind = c.createGain(); gWind.gain.value = 0; fWind = c.createBiquadFilter(); fWind.type = 'bandpass'; fWind.Q.value = 0.7; fWind.frequency.value = 400; fWind.connect(gWind); gWind.connect(ambBus); loopSrc({ buf: viento(), sync: 0 }, 0, 3, fWind, c.currentTime, 1); sWind = -1
    }
    // solo se programa cuando el cambio se oye (se llama en cada fotograma)
    if (gCrowd && (force || Math.abs(aCrowd - sCrowd) > 0.02 || (aCrowd === 0 && sCrowd > 0))) { sCrowd = aCrowd; glide(gCrowd.gain, aCrowd ** 1.4 * BUS.crowd, 0.12) }
    if (gWind && (force || Math.abs(aWind - sWind) > 0.02 || (aWind === 0 && sWind > 0))) { sWind = aWind; glide(gWind.gain, aWind * aWind * BUS.wind, 0.1); glide(fWind!.frequency, 260 + 1500 * aWind, 0.1) }
  }

  return {
    unlock() {
      const c = boot(); if (!c) return; unlocked = true; resume()
      try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start() } catch { /* solo hace falta en iOS antiguos */ }
    },
    load,
    setVolumes(m, mu, s) { vMaster = m; vMusic = mu; vSfx = s; if (!ctx) return; glide(master.gain, taper(m)); glide(musicVol.gain, taper(mu) * BUS.music); glide(sfxVol.gain, taper(s)) },
    play, voice, music, finalLap, intensity, engine, ambience,
    pause(on) { if (on === paused) return; paused = on; if (!ctx) return; glide(engineBus.gain, on ? 0 : BUS.engine, 0.04); glide(ambBus.gain, on ? 0 : 1, 0.06); glide(musicLp.frequency, on ? 520 : 20000, 0.09); glide(musicVol.gain, taper(vMusic) * BUS.music * (on ? 0.6 : 1), 0.08) },
  }
}
