import { TAU,clamp,dist,bearing,lerp,polar,randomStream } from './hunt.mjs'
import { createParts,drawGod,surface,grad,ellipse,light,ring,path,diamond,line } from './creatures.mjs'

const {sin,cos,PI}=Math
const zero={x:0,y:0}

function ribbon(c,left,right,fill,stroke,width=.5){
  const pts=left.concat([...right].reverse())
  c.beginPath()
  for(const p of pts)c.lineTo(p.x,p.y)
  c.closePath()
  c.fillStyle=fill;c.fill()
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}

// The koi is articulated. Its spine is length-constrained after every movement,
// with separate left and right fins swept back along the local tangent.
class Koi {
  constructor(){
    this.spine=[]
    this.speed=0
  }
  swim(c,p,t,dt,heading,invulnerable) {
    const spine=this.spine
    const speed=spine.length?clamp(dist(p,spine[0])/(dt||1)/480,0,1):0
    this.speed=lerp(this.speed,speed,.26)
    if(!spine.length||dist(p,spine[0])>90) {
      for(let i=0;i<19;i++)spine[i]=polar(p,heading+PI,i*3)
    }
    spine[0]={...p}
    let angle=heading+PI
    for(let i=1;i<19;i++) {
      const a=bearing(spine[i-1],spine[i])
      const diff=Math.atan2(sin(a-angle),cos(a-angle))
      angle+=clamp(diff,-.38,.38)*.77
      spine[i]=polar(spine[i-1],angle,3.25)
    }
    const side=(i,amount)=>{
      const a=bearing(spine[Math.max(0,i-1)],spine[Math.min(i+1,18)])
      const wave=sin(t*5-i*.39)*Math.pow(i/18,1.45)*(6+this.speed*3)
      return polar(spine[i],a+PI*.5,amount+wave)
    }
    c.save()
    light(c,p,38,'#ffb43d',.47)
    if(invulnerable>0){
      ring(c,p,20+sin(t*12)*1.6,'#fff2bcbb',1.3)
      ring(c,p,23,'#ff9143b3',1,t*6,t*6+3.8)
      c.globalAlpha=.68+.28*sin(34*t)
    }
    for(const s of [1,-1]){
      const spread=sin(t*5)*1.4
      const l=[],r=[]
      for(let i=9;i<=18;i++){
        const f=(i-9)/9
        l.push(side(i,s*Math.pow(f,1.7)*(6.8+spread)))
        r.push(side(i,s*(Math.sin(f*PI)*5.9+f*(7+spread))))
      }
      const a=spine[9],b=spine[18]
      const g=grad(c.createLinearGradient(a.x,a.y,b.x,b.y),'#fffacc','#f8ba57cd','#ffebb491','#ffffec2f')
      ribbon(c,l,r,g,'#ffebbdc9',.68)
      line(c,r,'#fffadf',.57)
      for(let j=0;j<3;j++)line(c,l.map((pt,i)=>({x:lerp(pt.x,r[i].x,j/3),y:lerp(pt.y,r[i].y,j/3)})),'#ffffca88',.44)
      const fin=[side(1,s*3),side(3,s*(12+spread*.7)),side(5,s*15),side(7,s*15.4),side(6,s*10),side(5,s*6)]
      ribbon(c,fin,[side(3,s*4)],'#ffdb90b3','#fffdec',.73)
      line(c,[side(1,s*3),side(4,s*10),side(7,s*15)],'#fff3cc',.7)
      ribbon(c,[side(6,4*s),side(9,8*s),side(11,9*s)],[side(9,4*s),side(7,2*s)],'#ffe3a5b5','#fff4d2a6')
    }
    const widths=[4.2,6,6.7,6.4,5.6,4.8,4,3.35,2.6,2.1,1.9,1.4]
    const points=s=>widths.map((v,i)=>side(i,s*v))
    const a=side(1,-7),b=side(1,7)
    const g=grad(c.createLinearGradient(a.x,a.y,b.x,b.y),'#b4702b','#fff0af','#fffff0','#fffef4','#bd7a28')
    ribbon(c,points(-1),points(1),g,'#fff9d2',1)
    for(let i=2;i<9;i+=2) {
      const spot=side(i,i%4?1:-1)
      ellipse(c,spot.x,spot.y,3.36-i*.17,4.5,i===2?'#ffa40e':'#f7931dba',bearing(spine[i],spine[i+1])-PI/2)
    }
    line(c,spine.slice(2,9),'#fffac2d9',1.35)
    const rot=bearing(spine[1],p)
    ellipse(c,p.x,p.y,6.6,5.5,'#fff8d9',rot)
    for(const s of [-1,1]){
      const eye=polar(p,rot+s*1.19,4)
      ellipse(c,eye.x,eye.y,1.43,1.13,'#663709',rot)
      ellipse(c,eye.x,eye.y,.51,.51,'#fff9b0')
    }
    c.restore()
  }
}

function target(c,p,t) {
  const bad=p.bad
  c.save()
  c.translate(p.x,p.y)
  const col=bad?'#ff3953':'#ffcb5c'
  const r=11+sin(t*5)*.8
  light(c,zero,49,col,bad?.59:.55)
  light(c,zero,25,bad?'#ff1641':'#f7b634',.61)
  c.save()
  c.rotate(t*.88)
  const n=bad?9:4
  for(let i=0;i<n;i++){
    c.rotate(TAU/n)
    if(bad)path(c,'M-5 -12L0 -23L5 -12Z','#d00834','#ff878e',.7)
    else {
      ring(c,zero,r+7,'#ffe29f',1.25,.2,PI*.5-.2)
      diamond(c,{x:0,y:-r-9},4.5,'#fff1b8')
    }
  }
  c.restore()
  const core=bad?['#ff617a','#bd001f','#420527','#ff3651']:['#ffffff','#fffac5','#ffda76','#b3681d']
  const g=grad(c.createRadialGradient(-3,-4,.6,0,0,r),...core)
  ellipse(c,0,0,r,r,g)
  ring(c,zero,r+.45,bad?'#ff9c98':'#fff9de',1.4)
  if(bad) {
    line(c,[{x:-4,y:-4},{x:4,y:4}],'#ffe1dd',2)
    line(c,[{x:-4,y:4},{x:4,y:-4}],'#ffe1dd',2)
  } else {
    diamond(c,{x:0,y:0},7,'#fff')
    diamond(c,{x:-8,y:-8},6,'#fff')
    c.rotate(PI/2)
    diamond(c,{x:-8,y:8},5,'#fff')
  }
  c.restore()
}

function drawShot(c,b) {
  const a=Math.atan2(b.vy,b.vx)
  if(b.age<.17){
    light(c,b,30,'#ff5208',.67)
    line(c,[b,polar(b,a,27)],'#ff6039',1.7)
    ring(c,b,15-b.age*46,'#ffe0ac',1.6)
    return
  }
  const p=polar(b,a+PI,b.r*3.9)
  const g=grad(c.createLinearGradient(b.x,b.y,p.x,p.y),'#ffb576','#fd260a99','#f42a0800')
  ribbon(c,[polar(b,a-1.57,b.r),p],[polar(b,a+1.57,b.r)],g)
  light(c,b,b.r*3.2,'#ff100a',.68)
  ellipse(c,b.x,b.y,b.r,b.r,'#ff2042')
  ring(c,b,b.r,'#ffaaa0',1.15)
  ellipse(c,b.x,b.y,b.r*.53,b.r*.53,'#ffeff1')
}

function tell(c,k,t,head) {
  const phase=clamp(k.age/k.wait,0,1)
  const live=k.age>=k.wait
  const red=live?'#ff3554':'#ff596e'
  const strength=.13+.17*phase+.06*sin(t*23)
  c.save()
  if(k.type==='tide') {
    ring(c,k.a,k.radius,'#c9195a44',19)
    ring(c,k.a,k.radius,red,live?9:1.5)
    c.setLineDash([7,8])
    ring(c,k.a,k.radius+11,'#ff6079b0',1.2)
    c.setLineDash([])
    ring(c,k.a,k.radius,'#ffebd2',live?2.5:2,-PI/2,-PI/2+TAU*phase)
    c.restore()
    return
  }
  if(k.type==='dive'&&live) {
    if(k.age-k.wait<k.duration*.64) {
      light(c,head,58,'#ff2104',.69)
      ring(c,head,k.size,'#ff5730',2.4)
    }
    c.restore()
    return
  }
  const length=dist(k.a,k.b)
  c.translate(k.a.x,k.a.y)
  c.rotate(bearing(k.a,k.b))
  c.globalAlpha=live?.94:strength
  const g=grad(c.createLinearGradient(0,-k.size,0,k.size),'#ff113a','#a9022b','#ff1531','#a90023','#ff1145')
  c.fillStyle=g
  c.fillRect(0,-k.size,length,k.size*2)
  c.globalAlpha=1
  if(!live)c.setLineDash([9,7])
  for(const side of [-1,1]) {
    c.lineDashOffset=-t*30
    line(c,[{x:0,y:k.size*side},{x:length,y:k.size*side}],red,1.2)
  }
  c.setLineDash([])
  if(!live) {
    for(let x=(t*68)%45;x<length;x+=45) {
      line(c,[{x:x-6,y:-6},{x,y:0},{x:x-6,y:6}],'#ff777ba1',1.45)
    }
    for(const side of [-1,1]){
      const inset=(1-phase)*k.size*side
      line(c,[{x:0,y:inset},{x:length,y:inset}],'#ff768d9e',1)
    }
  } else line(c,[{x:0,y:0},{x:length,y:0}],'#ffdad5',3)
  c.restore()
}

function wake(c,f,t){
  const pts=f.trail
  if(pts.length<2)return
  c.save()
  c.globalCompositeOperation='lighter'
  line(c,pts,'#f8981725',18)
  line(c,pts,'#ffbe3d50',7.2)
  line(c,pts,'#fed77ccd',3.3)
  line(c,pts,'#fffdf8',1.52)
  for(let i=0;i<pts.length;i+=4){
    const p=pts[i]
    const s=(f.t-p.t)*21
    const k=sin(i*141+t*6)
    const q=polar(p,i*1.66+s*.1,s*k)
    ellipse(c,q.x,q.y,.92,1.27,'#ffda85a3')
  }
  ring(c,pts[0],5+sin(t*7),'#fff8a8bb',1.3)
  c.restore()
}

function demo(c,f,t){
  const a=f.targets[0]
  if(!a)return
  const p=f.stage===1?{x:f.center.x,y:f.center.y}:a
  const r=f.stage===2?33:f.targets.length>1?69:51
  const phase=clamp(t%2.4/1.78,0,1)
  const end=PI*.5+phase*TAU
  c.save()
  c.setLineDash([3,7])
  ring(c,p,r,'#f5eac681',1.65)
  c.setLineDash([])
  ring(c,p,r,'#ffde8dbd',2,PI*.5,end)
  const cursor=polar(p,end,r)
  ring(c,cursor,10,'#fff3d0',1.3)
  ellipse(c,cursor.x,cursor.y,6,6,'#fff3da')
  if(t%2.4>1.78)ring(c,p,r+(t%2.4-1.78)*24,'#ffdf8b6c',1)
  c.restore()
}

export class Water {
  constructor(canvas,dragon,sea){
    this.c=canvas.getContext('2d',{alpha:false})
    this.parts=createParts(dragon)
    this.sea=sea
    this.koi=new Koi()
    this.particles=[]
    this.effects=[]
    this.shake=0
    this.resize()
    const rng=randomStream(7454)
    this.dust=Array.from({length:138},()=>[rng(),rng(),rng(),rng()])
  }
  resize(worldWidth=0){
    const {canvas}=this.c
    const w=canvas.clientWidth,h=canvas.clientHeight
    this.dpr=Math.min(window.devicePixelRatio||1,2.5,1920/Math.max(w,h))
    canvas.width=Math.round(w*this.dpr)
    canvas.height=Math.round(h*this.dpr)
    this.unit=Math.min(w/(worldWidth||386),h/720)
    this.w=worldWidth||Math.min(800,w/this.unit)
    this.ox=(w-this.w*this.unit)*.5
    this.oy=(h-720*this.unit)*.5
    this.area={width:w/this.unit,height:h/this.unit,x:-this.ox/this.unit,y:-this.oy/this.unit}
    this.back=null
  }
  point(x,y){return {x:(x-this.ox)/this.unit,y:(y-this.oy)/this.unit}}
  reset(){
    this.particles=[];this.effects=[];this.koi=new Koi();this.shake=0
  }
  background(stage) {
    const {width:w,height:h}=this.c.canvas
    if(this.back&&this.backStage===stage)return this.back
    const c=surface(w,h)
    const d=Math.max(w,h)
    c.fillStyle='#04252c';c.fillRect(0,0,w,h)
    c.drawImage(this.sea,(w-d)/2,(h-d)/2,d,d)
    if(stage){
      c.globalCompositeOperation='color'
      c.fillStyle=stage===1?'#37206c':'#632626';c.fillRect(0,0,w,h)
      c.globalCompositeOperation='source-over'
    }
    const g=grad(c.createRadialGradient(w/2,h*.48,w*.05,w/2,h*.48,d*.73),'#02111708','#00081438','#01060aa3')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    this.backStage=stage
    this.back=c.canvas
    return this.back
  }
  spray(p,color,n,speed=95){
    for(let i=0;i<n;i++){
      const a=Math.random()*TAU,v=speed*(Math.random()+.16), life=.32+Math.random()*.52
      this.particles.push({x:p.x,y:p.y,vx:cos(a)*v,vy:sin(a)*v,color,life,total:life,r:.62+Math.random()*1.69})
    }
    if(this.particles.length>205)this.particles.splice(0,this.particles.length-205)
  }
  feedback(type,data,f){
    if(type==='knot'){
      this.effects.push({type,poly:data.poly,success:data.success,hit:data.hit,age:0,life:.45})
      if(data.removed)this.spray(f.player,'#63ecef',10)
    }
    if(type==='catch'){
      for(const p of data.targets) {
        this.spray(p,'#ffdd82',44,170)
        this.effects.push({type,x:p.x,y:p.y,age:0,life:.76})
      }
      this.shake=.13
    }
    if(type==='hurt'){
      this.shake=.31
      this.spray(f.player,'#ff6a64',30)
      this.effects.push({type,age:0,life:.48})
    }
    if(type==='victory'){
      this.shake=.28
      this.spray(f.head,'#ffffc7',94,244)
    }
  }
  fx(c,dt,f){
    c.save()
    for(const a of this.effects){
      a.age+=dt
      const s=clamp(a.age/a.life,0,1)
      c.globalAlpha=(1-s)**1.7
      if(a.type==='knot'){
        const color=a.hit?'#ff4660':a.success?'#ffe18d':'#78f3ea'
        line(c,a.poly,color,2+s*6,true)
        c.fillStyle=color+(a.success?'85':'3e')
        c.fill()
      } else if(a.type==='catch'){
        ring(c,a,24+110*s,'#ffe690',1.7)
        ring(c,a,17+93*s,'#ffffef',.64)
        const end=f.head
        const q={x:lerp(a.x,end.x,s)+sin(s*PI)*52,y:lerp(a.y,end.y,s)}
        light(c,q,29,'#ffe38e',1)
        ellipse(c,q.x,q.y,2,5,'#ffe7b2')
      } else if(a.type==='hurt'){
        const {x,y,width,height}=this.area
        c.fillStyle=grad(c.createRadialGradient(this.w*.5,345,36,this.w*.5,345,465),'#ff183500','#ff183521','#ff1835a4')
        c.fillRect(x,y,width,height)
      }
    }
    this.effects=this.effects.filter(a=>a.age<a.life)
    for(const a of this.particles) {
      a.life-=dt
      a.x+=a.vx*dt;a.y+=a.vy*dt
      a.vx*=Math.exp(-dt*2.85);a.vy*=Math.exp(-dt*2.85)
      c.globalAlpha=clamp(a.life/a.total,0,1)
      ellipse(c,a.x,a.y,a.r,a.r*1.65,a.color,Math.atan2(a.vy,a.vx)-PI/2)
    }
    this.particles=this.particles.filter(a=>a.life>0)
    c.restore()
  }
  draw(f,time,dt,ready=false,minimal=false) {
    const {c,dpr,unit}=this
    c.setTransform(1,0,0,1,0,0)
    c.drawImage(this.background(f.stage),0,0)
    c.save()
    c.setTransform(unit*dpr,0,0,unit*dpr,this.ox*dpr,this.oy*dpr)
    c.lineCap=c.lineJoin='round'
    const {x,y,width,height}=this.area
    this.shake=Math.max(0,this.shake-dt)
    if(!minimal && this.shake)c.translate(sin(this.shake*183)*this.shake*17,cos(this.shake*109)*this.shake*14)
    const t=minimal?0:time
    for(const [u,v,a,r] of this.dust){
      const px=x+u*width+cos(t*.27+a*71)*19
      const py=y+((v+1-t*.011*r)%1+1)%1*height
      const glow=.5+.48*cos(t*1.5+a*30)
      c.globalAlpha=glow*.87
      ellipse(c,px,py,r*1.14+.22,r*1.34+.23,a>.45?'#ffdfa5':'#95f8eb')
    }
    c.globalAlpha=1
    if(this.ox>8) {
      for(const edge of [2,f.w-2]){
        line(c,[{x:edge,y:104},{x:edge,y:680}],'#f8e4a33d',.85)
        for(const yp of [106,676]) diamond(c,{x:edge,y:yp},4,'#d2b47f95')
      }
    }
    c.save()
    if(f.done==='cleared'||f.done==='won')c.globalAlpha=.47
    drawGod(c,this.parts,f,t,ready)
    c.restore()
    if(!ready && f.t-f.lastHit<.28)light(c,f.head,127,'#ffda70',(.28-f.t+f.lastHit)*1.76)
    for(const k of f.casts)tell(c,k,t,f.head)
    if(f.stage===1&&f.targets.length===2) {
      line(c,f.targets,'#fab8484d',7)
      line(c,f.targets,'#ffe28a',1.4)
      for(let i=1;i<8;i++){
        const a=f.targets[0],b=f.targets[1]
        diamond(c,{x:lerp(a.x,b.x,i/8),y:lerp(a.y,b.y,i/8)},2.7,'#fff4d7')
      }
    }
    for(const p of f.targets)target(c,p,t)
    if(ready)demo(c,f,minimal?1.5:t)
    for(const b of f.volley)drawShot(c,b)
    wake(c,f,t)
    if(!minimal&&dt&&f.drag&&this.koi.speed>.4)this.spray(f.player,'#ffdc75',1,22)
    const p=ready?{x:f.player.x+sin(t)*4,y:f.player.y+cos(1.36*t)*3}:f.player
    this.koi.swim(c,p,t,dt,f.heading,f.invuln)
    // Keep the leading edge visible outside the contact patch of a thumb.
    if(f.finger&&f.drag){
      const color=f.invuln?'#ff7568':'#fff2bbbc'
      ring(c,p,25,color,1.25,f.heading-1.16,f.heading+1.16)
      diamond(c,polar(p,f.heading,26),4,color)
    }
    this.fx(c,dt,f)
    c.restore()
  }
}
