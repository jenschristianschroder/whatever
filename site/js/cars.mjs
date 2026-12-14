import { surface, box, shape, glow, pixelLine, vertical } from './paint.mjs'

export const paints = [
  ['Vermilion', '#fff3b8','#ffac76','#ff5740','#ff2139','#d00941','#920635','#520d38'],
  ['Glacier',   '#fff8e3','#fff1ee','#d0faff','#5adfff','#0782dd','#1c43a5','#252557'],
  ['Solar',     '#ffffec','#fff396','#ffda3e','#ff9814','#fb5416','#ac202e','#67123b'],
  ['Amethyst',  '#ffefdc','#ffc8ed','#eb84fe','#af46fd','#7422db','#4b1298','#2b1158'],
  ['Pearl',     '#ffffff','#fff7e7','#ffe4de','#dfd1ed','#9689c8','#574b94','#302562'],
]

const black = '#0b061f'
function lamp(c,x,y,r) {
  for (const [delta,col] of [[2,'#5e0e37'],[1,black],[0,'#fc1549'],[-1,'#ff5339'],[-2,'#ffdb6b'],[-3,'#ff6334'],[-4,'#fa1235']]) {
    const size = r + delta
    for(let j=-size;j<=size;j++) {
      const d = Math.round(Math.sqrt(size*size-j*j))
      box(c,col,x-d,y+j,d*2+1)
    }
  }
  box(c,'#fffad7',x-3,y-r+1,7)
  box(c,'#ff9586',x-2,y+r-1,5)
  glow(c,x,y,18,'#ff253f66')
  glow(c,x,y,26,'#ff23385c',3)
}

function plate(c) {
  box(c, black, 91,64,42,15)
  box(c, '#78629b', 93,65,38,13)
  box(c, '#fff2d4', 94,66,36,11)
  const rows = [
    '11110 10001 01111 10001',
    '10001 10001 10000 10001',
    '11110 10001 01110 11111',
    '10100 10001 00001 10001',
    '10010 01110 11110 10001'
  ]
  rows.forEach((s,y)=>[...s].forEach((v,x)=>{
    if (v==='1') box(c,'#381544',98+Math.floor(x*1.2),68+Math.floor(y*1.5),1.99,1.99)
  }))
  box(c,'#846282',95,71,2)
  box(c,'#846282',127,71,2)
}

// Draw both sides in local coordinates. Paint bands follow the folds of the bodywork.
export function coupe(index) {
  const c=surface(224,96)
  const [,shine,rim,sky,base,red,shade,dark]=paints[index]
  const mirrored = draw => {
    for (let side=0;side<2;side++){
      c.save()
      if(side){c.translate(224,0);c.scale(-1,1)}
      draw()
      c.restore()
    }
  }
  box(c,black,22,63,180,24)
  mirrored(()=>{
    shape(c,black,8,64,42,64,42,93,39,96,12,96,9,92)
    for (let x=11;x<=39;x+=4) {
      box(c,'#1a1030',x,82,2,11)
      for(let y=83;y<94;y+=4) box(c,'#0d0820',x,y,2)
    }
    // Angular wing mirrors and the roof's bright leading edge.
    shape(c,black,0,24,2,21,16,21,20,25,20,29,36,32,33,35,4,31,0,29)
    shape(c,red,1,24,4,22,15,22,18,24,16,29,3,29)
    box(c,rim,3,22,12)
    box(c,sky,2,23,14,2)
    shape(c,black,16,40,36,19,53,4,62,1,83,0,113,0,113,41)
    shape(c,base,19,39,40,17,54,5,62,2,84,1,113,1,113,37)
    shape(c,sky,31,30,53,6,62,3,81,1,113,1,113,5,57,8,42,21)
    box(c,shine,68,2,45)
    box(c,rim,59,3,54)
    pixelLine(c,rim,33,27,54,6,2)
    shape(c,dark,31,36,51,12,60,7,78,6,113,6,113,40)
  })
  const window=vertical(c,5,39,[[0,'#181334'],[.38,'#4e255d'],[.68,'#fc547b'],[1,'#ffb764']])
  shape(c,window,36,36,56,10,63,7,161,7,168,10,188,36)
  shape(c,'#693183',54,14,77,8,98,8,65,17)
  shape(c,'#96427d',137,8,159,8,172,15,166,18)
  box(c,'#ffad81',60,7,104)
  for(let j=0;j<6;j++) {
    const y=11+j*4, x=55-j*3
    box(c,black,x,y,224-x*2,3)
    box(c,j<3?'#50245e':'#982e64',x+1,y,222-x*2)
  }
  mirrored(()=>{
    // Fender flares, side intakes and sculpted rear bumper.
    shape(c,black,4,47,7,36,27,29,44,28,53,36,113,37,113,84,10,84,5,73)
    shape(c,base,5,49,9,37,30,29,41,29,52,36,113,37,113,81,11,81,6,73)
    shape(c,sky,7,45,9,37,31,29,41,29,50,36,113,37,113,41,37,41)
    pixelLine(c,shine,10,37,29,30)
    box(c,rim,26,33,20)
    shape(c,shade,9,38,36,34,45,37,113,37,113,40,16,40)
    shape(c,red,6,50,13,42,25,42,15,60,13,72,7,72)
    shape(c,dark,6,65,21,60,46,60,46,68,7,71)
    shape(c,shade,7,71,55,68,113,68,113,81,13,81)
    shape(c,red,6,65,113,62,113,68,14,71,6,69)
    box(c,base,10,65,103,2)
    box(c,sky,8,65,20)
    pixelLine(c,rim,6,49,9,42)
    box(c,black,10,77,103,6)
    box(c,red,12,82,101)
    box(c,black,21,71,23,4)
    box(c,'#ff471b',22,72,18,2)
    box(c,'#fee57a',22,72,8)
    box(c,sky,15,76,46)
    for(let j=0;j<5;j++) {
      const x=55+j*6
      box(c,dark,x,78,4,6)
      box(c,black,x,80,3,5)
    }
    for(const x of [25,38]){
      box(c,black,x-1,79,14,9)
      box(c,'#635684',x,80,12,7)
      box(c,'#ffc3ae',x+1,80,10)
      box(c,black,x+2,81,8,5)
      box(c,'#b18e9a',x+2,86,8)
    }
  })
  box(c,base,37,37,150,5)
  box(c,rim,31,41,162)
  box(c,sky,14,42,196)
  shape(c,black,13,44,211,44,208,62,195,64,29,64,16,62)
  for(let i=0;i<6;i++) box(c,'#321431',18,46+i*3,188)
  mirrored(()=>{
    for(let i=0;i<9;i++) {
      box(c,'#100824',58+i*5,45,3,17)
      box(c,'#662345',58+i*5,46,1,15)
    }
    box(c,'#f24335',18,49,5,10)
    box(c,'#ffb635',19,50,3,7)
    lamp(c,34,53,8)
    lamp(c,54,53,8)
    box(c,'#ff405a',9,44,2,15)
    // Wide, thin spoiler with two angled uprights.
    shape(c,black,22,39,27,26,33,26,34,40)
    shape(c,shade,24,38,28,27,31,27,31,38)
  })
  shape(c,black,9,24,20,22,204,22,215,24,214,30,10,30)
  box(c,red,10,24,204,4)
  box(c,sky,15,23,194,2)
  box(c,shine,22,23,180)
  box(c,dark,11,28,202)
  box(c,black,80,30,64,3)
  box(c,'#f72541',84,30,56,2)
  box(c,'#ffd08a',90,30,44)
  shape(c,rim,107,49,117,49,112,56)
  shape(c,red,110,50,114,50,112,54)
  box(c,black,87,65,50,17)
  plate(c)
  return c.canvas
}

export function trafficCar(i) {
  const c=surface(100,52)
  const [,light,bright,top,paint,mid,low,deep]=paints[i]
  const tall=i%2
  box(c,black,5,32,16,20)
  box(c,black,79,32,16,20)
  box(c,black,9,26,82,18)
  box(c,deep,0,14,100,5)
  box(c,top,1,14,98,2)
  const y=tall?1:6
  shape(c,black,4,40,3,23,10,16,19,y,81,y,90,16,97,23,96,40)
  shape(c,paint,5,39,4,23,11,17,20,y+1,80,y+1,89,17,96,23,95,39)
  shape(c,deep,13,18,22,y+3,78,y+3,87,18)
  shape(c,'#623666',16,17,22,y+4,76,y+4,82,y+7,26,y+7)
  box(c,light,21,y+1,58)
  box(c,top,11,18,78,4)
  box(c,bright,9,21,82,2)
  box(c,mid,5,24,90,14)
  box(c,low,5,31,90,8)
  box(c,black,7,25,86,7)
  box(c,deep,6,38,88,5)
  box(c,top,7,38,86)
  box(c,black,38,32,24,8)
  box(c,'#c094ac',42,33,16,5)
  for(let x of [9,72]) {
    box(c,'#f9304d',x,26,19,5)
    box(c,'#ffda94',x,26,19,2)
    box(c,'#ff6d38',x+2,29,6)
    glow(c,x+9,28,18,'#ff194a88',8)
    box(c,'#9169ae',x+4,43,10,2)
  }
  return c.canvas
}
