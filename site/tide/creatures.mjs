import { TAU, clamp, dist, lerp, polar, bearing, randomStream } from './hunt.mjs'

const {cos,sin,PI}=Math
export function surface(w,h=w){
  const a=document.createElement('canvas')
  a.width=w;a.height=h
  return a.getContext('2d')
}
export function grad(g,...colors) {
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
export function ellipse(c,x,y,rx,ry,color,angle=0) {
  c.fillStyle=color
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fill()
}
export function ring(c,p,r,color,width=1,start=0,end=TAU){
  if(r<=0)return
  c.strokeStyle=color
  c.lineWidth=width
  c.beginPath();c.arc(p.x,p.y,r,start,end);c.stroke()
}
export function path(c,d,fill,line,width=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p)}
}
export function line(c,points,col,width,closed=false){
  if(points.length<2)return
  c.beginPath();c.moveTo(points[0].x,points[0].y)
  for(let i=1;i<points.length;i++) c.lineTo(points[i].x,points[i].y)
  if(closed)c.closePath()
  c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
const glows=new Map()
export function light(c,p,r,col,amount=1){
  if(!glows.has(col)){
    const s=surface(160)
    const g=s.createRadialGradient(80,80,0,80,80,80)
    g.addColorStop(0,col);g.addColorStop(.45,col+'62');g.addColorStop(1,col+'00')
    s.fillStyle=g;s.fillRect(0,0,160,160)
    glows.set(col,s.canvas)
  }
  const alpha=c.globalAlpha
  c.globalAlpha*=clamp(amount,0,1)
  c.drawImage(glows.get(col),p.x-r,p.y-r,r*2,r*2)
  c.globalAlpha=alpha
}
export function diamond(c,p,r,col){
  c.beginPath();c.moveTo(p.x,p.y-r)
  c.lineTo(p.x+r*.57,p.y);c.lineTo(p.x,p.y+r);c.lineTo(p.x-r*.57,p.y)
  c.closePath();c.fillStyle=col;c.fill()
}

// A dark, ridged collar. Scale size and lighting are baked once, then each
// articulated link is placed along the spine from the vanishing tip to the neck.
function armor(){
  const c=surface(312,206),r=randomStream(89271)
  c.translate(156,90)
  const bronze=grad(c.createLinearGradient(0,-55,0,85),'#4c2d17','#ffe7a0','#c08b43','#4e2719','#f9c476')
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    path(c,'M65 -39 Q91 -65 150 85 Q112 49 72 60Z',bronze,'#ffd790',1.6)
    path(c,'M60 -21 Q106 -16 142 74 Q95 26 63 26Z','#191818')
    c.restore()
  }
  ellipse(c,0,1,114,74,grad(c.createLinearGradient(-116,0,116,0),'#010c13','#07262c','#224851','#18252b','#030f15'))
  for(let i=0;i<4;i++){
    for(let j=-3;j<=3;j++){
      c.save()
      const x=j*29+(i%2)*10-5
      c.translate(x,-54+26*i+10*Math.cos(j*.49))
      c.rotate(-x*.004)
      c.scale(.98-Math.abs(j)*.065,.8)
      const glint=Math.abs(x)<42 ? '#527979':'#214349'
      const g=grad(c.createLinearGradient(-15,-23,12,29),'#0b1a24',glint,'#16323a','#051b21','#080f15')
      path(c,'M-23 -8 Q-15 -24 0 -27 Q15 -24 23 -10 Q19 18 0 39 Q-20 17 -23 -8',g,'#040f19',2)
      path(c,'M-20 -3 Q-18 15 0 38 Q20 14 21 0',null,r()>.77?'#d5a152':'#73999b',1.3)
      path(c,'M-19 1L-9 11L-5 21L-3 27Q-11 23 -19 1Z',r()>.88?'#eb6030':'#819da056')
      if(r()>.82)path(c,'M-19 0 Q-13 25 0 35 Q-9 19 -19 0','#ff481b')
      c.restore()
    }
  }
  path(c,'M-24 -25 Q0 -59 24 -25 Q27 15 0 99 Q-26 18 -24 -25',bronze,'#392015',2)
  path(c,'M0 -31 Q26 -11 0 94 L-5 13Z','#563820')
  path(c,'M-17 -17 L0 -29L1 76Z','#d79945')
  path(c,'M-22 -16 L-4 -38L-12 14Z','#ffeaad')
  return c.canvas
}

function sampleCurve(a,b,c,d,f) {
  const u=1-f
  return {x:a.x*u**3+3*b.x*u*u*f+3*c.x*u*f*f+d.x*f**3,
          y:a.y*u**3+3*b.y*u*u*f+3*c.y*u*f*f+d.y*f**3}
}

function serpent(c,parts,head,w,t,s,angle,mirror=1,dive=false) {
  const bend=mirror
  const p=(x,y)=>({x:bend===1?x:w-x,y})
  const knee=p(w*.065+24*cos(t*1.1),349+38*sin(t*.66))
  const hip=p(w*.57,659+25*sin(t*.74))
  const tip=p(w*.88+41*cos(t*.68),422+60*sin(t*.87))
  const controls=[
    [head,polar(head,angle-PI,s*1.33),p(-32-45*sin(t),35),knee],
    [knee,p(w*.13+50*cos(t),540),p(w*.12,680),hip],
    [hip,p(w*.98,637),p(w*.97+49*cos(t),528),tip]
  ]
  const chain=[]
  // Resample by arc length to keep the scales touching through a lunge.
  let prev=head,depth=0
  for(let j=0;j<controls.length;j++){
    for(let k=1;k<=105;k++){
      const f=(j+k/105)/3
      const q=sampleCurve(...controls[j],k/105)
      const l=s*(.53-.43*f**1.05)
      const gap=dist(prev,q)
      if(gap<l*.167) continue
      depth+=gap
      chain.push({q,l,rot:bearing(prev,q)-PI/2,fade:(1-f)**1.15,depth})
      prev=q
    }
  }
  c.save()
  for(let i=chain.length-1;i>=0;i--){
    const {q,l,rot,fade,depth}=chain[i]
    c.save()
    c.translate(q.x,q.y)
    c.rotate(rot)
    c.globalAlpha=clamp(.14+.83*fade,.16,.98)
    c.drawImage(parts.armor,-l*.65,-l*.46,l*1.3,l*.857)
    c.restore()
    if(i%3===0)light(c,q,l*.6,'#002530',clamp(1.3-fade*1.7,0,.83))
    if(depth>180&&i%8===0) light(c,polar(q,rot,l*.31),l*.14,'#ff4a13',.24+.2*sin(i+t*2))
  }
  c.restore()
  c.save()
  c.translate(head.x,head.y)
  c.rotate(angle-PI/2)
  const local={x:0,y:0}
  light(c,local,s*.64,'#000911',.8)
  if(dive)light(c,local,s*.75,'#ff3215',.81)
  c.drawImage(parts.dragon,-s/2,-s*.567,s,s)
  c.globalCompositeOperation='lighter'
  for(const side of [-1,1]) {
    const eye={x:s*.131*side,y:-s*.039}
    light(c,eye,s*.09,'#ff390a',.48+.26*sin(t*4))
    light(c,eye,s*.032,'#ff8a23',.68)
    const k=sin(t*2+side)*.075
    const v=cos(t*1.4+side)*.075
    c.save();c.scale(side*s,s)
    path(c,'M.055 .17 C.32 .29 .54 -.05 .66 '+k+' S.67 '+(.32+v)+' .88 .43',null,'#fbb956a8',.0034)
    path(c,'M.08 .16 C.31 .26 .53 -.04 .67 '+(k+.012)+' S.66 '+(.32+v)+' .85 .46',null,'#ffd18990',.0017)
    c.restore()
  }
  if(dive) {
    const mouth={x:0,y:s*.19}
    light(c,mouth,70,'#fb1600',.87)
    light(c,mouth,27,'#ff9959',.88)
  }
  c.restore()
}

function bell(){
  const c=surface(520), rand=randomStream(531)
  c.translate(260,260)
  ellipse(c,0,0,212,212,grad(c.createRadialGradient(-20,-20,0,0,0,212),'#080b36','#653299','#120339','#5f2e9f','#130c44','#c4c7ff'))
  for(let j=0;j<66;j++){
    c.save()
    c.rotate(TAU*j/66)
    const high=j%3===0
    const d='M0 16 Q-52 112 -13 185 Q-8 225 0 236 Q18 225 24 180 Q43 106 0 16'
    path(c,d,grad(c.createLinearGradient(0,42,0,235),'#fff4f622','#e0a0ff06','#7138dc4a','#c4e4ff12'),high?'#ae8de1bb':'#e7e1ff50',high?1.8:.65)
    for(let i=0;i<12;i++)ellipse(c,rand()*8,68+rand()*150,rand()*2,rand()*2,'#dec9ff80')
    c.restore()
  }
  for(let i=0;i<8;i++){
    c.rotate(TAU/8)
    path(c,'M0 -8 C-89 76 -39 164 5 164 C63 139 36 60 0 -8','#762db0a4','#fdbdff',2)
    path(c,'M0 18 Q-40 96 8 142 Q32 98 0 18Z','#c066cc80','#f3adff',1.9)
    path(c,'M0 8 Q-8 70 0 134 Q11 80 0 8','#cec1ff')
  }
  light(c,{x:0,y:0},142,'#dd6cfa',.76)
  ellipse(c,0,0,47,47,grad(c.createRadialGradient(-4,-10,0,0,0,47),'#302561','#523468','#d191ed','#ffe4ff'))
  return c.canvas
}

function jelly(c,parts,p,t){
  c.save()
  c.translate(p.x,p.y)
  const o={x:0,y:0}
  light(c,o,225,'#7f27ef',.42)
  c.globalCompositeOperation='lighter'
  for(let i=0;i<30;i++){
    const f=i/29-.5
    const endX=f*312+Math.cos(t*1.7+i*.7)*35
    const endY=176+Math.cos(i*3.912+t)*44
    c.beginPath()
    c.moveTo(70*f,25)
    c.bezierCurveTo(f*330-78*sin(t+i),87,endX-68*cos(1.5*t+i),endY*.61,endX,endY)
    c.lineWidth=i%5===0?3:.84
    c.strokeStyle=i%3===1?'#e8acff56':'#8173fa50'
    c.stroke()
    light(c,{x:endX,y:endY},7,'#c8afff',.51)
  }
  c.globalCompositeOperation='source-over'
  c.rotate(t*.23)
  const r=102+5*sin(t*3.8)
  c.drawImage(parts.bell,-r,-r,r*2,r*2)
  ring(c,o,r+3,'#c8a6ff77',.72)
  ring(c,o,r+8,'#b09af791',1,-t,PI*.75-t)
  light(c,o,38,'#821c63')
  ellipse(c,0,0,12,12,'#2e0a36')
  ellipse(c,0,0,4,10,'#ff7d99')
  c.restore()
}

export function createParts(dragon) {
  return {dragon,armor:armor(),bell:bell()}
}

export function drawGod(c,parts,f,t,ready=false) {
  const w=f.w,head=f.head
  const face=ready?PI*.5+sin(t)*.12:bearing(head,f.player)
  if(f.stage===1) {
    jelly(c,parts,head,t)
    return
  }
  if(f.stage===0) {
    const dive=f.casts.find(k=>k.type==='dive')
    const angle=dive?bearing(dive.a,dive.b):clamp(face,.44,PI-.44)
    const size=Math.min(255,201+w*.03)+sin(t*1.5)*5
    serpent(c,parts,head,w,t,size,angle,1,!!dive)
    return
  }
  const o={x:w*.5,y:174}
  light(c,o,200,'#ff5720',.38)
  for(const side of [-1,1]){
    const p={x:w*(.5+side*.315),y:165+sin(t*2+side)*35}
    serpent(c,parts,p,w,t+side,Math.min(196,w*.37),PI/2+side*.4,-side)
  }
  const size=Math.min(w*.17,94)
  light(c,o,size*1.5,'#ff5600',.7)
  for(let i=0;i<42;i++){
    const a=i*TAU/42+t*.22
    const x=polar(o,a,size*1.08)
    line(c,[x,polar(o,a+.06,size*(i%3?1.23:1.37))],'#e59755a1',.86)
  }
  ring(c,o,size*1.09,'#f6ba83a1')
  ellipse(c,o.x,o.y,size,size,'#0e080d')
  ring(c,o,size,'#fff4cf',2)
  ring(c,o,size*.98,'#ff611a',1.8)
  light(c,polar(o,-t*.58,size),32,'#ffb541',.97)
  c.save();c.translate(o.x,o.y);c.rotate(.1*sin(t))
  path(c,'M-37 0 Q0 -31 37 0 Q0 28 -37 0','#822512','#ed9745',1.5)
  ellipse(c,0,0,13,13,'#ff7530')
  ellipse(c,0,0,4,13,'#16060b')
  c.restore()
}
