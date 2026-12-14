// A changing pentatonic score. Everything (including the delay line and
// swept drum membranes) is synthesized in the browser after a gesture.
const tones=[0,2,3,7,10,12,14,15,19,22,24,26,27,31]
const melody=[5,-1,4,3,2,-1,1,-1,0,-1,2,4,-1,3,2,-1,5,7,-1,9,8,-1,7,5,3,-1,2,3,1,-1,0,-1]
export class Music {
  constructor(on){this.on=on;this.beat=0;this.next=0}
  unlock(){
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!this.on||!Audio)return
    try {
      if(!this.ac){
        const a=this.ac=new Audio()
        const volume=this.volume=a.createGain()
        volume.gain.value=.63
        volume.connect(a.destination)
        const echo=this.echo=a.createDelay(1), feedback=a.createGain(), filter=a.createBiquadFilter()
        echo.delayTime.value=.265
        feedback.gain.value=.29
        filter.type='lowpass';filter.frequency.value=1800
        echo.connect(filter);filter.connect(feedback);feedback.connect(echo);feedback.connect(volume)
      }
      if(this.ac.state!=='running')this.ac.resume().catch(()=>{})
    } catch{this.on=false}
  }
  toggle(){
    this.on=!this.on
    this.unlock()
    this.fader(this.on)
    this.cue('select')
  }
  fader(active) {
    if(this.volume)this.volume.gain.setTargetAtTime(this.on&&active?.63:0,this.ac.currentTime,.021)
  }
  tone(hz,duration,level,at,wave='sine',end=hz,attack=.008,echo=false) {
    const a=this.ac
    const osc=a.createOscillator(),env=a.createGain()
    osc.type=wave
    osc.frequency.setValueAtTime(hz,at)
    if(end!==hz)osc.frequency.exponentialRampToValueAtTime(end,at+duration*.6)
    env.gain.setValueAtTime(.0001,at)
    env.gain.linearRampToValueAtTime(level,at+attack)
    env.gain.exponentialRampToValueAtTime(.0001,at+duration)
    osc.connect(env);env.connect(this.volume)
    if(echo)env.connect(this.echo)
    osc.start(at);osc.stop(at+duration+.01)
  }
  string(i,at,v=.12,base=220) {
    const hz=base*2**(tones[i]/12)
    this.tone(hz*1.018,1.07,v,at,'triangle',hz,.003,true)
    this.tone(hz*2.015,.49,v*.58,at,'sine',hz*2,.007,true)
    this.tone(hz*3,.12,v*.23,at,'sine',hz*2.97,.002)
  }
  drum(at,v=.23){
    this.tone(139,.37,v,at,'sine',37,.004)
    this.tone(269,.105,v*.35,at,'triangle',62,.002)
  }
  clock(f) {
    if(!this.on||!this.ac||this.ac.state!=='running')return
    const now=this.ac.currentTime
    if(this.next<now-.05)this.next=now
    if(this.next>now+.1)return
    const b=this.beat++%32,t=this.next
    const pace=f.run.practice?.38:.258/(1+f.stage*.1+f.fury*.32)
    this.next+=pace
    const base=[110,130.813,98][f.stage]
    if(b%8===0){
      const n=base*[1,.75,.667,.89][b/8]
      this.tone(n,pace*13,.09,t,'triangle',n,.32)
      this.tone(n*1.505,pace*12,.065,t,'sine',n*1.5,.29)
    }
    if(!f.run.practice&&(b%4===0||b%8===7||f.fury>.5&&b%2===0))this.drum(t,b%4===0?.18:.078)
    const i=melody[b]
    if(i>=0)this.string(i,t,.066,base*(f.stage===1?2:1))
    if(f.remaining<=5&&b%2===0&&!f.run.practice)this.tone(1090,.098,.066,t,'sine',660)
  }
  cue(name,data){
    if(!this.on||!this.ac)return
    const t=this.ac.currentTime
    const phrase=(notes,gap,level=.11)=>notes.forEach((n,i)=>this.string(n,t+i*gap,level))
    switch(name){
      case 'select':this.string(5,t,.082);break
      case 'enter':
        this.beat=0;this.next=0;this.drum(t);phrase([0,3,7,8],.095);break
      case 'catch':{
        const i=4+Math.min(6,data.chain)
        phrase([i-3,i,i+2],.068,.16)
        if(data.damage>1)this.drum(t)
        break
      }
      case 'clear':phrase([3,6],.048);break
      case 'warning':
        this.tone(172,.5,.09,t,'triangle',417,.045)
        this.tone(175,.5,.083,t+.11,'triangle',421,.04)
        this.drum(t,.19);break
      case 'hurt':
        this.drum(t,.38)
        this.tone(246,.51,.185,t,'triangle',38,.003)
        this.tone(139,.63,.15,t,'triangle',41,.003);break
      case 'lost':phrase([4,3,1,0],.2);break
      case 'won':phrase([0,2,3,5,7,8,10,12],.128,.16);break
      case 'cleared':case 'trained':phrase([2,3,5,8],.125);break
    }
  }
}
