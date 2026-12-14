// Original four-voice synth score. The audio clock schedules sixteenths ahead of
// the render loop so even a slow frame won't change the musical timing.
const hz=midi=>440*Math.pow(2,(midi-69)/12)
const progression=[
  [38,57,60,65,69], [38,57,62,65,72], [34,53,57,62,65], [34,53,58,62,69],
  [41,53,57,60,67], [36,55,60,64,67], [33,52,57,60,67], [36,55,60,64,74]
]
const lead=[0,2,1,3,1,2,0,2,3,1,3,2,1,0,2,1]
const beat=60/114

export class Sound {
  constructor(enabled) {
    this.enabled=enabled
    this.playing=false
  }
  unlock() {
    if(!this.enabled) return
    try {
      if(!this.ctx) {
        const ctx=this.ctx=new (window.AudioContext||window.webkitAudioContext)()
        this.main=ctx.createGain()
        this.main.gain.value=.55
        const compressor=ctx.createDynamicsCompressor()
        compressor.threshold.value=-17
        compressor.ratio.value=5
        this.main.connect(compressor).connect(ctx.destination)
        this.music=ctx.createGain()
        this.music.gain.value=.0001
        this.music.connect(this.main)
        this.echo=ctx.createDelay()
        this.echo.delayTime.value=beat*.75
        const feedback=ctx.createGain()
        feedback.gain.value=.27
        this.echo.connect(feedback)
        feedback.connect(this.echo)
        feedback.connect(this.music)
        this.noise=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate)
        const data=this.noise.getChannelData(0)
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
      }
      if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{})
    } catch {
      this.enabled=false
      this.ctx=null
    }
  }
  tone(type,start,pitch,volume,length,bus=this.music,end=pitch,attack=.004,delay=false) {
    const ctx=this.ctx
    const node=ctx.createOscillator(), amp=ctx.createGain()
    node.type=type
    node.frequency.setValueAtTime(pitch,start)
    if(end!==pitch) node.frequency.exponentialRampToValueAtTime(end,start+length*.84)
    amp.gain.setValueAtTime(.0001,start)
    amp.gain.exponentialRampToValueAtTime(volume,start+attack)
    amp.gain.exponentialRampToValueAtTime(.0001,start+length)
    node.connect(amp).connect(bus)
    if(delay) amp.connect(this.echo)
    node.start(start)
    node.stop(start+length+.01)
  }
  hiss(time,pitch,volume,length,bus=this.music,pan=0) {
    const ctx=this.ctx
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), amp=ctx.createGain()
    source.buffer=this.noise
    filter.type='bandpass'
    filter.frequency.value=pitch
    filter.Q.value=.65
    amp.gain.setValueAtTime(volume,time)
    amp.gain.exponentialRampToValueAtTime(.0001,time+length)
    source.connect(filter).connect(amp)
    if(pan && ctx.createStereoPanner) {
      const p=ctx.createStereoPanner()
      p.pan.value=Math.sign(pan)*.7
      amp.connect(p).connect(bus)
    } else amp.connect(bus)
    source.start(time)
    source.stop(time+length)
  }
  cue(type,value=0) {
    if(!this.ctx||!this.enabled) return
    const t=this.ctx.currentTime
    const fx=(f,end,len,gain,offset=0,wave='sine')=>this.tone(wave,t+offset,f,gain,len,this.main,end)
    if(type==='click') fx(530,890,.10,.12)
    if(type==='start') {
      for(let i=0;i<3;i++) fx(220*(i+1),220*(i+1),.32,.15,i*.073,'triangle')
    }
    if(type==='pass') this.hiss(t,560,.13,.37,this.main,value)
    if(type==='paint') fx(260,390+value*50,.14,.17,0,'triangle')
    if(type==='steer') this.hiss(t,1400,.03,.16,this.main)
    if(type==='bolt'||type==='rush'||type==='stage') {
      const notes=type==='bolt'?[76+value*2,83+value*2]:[62,69,74,77,81,86,89]
      notes.forEach((n,i)=>fx(hz(n),hz(n),.28,.16,i*.05,'triangle'))
    }
    if(type==='crash'||type==='smash') {
      const gain=type==='crash'?1:.36
      fx(170,25,.5,gain*.65)
      this.hiss(t,820,gain*.58,.42,this.main)
      this.hiss(t+.07,1800,gain*.22,.26,this.main)
    }
    if(type==='count') fx(660,660,.18,.16)
  }
  start(resume=false) {
    this.unlock()
    if(!this.ctx || !this.enabled || this.playing) return
    this.playing=true
    this.next=this.ctx.currentTime+.045
    if(!resume || !this.index) this.index=0
    this.music.gain.setTargetAtTime(.78,this.ctx.currentTime,.075)
    this.motor=this.ctx.createOscillator()
    this.motor.type='triangle'
    this.motor.frequency.value=60
    const gain=this.ctx.createGain()
    gain.gain.value=.059
    this.motor.connect(gain).connect(this.music)
    this.motor.start()
    this.schedule()
    this.timer=setInterval(()=>this.schedule(),60)
  }
  schedule() {
    if(!this.playing) return
    const t=this.ctx.currentTime
    if(this.next<t-.15) this.next=t+.01
    while(this.next<t+.18) {
      const n=this.index, step=n%16, bar=Math.floor(n/16)
      const [root,...notes]=progression[bar%8]
      const at=this.next
      // Downbeat, snare and an alternating closed/open hi-hat.
      if(step%4===0) {
        this.tone('sine',at,139,.53,.31,this.music,38)
        this.hiss(at,3800,.09,.038)
      }
      if(step%8===4) {
        this.tone('triangle',at,205,.115,.15,this.music,102)
        this.hiss(at,2190,.27,.23)
        this.hiss(at+.023,5200,.065,.32)
      }
      if(step%2===0 || this.boost) this.hiss(at,9200,step%4===2?.092:.032,step%4===2?.16:.076)
      if(step%2===0||step===7||step===15){
        const low=hz(root+(step%8===6?12:0))
        this.tone('triangle',at,low,.24,.27)
        this.tone('sawtooth',at,low*1.003,.032,.15)
      }
      if(step===0 || step===8){
        notes.forEach(note=>{
          const f=hz(note)
          this.tone('triangle',at,f,.072,beat*2.9,this.music,f,.14)
          this.tone('triangle',at,f*.993,.041,beat*2.4,this.music,f*.996,.2)
        })
      }
      if(this.boost || (step%2===1 && (bar%4!==3||step<10))) {
        const freq=hz(notes[lead[(step+bar*3)%16]]+(this.boost?12:0))
        this.tone('sine',at,freq,.109,.44,this.music,freq,.013,true)
        this.tone('triangle',at,freq*2,.018,.21)
      }
      this.index++
      this.next+=beat/4
    }
  }
  drive(run) {
    if(!this.playing) return
    this.boost=!!run.rush
    const pitch=48+run.speed*.7+(run.speed%16)*2
    this.motor.frequency.setTargetAtTime(pitch,this.ctx.currentTime,.075)
  }
  stop() {
    if(!this.playing) return
    clearInterval(this.timer)
    this.playing=false
    this.boost=false
    this.music.gain.setTargetAtTime(.0001,this.ctx.currentTime,.022)
    this.motor.stop(this.ctx.currentTime+.12)
  }
  toggle(active) {
    this.enabled=!this.enabled
    if(!this.enabled) this.stop()
    else {
      this.unlock()
      this.cue('click')
      if(active) this.start(true)
    }
  }
}
