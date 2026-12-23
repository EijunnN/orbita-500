import p from 'puppeteer-core'
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']})
const g=await b.newPage();console.log(await g.evaluate(()=>{const c=document.createElement('canvas');const gl=c.getContext('webgl2')!;const e=gl.getExtension('WEBGL_debug_renderer_info')!;return [gl.getParameter(e.UNMASKED_RENDERER_WEBGL),gl.getParameter(gl.MAX_SAMPLES),!!gl.getExtension('EXT_color_buffer_float'),'VideoEncoder' in window]}))
await b.close()
