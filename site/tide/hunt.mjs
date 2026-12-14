// Positions are measured in a 720-unit-high sea. The input trail is sampled
// by distance so collision detection doesn't depend on the display refresh rate.
export const TAU=Math.PI*2
export const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const lerp=(a,b,t)=>a+(b-a)*t
export const mixPoint=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)})
export const polar=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)})
export const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)

export function randomStream(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

export const gods=[
  {name:'The Cinder Maw',label:'I', hp:11, time:24, rule:'Loop the gold pearls', hint:'Cross your own trail. Catch two at once for extra damage.'},
  {name:'The Veiled Bell',label:'II', hp:10, time:26, rule:'Bind both pearls at once', hint:'Use one loop. Escape the ring before it closes.'},
  {name:'The Drowned Sun',label:'III', hp:7,time:27, rule:'Leave the red pearl outside', hint:'Only loop gold. A red pearl costs a life.'}
]
export const modes=[
  {name:'Fierce',hp:3,tempo:1,clock:1,trail:1.65,score:1},
  {name:'Brutal',hp:2,tempo:1.21,clock:.84,trail:1.43,score:1.6},
  {name:'One life',hp:1,tempo:1.36,clock:.74,trail:1.32,score:2.4}
]
export const gifts=[
  {name:'Second breath',icon:'life',info:'Restore one life for the next encounter.'},
  {name:'Long silk',icon:'knot',info:'Your golden trail lasts 45% longer.'},
  {name:'Undertow',icon:'wave',info:'Slow red projectiles by 25%.'},
  {name:'Thunderclap',icon:'burst',info:'Every catch shatters all loose projectiles.'},
  {name:'Moonrise',icon:'moon',info:'Gain six seconds for every remaining god.'}
]

export function inside(p,poly) {
  let odd=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j], b=poly[i]
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) odd=!odd
  }
  return odd
}

export function nearest(p,a,b){
  const x=b.x-a.x,y=b.y-a.y
  const t=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1),0,1)
  return {x:a.x+t*x,y:a.y+t*y}
}

export function knot(path) {
  const head=path.at(-1)
  if(path.length<6) return null
  let length=0
  // Prefer the innermost loop and accept a small gap under a fingertip.
  for(let i=path.length-2;i>=0;i--) {
    const a=path[i],b=path[i+1]
    length+=dist(a,b)
    if(length<70) continue
    if(Math.abs(head.x-a.x)>18||Math.abs(head.y-a.y)>18) continue
    const seam=nearest(head,a,b)
    if(dist(head,seam)>10) continue
    const poly=[seam,...path.slice(i+1)]
    let twice=0
    for(let j=0;j<poly.length;j++){
      const u=poly[j],v=poly[(j+1)%poly.length]
      twice+=u.x*v.y-v.x*u.y
    }
    if(Math.abs(twice)>1050) return poly
  }
  return null
}

export function newHunt(seed,mode=0,practice=false) {
  return {seed:seed>>>0,mode,practice,stage:0,hp:modes[mode].hp,score:0,gifts:[],captures:0,combo:0,peak:0,duration:0}
}

export function options(hunt) {
  const usable=gifts.map((_,i)=>i).filter(i=>i===0?hunt.mode!==2&&hunt.hp<modes[hunt.mode].hp:!hunt.gifts.includes(i))
  const good=usable.filter(i=>i!==0)
  const rng=randomStream(hunt.seed+23*hunt.stage)
  for(let i=good.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[good[i],good[j]]=[good[j],good[i]]
  }
  if(usable.includes(0)) good.unshift(0)
  return good.slice(0,3)
}
export function takeGift(hunt,i) {
  if(!options(hunt).includes(i)||hunt.stage>=2) return false
  if(i===0) hunt.hp++
  else hunt.gifts.push(i)
  hunt.stage++
  return true
}

export const codeFor=(h)=>'#hunt='+[h.mode,h.seed.toString(36),h.score.toString(36)].join('.')
export function challenge(hash){
  const m=/^#hunt=([0-2])\.([0-9a-z]{1,7})\.([0-9a-z]{1,5})$/.exec(hash)
  if(!m) return null
  const seed=parseInt(m[2],36), score=parseInt(m[3],36)
  return seed<=4294967295 && score<=3000000?{seed,score,mode:+m[1]}:null
}

export class Fight {
  constructor(hunt,width=420,notify=()=>{}) {
    this.run=hunt
    this.stage=hunt.stage
    this.god=gods[this.stage]
    this.mode=modes[hunt.mode]
    this.seed=hunt.seed+this.stage*340723
    this.rand=randomStream(this.seed)
    this.moves=randomStream(this.seed^0xb122c)
    this.w=width
    this.h=720
    this.t=0
    this.notify=notify
    this.max=this.god.hp
    this.hp=this.max
    this.limit=Math.round(this.god.time*this.mode.clock)+(hunt.gifts.includes(4)?6:0)
    this.remaining=this.limit
    this.lifetime=this.mode.trail*(hunt.gifts.includes(1)?1.45:1)
    this.maxThread=hunt.gifts.includes(1)?910:685
    this.player={x:width*.5,y:548}
    this.heading=-Math.PI*.5
    this.invuln=0
    this.trail=[]
    this.targets=[]
    this.volley=[]
    this.casts=[]
    this.pattern=0
    this.wave=0
    this.nextShot=.85
    this.nextCast=this.stage===0?2.1:1.55
    this.nextPearl=0
    this.lastHit=-99
    this.drag=false
    this.comboUntil=0
    this.spawn()
  }
  get fury(){return 1-this.hp/this.max}
  get tempo(){return this.mode.tempo*(1+this.fury*.4)}
  get danger(){return !this.run.practice}
  get head(){
    const dive=this.casts.find(c=>c.type==='dive')
    const t=this.t
    const origin={x:this.w*(.5+.24*Math.sin(t*.94)),y:171+Math.cos(t*1.45)*26}
    if(dive) {
      const f=clamp(dive.age/dive.wait,0,1)
      if(dive.age<dive.wait) return mixPoint(origin,dive.a,Math.sin(f*Math.PI/2))
      const s=clamp((dive.age-dive.wait)/dive.duration,0,1)
      if(s<.64) return mixPoint(dive.a,dive.b,s/.64)
      return mixPoint(dive.b,origin,(s-.64)/.36)
    }
    return origin
  }
  spawn(){
    const r=this.rand, stage=this.stage
    const pair=stage===1 || stage===2 || (stage===0 && this.wave%3===1)
    const margin=pair?105:68
    let x=this.w*.5, y=460
    if(this.wave>0){
      for(let i=0;i<9;i++){
        x=margin+r()*(this.w-margin*2)
        y=241+r()*337
        if(dist({x,y},this.center)>137) break
      }
    }
    this.center={x,y}
    this.spawned=this.t
    this.nextPearl=Infinity
    this.orbit=r()*TAU
    this.direction=r()>.5?1:-1
    this.targets=Array.from({length:pair?2:1},(_,i)=>({x,y,bad:stage===2&&i===1}))
    this.wave++
    this.updatePearls()
  }
  updatePearls(){
    const age=this.t-this.spawned
    const speed=this.run.practice?.25:this.mode.tempo
    const a=age*speed
    const drift=this.wave===1&&this.stage===0?Math.min(1,age*.24):1
    const x=this.center.x+Math.sin(1.81*a)*27*drift*this.direction
    const y=this.center.y+Math.sin(2.27*a)*20*drift
    this.targets.forEach((p,i)=>{
      const f=this.orbit+i*Math.PI+this.direction*a*(this.stage===2?1.95:1.28)
      const radius=this.targets.length>1?(this.stage===2?44:41)+Math.sin(a*2)*5:0
      p.x=x+Math.cos(f)*radius
      p.y=y+Math.sin(f)*radius
    })
  }
  startDrag(){
    if(this.done) return
    this.drag=true
    if(!this.trail.length) this.trail=[{...this.player,t:this.t}]
  }
  release(){
    this.drag=false
    this.trail=[]
  }
  move(point){
    if(this.done||!this.drag) return
    const a=this.player
    const b={x:clamp(point.x,14,this.w-14),y:clamp(point.y,106,675)}
    const d=dist(a,b)
    if(d<.2) return
    this.heading=bearing(a,b)
    const steps=Math.ceil(d/5)
    for(let i=1;i<=steps&&!this.done;i++){
      const q=mixPoint(a,b,i/steps)
      this.player=q
      if(this.danger && this.invuln<=0) this.contact()
      if(this.done) break
      const last=this.trail.at(-1)
      if(last && dist(q,last)<2.3) continue
      this.trail.push({...q,t:this.t})
      while(this.trail.length>2 && this.trail[0].t<this.t-this.lifetime) this.trail.shift()
      if(this.trail.length>122 || this.trail.length%10===0) this.trim()
      const loop=knot(this.trail)
      if(loop){
        this.close(loop)
        this.trail=[{...this.player,t:this.t}]
      }
    }
  }
  trim(){
    let length=0
    for(let i=this.trail.length-1;i>0;i--){
      length+=dist(this.trail[i],this.trail[i-1])
      if(length>this.maxThread){this.trail.splice(0,i);return}
    }
  }
  close(poly) {
    const snared=this.targets.filter(p=>inside(p,poly))
    const hit=snared.some(p=>p.bad)
    const partial=this.stage===1&&snared.length===1
    const success=snared.length>0&&!partial&&!hit
    // A loop can also be a defensive play, scooping up a volley in mid-flight.
    const clearAll=success&&(snared.length>1 || this.run.gifts.includes(3))
    const before=this.volley.length
    this.volley=this.volley.filter(b=>!(clearAll || inside(b,poly)))
    const removed=before-this.volley.length
    this.notify('knot',{poly,success,hit,removed})
    if(hit) {
      this.hurt('Red pearl caught')
      return
    }
    if(!success) {
      if(partial) this.notify('hint','Catch the pair together')
      else if(removed) this.notify('clear',removed)
      else if(this.targets.length) this.notify('hint','Keep the gold inside')
      return
    }
    const damage=this.stage===1?2:snared.length===2?3:1
    const chain=this.run.combo=this.comboUntil>=this.t?this.run.combo+1:1
    this.comboUntil=this.t+3.4
    this.run.peak=Math.max(chain,this.run.peak)
    this.run.captures+=snared.length
    this.hp-=damage
    const points=Math.round((damage*200+Math.min(8,chain-1)*60+removed*25)*this.mode.score)
    this.run.score+=points
    this.notify('catch',{targets:snared,damage,points,chain})
    this.targets=[]
    this.nextPearl=this.t+.38
    this.lastHit=this.t
    if(this.run.practice){
      this.hp=this.max
      if(this.run.captures>=3) this.done='trained'
    } else if(this.hp<=0){
      this.hp=0
      this.run.score+=Math.round((500+this.remaining*50)*this.mode.score)
      this.done=this.stage===2?'won':'cleared'
    }
  }
  hurt(why){
    if(this.invuln>0||!this.danger||this.done) return
    this.run.hp--
    this.run.combo=0
    this.invuln=1.15
    this.trail=[]
    this.notify('hurt',why)
    if(this.run.hp===0){this.done='lost';this.reason=why}
  }
  contact(){
    const p=this.player
    for(let i=this.volley.length-1;i>=0;i--){
      const b=this.volley[i]
      if(b.age>=.17 && dist(p,b)<b.r+6){
        this.volley.splice(i,1)
        this.hurt('A cinder struck the koi')
        return
      }
    }
    for(const c of this.casts){
      if(c.age<c.wait) continue
      if(c.type==='tide'){
        if(Math.abs(dist(p,c.a)-c.radius)<11) this.hurt('Caught in the tide ring')
      } else if(c.type==='dive'){
        if(c.age<c.wait+c.duration*.64 && dist(p,this.head)<38) this.hurt('The dragon caught you')
      } else if(dist(p,nearest(p,c.a,c.b))<=c.size+5){
        this.hurt('Caught in a scarlet current')
      }
    }
  }
  shoot(){
    const source=this.head
    const t=this.t, stage=this.stage
    const send=(from,a,speed,r=7)=>{
      const v=speed*this.mode.tempo*(this.run.gifts.includes(2)?.75:1)
      this.volley.push({...from,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r,age:0})
    }
    if(stage===0) {
      const a=bearing(source,this.player)
      const side=this.fury>.36?2:1
      for(let i=-side;i<=side;i++)send(source,a+i*(.28-this.fury*.08),213+this.fury*56,7.5)
      this.nextShot=t+(1.22+this.moves()*.31)/this.tempo
    } else if(stage===1) {
      for(let i=0;i<9;i++) send(source,t*1.43+i*TAU/9,122+this.fury*45,6.75)
      this.nextShot=t+.87/this.tempo
    } else {
      for(const s of [-1,1]) {
        const from={x:this.w*(.5+s*.315),y:165+Math.sin(t*2+s)*35}
        const a=bearing(from,this.player)
        for(let i=-1;i<=1;i++)send(from,a+i*.34,196+this.fury*52)
      }
      this.nextShot=t+1.23/this.tempo
    }
  }
  cast(){
    const p=this.player, stage=this.stage, t=this.t
    const wait=.95/this.mode.tempo
    const line=(a,size)=>{
      const origin={...p}
      this.casts.push({a:polar(origin,a,-1200),b:polar(origin,a,1200),type:'line',age:0,wait,duration:.34,size})
    }
    if(stage===0 && this.pattern%2===0){
      const a={...this.head}, angle=bearing(a,p)
      const b=polar(a,angle,Math.max(dist(a,p)+165,420))
      this.casts.push({type:'dive',a,b,age:0,wait:wait+.18,duration:.99/this.mode.tempo,size:38})
      this.nextShot=Math.max(this.nextShot,t+wait+1.02)
    } else if(stage===1 && this.pattern%2===0) {
      // A hollow wave closes inward. The safe outside is marked before impact.
      const a={x:clamp(p.x,125,this.w-125),y:clamp(p.y,231,535)}
      this.casts.push({type:'tide',a,age:0,wait:wait+.16,duration:1.07,radius:139,size:10})
    } else {
      const a=this.moves()*Math.PI
      line(a,16+this.fury*5)
      if(stage===2||this.fury>.55)line(a+Math.PI/2,15)
    }
    this.notify('warning')
    this.nextCast=t+(stage===0?3.1:stage===1?2.85:2.29)/this.tempo
    this.pattern++
  }
  step(dt){
    if(this.done) return
    this.t+=dt
    this.run.duration+=dt
    this.invuln=Math.max(0,this.invuln-dt)
    while(this.trail.length&&this.trail[0].t<this.t-this.lifetime) this.trail.shift()
    if(this.t>this.comboUntil) this.run.combo=0
    if(this.t>=this.nextPearl) this.spawn()
    this.updatePearls()
    if(!this.danger) return
    this.remaining=Math.max(0,this.limit-this.t)
    if(!this.remaining) {
      this.done='lost'
      this.reason='The tide ran out'
      return
    }
    if(this.t>=this.nextCast)this.cast()
    if(this.t>=this.nextShot)this.shoot()
    for(const b of this.volley) {
      // A brief bright spark at the source gives the koi time to dodge even
      // if a pearl has swept directly across the creature's mouth.
      b.age+=dt
      if(b.age<.17)continue
      b.x+=b.vx*dt
      b.y+=b.vy*dt
    }
    this.volley=this.volley.filter(b=>b.x> -24 && b.x<this.w+24 && b.y>70 && b.y<740 && b.age<7)
    for(const c of this.casts){
      c.age+=dt
      if(c.type==='tide') c.radius=139*(1-clamp((c.age-c.wait)/c.duration,0,1))
    }
    this.casts=this.casts.filter(c=>c.age<c.wait+c.duration)
    if(!this.invuln) this.contact()
  }
}
