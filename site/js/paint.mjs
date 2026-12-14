// A small, deliberately low-resolution canvas gives every layer the same pixel grid.
export function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  return c
}

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v))
export const mix = (a, b, v) => a + (b - a) * v
export function stops(g, entries) {
  for (const [p, color] of entries) g.addColorStop(p, color)
  return g
}
export const vertical = (c, top, bottom, entries) => stops(c.createLinearGradient(0, top, 0, bottom), entries)

export function box(c, color, x, y, w, h = 1) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
export function shape(c, color, ...points) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}
const lights=new Map()
export function glow(c, x, y, r, color, height = r) {
  const size=r>90?384:96
  const key=color+size
  if(!lights.has(key)){
    const sprite=surface(size,size), mid=size/2
    const radial=sprite.createRadialGradient(mid,mid,0,mid,mid,mid)
    sprite.fillStyle=stops(radial,[[0,color], [1,color.slice(0,7)+'00']])
    sprite.fillRect(0,0,size,size)
    lights.set(key,sprite.canvas)
  }
  c.drawImage(lights.get(key), x-r,y-height,2*r,2*height)
}
export function pixelLine(c, color, x0, y0, x1, y1, width = 1) {
  const n = Math.ceil(Math.max(Math.abs(x1-x0), Math.abs(y1-y0))) || 1
  c.fillStyle = color
  for (let i = 0; i <= n; i++)
    c.fillRect(Math.round(mix(x0,x1,i/n)), Math.round(mix(y0,y1,i/n)), width, width)
}
export function blit(c, im, x, y, w = im.width, h = im.height) {
  c.drawImage(im, Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
export function sparkle(c, x, y, r, color = '#fff4c9') {
  box(c,color,x-r,y,2*r+1)
  box(c,color,x,y-r,1,2*r+1)
  if (r>3) box(c,color,x-1,y-1,3,3)
}
