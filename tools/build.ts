// Construye dist/: cliente minificado con huella, recursos y copias comprimidas. bun tools/build.ts
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const D = 'dist'; rmSync(D, { recursive: true, force: true }); mkdirSync(D); cpSync('public', D, { recursive: true })
const b = await Bun.build({ entrypoints: ['client/main.ts'], target: 'browser', minify: true, loader: { '.css': 'text', '.svg': 'text' }, define: { 'process.env.NODE_ENV': '"production"' }, naming: '[name]-[hash].[ext]', outdir: D })
if (!b.success) { for (const l of b.logs) console.error(l); process.exit(1) }
const js = b.outputs.find(o => o.kind === 'entry-point')!.path.replace(/\\/g, '/').split('/').pop()!
writeFileSync(join(D, 'index.html'), readFileSync('client/index.html', 'utf8').replace('/main.js', '/' + js).replace('</head>', `<link rel="modulepreload" href="/${js}">\n</head>`))
let raw = 0, br = 0; const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { walk(p); continue } const s = readFileSync(p); raw += s.length; if (!/\.(js|html|svg|webmanifest|o5|rig|txt)$/.test(n)) { br += s.length; continue } const c = brotliCompressSync(s, { params: { [constants.BROTLI_PARAM_QUALITY]: s.length > 2e6 ? 9 : 11, [constants.BROTLI_PARAM_LGWIN]: 22 } }); br += c.length; writeFileSync(p + '.br', c); writeFileSync(p + '.gz', gzipSync(s, { level: 8 })) } }; walk(D)
console.log(`dist: ${js}, ${(raw / 1e6).toFixed(1)} MB → ${(br / 1e6).toFixed(1)} MB en la red`)
