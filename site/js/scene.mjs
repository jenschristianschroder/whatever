import { surface, vertical, glow, mix, clamp, box, blit, shape, sparkle } from './paint.mjs'
import { coupe, trafficCar, paints } from './cars.mjs'
import { roadside, perspective, depth, roadway } from './road.mjs'
import { makeSky, drawBay, coasts } from './coast.mjs'
import { STAGE } from './game.mjs'

function boltIcon() {
  const c=surface(66,74)
  glow(c,33,37,34,'#ffac0299')
  const pts=[34,8,51,8,37,31,50,31,18,66,26,41,16,41]
  for(const [x,y,col] of [[0,3,'#b52b31'],[-2,0,'#ff8733'],[2,0,'#ff7c11'],[0,-2,'#fffdda'],[0,0,'#ffed41']]){
    c.save()
    c.translate(x,y)
    shape(c,col,...pts)
    c.restore()
  }
  shape(c,'#fffbd2',34,9,45,9,25,36,20,36)
  shape(c,'#ffbd27',37,34,45,34,22,59)
  sparkle(c,48,10,5)
  return c.canvas
}

function shadow(c,x,y,w,boost=false) {
  const a=w*.57
  glow(c,x,y-1,a*1.3,boost?'#13ecffb3':'#ff255b80',a*.32)
  shape(c,'#11091eb8',x-a,y-2,x-a*.78,y-w*.09,x+a*.78,y-w*.09,x+a,y-2,x+a*.72,y+w*.026,x-a*.72,y+w*.026)
}

export class Scene {
  constructor(canvas) {
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.assets=roadside()
    this.cars=paints.map((_,i)=>coupe(i))
    this.traffic=paints.map((_,i)=>trafficCar(i))
    this.bolt=boltIcon()
    this.particles=[]
    this.skies=new Map()
    this.resize()
  }
  resize() {
    const cw=this.canvas.clientWidth, ch=this.canvas.clientHeight
    const scale=Math.min(660/ch,1200/cw,1.35)
    this.w=this.canvas.width=Math.max(1,Math.round(cw*scale))
    this.h=this.canvas.height=Math.max(1,Math.round(ch*scale))
    this.c.imageSmoothingEnabled=false
    this.skies.clear()
    this.parked=null
    this.skyHeight=Math.round(this.h*.486)
    this.particles=[]
  }
  sky(stage) {
    const key=stage%coasts.length
    if(!this.skies.has(key)) {
      if(this.skies.size>=2) this.skies.delete(this.skies.keys().next().value)
      this.skies.set(key,makeSky(this.w,this.skyHeight,key))
    }
    return this.skies.get(key)
  }
  burst(lane,type) {
    if(!this.projection) return
    const p=this.projection
    const crash=type==='crash'
    const colors=type==='smash'||type==='rush'?['#6dfaff','#fff','#a173ff']:['#ff4452','#ffae44','#fff695']
    for(let i=0;i<(crash?68:24);i++) {
      this.particles.push({
        x:p.lane(lane,1), y:p.ground(1)-p.radius*.156,
        vx:(Math.random()-.5)*p.radius*2.8,
        vy:(Math.random()-.86)*p.radius*2.4,
        life:.2+Math.random()*(crash?.66:.36),
        color:colors[i%3],size:Math.max(1,Math.random()*p.radius*.03)
      })
    }
  }
  sparks(dt) {
    for(let i=this.particles.length-1;i>=0;i--) {
      const a=this.particles[i]
      a.life-=dt
      if(a.life<=0) { this.particles.splice(i,1); continue }
      a.x+=a.vx*dt
      a.y+=a.vy*dt
      a.vy+=this.h*1.2*dt
      box(this.c,a.color,a.x,a.y,a.size,a.size*.7)
    }
  }
  draw({time,dt,play,run,paint,paintSpin=0,minimal=false,impact=0}) {
    const {w,h,c}=this
    const hz=Math.round(this.skyHeight-h*play*.102)
    const travel=run?.distance||0
    const boost=run?.rush>0
    const p=this.projection=perspective(w,h,hz,play,travel,run?.x??1)
    const stage=Math.floor(travel/STAGE)
    const sky=this.sky(stage)
    const shift=Math.round(p.turn*.26)
    c.save()
    if(impact && !minimal) c.translate(Math.round(Math.sin(impact*55)*5*impact),0)
    c.save()
    c.translate(0,hz-this.skyHeight)
    box(c,sky.theme.sea[3],0,this.skyHeight,w,h)
    drawBay(c,sky,w,this.skyHeight,shift,time,minimal)
    const fade=(travel%STAGE)/STAGE
    if(fade>.865) {
      // Dissolve the entire next coast as one opaque scene.
      if(!this.cross || this.cross.canvas.width!==w || this.cross.canvas.height!==h) this.cross=surface(w,h)
      const next=this.sky(stage+1)
      box(this.cross,next.theme.sea[3],0,this.skyHeight,w,h)
      drawBay(this.cross,next,w,this.skyHeight,shift,time,minimal)
      c.globalAlpha=(fade-.865)/.135
      blit(c,this.cross.canvas,0,0)
    }
    c.restore()
    if(!play) {
      if(!this.parked) {
        const road=surface(w,h)
        roadway(road,p,this.assets,false)
        this.parked=road.canvas
      }
      blit(c,this.parked,0,0)
    } else roadway(c,p,this.assets,boost)
    if(run && play>.38) {
      c.globalAlpha=clamp((play-.38)/.62)
      this.objects(p,run,time)
      c.globalAlpha=1
    }
    if(boost && !minimal) {
      for(let i=0;i<46;i++) {
        const f=(time*(.95+i%4*.15)+i*.317)%1
        const x=w*.5+(i%2?1:-1)*w*(.14+f*.4)
        const y=hz+(.88*Math.sin(i*41.91)+.15)*f*h
        const dx=(x-w*.5)*f*.25
        shape(c,i%3?'#49efff64':'#d4efff90',x,y,x+dx,y+(y-hz)*f*.25,x+1,y+1.4)
      }
    }
    this.player(p,run,paint,time,minimal,impact,paintSpin)
    this.sparks(dt)
    c.restore()
    if(impact>.81 && !minimal) {
      c.globalAlpha=(impact-.81)*1.9
      box(c,'#fff4b7',0,0,w,h)
      c.globalAlpha=1
    }
  }
  objects(p,run,time) {
    const c=this.c
    for(let i=run.rows.length-1;i>=0;i--) {
      const row=run.rows[i], z=row.z-run.travel
      if(z< -9 || z>260) continue
      const t=depth(z), y=p.ground(t), scale=p.radius*t
      const w=Math.max(5,scale*.397)
      for(const car of row.cars) {
        if(car.gone) continue
        const x=p.lane(car.lane,t)
        shadow(c,x,y,w)
        blit(c,this.traffic[car.paint],x-w*.5,y-w*.52,w,w*.52)
        if(w<20) {
          box(c,'#ffe1b6',x-w*.34,y-w*.23,w*.22)
          box(c,'#ffe1b6',x+w*.13,y-w*.23,w*.22)
        }
      }
      if(row.bolt!==null) {
        const x=p.lane(row.bolt,t)
        const d=Math.max(6,scale*.324)
        const by=y-d*(.62+.04*Math.sin(time*6))
        glow(c,x,y,d*.59,'#ffca6088',d*.12)
        blit(c,this.bolt,x-d*.5,by-d*.56,d,d*1.12)
      }
    }
  }
  player(p,run,paint,time,minimal,impact,spin) {
    const {w,h,play}=p, c=this.c
    const x=p.lane(run?.x??1,1), y=p.ground(1)
    const scale=mix(Math.min(h*.46,w*.66),p.radius*.44,play)
    const boost=run?.rush>0
    const steer=run?.steer||0
    const dy=minimal?0:Math.sin(time*(play?36:4))*scale*.003
    const tail=boost?'#20edff':'#ff2050'
    for (const side of [-1,1]) {
      const tx=x+side*scale*.324
      glow(c,tx,y+scale*.028,scale*.23,tail+'55',scale*.162)
      for(let i=0;i<10;i++) {
        box(c,tail+'18',tx-scale*(.1+.016*Math.cos(i)),y+i*scale*.009,scale*(.19-i*.011))
      }
    }
    shadow(c,x,y,scale,boost)
    if(boost) {
      const g=vertical(c,y,h,[[0,'#ddffffe8'],[.3,'#3be8ffb0'],[1,'#480cfc00']])
      for(let i of [-1,1]) shape(c,g,x+i*scale*.25,y-2,x+i*scale*.43,y-2,x+i*scale*.68,h,x+i*scale*.34,h)
    }
    c.save()
    c.translate(Math.round(x),Math.round(y+dy))
    c.rotate(steer*.052+impact*.18)
    if(spin) c.translate(Math.sin(spin*3.14159)*scale*.072,0)
    blit(c,this.cars[paint],-scale*.5,-scale*96/224,scale,scale*96/224)
    for(const s of [-1,1]) {
      const tx=s*scale*.308
      glow(c,tx,-scale*.19,scale*.166,'#ff1b466b',scale*.075)
      if(boost || (!play && !minimal)) {
        const ex=scale*.344*s
        const length=scale*(boost?.22+.09*Math.sin(54*time):.065+Math.sin(time*7+s)*.02)
        if(boost) {
          shape(c,'#6bf8ff',ex-scale*.06,-scale*.045,ex+scale*.06,-scale*.045,ex+s*scale*.046,length)
          shape(c,'#fff',ex-scale*.036,-scale*.045,ex+scale*.036,-scale*.045,ex+s*scale*.019,length*.45)
        } else {
          for(let i=0;i<4;i++){
            const f=(time*.86+i*.25)%1
            const d=scale*(.012+f*.065)
            c.globalAlpha=(1-f)*.2
            box(c,'#ffe2ed',ex+Math.sin(i*42+f)*d-d*.5,-scale*.041+length*f,d,d*.53)
          }
          c.globalAlpha=1
        }
      }
    }
    c.restore()
    if(!play && !minimal) {
      const pct=(time%5)
      if(pct<1) {
        c.globalAlpha=Math.sin(pct*Math.PI)
        sparkle(c,x+scale*(pct-.5)*.79,y-scale*.325,Math.max(2,Math.round(scale*.023)))
        c.globalAlpha=1
      }
    }
  }
}
