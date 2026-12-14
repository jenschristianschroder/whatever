import test from 'node:test'
import assert from 'node:assert/strict'
import {Run, RUSH, CHARGE, encode, decode, challengeCode, parseCode} from '../site/js/game.mjs'

test('each road opens with a free bolt and then requires steering',()=>{
  for(let seed=0;seed<100;seed++) {
    const r=new Run(seed)
    for(let i=0;i<500;i++) r.tick()
    assert.equal(r.dead,true)
    assert.equal(r.bolts,1)
    assert.ok(r.score>160 && r.score<300)
  }
})

test('steering is bounded and coalesced within one frame',()=>{
  const r=new Run(23)
  r.move(1);r.move(1);r.move(-1)
  assert.equal(r.lane,1)
  assert.equal(r.moves.length,0)
  r.move(-1)
  for(let i=0;i<12;i++) r.tick()
  assert.equal(r.x,0)
  r.move(-1)
  assert.equal(r.moves.length,1)
})

test('a third bolt enables Rush and protects a direct pass',()=>{
  const r=new Run(2)
  r.charge=CHARGE-1
  r.rows=[{z:2,bolt:1,cars:[]},{z:12,bolt:null,cars:[{lane:1}]}]
  r.next=450
  r.tick()
  assert.equal(r.rush,RUSH)
  assert.equal(r.charge,0)
  for(let i=0;i<RUSH;i++) r.tick()
  assert.equal(r.dead,false)
  assert.equal(r.rush,0)
  assert.equal(r.passed,1)
})

test('a lane change is always possible, including at maximum speed, and a replay stays in sync',()=>{
  for(const seed of [0,42,921,4294967295]) {
    const r=new Run(seed)
    for(let i=0;i<15000;i++){
      const next=r.rows.find(row=>row.z-r.travel>=-3)
      assert.ok(next)
      const open=[0,1,2].filter(l=>!next.cars.some(c=>c.lane===l&&!c.gone))
      assert.ok(open.length)
      if(next.z-r.travel>4) {
        const target=next.bolt??(open.includes(r.lane)?r.lane:open[0])
        r.move(target-r.lane)
      }
      r.tick()
      assert.equal(r.dead,false,'crashed at '+r.score)
    }
    assert.ok(r.stage>10)
    const entry={seed,score:r.score,color:2,data:encode(r.moves)}
    const link=challengeCode(entry)
    assert.deepEqual(parseCode(link),entry)
    const replay=new Run(seed,decode(parseCode(link).data))
    for(let i=0;i<15000;i++) replay.tick()
    assert.equal(replay.score,r.score)
    assert.equal(replay.bolts,r.bolts)
    assert.equal(replay.passed,r.passed)
    assert.deepEqual(replay.rows,r.rows)
  }
})

test('challenge links have bounded inputs and fall back to the road for very long replays',()=>{
  assert.deepEqual(decode(encode([[0,1],[8,-1],[508,1],[6543,-1]])),[[0,1],[8,-1],[508,1],[6543,-1]])
  for(const bad of ['#race=4.12.24.0.abc','#race=1.z.0.1.','#race=1.1.1.5.','#race=1.2.1.2.<svg>','bad','#race=1.2.3.0.'+'a'.repeat(1800)]) {
    assert.equal(parseCode(bad),null)
  }
  assert.deepEqual(decode('____'),[])
  assert.deepEqual(decode('000'),[])
  const base={seed:713,score:19090,color:3}
  assert.deepEqual(parseCode(challengeCode({...base,data:'a'.repeat(1900)})),{...base,data:''})
})

test('the original Sunset Bay challenge still reaches its published distance',()=>{
  const challenge=parseCode('#race=1.nh.115.1.QlX83A7M6NhP4Kr2')
  const r=new Run(challenge.seed,decode(challenge.data))
  for(let i=0;i<1800 && !r.dead;i++) r.tick()
  assert.equal(r.dead,true)
  assert.equal(r.score,1337)
  assert.equal(r.passed,22)
  assert.equal(r.bolts,4)
})
