// bun tools/ui/serve.ts [puerto] → http://localhost:5177/?s=mode
const R = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1')
export async function bundle(): Promise<string> {
  const r = await Bun.build({ entrypoints: [R + 'client/ui/mock.ts'], target: 'browser', minify: false })
  if (!r.success) throw new AggregateError(r.logs)
  return r.outputs[0].text()
}
export function serve(port: number, cache?: string) {
  return Bun.serve({
    port, async fetch(q) {
      const p = new URL(q.url).pathname
      if (p === '/') return new Response(Bun.file(R + 'tools/ui/preview.html'))
      if (p === '/mock.js') return new Response(cache ?? await bundle(), { headers: { 'content-type': 'text/javascript' } })
      const f = Bun.file(R + 'public' + p); return await f.exists() ? new Response(f) : new Response('', { status: 404 })
    },
  })
}
if (import.meta.main) console.log(serve(+(process.argv[2] ?? 5177)).url.href)
