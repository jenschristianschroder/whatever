// Smoke-test the exact static directory under a project Pages path.
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const root=resolve('site')
const types={'.webp':'image/webp','.mjs':'text/javascript','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff':'font/woff','.svg':'image/svg+xml','.css':'text/css','.html':'text/html'}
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
    page.setDefaultTimeout(12000)
    const events=[]
    page.on('console',msg=>{if(msg.text().startsWith('control '))events.push(msg.text())})
    await page.addInitScript(()=>{
      for(const type of ['pointerdown','pointerup','pointercancel','click']){
        document.addEventListener(type,e=>console.log('control '+type,e.target.closest('button')?.id||e.target.id,e.pointerType,document.body.dataset.state),true)
      }
    })
    page.on('pageerror',e=>{console.error(e);errors.push(String(e))})
    page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url())})
    const state=name=>page.waitForSelector('body[data-state="'+name+'"]')
    const shot=name=>page.screenshot({animations:'disabled',path:'test-results/'+width+'-'+name+'.png'})
    const press=sel=>phone?page.tap(sel):page.click(sel)
    const fit=async selectors=>{
      for(const sel of selectors) {
        const b=await page.locator(sel).boundingBox()
        assert.ok(b&&b.x>=-.5&&b.y>=-.5&&b.x+b.width<=width+.5&&b.y+b.height<=height+.5,sel+' outside '+width+'×'+height+' '+JSON.stringify(b))
      }
    }
    // Exercise the live canvas through the same touch/pointer pipeline used on
    // a phone. The first pearl starts 100 world units below the center.
    const draw=async()=>{
      const unit=Math.min(width/386,height/720)
      const session=phone?await page.context().newCDPSession(page):null
      for(let i=0;i<=20;i++){
        const a=Math.PI*i/10
        const x=width/2+unit*46*Math.cos(a),y=height/2+unit*(100+46*Math.sin(a))
        if(session)await session.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':'touchMove',touchPoints:[{x,y}]})
        else{
          await page.mouse.move(x,y)
          if(!i)await page.mouse.down()
        }
      }
      if(session){
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await session.detach()
      }else await page.mouse.up()
    }
    try {
      await page.goto(url)
      await page.evaluate(()=>document.fonts.ready)
      await shot('menu')
      assert.equal(await page.title(),'Tideknot')
      await fit(['#start','#prev','#next','#sound','#records','#guide','h1'])
      await press('#guide')
      await state('guide')
      await shot('guide')
      await press('#practice')
      await state('ready')
      await draw()
      assert.equal(await page.textContent('#score'),'1 / 3','a real gesture must catch the pearl')
      await press('#pause')
      await state('paused')
      await press('#leave')
      await state('home')
      await press('#next')
      assert.equal(await page.textContent('#mode'),'Brutal')
      await press('#prev')
      if(width===320) {
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
        await page.context().setOffline(true)
        await page.reload()
        await state('home')
      }
      await press('#start')
      await state('ready')
      await fit(['#god','#pause','#instruction','#timer'])
      await shot('ready')
      await draw()
      assert.equal(await page.textContent('#score'),'200')
      if(width===320){
        await page.context().setOffline(false)
        console.log('Offline reload and hunt passed')
      }
      if(width===390||!phone||width===844){
        await page.waitForTimeout(1020)
        await shot('fight')
        await press('#pause')
        await state('paused')
        await shot('pause')
        await press('#audio')
        await press('#resume')
        await state('resume')
        if(phone)await page.touchscreen.tap(width*.54,height*.59)
        else await page.keyboard.press('ArrowDown')
        await state('playing')
      }
      if(width===390){
        await state('results')
        await shot('results')
        await fit(['#share','#retry','#leave'])
        const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('tideknot.1.best'))[0])
        assert.equal(record.score,200)
        await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>{window.sharedURL=data.url}}))
        await press('#share')
        const shared=await page.evaluate(()=>window.sharedURL)
        assert.match(shared,/#hunt=0\.[a-z0-9]+\.5k$/)
        await press('#retry')
        await state('ready')
        await press('#pause')
        await press('#leave')
        await press('#records')
        await state('records')
        await shot('scores')
        await press('#back')
        await page.goto(url+'#hunt=2.2s.9ix')
        await state('challenge')
        await shot('challenge')
        await press('#accept')
        await state('ready')
        assert.equal(await page.locator('#lives svg').count(),1)
        await page.touchscreen.tap(width/2,height/2)
        await state('results')
        await page.goto(url+'#race=1.1.a.0.')
        await page.waitForURL('**/rush.html#race=1.1.a.0.')
        await page.getByText('Race rival',{exact:true}).last().waitFor()
        await shot('legacy')
      }
    }catch(e){
      console.error(events.slice(-16),await page.locator('body').innerText())
      await shot('error')
      throw e
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('All screen sizes passed')
}finally{
  if(browser)await browser.close()
  server.close()
}
