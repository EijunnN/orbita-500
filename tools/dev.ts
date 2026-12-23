// servidor de desarrollo: empaqueta al vuelo. bun tools/dev.ts [puerto]
const port = +(process.argv[2] ?? 5173), root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
const page = (js: string) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{position:fixed;inset:0;width:100vw;height:100vh;display:block}</style><canvas id="c"></canvas><script type="module" src="${js}"></script></html>`
Bun.serve({
  port, idleTimeout: 60, async fetch(r) {
    const u = new URL(r.url)
    if (u.pathname === '/') return new Response(Bun.file(root + 'client/index.html').stream(), { headers: { 'content-type': 'text/html' } })
    if (u.pathname === '/main.js') u.pathname = '/js/client/main.ts'
    if (u.pathname === '/view') return new Response(page('/js/client/dev/view.ts'), { headers: { 'content-type': 'text/html' } })
    if (u.pathname === '/model') return new Response(page('/js/client/dev/model.ts'), { headers: { 'content-type': 'text/html' } })
    if (u.pathname.startsWith('/js/')) { const b = await Bun.build({ entrypoints: [root + u.pathname.slice(4)], target: 'browser', loader: { '.css': 'text', '.svg': 'text' }, define: { 'process.env.NODE_ENV': '"development"' } }).catch(e => ({ success: false, logs: [e, ...(e.errors ?? [])], outputs: [] as any[] })); if (!b.success) { const m = b.logs.map(String).join('\n'); console.log(m); return new Response(`console.error(${JSON.stringify('BUILD ' + m)})`, { headers: { 'content-type': 'text/javascript' } }) } return new Response(b.outputs.find((o: any) => o.kind === 'entry-point' || o.path.endsWith('.js')), { headers: { 'content-type': 'text/javascript' } }) }
    const f = Bun.file(root + 'public' + u.pathname); if (await f.exists()) return new Response(f, { headers: { 'x-size': String(f.size) } })
    return new Response('404', { status: 404 })
  },
})
console.log('dev http://localhost:' + port)
