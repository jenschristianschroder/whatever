import { Fight, modes, gifts, options, newHunt, takeGift, challenge, codeFor, clamp, randomStream } from './hunt.mjs'
import { Water } from './water.mjs'
import { Music } from './music.mjs'

const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>'
const mark='<svg class="ornament" aria-hidden="true"><use href="#sigil"/></svg>'
const button=(id,label,kind='quiet')=>'<button id="'+id+'" class="'+kind+'"><span>'+label+'</span></button>'
const primary=(id,label)=>button(id,label,'gold')
const leave=button('leave','Main menu')
const canvas=$('water'), sheet=$('sheet')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const prefix='tideknot.1.'
function read(key,other){
  try{return JSON.parse(localStorage.getItem(prefix+key))??other}catch{return other}
}
function save(key,value){
  try{localStorage.setItem(prefix+key,JSON.stringify(value))}catch{/* private browsing */}
}
const best=read('best',[]).filter?.(r=>r&&Number.isInteger(r.score)&&modes[r.mode]&&Number.isInteger(r.stage)&&r.stage>=0&&r.stage<3)||[]
const music=new Music(read('sound',true))
let mode=Number(read('mode',0))
if(!modes[mode])mode=0
let state='home', prior, hunt, f, water, rival=null, pointer=null, toastUntil=0
let time=0, drawn=0, frameTime=0, finishAt=0, ticking=false, loadId=0
const keys=new Set()
const drake=new Image(), ocean=new Image()
drake.src=new URL('./dragon.webp',import.meta.url)
ocean.src=new URL('./sea.webp',import.meta.url)
const idle=randomStream(516)
for(let i=0;i<52;i++){
  const mote=document.createElement('i')
  const size=idle()*2+.8
  mote.style.cssText='left:'+idle()*100+'%;top:'+(idle()*77+16)+'%;width:'+size+'px;height:'+size+'px;animation-delay:'+(-idle()*11)+'s;animation-duration:'+(idle()*7+4)+'s'
  $('embers').append(mote)
}
function audioState(){
  $('sound').setAttribute('aria-pressed',music.on)
  $('sound').innerHTML=icon(music.on?'speaker':'muted')
  if($('audio'))$('audio').innerHTML=icon(music.on?'speaker':'muted')+'Sound '+(music.on?'on':'off')
}
function toggle(){
  music.toggle()
  save('sound',music.on)
  audioState()
}
function set(name){
  document.body.dataset.state=state=name
}
function show(name,kicker,heading,html,canClose=true){
  set(name)
  $('close').hidden=!canClose
  $('content').innerHTML='<small class="eyebrow">'+kicker+'</small><h2 id="heading">'+heading+'</h2>'+html
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
  const target=$('content').querySelector('button')||$('close')
  target.focus({preventScroll:true})
}
function stopInput(){
  f?.release()
  if(pointer!==null && canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer)
  pointer=null
  keys.clear()
}
function home(){
  stopInput()
  loadId++
  rival=null
  f=null;hunt=null
  set('home')
  $('home').hidden=false
  $('arena').hidden=true
  if(sheet.open)sheet.close()
  $('start').disabled=false
  $('start').firstChild.textContent='Begin hunt'
  if(location.hash.startsWith('#hunt='))history.replaceState({},'',location.pathname+location.search)
}
function switchMode(step){
  mode=(mode+step+modes.length)%modes.length
  $('mode').textContent=modes[mode].name
  save('mode',mode)
  if(step){music.unlock();music.cue('select')}
}
function guide(){
  show('guide','The golden koi','How to play',mark+
    '<ol class="lessons">'+
    '<li>'+icon('knot')+'<p><b>Drag to swim.</b> Circle a gold pearl and cross your own trail before it fades. Lifting your finger cuts the trail.</p></li>'+
    '<li>'+icon('burst')+'<p><b>Dodge red.</b> Get out of the striped paths before they light up. Loop around incoming shots to erase them.</p></li>'+
    '<li>'+icon('wave')+'<p><b>Defeat three sea gods.</b> Each catch breaks their armor. Beat the clock and choose a gift between fights.</p></li>'+
    '</ol>'+primary('practice','Practice')+button('back','Back'))
  $('practice').onclick=()=>begin(0,5605,true)
  $('back').onclick=home
}
function journal(){
  const scores=best.map((row,i)=>'<li><b>'+(i+1)+'</b><span>'+modes[row.mode].name+'<small>'+(row.won?'Victory':'Tide '+['I','II','III'][row.stage])+'</small></span><strong>'+fmt(row.score)+'</strong></li>').join('')
  show('records','On this device','Best hunts',mark+
    (scores?'<ol class="journal">'+scores+'</ol>':'<p>Your five highest scores will appear here after your first hunt.</p>')+
    primary('back','Back'))
  $('back').onclick=home
}
function challengeCard(){
  if(location.hash.startsWith('#race=1.')){location.replace('./rush.html'+location.hash);return}
  const other=challenge(location.hash)
  if(!other)return
  show('challenge','A rival awaits','Beat '+fmt(other.score),mark+
    '<p>A rival scored <strong>'+fmt(other.score)+'</strong> on <strong>'+modes[other.mode].name+'</strong>. Hunt the same gods with the same pearl sequence.</p>'+
    primary('accept','Accept challenge')+button('back','Main menu'))
  $('accept').onclick=()=>{rival=other;begin(other.mode,other.seed)}
  $('back').onclick=home
}
async function begin(difficulty=mode,seed=crypto.getRandomValues(new Uint32Array(1))[0],practice=false){
  hunt=newHunt(seed,difficulty,practice)
  await encounter()
}
async function encounter(){
  music.unlock()
  const id=++loadId
  stopInput()
  if(sheet.open)sheet.close()
  set('loading')
  $('start').disabled=true
  $('start').firstChild.textContent='Waking the sea'
  try{
    if(!water)await Promise.all([drake.decode(),ocean.decode()])
    if(id!==loadId)return
    $('home').hidden=true
    $('arena').hidden=false
    if(!water)water=new Water(canvas,drake,ocean)
    else water.resize()
    water.reset()
    f=new Fight(hunt,water.w,feedback)
  }catch(error){
    console.error(error)
    home()
    show('error','Connection lost','Unable to load the sea','<p>Reconnect and try again.</p>'+primary('reload','Reload'))
    $('reload').onclick=()=>location.reload()
    return
  }
  time=0
  $('notice').textContent=''
  $('health').innerHTML='<i></i>'.repeat(f.max)
  $('health').hidden=hunt.practice
  $('stage').textContent=hunt.practice?'Practice':'Tide '+f.god.label+' / III'
  $('god').textContent=hunt.practice?'Still Waters':f.god.name
  $('instruction').hidden=false
  $('instruction').querySelector('h2').textContent=hunt.practice?'Catch three gold pearls':f.god.rule
  $('instruction').querySelector('p').textContent=hunt.practice?'Drag a circle. Cross your trail to close it.':f.stage===0?'Drag a circle. Cross your trail. Dodge red.':f.god.hint
  $('timer').hidden=hunt.practice
  $('lives').innerHTML=hunt.practice?'':icon('life').repeat(f.mode.hp)
  refresh()
  set('ready')
  canvas.focus({preventScroll:true})
  music.cue('enter')
  animate()
}
function refresh(){
  $('score').textContent=hunt.practice?hunt.captures+' / 3':fmt(hunt.score)
  Array.from($('lives').children).forEach((s,i)=>s.classList.toggle('empty',i>=hunt.hp))
  Array.from($('health').children).forEach((s,i)=>s.classList.toggle('empty',i>=f.hp))
  timer()
}
function timer(){
  const value=Math.ceil(f.remaining)+''
  const el=$('timer').lastElementChild
  if(el.textContent!==value){
    el.textContent=value
    $('timer').classList.toggle('urgent',f.remaining<=5)
  }
}
function tell(text,kind='',duration=1.25){
  $('notice').textContent=text
  $('notice').className=kind
  toastUntil=time+duration
}
function feedback(type,data){
  water.feedback(type,data,f)
  music.cue(type,data)
  switch(type){
    case 'catch':
      refresh()
      if(!hunt.practice)tell((data.chain>1?'×'+data.chain+' chain   ':data.damage===3?'Double catch   ':'')+'+'+fmt(data.points),'',1)
      else tell(hunt.captures===1?'Now try both together':'Beautiful catch')
      break
    case 'hurt':refresh();tell(data,'hurt');break
    case 'hint':tell(data);break
    case 'clear':tell(data+' cleared');break
  }
}
function pause(){
  if(state!=='playing'&&!waiting())return
  prior=state==='resume'?'playing':state
  stopInput()
  show('paused',hunt.practice?'Practice':f.mode.name+'  ·  Tide '+f.god.label,'Paused',mark+
    '<p><strong>'+f.god.rule+'.</strong> '+f.god.hint+'</p>'+
    (rival?'<p>Rival score  '+fmt(rival.score)+'</p>':'')+
    primary('resume','Resume')+button('audio','','line')+leave)
  $('resume').onclick=resume
  $('leave').onclick=home
  $('audio').onclick=toggle
  audioState()
}
function resume(){
  music.unlock()
  sheet.close()
  canvas.focus({preventScroll:true})
  if(prior==='playing'){
    $('instruction').hidden=false
    $('instruction').querySelector('h2').textContent='Touch the water to resume'
    $('instruction').querySelector('p').textContent='The koi stays where you left it.'
    set('resume')
  }else set('ready')
  animate()
}
function intermission(){
  const choices=options(hunt).map(id=>{
    const g=gifts[id]
    return '<button class="gift" data-gift="'+id+'">'+icon(g.icon)+'<span><b>'+g.name+'</b><em>'+g.info+'</em></span>'+icon('chev')+'</button>'
  }).join('')
  show('gifts','Tide '+f.god.label+' complete','Choose a gift',
    '<p class="subtitle">'+f.god.name+' falls. '+hunt.hp+(hunt.hp===1?' life':' lives')+' left.</p>'+
    '<div class="gifts">'+choices+'</div><small>Next  ·  '+(hunt.stage===0?'The Veiled Bell':'The Drowned Sun')+'</small>',false)
  for(const el of sheet.querySelectorAll('[data-gift]'))el.onclick=()=>{
    if(state==='gifts'&&takeGift(hunt,+el.dataset.gift))encounter()
  }
}
async function share(){
  const url=new URL(location.href)
  url.search=''
  url.hash=codeFor(hunt)
  const msg='Can you beat '+fmt(hunt.score)+' on '+f.mode.name+' in Tideknot?'
  const status=$('shareStatus')
  try{
    if(navigator.share){await navigator.share({title:'Tideknot',text:msg,url:url.href});return}
    await navigator.clipboard.writeText(url.href)
    status.textContent='Challenge link copied'
  }catch(error){
    if(error.name==='AbortError')return
    status.innerHTML='<input id="link" aria-label="Challenge link" readonly>'
    const field=status.firstElementChild
    field.value=url.href;field.select()
  }
}
function results(){
  if(f.done==='cleared'){intermission();return}
  if(f.done==='trained'){
    show('trained','Practice complete','Ready for the hunt',mark+
      '<p>Now the dragon fights back. Dodge its fire and move out of the red paths before it strikes.</p>'+primary('go','Begin hunt')+leave)
    $('go').onclick=()=>begin()
  }else{
    const won=f.done==='won'
    const pb=hunt.score>0&&(!best.length||hunt.score>best[0].score)
    if(hunt.score>0){
      best.push({score:hunt.score,mode:hunt.mode,stage:hunt.stage,won})
      best.sort((a,b)=>b.score-a.score)
      best.splice(5);save('best',best)
    }
    const title=won?'The sea is yours':f.reason==='The tide ran out'?'Out of time':'Lost to the deep'
    const message=won?'All three sea gods lie bound in your wake.':f.reason==='The tide ran out'?f.god.name+' still had '+f.hp+' armor left.':f.reason+'.'
    const caption=rival?(hunt.score>rival.score?'Rival beaten':'Target  '+fmt(rival.score)):pb?'New best':'Score'
    show('results',f.mode.name+'  ·  Tide '+f.god.label,title,
      '<p class="subtitle">'+message+'</p><div class="total">'+fmt(hunt.score)+'</div><small>'+caption+'</small>'+
      '<div class="stats"><div><b>'+hunt.captures+'</b><small>Pearls</small></div><div><b>×'+hunt.peak+'</b><small>Best chain</small></div><div><b>'+hunt.duration.toFixed(1)+'s</b><small>Survived</small></div></div>'+
      primary('retry',won&&!rival?'Hunt again':'Try again')+button('share',icon('sendIcon')+' Challenge a friend','line')+
      '<p id="shareStatus" role="status"></p>'+leave)
    $('retry').onclick=()=>begin(hunt.mode,won&&!rival?undefined:hunt.seed)
    $('share').onclick=share
  }
  $('leave').onclick=home
}
function finish(){
  if(state!=='playing')return
  stopInput()
  set('finishing')
  refresh()
  $('notice').textContent=''
  finishAt=time+(f.done==='lost'?.55:.91)
  if(f.done!=='lost')water.feedback('victory',null,f)
  music.cue(f.done)
}
function dismiss(){
  if(state==='paused')resume()
  else if(state!=='gifts')home()
}
$('close').onclick=dismiss
sheet.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
$('prev').onclick=()=>switchMode(-1)
$('next').onclick=()=>switchMode(1)
$('start').onclick=()=>begin()
$('guide').onclick=guide
$('records').onclick=journal
// The pause control must also work during a drag, when a second finger
// doesn't generate a synthetic mouse click.
$('pause').addEventListener('pointerdown',event=>{
  if(event.button!==0)return
  event.preventDefault()
  pause()
})
$('pause').onclick=pause
$('sound').onclick=toggle

const waiting=()=>state==='ready'||state==='resume'
const running=()=>waiting()||state==='playing'||state==='finishing'
function located(e) {
  const rect=canvas.getBoundingClientRect()
  return water.point(e.clientX-rect.left,e.clientY-rect.top)
}
function launch(point){
  if(state==='ready'&&point){
    f.player={x:clamp(point.x,14,f.w-14),y:clamp(point.y,106,675)}
  }
  if(waiting()){
    music.unlock()
    $('instruction').hidden=true
    set('playing')
    drawn=performance.now()
  }
  f.startDrag()
}
function move(p) {
  f.move(p)
  if(f.done)finish()
}
canvas.addEventListener('pointerdown',e=>{
  if(pointer!==null||e.button!==0||(!waiting()&&state!=='playing'))return
  e.preventDefault()
  keys.clear()
  pointer=e.pointerId
  canvas.setPointerCapture(pointer)
  const p=located(e)
  launch(p)
  f.finger=e.pointerType!=='mouse'
  move(p)
})
canvas.addEventListener('pointermove',e=>{
  if(pointer!==e.pointerId||state!=='playing')return
  const samples=e.getCoalescedEvents?.()
  if(samples?.length){
    for(const sample of samples)move(located(sample))
  } else move(located(e))
})
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(type,e=>{
    if(pointer!==e.pointerId)return
    if(type==='pointerup'&&state==='playing')move(located(e))
    pointer=null
    f?.release()
  })
}
canvas.addEventListener('contextmenu',e=>e.preventDefault())
const arrows={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r',w:'u',s:'d',a:'l',d:'r'}
function swim(dt){
  if(keys.size===0)return
  const x=Number(keys.has('r'))-Number(keys.has('l'))
  const y=Number(keys.has('d'))-Number(keys.has('u'))
  const speed=450*dt/(Math.hypot(x,y)||1)
  move({x:f.player.x+x*speed,y:f.player.y+y*speed})
}
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||sheet.open)return
  if(state==='home' && (e.key==='Enter'||e.key===' ')&&document.activeElement.tagName!=='BUTTON'){
    e.preventDefault();begin();return
  }
  if(!waiting()&&state!=='playing')return
  if(e.key==='Escape'||e.key==='p'){
    e.preventDefault();$('pause').click();return
  }
  if(pointer===null&&arrows[e.key]){
    e.preventDefault()
    f.finger=false
    keys.add(arrows[e.key])
    if(!f.drag)launch()
  }
})
addEventListener('keyup',e=>{keys.delete(arrows[e.key])})
function render(now){
  if(!running()||document.hidden)return
  const elapsed=(now-drawn)*.001
  if(elapsed<1/70&&elapsed>=0)return
  const dt=clamp(elapsed,0,.14)
  time+=dt
  drawn=now
  if(state==='playing'){
    let left=dt
    while(left>0&&!f.done){
      const slice=Math.min(.009,left)
      f.step(slice)
      if(!f.done)swim(slice)
      left-=slice
    }
    if(f.done)finish()
    else music.clock(f)
    timer()
  }
  if(toastUntil<time&&$('notice').textContent)$('notice').textContent=''
  water.draw(f,time,dt,state==='ready',reduced.matches)
  if(state==='finishing'&&time>=finishAt)results()
}
function frame(now){
  if(!running()){ticking=false;return}
  frameTime=now
  render(now)
  requestAnimationFrame(frame)
}
function animate(){
  drawn=frameTime=performance.now()
  water.draw(f,time,0,state==='ready',reduced.matches)
  if(!ticking){ticking=true;requestAnimationFrame(frame)}
}
// Some embedded mobile viewers throttle frames while still visible.
setInterval(()=>{
  const now=performance.now()
  if(ticking&&!document.hidden&&now-frameTime>90&&now-drawn>24)render(now)
},1000/30)
addEventListener('resize',()=>{
  if(water&&f){
    water.resize(f.w)
    water.draw(f,time,0,state==='ready',reduced.matches)
  }
})
addEventListener('blur',()=>{if(state==='playing')pause()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&state==='playing')pause()
  music.fader(!document.hidden)
})
addEventListener('hashchange',()=>{
  if(location.hash.startsWith('#race=1.')){challengeCard();return}
  if(challenge(location.hash)){
    stopInput()
    challengeCard()
  }else home()
})
audioState()
switchMode(0)
challengeCard()
if('serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
}
