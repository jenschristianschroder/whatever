// Smoke-test the exact static directory under a project Pages path.
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const root=resolve('site')
const types={'.mjs':'text/javascript','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff':'font/woff','.svg':'image/svg+xml','.css':'text/css','.html':'text/html'}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost/')
  const file=resolve(root,url.pathname.slice('/whatever/'.length)||'index.html')
  if(!url.pathname.startsWith('/whatever/')||!file.startsWith(root+sep)) {
    res.writeHead(404);res.end();return
  }
  try {
    const bytes=await readFile(file)
    res.writeHead(200,{'content-type':types[extname(file)]})
    res.end(bytes)
  } catch {res.writeHead(404);res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port+'/whatever/'
const errors=[]
let browser
try {
  await mkdir('test-results',{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:true})
  for (const [width,height,phone] of [[320,568,true],[390,844,true],[844,390,true],[768,1024,true],[1440,900,false]]) {
    console.log('Checking',width,height)
    const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone})
    if(width===844) {
      // Simulate an embedded viewer that stops delivering regular animation frames.
      await page.addInitScript(()=>{
        const frame=window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame=callback=>window.slowFrames
          ?setTimeout(()=>callback(performance.now()),1000)
          :frame(callback)
      })
    }
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>{console.error(e);errors.push(String(e))})
    page.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('/favicon.ico'))errors.push(r.url())})
    const state=name=>page.waitForSelector('[data-state="'+name+'"]')
    const shot=name=>page.screenshot({animations:'disabled',path:'test-results/'+width+'-'+name+'.png'})
    const press=async sel=>phone?page.tap(sel):page.click(sel)
    await page.goto(url)
    await page.waitForFunction(()=>document.querySelector('canvas').height>160)
    await page.evaluate(()=>document.fonts.ready)
    await shot('menu')
    assert.equal(await page.title(),'Sunset Rush — Whatever Arcade')
    for(const sel of ['#start','#prev','#next','#best','#help','h1']) {
      const box=await page.locator(sel).boundingBox()
      assert.ok(box && box.x>=-.5 && box.y>=0 && box.x+box.width<=width+.5 && box.y+box.height<=height,sel+' on screen')
    }
    await press('#help')
    await page.waitForSelector('#shade:not([hidden])')
    await shot('guide')
    await press('#close')
    await press('#next')
    assert.equal(await page.textContent('#paintName'),'Glacier')
    if(width===320) {
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
      await page.context().setOffline(true)
      await page.reload()
      await page.waitForFunction(()=>document.querySelector('canvas').height>160)
      await press('#start')
      await state('run')
      await page.waitForFunction(()=>parseInt(document.querySelector('#distance').textContent)>8)
      await shot('offline')
      await page.context().setOffline(false)
      console.log('Offline reload and driving passed')
    }
    if(width===844) {
      await press('#start')
      await state('run')
      const delta=await page.evaluate(async()=>{
        const distance=()=>parseInt(document.querySelector('#distance').textContent)
        const start=distance()
        window.slowFrames=true
        await new Promise(done=>setTimeout(done,1650))
        window.slowFrames=false
        return distance()-start
      })
      assert.ok(delta>35,'visible driving should keep moving with throttled animation frames')
      console.log('Throttled animation test passed, metres driven',delta)
    }
    if(width===390||!phone) {
      if(phone) await press('#start')
      else {await page.locator('#next').blur();await page.keyboard.press('Enter')}
      await state('run')
      await page.waitForFunction(()=>parseInt(document.querySelector('#distance').textContent)>12)
      if(phone) {
        await page.touchscreen.tap(40,height*.63)
        await press('#right')
      } else {
        await page.keyboard.press('ArrowLeft')
        await page.waitForTimeout(210)
        await page.keyboard.press('ArrowRight')
      }
      await shot('run')
      await press('#pause')
      await state('paused')
      await shot('paused')
      await page.getByText('Resume',{exact:true}).click()
      await state('run')
      // The distance readout is refreshed once per driving frame. Measure real
      // clock time, but avoid a hard frame-rate requirement on shared runners.
      const rate=await page.evaluate(()=>new Promise(resolve=>{
        const start=performance.now()
        let frames=0
        const observer=new MutationObserver(()=>frames++)
        observer.observe(document.querySelector('#distance'),{childList:true})
        setTimeout(()=>{
          observer.disconnect()
          resolve(Math.round(frames*1000/(performance.now()-start)))
        },1600)
      }))
      console.log('Observed driving frames per second at width',width,rate)
      if(phone) {
        await state('results')
        await shot('results')
        const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('sunset.1.runs'))[0])
        assert.ok(record.score>=160)
        assert.equal(record.color,1)
        const link=await page.evaluate(async record=>{
          const entry=new URL(document.querySelector('script[type=module]').src)
          const game=new URL('./game.mjs'+entry.search,entry)
          return (await import(game.href)).challengeCode(record)
        },record)
        await page.goto(url+link)
        await page.getByText('Race rival',{exact:true}).last().waitFor()
        await shot('challenge')
        await press('#close')
        await press('#best')
        await shot('scores')
        await press('.score-row button:first-of-type')
        await state('run')
        await page.getByText('Replay complete',{exact:true}).waitFor()
        assert.equal(await page.textContent('#heading'),record.score.toLocaleString('en-US')+' m')
      }
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('All screen sizes passed')
} finally {
  if(browser) await browser.close()
  server.close()
}
