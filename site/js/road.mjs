import { surface, vertical, randomStream, mix, clamp, box, glow, blit, shape } from './paint.mjs'
import { palm } from './coast.mjs'

const ink='#130d31'
const lens=16
export const depth=z=>lens/(lens+z)

// The same projection drives lane markings, rail posts, roadside plants and traffic.
export function perspective(w,h,hz,play,distance,position) {
  const rise=h*mix(.26,.40,play)
  const radius=mix(Math.min(w*.80,h*.65),Math.min(w*.51,h*.665),play)
  const turn=play*Math.min(w*.235,h*.325)*(.66*Math.sin(distance*.007)+.34*Math.sin(distance*.014))
  const follow=(position-1)*radius*.18*play
  const center=t=>w*.5+turn*Math.max(0,1-t)**2-follow*t
  const lane=(l,t)=>center(t)+(l-1)*radius*t*2/3
  const ground=t=>hz+rise*t
  return {w,h,hz,rise,radius,turn,center,lane,ground,play,distance}
}

function chevron(side) {
  const c=surface(82,78)
  box(c,ink,14,25,5,53)
  box(c,ink,63,25,5,53)
  box(c,'#e75583',15,40,1,38)
  box(c,'#e75583',64,40,1,38)
  box(c,ink,0,0,82,43)
  box(c,'#ff347f',2,2,78,39)
  box(c,ink,4,4,74,35)
  if(side===1) {c.translate(82,0);c.scale(-1,1)}
  for(let i=0;i<3;i++) {
    const x=9+i*22
    shape(c,'#ff963d',x,7,x+10,7,x+21,21,x+10,36,x,36,x+11,21)
    shape(c,'#ffe867',x,7,x+9,7,x+20,21,x+9,34,x,34,x+11,21)
  }
  return c.canvas
}

function shrub(seed) {
  const c=surface(124,48), rand=randomStream(seed)
  for(let j=0;j<90;j++){
    const x=rand()*124,y=31+rand()*12
    const h=(.24+rand()*.76)*Math.min(x,124-x,31)
    const col=['#572051','#381544','#1d113a','#100c29'][Math.floor(j/23)]
    shape(c,col,x-4,y,x+rand()*32-16,y-h,x+4,y,x,48)
    box(c,col,x,y,3,48-y)
  }
  return c.canvas
}

export function roadside() {
  return {trees:[0,1,2,3,4,5].map(i=>palm(5412+i*289,i%2===1)), signs:[chevron(-1),chevron(1)], grass:[shrub(9),shrub(89)]}
}

function rail(c,p,side) {
  const {center,radius,ground,rise,play}=p
  const height=rise*mix(.29,.21,play)
  const x=t=>center(t)+side*radius*1.085*t
  // A chrome top edge with a hot reflection and a heavy shadow below.
  for (let i=0;i<29;i++) {
    const a=i*.1,b=a+.102
    if(x(a)<-8 || x(a)>p.w+8) break
    const band=(top,bottom,color)=>{
      shape(c,color,x(a),ground(a)-height*a*top,x(b),ground(b)-height*b*top,
        x(b),ground(b)-height*b*bottom,x(a),ground(a)-height*a*bottom)
    }
    band(1.04,.06,ink)
    band(.93,.58,'#58265c')
    band(.99,.92,'#fea0a0')
    band(.80,.7,'#ab4586')
    band(.51,.41,'#e3739a')
    band(.25,.14,'#341846')
  }
  for(let i=32;i>=-1;i--) {
    const z=i*6.8-(p.distance%6.8)
    const t=depth(z), width=Math.max(1,radius*.029*t)
    if(x(t)<-20 || x(t)>p.w+20) continue
    const y=ground(t),hh=height*t
    box(c,ink,x(t)-width/2,y-hh*1.15,width,hh*1.2+1)
    box(c,'#b44374',x(t)-width*.35,y-hh,width*.16,hh*.87)
    box(c,'#ff4c50',x(t)-width*.6,y-hh*1.12,width*1.2,hh*.29+1)
    box(c,'#ffef9d',x(t)-width*.55,y-hh*1.12,width*1.1,hh*.14+1)
    if(t>.25) glow(c,x(t),y-hh,width*2.4,'#ff494a7d')
  }
}

function edgeScenery(c,p,assets,side) {
  const { w,h,radius,center,play,ground }=p
  const right=side>0?1:0
  // Compose the parked view at the edges even on very narrow phone screens.
  if (play<.5) {
    for(let i=11;i>=0;i--) {
      const f=[.99,.72,.53,.42,.35,.30,.26,.235,.209,.18,.16,.145][i]
      let x=w/2+side*w*.5*f
      if(i===0) x-=side*Math.min(w*.088,h*.07)
      if(i===1 && right && w>h) x+=w*.032
      const base=ground(w*.5*f/(radius*1.22))
      let size=h*[.626,.373,.235,.193,.15,.13,.112,.087,.072,.062,.05,.04][i]
      if (right) size*=i%2===0?.92:1.09
      if(i===0) size*=clamp(.78+w/h*.16,.84,1)
      if(i!==0) size*=clamp(w/h,.63,1.06)
      if(Math.abs(x-w/2)<Math.min(w*.29,h*.22)) continue
      const tree=assets.trees[(i%3)*2+right]
      const slide=play*side*w*.7
      blit(c,tree,x-size*.306+slide,base-size,size*(196/320),size)
    }
    // Distant plants and a luminous direction board beside each guardrail.
    for(let i=16;i>=1;i--){
      const t=depth(i*9-6), x=center(t)+side*radius*1.38*t
      const height=h*t*.149
      blit(c,assets.grass[i%2],x-height*1.33,ground(t)-height,height*2.7,height)
    }
    const t=Math.min(.57,w*.36/(radius*1.35)), height=Math.min(w*.135,h*.135)
    const x=center(t)+side*radius*1.35*t+side*play*w
    if(w/h>.77) blit(c,assets.signs[right],x-height*.525,ground(t)-height,height*1.05,height)
  } else {
    for(let i=19; i>=-1; i--) {
      const offset=p.distance+right*4
      const n=i+Math.floor(offset/19)
      const z=i*19-offset%19
      if(z< -12) continue
      const t=depth(z), x=center(t)+side*radius*1.39*t
      const size=h*t*clamp(w/h+.05,.59,1)*(n%3===0?1.02:.77)
      if (x< -size*.5 || x>w+size*.5) continue
      const tree=assets.trees[Math.abs(n%3)*2+right]
      if(n%5!==0) blit(c,tree,x-size*.306,ground(t)-size,size*.6125,size)
      const th=h*t*.174
      blit(c,assets.grass[i&1],x-th*.93,ground(t)-th,th*2.6,th)
      if(n%5===0 && z> -7) {
        const sh=h*t*.32*clamp(w/h,.53,1)
        const sx=center(t)+side*radius*1.35*t
        blit(c,assets.signs[right],sx-sh*.525,ground(t)-sh,sh*1.05,sh)
      }
    }
  }
}

// Project the full verge before adding the scattered foliage on top of it.
// Its width follows the road through corners and covers the bottom of each tree.
function embankment(c,p) {
  const {w,h,hz,center,radius,rise,play}=p
  const bank=vertical(c,hz,hz+rise,[[0,'#572255'],[.31,'#241337'],[1,'#0f0c29']])
  const breadth=mix(1.72,1.98,play)
  for(let y=hz;y<h;y++) {
    const t=(y-hz)/rise
    const x=center(t)
    if (radius*t>Math.max(x,w-x)) break
    const r=radius*t*breadth
    const rough=Math.round(2*Math.sin(83*y)+2*Math.cos(57*y))
    box(c,bank,x-r+rough,y,2*r+1)
    if(y%3===0) {
      box(c,'#a234714a',x-r+rough,y,6+t*14)
      box(c,'#a234714a',x+r+rough-6-t*14,y,6+t*14)
    }
  }
}

export function roadway(c,p,assets,boost) {
  const {w,h,hz,rise,radius,center,distance}=p
  embankment(c,p)
  for(const sign of [-1,1]) edgeScenery(c,p,assets,sign)
  const asphalt=vertical(c,hz,h,[[0,'#a74177'],[.075,'#703476'],[.20,'#442464'],[.44,'#2a1c50'],[.75,'#1c1440'],[1,'#100d2d']])
  const stripe=vertical(c,hz,h,[[0,'#ffcf93'],[.32,'#ffadba'],[.66,'#b284cb'],[1,'#685897']])
  const shine=vertical(c,hz,h,[[0,'#ff945b99'],[.15,'#ff617249'],[.6,'#ff407307'],[1,'#ff477500']])
  for(let y=hz+1;y<h;y++) {
    const t=(y-hz)/rise, half=radius*t, x=center(t)
    const z=lens/t+distance
    const rough=(z*2.75|0)
    const curb=(z/3.3|0)%2===0
    const dash=z%10.5<5.7
    box(c,ink,x-half*1.14,y,half*2.28)
    box(c,asphalt,x-half,y,half*2+1)
    if(rough%6<2) box(c,'#130a341a',x-half,y,half*2)
    const noise=Math.sin(rough*14.17861)*43817
    const band=(noise-Math.floor(noise))
    box(c,shine,x-half*(.24+band*.4),y,half*(.49+band*.8))
    if(y>hz+18) {
      for(let j=0;j<4;j++) {
        const xn=(band*15.47+(y%5)*1.75+j*.246)%1
        box(c,j%2?'#ff79dd13':'#0f062c32',x-half+1.9*half*xn,y,half*.07*band)
      }
    }
    for(let sign=-1;sign<=1;sign+=2) {
      const paint=(a,b,col)=>{
        const l=Math.round(x+sign*half*a),r=Math.round(x+sign*half*b)
        if(Math.min(l,r)<=w && Math.max(l,r)>=0) box(c,col,Math.min(l,r),y,Math.max(1, Math.abs(r-l)))
      }
      paint(.993,1.09,curb?'#ff236f':'#f99b98')
      paint(1.03,1.083,curb?'#a71259':'#aa4778')
      paint(.976,.995,boost?'#4dfbff':'#ffe4b8')
      paint(.94,.977,boost?'#40cdff88':'#ff438083')
      paint(.82,.94,boost?'#2734fd22':'#ff4f9418')
      if(dash) {
        paint(.318,.35,'#fd539d70')
        paint(.321,.345,boost?'#affaff':stripe)
      }
    }
  }
  for(const side of [-1,1]) rail(c,p,side)
}
