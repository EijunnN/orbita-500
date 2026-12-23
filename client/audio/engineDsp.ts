// Síntesis de motores. FUNCIÓN AUTOCONTENIDA: se serializa con toString() dentro del AudioWorklet
// (y se usa tal cual en el modo de reserva y en el mezclador offline). No puede usar nada de fuera.

/** Parámetros por motor dentro del Float32Array compartido */
export const EP = { ON: 0, CHAR: 1, KART: 2, ME: 3, RPM: 4, LOAD: 5, BOOST: 6, DRIFT: 7, AIR: 8, DIST: 9, PAN: 10, DOPP: 11, SIZE: 12 } as const
export const MAX_ENGINES = 12

export interface EngineMixer { p: Float32Array; process(L: Float32Array, R: Float32Array, n: number): void }

export function createEngineMixer(sr: number, slots: number): EngineMixer {
  const SZ = 12, T = 2048, TM = T - 1, TAU = Math.PI * 2
  const p = new Float32Array(slots * SZ)
  let seed = 12345
  const rnd = () => { seed = (seed * 1664525 + 1013904223) | 0; return seed / 2147483648 }
  const sine = new Float32Array(T + 1); for (let i = 0; i <= T; i++) sine[i] = Math.sin(TAU * i / T)

  // --- un ciclo de motor (720°) por tabla; suma de explosiones con reparto irregular = ronroneo de V8 cruzado
  // [explosiones, desorden de amplitud, desfases, anchura]
  const KARTS = [
    { amp: [1, 0.72, 0.95, 0.6, 1, 0.66, 0.9, 0.8], off: [0, 0.05, -0.03, 0.09, 0, -0.06, 0.04, 0.02], w: 1, tone: 1, f1: 105, f2: 390, turb: 0.8, tr: 1 },
    { amp: [1, 0.86, 0.96, 0.84, 1, 0.88, 0.94, 0.86], off: [0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02], w: 0.8, tone: 1.12, f1: 125, f2: 520, turb: 1.7, tr: 1.26 },
    { amp: [1, 0.35, 0.8, 0.3, 0.95, 0.4, 0.75, 0.3], off: [0, 0.16, 0.05, 0.2, 0, 0.14, 0.06, 0.18], w: 1.35, tone: 0.86, f1: 88, f2: 310, turb: 0.5, tr: 0.84 },
    { amp: [1, 0.9, 0.7, 1, 0.9, 0.7, 1, 0.8], off: [0, 0.03, 0.05, 0, 0.03, 0.05, 0, 0.03], w: 0.7, tone: 1.2, f1: 140, f2: 640, turb: 1.4, tr: 1.5 },
  ]
  // por piloto: afinación, color del escape y altura de la turbina
  const CH_P = [1.1, 1.0, 0.95, 0.82, 1.05, 0.79, 1.04, 1.2], CH_F = [1.12, 1, 0.94, 0.8, 1.06, 0.78, 1.02, 1.24], CH_T = [1.12, 1, 0.75, 0.84, 1.19, 0.8, 1.06, 1.34]
  const tabs = KARTS.map(k => [0.34, 0.075].map((dec, hard) => {
    // espectro de la suma de pulsos, limitado en banda (sin aliasing hasta ~32 ciclos/s)
    const raw = new Float64Array(T), out = new Float32Array(T + 1)
    for (let j = 0; j < 8; j++) {
      const c = (j + k.off[j]!) / 8 * T, D = dec * k.w * T / 8, A = (hard ? 0.012 : 0.11) * T / 8 * 1.5
      for (let i = 0; i < T; i++) { const d = i - ((c + T) % T), x = d < 0 ? d + T : d; if (x < D * 9) raw[i]! += k.amp[j]! * (1 - Math.exp(-x / A)) * Math.exp(-x / D) * (1 + (hard ? 0.5 * Math.sin(x / D * 2.1) : 0)) }
    }
    const HM = hard ? 560 : 90
    for (let h = 1; h <= HM; h++) {
      let a = 0, b = 0; for (let i = 0; i < T; i++) { const q = (h * i) & TM; a += raw[i]! * sine[(q + T / 4) & TM]!; b += raw[i]! * sine[q]! }
      const win = Math.cos(Math.PI / 2 * h / (HM + 1)); a *= 2 / T * win; b *= 2 / T * win
      for (let i = 0; i < T; i++) { const q = (h * i) & TM; out[i]! += a * sine[(q + T / 4) & TM]! + b * sine[q]! }
    }
    let m = 0; for (let i = 0; i < T; i++) m += out[i]! * out[i]!; m = 0.33 / Math.sqrt(m / T); for (let i = 0; i < T; i++) out[i]! *= m; out[T] = out[0]!
    return out
  }))

  // estado por motor (todo preasignado)
  const mk = () => new Float64Array(slots)
  const ph = mk(), t1 = mk(), t2 = mk(), vb = mk(), wob = mk(), jit = mk(), rpm = mk(), load = mk(), bst = mk(), drf = mk(), air = mk(), dop = mk(), gl = mk(), gr = mk(), act = mk(), n1 = mk(), n2 = mk(), sub = mk()
  const F = 6, st = new Float64Array(slots * F * 2), co = new Float64Array(F * 3) // filtros SVF: a,b por filtro
  for (let i = 0; i < slots; i++) { ph[i] = i * 0.137 % 1; dop[i] = 1 }
  let lx = 0, rx = 0, ly = 0, ry = 0
  const setF = (k: number, f: number, q: number) => { const g = Math.tan(Math.PI * Math.min(f, sr * 0.42) / sr), a1 = 1 / (1 + g * (g + 1 / q)); co[k * 3] = a1; co[k * 3 + 1] = g * a1; co[k * 3 + 2] = g * g * a1 }

  function process(L: Float32Array, R: Float32Array, n: number) {
    for (let i = 0; i < n; i++) { L[i] = 0; R[i] = 0 }
    const dt = n / sr, sm = 1 - Math.exp(-dt / 0.035), sf = 1 - Math.exp(-dt / 0.018)
    for (let e = 0; e < slots; e++) {
      const o = e * SZ, on = p[o]! > 0.5, me = p[o + 3]! > 0.5, dist = p[o + 9]!
      if (!on && gl[e]! + gr[e]! < 1e-5) { gl[e] = gr[e] = 0; continue }
      const K = KARTS[(p[o + 2]! | 0) & 3]!, tb = tabs[(p[o + 2]! | 0) & 3]!, c = (p[o + 1]! | 0) & 7, ta = tb[0]!, th = tb[1]!
      const r0 = rpm[e]!
      rpm[e]! += (Math.max(0, Math.min(1.4, p[o + 4]!)) - r0) * sm; load[e]! += (p[o + 5]! - load[e]!) * sm; bst[e]! += (p[o + 6]! - bst[e]!) * sf; drf[e]! += (p[o + 7]! - drf[e]!) * sm; air[e]! += (p[o + 8]! - air[e]!) * sf; dop[e]! += (p[o + 11]! - dop[e]!) * sm
      const r = rpm[e]!, ld = load[e]!, b = bst[e]!, d = drf[e]!, a = air[e]!, dp = dop[e]!
      // "cansancio": a régimen constante el motor propio se retira unos dB y vuelve al cambiar algo
      const mv = Math.min(1, Math.abs(r - r0) / dt * 3 + b * 0.9 + d * 0.5 + a * 0.5); act[e]! += (mv - act[e]!) * (mv > act[e]! ? sf : dt / 2.2)
      const near = me ? 1 : 1 / (1 + Math.pow(Math.max(0, dist) / 9, 1.5)), cut = me ? 1 : 1 / (1 + Math.max(0, dist) / 55)
      let G = (on ? 1 : 0) * near * (me ? 0.55 + 0.45 * act[e]! : 0.8) * (0.6 + 0.25 * ld + 0.22 * r); if (!me && dist > 130) G = 0
      const pa = (Math.max(-1, Math.min(1, p[o + 10]!)) * (me ? 0.3 : 0.9) + 1) * Math.PI / 4, tl = G * Math.cos(pa), tr = G * Math.sin(pa)
      const dl = (tl - gl[e]!) * (1 - Math.exp(-dt / 0.03)) / n, dr = (tr - gr[e]!) * (1 - Math.exp(-dt / 0.03)) / n
      if (tl + tr + gl[e]! + gr[e]! < 4e-4) { gl[e] = tl; gr[e] = tr; continue }
      // frecuencia de explosión: ralentí ~44 Hz, a fondo ~185 Hz, con deriva lenta para que respire
      wob[e]! += (rnd() - wob[e]! * 0.02) * 0.02
      const fire = (44 + 141 * Math.pow(r, 0.92)) * CH_P[c]! * K.tone * dp * (1 + wob[e]! * 0.014) * (1 + 0.05 * b), inc = fire / 8 / sr
      const hard = 0.12 + 0.6 * ld * (1 - 0.35 * a) + 0.2 * b, dg = 1.1 + 1.6 * ld + 1.2 * b
      const cf = CH_F[c]!
      setF(0, K.f1 * cf, 1.6); setF(1, K.f2 * cf * (0.9 + 0.35 * r), 1.4); setF(2, (420 + 1500 * ld * (0.4 + 0.6 * r) * (me ? 0.7 + 0.3 * act[e]! : 1) + 1700 * b) * cut, 0.75)
      const bo = b > 0.015, sq = d > 0.03 && near > 0.08
      if (bo) setF(3, (480 + 900 * b) * (0.8 + 0.4 * cut), 0.8)
      if (sq) { jit[e]! += (rnd() - jit[e]! * 0.08) * 0.14; const s0 = (760 + 210 * d + 60 * jit[e]!) * (0.9 + 0.1 * cf) * dp; setF(4, s0, 16); setF(5, s0 * 1.52, 18) }
      const ft = (520 + 1250 * r + 700 * b) * CH_T[c]! * K.tr * dp, i1 = ft / sr, i2 = ft * 1.4983 / sr, gt = (0.012 + 0.02 * ld * r + 0.06 * b) * K.turb * (0.35 + 0.65 * cut)
      const gb = 1.15 * b, gs = (me ? 1.5 : 1.1) * d * d, gw = me ? 0.05 * r + 0.13 * a : 0, s = e * F * 2
      let P = ph[e]!, A1 = t1[e]!, A2 = t2[e]!, V = vb[e]!, S = sub[e]!, NL = n1[e]!, NW = n2[e]!, g0 = gl[e]!, g1 = gr[e]!, x: number, y: number, v3: number, v1: number, v2: number
      const iv = 5.3 / sr
      for (let i = 0; i < n; i++) {
        P += inc; if (P >= 1) P -= 1
        const q = P * T, k = q | 0, f = q - k, w = rnd()
        const so = ta[k]! + (ta[k + 1]! - ta[k]!) * f, ha = th[k]! + (th[k + 1]! - th[k]!) * f
        x = so * (1 - hard) + ha * hard * 1.25; x += w * 0.05 * (0.3 + ha * ha) * (0.4 + ld); x *= dg; x = x / (1 + Math.abs(x))
        // escape: cuerpo + dos resonancias fijas + paso bajo según carga
        let j = s; v3 = x - st[j + 1]!; v1 = co[0]! * st[j]! + co[1]! * v3; v2 = st[j + 1]! + co[1]! * st[j]! + co[2]! * v3; st[j] = 2 * v1 - st[j]!; st[j + 1] = 2 * v2 - st[j + 1]!; y = x * 0.55 + v1 * 0.75
        j = s + 2; v3 = x - st[j + 1]!; v1 = co[3]! * st[j]! + co[4]! * v3; v2 = st[j + 1]! + co[4]! * st[j]! + co[5]! * v3; st[j] = 2 * v1 - st[j]!; st[j + 1] = 2 * v2 - st[j + 1]!; y += v1 * 0.6
        j = s + 4; v3 = y - st[j + 1]!; v1 = co[6]! * st[j]! + co[7]! * v3; v2 = st[j + 1]! + co[7]! * st[j]! + co[8]! * v3; st[j] = 2 * v1 - st[j]!; st[j + 1] = 2 * v2 - st[j + 1]!; y = v2
        // turbina: quinta justa con vibrato lento
        V += iv; if (V >= 1) V -= 1; const vv = 1 + 0.004 * sine[(V * T) | 0]!
        A1 += i1 * vv; if (A1 >= 1) A1 -= 1; A2 += i2 * vv; if (A2 >= 1) A2 -= 1
        y += (sine[(A1 * T) | 0]! + 0.5 * sine[(A2 * T) | 0]!) * gt
        if (bo) { S += fire * 0.5 / sr; if (S >= 1) S -= 1; NL += 0.03 * (w - NL); j = s + 6; v3 = w - st[j + 1]!; v1 = co[9]! * st[j]! + co[10]! * v3; v2 = st[j + 1]! + co[10]! * st[j]! + co[11]! * v3; st[j] = 2 * v1 - st[j]!; st[j + 1] = 2 * v2 - st[j + 1]!; y += (v1 * 0.55 + NL * 0.9 + sine[(S * T) | 0]! * 0.2) * gb }
        if (sq) {
          j = s + 8; v3 = w - st[j + 1]!; v1 = co[12]! * st[j]! + co[13]! * v3; v2 = st[j + 1]! + co[13]! * st[j]! + co[14]! * v3; st[j] = 2 * v1 - st[j]!; st[j + 1] = 2 * v2 - st[j + 1]!; let z = v1
          j = s + 10; v3 = w - st[j + 1]!; v1 = co[15]! * st[j]! + co[16]! * v3; v2 = st[j + 1]! + co[16]! * st[j]! + co[17]! * v3; st[j] = 2 * v1 - st[j]!; st[j + 1] = 2 * v2 - st[j + 1]!; z += v1 * 0.6; z *= 0.32; y += z / (1 + Math.abs(z)) * gs
        }
        if (gw) { NW += 0.09 * (w - NW); y += NW * gw }
        g0 += dl; g1 += dr; L[i]! += y * g0; R[i]! += y * g1
      }
      ph[e] = P; t1[e] = A1; t2[e] = A2; vb[e] = V; sub[e] = S; n1[e] = NL; n2[e] = NW; gl[e] = g0; gr[e] = g1
    }
    for (let i = 0; i < n; i++) { const a = L[i]! * 0.6, b = R[i]! * 0.6; ly = a - lx + 0.9985 * ly; lx = a; ry = b - rx + 0.9985 * ry; rx = b; L[i] = ly / (1 + Math.abs(ly) * 0.25); R[i] = ry / (1 + Math.abs(ry) * 0.25) }
  }
  return { p, process }
}

/** Código del procesador (va en un Blob: no depende de rutas del servidor) */
export const workletSource = () => `const mk=${createEngineMixer.toString()};
registerProcessor('orbita-engines',class extends AudioWorkletProcessor{constructor(o){super();this.m=mk(sampleRate,o.processorOptions.slots);this.port.onmessage=e=>{this.m.p.set(e.data)}}
process(_,out){const a=out[0];if(a&&a[0])this.m.process(a[0],a[1]||a[0],a[0].length);return true}});`
