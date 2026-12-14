import test from 'node:test'
import assert from 'node:assert/strict'
import {Fight, TAU, polar, newHunt, challenge, codeFor, modes, gifts, options, takeGift} from '../site/tide/hunt.mjs'

function wait(f,seconds){
  for(let i=0;i<seconds;i+=.01)f.step(.01)
}

function loop(f,center,r,delta=TAU/24){
  f.release()
  f.startDrag()
  const start=Math.atan2(f.player.y-center.y,f.player.x-center.x)
  for(let i=0;i<=TAU+.36;i+=delta){
    f.move(polar(center,start+i,r))
    f.step(.01)
  }
}

test('a curved stroke must close around the pearl and cannot be banked by lifting',()=>{
  const h=newHunt(4)
  const f=new Fight(h)
  f.startDrag()
  for(let i=0;i<18;i++)f.move(polar(f.center,i*TAU/24,44))
  f.release()
  f.startDrag()
  for(let i=18;i<=24;i++)f.move(polar(f.center,i*TAU/24,44))
  assert.equal(h.score,0)
  loop(f,{x:106,y:370},38)
  assert.equal(f.hp,f.max)
  loop(f,f.center,44)
  assert.equal(f.hp,f.max-1)
  assert.equal(h.captures,1)
  assert.equal(h.score,200)
  wait(f,.45)
  loop(f,f.center,77)
  assert.equal(f.hp,f.max-4)
  assert.equal(h.peak,2)
})

test('loose bullets can be erased with an empty loop',()=>{
  const f=new Fight(newHunt(57))
  const p={x:199,y:565}
  f.volley=[{...p,vx:0,vy:0,age:0,r:5}]
  loop(f,p,43)
  assert.equal(f.volley.length,0)
  assert.equal(f.run.captures,0)
})

test('the second and third gods punish different choices',()=>{
  const h=newHunt(15)
  h.stage=1
  const linked=new Fight(h)
  loop(linked,{...linked.targets[0]},33)
  assert.equal(h.captures,0)
  loop(linked,linked.center,80)
  assert.equal(h.captures,2)
  assert.equal(linked.hp,linked.max-2)
  h.stage=2
  const cursed=new Fight(h)
  loop(cursed,cursed.center,80)
  assert.equal(h.hp,2)
  assert.equal(cursed.hp,cursed.max)
  loop(cursed,{...cursed.targets[0]},41)
  assert.equal(cursed.hp,cursed.max-1)
})

test('a stroke cannot tunnel through danger and the next hit has a grace period',()=>{
  const f=new Fight(newHunt(7))
  f.startDrag()
  f.volley=[{x:f.w/2,y:410,r:7,age:1},{x:f.w/2,y:390,r:7,age:1}]
  f.move({x:f.w/2,y:112})
  assert.equal(f.run.hp,2)
  assert.ok(f.invuln>0)
  assert.equal(f.volley.length,1)
})

test('practice is safe, untimed and complete after three pearls',()=>{
  const h=newHunt(72,0,true),f=new Fight(h)
  wait(f,90)
  assert.equal(f.done,undefined)
  assert.equal(f.volley.length,0)
  loop(f,f.center,42)
  wait(f,.45)
  loop(f,f.center,75)
  assert.equal(f.done,'trained')
})

test('corner camping and blind scribbles lose on all three difficulties',()=>{
  for(let m=0;m<modes.length;m++)for(let seed=1;seed<=12;seed++)for(const tactic of ['still','corner','wild']){
    const f=new Fight(newHunt(seed,m),386)
    f.startDrag()
    if(tactic==='corner')f.move({x:14,y:670})
    for(let i=0;i<2100&&!f.done;i++){
      if(tactic==='wild'){
        const a=i*.01*1120/93
        f.move({x:193+129*Math.sin(2*a),y:414+160*Math.sin(3*a+.5)})
      }
      f.step(.01)
    }
    assert.equal(f.done,'lost',m+' '+seed+' '+tactic)
    assert.equal(f.run.hp,0)
  }
})

test('after reaching a safe spot, time still runs out',()=>{
  const f=new Fight(newHunt(18,1))
  f.invuln=30
  wait(f,30)
  assert.equal(f.reason,'The tide ran out')
  assert.equal(f.remaining,0)
})

test('gift offers exclude extra lives at full health and never repeat permanent gifts',()=>{
  for(const m of [0,1,2])for(let i=0;i<100;i++){
    const h=newHunt(i*1209853,m)
    assert.ok(!options(h).includes(0))
    if(m<2){h.hp--;assert.equal(options(h)[0],0)}
    const c=options(h).at(-1)
    assert.ok(gifts[c])
    assert.ok(takeGift(h,c))
    assert.equal(options(h).length,3)
    assert.ok(!options(h).includes(c))
    assert.ok(!takeGift(h,c))
  }
})

test('challenge links are compact, repeatable and validate their input',()=>{
  const h=newHunt(4294967295,2)
  h.score=80905
  assert.deepEqual(challenge(codeFor(h)),{seed:h.seed,mode:2,score:80905})
  assert.equal(challenge('#hunt=0.zzzzzzz.0'),null)
  assert.equal(challenge('#hunt=4.a.0'),null)
  assert.equal(challenge('#hunt=0.a.0.xyz'),null)
  const rival=newHunt(h.seed,h.mode)
  assert.deepEqual(options(h),options(rival))
  assert.deepEqual(new Fight(h).targets,new Fight(rival).targets)
})

// Replay complete gesture sequences through the public input methods. These
// use the real clocks, enemy patterns, projectiles and player damage.
for(const [mode,seed,speed] of [[0,10000,1100],[1,1626265,1100],[2,8737831,2100]]){
  test(modes[mode].name+' has a winning route through all three encounters',()=>{
    const h=newHunt(seed,mode)
    for(let stage=0;stage<3;stage++){
      const f=new Fight(h,386)
      f.startDrag()
      while(!f.done){
        if(!f.targets.length){f.step(.01);continue}
        wait(f,109/speed)
        const center=stage===2?{...f.targets[0]}:{...f.center}
        const r=stage===2?38:f.targets.length===1?41:75
        loop(f,center,r,speed*.01/r)
      }
      assert.equal(f.done,stage===2?'won':'cleared')
      if(stage<2){
        const o=options(h)
        takeGift(h,[0,3,2,4,1].find(id=>o.includes(id)))
      }
    }
    assert.ok(h.hp>0&&h.captures>20&&h.score>10000)
  })
}
