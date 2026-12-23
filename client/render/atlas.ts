import * as THREE from 'three'
// 16 rótulos en una rejilla 4x4 (celda 512x128 lógica). Marcas inventadas.
type D = (c: CanvasRenderingContext2D, w: number, h: number) => void
const F = (s: number, it = true) => `${it ? 'italic ' : ''}900 ${s}px Anybody, "Arial Black", Impact, sans-serif`
const fit = (c: CanvasRenderingContext2D, t: string, x: number, y: number, mw: number, s: number, it = true, al: CanvasTextAlign = 'center') => { c.textAlign = al; c.textBaseline = 'middle'; do { c.font = F(s, it); s -= 2 } while (c.measureText(t).width > mw && s > 10); c.fillText(t, x, y) }
const bg = (c: CanvasRenderingContext2D, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(0, 0, w, h) }
const stripes = (c: CanvasRenderingContext2D, w: number, h: number, cols: string[], x: number, sw: number) => cols.forEach((k, i) => { c.fillStyle = k; c.beginPath(); const a = x + i * sw; c.moveTo(a + h * .4, 0); c.lineTo(a + sw + h * .4, 0); c.lineTo(a + sw - h * .0, h); c.lineTo(a, h); c.fill() })
const I = '#1B1A2E', CR = '#F7E8CC', RD = '#F0432A', MG = '#FFB01F', TL = '#12A7A0', BL = '#2B4BD8', PK = '#FF7DA8'
const L: D[] = [
  (c, w, h) => { bg(c, w, h, RD); c.fillStyle = CR; fit(c, 'COSMOCOLA', w * .54, h * .53, w * .76, 78); c.beginPath(); c.arc(w * .085, h * .5, h * .3, 0, 7); c.fill(); c.fillStyle = RD; c.beginPath(); c.arc(w * .085, h * .5, h * .17, 0, 7); c.fill() },
  (c, w, h) => { bg(c, w, h, MG); stripes(c, w, h, [I, RD, I], w * .72, 30); c.fillStyle = I; fit(c, 'VÓRTICE', w * .37, h * .43, w * .66, 76); c.font = F(24); fit(c, 'LLANTAS DE GRAVEDAD', w * .36, h * .82, w * .6, 26) },
  (c, w, h) => { bg(c, w, h, I); c.fillStyle = MG; fit(c, 'NITROX', w * .5, h * .52, w * .62, 92); stripes(c, w, h, [RD, MG, TL], 6, 18); stripes(c, w, h, [TL, MG, RD], w - 84, 18) },
  (c, w, h) => { bg(c, w, h, TL); c.fillStyle = CR; fit(c, 'BANCO ORBITAL', w * .56, h * .52, w * .74, 60); c.lineWidth = 9; c.strokeStyle = MG; c.beginPath(); c.ellipse(w * .1, h * .5, h * .4, h * .15, -.5, 0, 7); c.stroke(); c.beginPath(); c.arc(w * .1, h * .5, h * .19, 0, 7); c.fill() },
  (c, w, h) => { bg(c, w, h, CR); c.fillStyle = RD; fit(c, 'PIZZA LUNA', w * .42, h * .44, w * .74, 74); c.fillStyle = I; fit(c, 'CALIENTE EN 30 AÑOS LUZ', w * .42, h * .84, w * .7, 24); c.fillStyle = MG; c.beginPath(); c.moveTo(w * .84, h * .9); c.arc(w * .84, h * .9, h * .78, -2.0, -1.0); c.fill(); c.fillStyle = RD; for (const [x, y] of [[.835, .5], [.865, .36], [.85, .68]]) { c.beginPath(); c.arc(w * x, h * y, 9, 0, 7); c.fill() } },
  (c, w, h) => { bg(c, w, h, BL); c.fillStyle = '#fff'; fit(c, 'RADIO MARTE', w * .42, h * .5, w * .7, 58); c.fillStyle = MG; c.fillRect(w * .8, 0, w * .2, h); c.fillStyle = I; fit(c, '88.5', w * .9, h * .53, w * .17, 50) },
  (c, w, h) => { bg(c, w, h, PK); c.fillStyle = I; fit(c, 'TACOS 0G', w * .5, h * .5, w * .8, 84); c.fillStyle = CR; c.fillRect(0, h - 14, w, 14); c.fillRect(0, 0, w, 14) },
  (c, w, h) => { bg(c, w, h, I); c.fillStyle = CR; fit(c, 'MOTEL SATURNO', w * .5, h * .42, w * .86, 60); c.fillStyle = PK; fit(c, 'HABITACIONES CON ANILLO', w * .5, h * .82, w * .7, 26) },
  (c, w, h) => { bg(c, w, h, CR); stripes(c, w, h, [RD, MG, TL, BL], 0, 26); c.fillStyle = I; fit(c, 'ÓRBITA 500', w * .6, h * .53, w * .7, 78) },
  (c, w, h) => { bg(c, w, h, RD); c.fillStyle = MG; c.beginPath(); c.arc(w * .5, h * 1.5, h * 1.35, 0, 7); c.fill(); c.fillStyle = I; fit(c, 'GASÓLEO GALAXIA', w * .5, h * .58, w * .86, 60) },
  (c, w, h) => { bg(c, w, h, TL); c.fillStyle = I; c.fillRect(0, 0, w * .26, h); c.fillStyle = MG; fit(c, '7', w * .13, h * .54, w * .2, 104); c.fillStyle = CR; fit(c, 'COLONIA SIETE', w * .63, h * .53, w * .68, 58) },
  (c, w, h) => { bg(c, w, h, MG); c.fillStyle = RD; fit(c, 'SOPA SIDERAL', w * .5, h * .52, w * .88, 70); c.strokeStyle = I; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10) },
  (c, w, h) => { bg(c, w, h, I); c.fillStyle = MG; for (let i = 0; i < 4; i++) { const x = w * (.12 + i * .22); c.beginPath(); c.moveTo(x + 76, 14); c.lineTo(x + 34, 14); c.lineTo(x - 18, h / 2); c.lineTo(x + 34, h - 14); c.lineTo(x + 76, h - 14); c.lineTo(x + 24, h / 2); c.fill() } },
  (c, w, h) => { bg(c, w, h, I); c.fillStyle = MG; for (let i = 0; i < 4; i++) { const x = w * (.12 + i * .22); c.beginPath(); c.moveTo(x - 24, 14); c.lineTo(x + 18, 14); c.lineTo(x + 70, h / 2); c.lineTo(x + 18, h - 14); c.lineTo(x - 24, h - 14); c.lineTo(x + 28, h / 2); c.fill() } },
  (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = CR; fit(c, 'ÓRBITA 500', w * .5, h * .54, w * .96, 100) },
  (c, w, h) => { const n = 16, q = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? I : CR; c.fillRect(i * q, j * h / 4, q + 1, h / 4 + 1) } },
]
export function makeAtlas(an: number, size = 2048): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size / 2; const c = cv.getContext('2d')!, W = 512, H = 128, sx = size / 4 / W, sy = size / 8 / H
  L.forEach((f, i) => { c.save(); c.translate((i % 4) * size / 4, Math.floor(i / 4) * size / 8); c.beginPath(); c.rect(0, 0, size / 4, size / 8); c.clip(); c.scale(sx, sy); f(c, W, H); c.restore() })
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = an; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; return t
}
