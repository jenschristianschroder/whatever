import {Run, FPS, CHARGE, RUSH, decode, encode, challengeCode, parseCode} from './game.mjs'
import {Scene} from './scene.mjs'
import {Sound} from './audio.mjs'
import {paints} from './cars.mjs'
import {coasts} from './coast.mjs'
import {clamp} from './paint.mjs'

const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const meters=n=>n.toLocaleString('en-US')+' m'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const storage={
  save(k,v){try {localStorage.setItem('sunset.1.'+k,JSON.stringify(v))} catch { /* A private session can still play. */ }},
  read(k,fallback){try {return JSON.parse(localStorage.getItem('sunset.1.'+k))??fallback} catch {return fallback}}
}
const saved=storage.read('runs',[])
const records=Array.isArray(saved)?saved.filter(r=>r && Number.isInteger(r.score) && r.score>0 &&
  Number.isInteger(r.seed) && paints[r.color] && typeof r.data==='string').slice(0,5):[]
let color=Number(storage.read('color',0))
if(!paints[color]) color=0
const sound=new Sound(storage.read('sound',true))
const scene=new Scene($('view'))
let state='menu', run=null, replay=null, challenge=parseCode(location.hash)
let last=0, clock=0, elapsed=0, accumulator=0, play=0, impact=0, spin=0
let timer=0, toastTimer, paintTimer, focusBefore, dismiss, result, high=0, lastCount=0
let lastDraw=0, needsDraw=true, pointer=null, runColor=color
let frameTime=0, fallback=null

// Some embedded browsers deliver animation frames only once a second.
// Let the display drive normal play. A timer fills long gaps on visible runs
// only and goes away entirely when paused, in a menu or on the results screen.
function checkClock(){
  const now=performance.now()
  if(!document.hidden && now-frameTime>90 && now-lastDraw>20) render(now)
}

function setState(next) {
  state=next
  if(['launch','count','run','crash'].includes(next)) {
    if(fallback===null) fallback=setInterval(checkClock,1000/30)
  } else {
    clearInterval(fallback)
    fallback=null
  }
  elapsed=0
  pointer=null
  $('app').dataset.state=state
  $('menu').hidden=state!=='menu'
  $('hud').hidden=!['launch','run','count'].includes(state)
  $('watch').hidden=!replay
  $('steering').hidden=!!replay
  $('target').hidden=!challenge||!!replay
  $('goal').textContent=challenge?meters(challenge.score):''
  needsDraw=true
}

function updateMenu(){
  $('record').textContent=meters(records[0]?.score||0)
  $('challenge').hidden=!challenge
  $('controls').hidden=!!challenge
  $('challenge').textContent=challenge?'Beat '+meters(challenge.score)+'  ·  Details':''
  $('start').querySelector('span').textContent=challenge?'Race rival':'Start run'
  $('garage').setAttribute('aria-label','Paint color, '+paints[color][0])
}

function updateAudio(){
  for(const btn of document.querySelectorAll('.audio')){
    btn.setAttribute('aria-pressed',String(sound.enabled))
    btn.setAttribute('aria-label',sound.enabled?'Mute sound':'Enable sound')
    btn.querySelector('use').setAttribute('href',sound.enabled?'#speaker':'#silent')
  }
}

function tint(direction){
  color=(color+direction+paints.length)%paints.length
  runColor=color
  spin=direction
  storage.save('color',color)
  updateMenu()
  sound.unlock()
  sound.cue('paint',color)
  $('paintName').textContent=paints[color][0]
  $('paintName').classList.add('show')
  clearTimeout(paintTimer)
  paintTimer=setTimeout(()=>$('paintName').classList.remove('show'),950)
  needsDraw=true
}

function toast(message){
  $('toast').textContent=message
  $('toast').classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2200)
}

function announce(text,duration=1.6,style='') {
  $('announcement').textContent=text
  $('announcement').className='digits visible '+style
  timer=duration
}

function hideDialog(){
  $('shade').hidden=true
  $('menu').inert=$('hud').inert=false
  $('body').replaceChildren()
  dismiss=null
}

function home(){
  sound.stop()
  $('view').setAttribute('aria-label','Sunset highway with three lanes, passing cars and collectible lightning bolts')
  hideDialog()
  play=impact=spin=0
  run=null
  replay=null
  runColor=color
  scene.particles=[]
  updateMenu()
  setState('menu')
}

function dialog(kicker,title,html,close){
  if($('shade').hidden) focusBefore=document.activeElement
  $('shade').hidden=false
  $('menu').inert=$('hud').inert=true
  $('eyebrow').textContent=kicker
  $('heading').textContent=title
  $('body').innerHTML=html
  $('panel').scrollTop=0
  $('panel').focus({preventScroll:true})
  dismiss=close
}

function closeMenuDialog(){
  hideDialog()
  if(focusBefore?.isConnected) focusBefore.focus({preventScroll:true})
}

function button(label,action,style='secondary',symbol=''){
  const el=document.createElement('button')
  el.className=style
  el.textContent=label
  if(symbol) el.insertAdjacentHTML(style==='primary'?'beforeend':'afterbegin',icon(symbol))
  el.onclick=action
  $('body').append(el)
  return el
}

function help(){
  const phone=matchMedia('(pointer: coarse)').matches
  const how=phone?'Tap either side of the road or swipe left or right.':'Use the arrow keys, A and D, or click either side of the road.'
  dialog('Driver’s guide','How to play',
    '<div class="help">'+icon('key')+'<span><b>Change lanes</b>'+how+' The car accelerates on its own.</span></div>'+
    '<div class="help">'+icon('power')+'<span><b>Collect three bolts</b>Rush kicks in automatically. Drive through traffic until the blue flames fade.</span></div>'+
    '<div class="help">'+icon('trophy')+'<span><b>Go the distance</b>One crash ends the run. Tap the trophy for replays and challenges.</span></div>',closeMenuDialog)
  button('Got it',closeMenuDialog,'primary')
}

function scores(){
  dialog('On this device','Best runs',records.length?'':'<p>Your five longest drives will appear here. Save a distance to send a challenge.</p>',closeMenuDialog)
  records.forEach((entry,i)=>{
    const row=document.createElement('div')
    row.className='score-row'
    row.innerHTML='<span>0'+(i+1)+'</span><strong>'+meters(entry.score)+'</strong>'
    if(entry.data.length<=1700) {
      const playBtn=button('',()=>start(entry),'round','play')
      playBtn.setAttribute('aria-label','Replay '+meters(entry.score))
      row.append(playBtn)
    }
    const shareBtn=button('',()=>share(entry,scores),'round','share')
    shareBtn.setAttribute('aria-label','Share '+meters(entry.score))
    row.append(shareBtn)
    $('body').append(row)
  })
  button('Start run',()=>start(),'primary','speed')
}

async function share(entry,back) {
  const url=new URL(location.href)
  url.hash=challengeCode(entry)
  const text='I drove '+meters(entry.score)+' in Sunset Rush. Can you beat me on the same road?'
  if(navigator.share) {
    try {await navigator.share({title:'Sunset Rush',text,url:url.href});return}
    catch(error){if(error.name==='AbortError') return}
  }
  try {
    await navigator.clipboard.writeText(url.href)
    toast('Challenge link copied')
  } catch {
    dialog('Challenge a friend','Race link','<p>Copy this link to share your road and distance.</p>',back)
    const input=document.createElement('input')
    input.readOnly=true
    input.value=url.href
    input.setAttribute('aria-label','Challenge link')
    $('body').append(input)
    input.select()
    button('Done',back,'primary')
  }
}

function leaveChallenge(){
  challenge=null
  history.replaceState(null,'',location.pathname+location.search)
  home()
}

function challengeInfo(){
  if(!challenge) return
  dialog('Challenge received',meters(challenge.score)+' to beat','<p>Your friend’s road is loaded. The traffic and lightning bolts will appear in exactly the same places.</p>',closeMenuDialog)
  button('Race rival',()=>start(),'primary','speed')
  if(challenge.data) button('Watch their run',()=>start(challenge),'secondary','play')
  button('Leave challenge',leaveChallenge,'quiet')
}

function start(watch=null,seed=null){
  hideDialog()
  replay=watch
  runColor=replay?.color??color
  const route=replay?.seed??challenge?.seed??seed??crypto.getRandomValues(new Uint32Array(1))[0]
  run=new Run(route,replay?decode(replay.data):null)
  accumulator=impact=spin=high=0
  scene.particles=[]
  play=reduced.matches?1:0
  setState('launch')
  last=performance.now()
  $('paintName').classList.remove('show')
  $('announcement').className='digits'
  $('announcement').textContent=''
  $('view').setAttribute('aria-label','Racing on Sunset Bay. Tap left or right to steer.')
  sound.start()
  sound.cue('start')
  updateAudio()
  instruments()
}

function pause(){
  if(!['run','launch','count'].includes(state)) return
  sound.stop()
  setState('paused')
  play=1
  dialog(coasts[run.stage%coasts.length].name,'Paused','<p>'+meters(run.score)+' &nbsp;·&nbsp; '+Math.round(run.speed*3.6)+' km/h</p>',resume)
  button('Resume',resume,'primary','play')
  if(!replay) button('Restart',()=>start(null,run.seed))
  button(replay?'End replay':'End run',home,'quiet')
}

function resume(){
  hideDialog()
  sound.unlock()
  setState('count')
  lastCount=0
  last=performance.now()
}

function finish(){
  setState('crash')
  impact=1
  sound.stop()
  sound.cue('crash')
  if(replay) return
  const previous=records[0]?.score||0
  const entry={score:run.score,seed:run.seed,color:runColor,data:encode(run.moves)}
  result={entry,previous,top:Math.round(high*3.6),passed:run.passed,bolts:run.bolts}
  records.push(entry)
  records.sort((a,b)=>b.score-a.score)
  records.length=Math.min(5,records.length)
  storage.save('runs',records)
}

function results(){
  setState('results')
  const watch=!!replay
  const data=watch?{entry:replay,top:Math.round(high*3.6),passed:run.passed,bolts:run.bolts}:result
  const won=challenge && run.score>challenge.score
  const label=watch?'Replay complete':won?'Rival beaten':run.score>data.previous?'New best':'Run complete'
  const stat=(n,l)=>'<div class="stat"><b>'+n+'</b>'+l+'</div>'
  dialog(label,meters(run.score),'<div class="stats">'+stat(data.passed,'Passed')+stat(data.top,'Top km/h')+stat(data.bolts,'Bolts')+'</div>',home)
  button(watch?'Race this road':'Try again',()=>start(null,run.seed),'primary','speed')
  if(!watch) button('Challenge a friend',()=>share(data.entry,results),'secondary','share')
  if(!watch && data.entry.data.length<=1700) button('Watch replay',()=>start(data.entry),'quiet','play')
  button('Main menu',home,'quiet')
}

function instruments(){
  $('distance').textContent=meters(run.score)
  $('speedText').textContent=Math.round(run.speed*3.6)
  const active=run.rush>0
  $('charge').classList.toggle('active',active)
  if(active) $('charge').style.setProperty('--progress',run.rush/RUSH*100+'%')
  Array.from($('charge').children).forEach((slot,i)=>slot.classList.toggle('on',i<run.charge))
  $('charge').parentNode.setAttribute('aria-label',active?'Rush active':run.charge+' of '+CHARGE+' bolts')
  sound.drive(run)
}

function event(type,value) {
  if(type!=='crash') sound.cue(type,type==='bolt'?run.charge:value)
  if(!reduced.matches && ['bolt','rush','smash','crash'].includes(type)) scene.burst(value??run.x,type)
  if(type==='crash') finish()
  if(type==='rush') announce('Rush!',1.45,'rush')
  if(type==='bolt' && !run.rush) announce(run.charge+' / '+CHARGE+' bolts',.85)
  if(type==='stage') announce(coasts[run.stage%coasts.length].name)
}

function advance(dt) {
  elapsed+=dt
  if(state==='launch') {
    const t=reduced.matches?1:clamp(elapsed/.58)
    play=t*t*(3-2*t)
    if(t>=1) {
      setState('run')
      announce(coasts[0].name)
    }
  } else if(state==='count') {
    const n=3-Math.floor(elapsed/.48)
    if(n<1) {
      setState('run')
      sound.start(true)
      announce('Go!',.4)
    } else if(n!==lastCount) {
      lastCount=n
      sound.cue('count')
      announce(n,.6,'count')
    }
  } else if(state==='run') {
    accumulator+=dt
    while(accumulator>=1/FPS && !run.dead) {
      accumulator-=1/FPS
      run.tick(event)
      high=Math.max(high,run.speed)
    }
    instruments()
    if(timer>0 && (timer-=dt)<=0) $('announcement').classList.remove('visible')
  } else if(state==='crash') {
    impact=clamp(1-elapsed/.52)
    if(elapsed>.76) results()
  }
}

function displayFrame(now){
  requestAnimationFrame(displayFrame)
  frameTime=now
  render(now)
}

function render(now){
  if(document.hidden) return
  if(!needsDraw) {
    if(['paused','results'].includes(state) || dismiss) return
    if(state==='menu' && (reduced.matches || now-lastDraw<1000/(spin?50:23))) return
    if(now-lastDraw<1000/66) return
  }
  needsDraw=false
  lastDraw=now
  // Replays can safely catch up through dropped frames, while live players
  // need a chance to react after a stall. Both paths step the same simulation.
  const dt=clamp((now-last)/1000,0,replay && state==='run'?1:.1)
  last=now
  clock+=dt
  advance(dt)
  spin=Math.sign(spin)*Math.max(0,Math.abs(spin)-dt*3.4)
  scene.draw({time:reduced.matches?0:clock,dt,play,run,paint:runColor,paintSpin:reduced.matches?0:spin,minimal:reduced.matches,impact:reduced.matches?0:impact})
}

function steer(dir) {
  if(replay||!['run','launch'].includes(state)) return
  run.move(dir)
  sound.cue('steer')
  const btn=$(dir<0?'left':'right')
  btn.classList.add('lit')
  setTimeout(()=>btn.classList.remove('lit'),115)
}

$('start').onclick=()=>start()
$('help').onclick=help
$('best').onclick=scores
$('challenge').onclick=challengeInfo
$('prev').onclick=()=>tint(-1)
$('next').onclick=()=>tint(1)
$('close').onclick=()=>dismiss?.()
$('pause').onclick=pause
$('stopReplay').onclick=home
$('shade').onclick=e=>{if(e.target===$('shade')) dismiss?.()}
for(const el of document.querySelectorAll('.audio')) el.onclick=()=>{
  sound.toggle(state==='run'||state==='launch')
  storage.save('sound',sound.enabled)
  updateAudio()
}

for(const [id,dir] of [['left',-1],['right',1]]){
  $(id).onpointerdown=()=>steer(dir)
  $(id).onclick=e=>{if(e.detail===0) steer(dir)}
}
$('app').addEventListener('pointerdown',e=>{
  if(e.target.closest('button') || dismiss || !e.isPrimary || e.button!==0) return
  if(state==='menu' && (e.clientY<innerHeight*.49 || e.clientY>innerHeight*.8)) return
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  $('app').setPointerCapture(e.pointerId)
})
$('app').addEventListener('pointermove',e=>{
  if(!pointer||e.pointerId!==pointer.id) return
  const dx=e.clientX-pointer.x
  const threshold=clamp(innerWidth*.09,24,55)
  if(Math.abs(dx)<threshold) return
  if(state==='menu') {
    if(!pointer.moved) tint(-Math.sign(dx))
  } else steer(Math.sign(dx))
  pointer.moved=true
  pointer.x=e.clientX
})
$('app').addEventListener('pointerup',e=>{
  if(!pointer||pointer.id!==e.pointerId) return
  if(!pointer.moved && Math.abs(e.clientY-pointer.y)<45) {
    if(state==='menu') tint(1)
    else steer(e.clientX<innerWidth/2?-1:1)
  }
  pointer=null
})
$('app').addEventListener('pointercancel',()=>{pointer=null})

document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey) return
  const k=e.key.toLowerCase()
  if(dismiss) {
    if(k==='escape'||(state==='paused'&&k==='p')) {e.preventDefault();dismiss()}
    if(k==='tab') {
      const list=$('panel').querySelectorAll('button,input')
      if(e.shiftKey && (document.activeElement===list[0]||document.activeElement===$('panel'))) {
        e.preventDefault();list[list.length-1].focus()
      } else if(!e.shiftKey && document.activeElement===list[list.length-1]) {
        e.preventDefault();list[0].focus()
      }
    }
    return
  }
  if(e.repeat) return
  if(k==='escape'||k==='p') pause()
  if(k==='m') document.querySelector('.audio').click()
  if(k===' '|| k==='enter') {
    if(document.activeElement.tagName==='BUTTON') return
    e.preventDefault()
    if(state==='menu') start()
    else pause()
  }
  const dir=['arrowleft','a'].includes(k)?-1:['arrowright','d'].includes(k)?1:0
  if(dir){
    e.preventDefault()
    if(state==='menu') tint(dir)
    else steer(dir)
  }
})

window.addEventListener('resize',()=>{scene.resize();needsDraw=true})
window.addEventListener('blur',pause)
window.addEventListener('hashchange',()=>{challenge=parseCode(location.hash);home();if(challenge) challengeInfo()})
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();last=performance.now()})
updateMenu()
updateAudio()
if(challenge) challengeInfo()
requestAnimationFrame(displayFrame)

if('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    .catch(()=>{/* A blocked cache only affects offline play. */})
}
