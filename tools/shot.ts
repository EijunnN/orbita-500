import p from 'puppeteer-core'
const [,, url, out, w='1800', h='1500', wait='300'] = process.argv
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--allow-file-access-from-files']})
const g=await b.newPage(); await g.setViewport({width:+w,height:+h}); g.on('console',m=>console.log(m.text())); g.on('pageerror',e=>console.log('ERR',e.message))
await g.goto(url); await Bun.sleep(+wait); await g.screenshot({path:out as any}); await b.close()
