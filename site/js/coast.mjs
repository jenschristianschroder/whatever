import {surface, vertical, glow, randomStream, mix, clamp, box, blit, sparkle, pixelLine} from './paint.mjs'

// Time of day is tied to distance. Adjacent panoramas dissolve into one another.
export const coasts = [
  { name:'Sunset Bay', sky:['#100b37','#291060','#7425ad','#ee418e','#ff7862','#ffbd66'],
    clouds:['#431988','#ae2b94','#ff6784','#ffab71'], sun:['#fffac1','#ffee80','#ff8e51'],
    land:['#d45088','#983481','#552070','#2c1456'], sea:['#fc6c80','#a13d91','#482477','#22164e'] },
  { name:'Violet Ridge', sky:['#070a2a','#201057','#452290','#962b99','#fc5798','#ff908c'],
    clouds:['#271265','#602289','#b93b99','#fc668e'], sun:['#ffe5ce','#ff83b3','#ff5571'],
    land:['#a83788','#602383','#381960','#200f42'], sea:['#d84f95','#6c3897','#321975','#1c124e'] },
  { name:'Midnight Keys', sky:['#030624','#0c1153','#223aa2','#3379cd','#718ce2','#f09dc9'],
    clouds:['#191d77','#3946aa','#716cdb','#af8de9'], sun:['#f9faff','#b7faff','#58caff'],
    land:['#706ccb','#4848aa','#302279','#151044'], sea:['#74beff','#246dda','#182c88','#14104b'] },
  { name:'Daybreak Point', sky:['#101349','#293884','#8958be','#fa78a5','#ff9269','#ffe491'],
    clouds:['#3a2b88','#aa4faa','#ff8d99','#ffdf9f'], sun:['#fffee5','#fffabc','#ffb370'],
    land:['#e96b88','#c74780','#752b76','#321959'], sea:['#ff9983','#c15591','#4f3189','#291755'] }
]

function clouds(c, w, h, colors, rand) {
  // Uneven terraces of light below a denser cloud bank.
  for (let i=0; i<42; i++) {
    const scale=h/290
    const y=h*(.21 + rand()*.74)
    const x=rand()*w
    if(Math.abs(x-w/2)<h*.30) continue
    const len=(rand()*110+16)*scale
    const high=(1-y/h)*len*(.2+rand()*.3)
    const light = y/h>.64 ? 1 : 0
    const edge=colors[light+2], mid=colors[light+1], dark=colors[light]
    c.globalAlpha=.36+rand()*.47
    for(let j=0; j<14; j++) {
      const t=rand()-.5
      const x0=x+t*len*1.8
      const thick=high*rand()*(1-Math.abs(t)*1.85)
      const y0=y-Math.floor(thick*.45)
      const width=(.08+rand()*.32)*len
      box(c,edge,x0,y0,width,1+rand()*1.5)
      box(c,mid,x0-2,y0-thick*.45,width,1+thick*.5)
      if (thick>4) box(c,dark,x0-5,y0-thick*.5,width,thick*.46)
    }
    box(c,mid,x-len*.9,y,len*1.8)
    box(c,edge,x-len*.64,y+2,len*.63)
  }
  c.globalAlpha=1
}

function ridge(c, w, h, col, layer, rand, variant) {
  let yy=0
  for (let x=0; x<w; x++) {
    const f=(x-w*.5)/h
    const rise=clamp((Math.abs(f)-.06)/.55)
    const peak= Math.sin(f*11+layer*4)+Math.cos(f*17+layer*9)+.45*Math.sin(f*36+layer)
    yy=yy*.945+(rand()-.48)*3
    const amplitude=variant===1?1.32:1
    const height= Math.max(0,Math.round((h*(.032 + rise*(.152-layer*.04+peak*.03)-layer*.015)+yy)*amplitude))
    box(c,col,x,h-height,1,height+1)
    if (layer===2 && height>14 && rand()<.28) box(c,col,x,h-height-rand()*2,1,3)
  }
}

function skyline(c, w, h, theme, side, rand) {
  const night=theme===coasts[2]
  c.save()
  c.translate(w*.5,h)
  c.scale(side,1)
  const lights=['#ffa66c','#ff709a','#fc86c0',night?'#41d9fe':'#ffd27b']
  const unit=h/290
  for(let i=0;i<3;i++) {
    const far=theme.land[i+1]
    let x=(.10+i*.09)*h
    while (x < w*.5) {
      const breadth=Math.ceil((i*3+rand()*9+4)*unit)
      const district=Math.exp(-Math.pow((x/h-.52)*3,2))+.5*Math.exp(-Math.pow((x/h-1.28)*4,2))
      const s=.1+district*(night?.50:.31)
      let tower=Math.round((.16+rand()*.6)*h*s*(1-i*.19))
      const tall=x/h>.38 && x/h<.84 && rand()<.12
      if (tall) tower*=1.5
      const y=-Math.floor(tower)
      box(c,far,x,y,breadth,-y)
      box(c,theme.land[i],x,y,2,-y)
      if (rand()>.4) box(c,far,x+2,y-3,breadth-4,4)
      if (rand()>.72||tall) {
        box(c,far,x+breadth*.45,y-10,1,12)
        box(c,'#ff777e',x+breadth*.45,y-11,1,2)
      }
      if (tall) {
        box(c,lights[i%3],x,y,breadth)
        box(c,lights[2],x+2,y+1,1,tower*.66)
      }
      for(let wy=y+3;wy<-1;wy+=3) {
        for(let wx=2;wx<breadth-1;wx+=3) {
          if (rand()>(night?.38:.26)) continue
          c.globalAlpha=.27+rand()*.7
          box(c,lights[Math.floor(rand()*4)],x+wx,wy,rand()+1)
        }
      }
      c.globalAlpha=1
      x+=breadth+Math.floor(rand()*5)-2
    }
  }
  c.restore()
}

export function makeSky(width,horizon,index) {
  const theme=coasts[index]
  const extra=Math.ceil(horizon*.46)
  const w=width+2*extra, h=horizon
  const c=surface(w,h+1), rand=randomStream(541+index*827)
  box(c,vertical(c,0,h,theme.sky.map((col,i)=>[[0,.23,.475,.71,.865,1][i],col])),0,0,w,h)
  for(let i=0;i<w*h/530;i++) {
    const x=rand()*w, y=rand()*h*.71
    c.globalAlpha=(.38+rand()*.6)*(1-.72*y/h)
    if(rand()<.06) {
      glow(c,x,y,7,'#ffa4ef80')
      sparkle(c,x,y,rand()>.8?2:1)
    } else box(c,rand()>.35?'#ffffff':'#a5baff',x,y,1)
  }
  c.globalAlpha=1
  const r=Math.floor(h*(index===2?.147:.204)), cy=h-Math.floor(r*(index===2?1.29:.56)), cx=Math.round(w*.5)
  clouds(c,w,h,theme.clouds,rand)
  glow(c,cx,cy,r*3.2,index===2?'#75e6ff80':'#ff8459ae',r*2.6)
  glow(c,cx,cy,r*1.67,index===2?'#66faff88':'#ffbf54b0')
  const g=vertical(c,cy-r,cy+r,[[0,theme.sun[0]],[.52,theme.sun[1]],[1,theme.sun[2]]])
  for(let j=-r;j<=r;j++) {
    if (index!==2 && j>=-r*.32 && ((j+r)%Math.round(r*.126))<1+(j/r+.32)*4) continue
    const dx=Math.round(Math.sqrt(r*r-j*j))
    box(c,g,cx-dx,cy+j,dx*2)
  }
  for(let layer=0;layer<3;layer++) ridge(c,w,h,theme.land[layer],layer,rand,index)
  glow(c,cx,h,r*2.5,index===2?'#70caff65':'#ff7b5485',r*1.15)
  if(index!==1) skyline(c,w,h,theme,index===3?-1:1,rand)
  if(index===2) skyline(c,w,h,theme,-1,rand)
  box(c,theme.land[3],0,h,w,1)
  const seaH=Math.round(h*.39)
  const sea=surface(w,seaH)
  box(sea,vertical(sea,0,seaH,theme.sea.map((col,i)=>[i/3,col])),0,0,w,seaH)
  for(let i=0; i<w*1.8; i++) {
    const d=rand()**2
    const y=d*seaH
    const light=rand()
    const x=rand()*w
    const band=Math.abs(x-w*.5)<h*(.11+d*.42)
    sea.globalAlpha=(.08+light*.52)*(1-.5*d)
    box(sea,band?theme.sun[0]:light>.62?theme.sky[4]:theme.land[3],x,y,rand()*14+d*25)
  }
  return { im:c.canvas, sea:sea.canvas, extra, theme }
}

export function drawBay(c, sky, w, h, shift, time, minimal) {
  const {im,sea,extra,theme}=sky
  blit(c,im,shift-extra,0)
  blit(c,sea,shift-extra,h+1)
  if(minimal) return
  const rand=randomStream(5445)
  for(let i=0; i<120; i++) {
    const y=h+1+rand()**2*sea.height
    const x=rand()*w+shift
    c.globalAlpha=Math.max(0,Math.sin(time*2.7+i*5.71))*.52
    box(c,theme.sky[5],x+Math.sin(i+time*1.5)*3,y,2+rand()*11)
  }
  c.globalAlpha=1
  for(let i=0;i<22;i++) {
    const x=((i*653)%w)+shift, y=h*(.03+((i*83)%61)/100)
    c.globalAlpha=Math.max(0,Math.sin(time*1.8+i*8.7))**4
    sparkle(c,x,y,i%3===0?2:1)
  }
  c.globalAlpha=1
  const phase=time%8
  if(phase<1.3) {
    const t=phase/1.3, x=w*(.96-.53*t), y=h*(.03+.47*t)
    c.globalAlpha=Math.sin(Math.PI*t)*.94
    for(let i=0;i<6;i++) {
      pixelLine(c,'#fff9e4',x+i*7,y-i*3,x+i*7+7,y-i*3-3)
      c.globalAlpha*=.64
    }
    c.globalAlpha=1
  }
}

export function palm(seed, flipped) {
  const c=surface(196,320), rand=randomStream(seed)
  if (flipped) { c.translate(196,0); c.scale(-1,1) }
  const ink='#100c2b', light='#472059', shade='#23103d'
  const cx=101, cy=60
  const bend=rand()*36+15
  for(let y=cy;y<320;y++) {
    const f=(y-cy)/260
    const x=cx-4-bend*(1-(1-f)**3)+Math.sin(f*6)*2
    const width=7+11*f
    box(c,ink,x,y,width)
    box(c,shade,x+width*.65,y,width*.35)
    box(c,light,x+width-1,y,2)
    if(y%7===0) box(c,shade,x-1,y,width+2,2)
    if(rand()>.78) box(c,'#c73971',x+width,y,1)
  }
  // A curved spine and separate leaflets keep the silhouette legible from a distance.
  for(let j=0;j<16;j++) {
    const s=j%2===0?-1:1
    const k=Math.floor(j/2)
    const xend=cx+s*[20,49,78,91,87,66,47,26][k]*(.83+rand()*.2)
    const yend=cy+[-52,-32,-10,12,33,55,72,65][k]*(.72+rand()*.4)
    const ax=mix(cx,xend,.62), ay=Math.min(cy,yend)-rand()*18-8
    let px=cx,py=cy
    for(let n=1;n<=32;n++) {
      const t=n/32
      const x=(1-t)**2*cx+2*(1-t)*t*ax+t*t*xend
      const y=(1-t)**2*cy+2*(1-t)*t*ay+t*t*yend
      const col=j<5||n%11===0?shade:ink
      pixelLine(c,s>0?light:col,px,py-1,x,y-1,2)
      pixelLine(c,col,px,py,x,y,Math.ceil(4*(1-t)+1))
      const ll=(.48+rand()*.66)*(5+16*Math.sin(t*3.1))
      if(rand()>.15){
        pixelLine(c,ink,x,y+1,x+s*ll*.38,y+ll,2)
        pixelLine(c,col,x,y,x+s*ll*.53,y+ll*.63,2)
      }
      if(k<5 && n<26) pixelLine(c,col,x,y,x+s*ll*.5,y-ll*.23,2)
      px=x;py=y
    }
  }
  for(let n=0;n<36;n++) pixelLine(c,ink,cx,cy,cx+rand()*34-17,cy+rand()*25,3)
  return c.canvas
}
