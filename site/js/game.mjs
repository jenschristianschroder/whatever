import { randomStream, clamp } from './paint.mjs'

export const FPS=60
export const STAGE=1150
export const RUSH=4.5*FPS
export const CHARGE=3
const laneRate=.105
const digits='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'

// A move is a positive delta in simulation ticks plus one bit of direction.
// Five payload bits per character, with a continuation flag in the high bit.
export function encode(moves) {
  let prev=-1, data=''
  for(const [frame,dir] of moves) {
    let v=(frame-prev)*2+(dir>0?1:0)
    do {
      data+=digits[(v&31) + (v>31?32:0)]
      v>>>=5
    } while(v)
    prev=frame
  }
  return data
}
export function decode(data) {
  if(!data || data.length>1700) return []
  let prev=-1, v=0, bit=0
  const moves=[]
  for(const s of data) {
    const d=digits.indexOf(s)
    if(d<0 || bit>20) return []
    v|=(d&31)<<bit
    if(d>=32) {bit+=5;continue}
    const gap=v>>1
    if(!gap || prev+gap>360000) return []
    prev+=gap
    moves.push([prev,(v&1)?1:-1])
    v=bit=0
  }
  return bit ? [] : moves
}
export function challengeCode({seed,score,color,data}) {
  const moves=data && data.length<=1700 ? data : ''
  return '#race=1.'+[seed.toString(36),score.toString(36),color,moves].join('.')
}
export function parseCode(hash) {
  if(hash.length>1800) return null
  const m=/^#race=1\.([0-9a-z]{1,7})\.([0-9a-z]{1,5})\.([0-4])\.([a-zA-Z\d_-]{0,1700})$/.exec(hash)
  if(!m) return null
  const [,s,d,color,data]=m
  const seed=parseInt(s,36), score=parseInt(d,36)
  if(seed>4294967295 || score<1 || score>999999) return null
  return {seed,score,color:Number(color),data:decode(data).length?data:''}
}

export class Run {
  constructor(seed,replay=null) {
    this.seed=seed
    this.rand=randomStream(seed)
    this.frame=0
    this.distance=0
    this.travel=0
    this.speed=32
    this.lane=1
    this.x=1
    this.steer=0
    this.charge=0
    this.rush=0
    this.dead=false
    this.bolts=0
    this.passed=0
    this.rows=[]
    this.next=76
    this.safe=1
    this.row=0
    this.moves=[]
    this.replay=replay
    this.cursor=0
    this.populate()
  }
  get stage() { return Math.floor(this.distance/STAGE) }
  get score() { return Math.floor(this.distance) }
  get difficulty() { return 1-Math.exp(-this.distance/3300) }

  // Rows share a pace, so a faster car cannot close a carefully placed opening.
  // The first row offers a free bolt. Every later row has a reachable safe lane.
  populate() {
    while(this.next<this.travel+330) {
      const r=this.rand, d=1-Math.exp(-this.next/1900)
      const old=this.safe
      let safe=this.row===0?1:Math.floor(r()*3)
      if(Math.abs(safe-old)===2) safe=1
      if(this.row===1) safe=r()<.5?0:2
      const lanes=[0,1,2].filter(l=>l!==safe)
      if(r()<.5) lanes.reverse()
      if(this.row===1 && lanes[0]!==1) lanes.reverse()
      const count=this.row===0?0:this.row>2 && r()<.28+d*.55?2:1
      const cars=lanes.slice(0,count).map(lane=>({lane,paint:Math.floor(r()*5)}))
      const bolt=this.row===0||this.row===2||this.row===4||this.row>4 && r()<.45
      this.rows.push({z:this.next,cars,bolt:bolt?safe:null,passed:false})
      this.next+=56-18*d+r()*14
      this.row++
      this.safe=safe
    }
  }
  move(direction) {
    if(!direction || this.dead || this.replay) return
    const lane=clamp(this.lane+Math.sign(direction),0,2)
    if(lane===this.lane) return
    // Coalesce rapid taps into at most one move per tick.
    const last=this.moves.at(-1)
    if(last && last[0]===this.frame) {
      if(last[1]===Math.sign(direction)) return
      this.moves.pop()
    } else this.moves.push([this.frame,Math.sign(direction)])
    this.lane=lane
  }
  tick(event=()=>{}) {
    if(this.dead) return
    if(this.replay) {
      const move=this.replay[this.cursor]
      if(move && this.frame===move[0]) {
        this.lane=clamp(this.lane+move[1],0,2)
        this.cursor++
      }
    }
    this.frame++
    const step=clamp(this.lane-this.x,-laneRate,laneRate)
    this.x+=step
    this.steer+=(step/laneRate-this.steer)*.27
    this.speed=32+Math.min(14,this.frame/57)+this.difficulty*31
    if(this.rush>0) {
      this.speed+=33*Math.min(1,this.rush/44,(RUSH+1-this.rush)/21)
      this.rush--
      if(!this.rush) event('coast')
    }
    const stage=this.stage
    this.distance+=this.speed/FPS
    this.travel+=(this.speed-15)/FPS
    if(stage!==this.stage) event('stage')
    for(const row of this.rows) {
      const z=row.z-this.travel
      if(z>3) break
      if(row.passed) continue
      if(row.bolt!==null && Math.abs(row.bolt-this.x)<.49 && Math.abs(z)<2.6) {
        this.bolts++
        row.bolt=null
        if(!this.rush && ++this.charge>=CHARGE) {
          this.rush=RUSH
          this.charge=0
          event('rush')
        } else event('bolt')
      }
      for(const car of row.cars) {
        if(z>1.55 || z< -1.7 || car.gone || Math.abs(car.lane-this.x)>=.52) continue
        if(this.rush) {
          car.gone=true
          event('smash',car.lane)
        } else {
          this.dead=true
          event('crash',car.lane)
          return
        }
      }
      if(z< -1.7) {
        row.passed=true
        this.passed+=row.cars.length
        if(row.cars.length) event('pass',row.cars[0].lane-this.x)
      }
    }
    while(this.rows.length && this.rows[0].z<this.travel-28) this.rows.shift()
    this.populate()
  }
}
