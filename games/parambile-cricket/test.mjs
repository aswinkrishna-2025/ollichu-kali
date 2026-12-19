import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from './match.mjs'
function game(n=2){
 const g=new Match('TEST',false,()=>.5)
 for(let i=0;i<n;i++)assert.ok(g.add('User'+i,i))
 assert.equal(g.act(1,{type:'start',seq:0},1),false)
 assert.ok(g.act(0,{type:'start',seq:0},1))
 return g
}
const advance=g=>g.tick(g.end+1)
test('six players each face six balls, then rematch',()=>{
 const g=game(6)
 const balls=Array(6).fill(0)
 for(let i=0;i<36;i++){
  balls[g.bat.id]++
  assert.notEqual(g.bat,g.bowl)
  advance(g);advance(g);advance(g)
 }
 assert.equal(g.phase,'over');assert.deepEqual(balls,[6,6,6,6,6,6])
 assert.ok(g.act(0,{type:'start',seq:g.seq},500000))
 assert.equal(g.phase,'ready')
})
test('permission, timing, six and stale swing',()=>{
 const g=game()
 assert.ok(!g.act(0,{type:'bowl',seq:1,aim:0},800))
 assert.ok(g.act(1,{type:'bowl',seq:1,aim:0},800))
 const a={type:'swing',seq:g.seq,aim:0}
 assert.ok(!g.act(1,a,g.contact))
 assert.ok(g.act(0,a,g.contact))
 assert.ok(!g.act(0,a,g.contact))
 advance(g);assert.equal(g.bat.runs,6)
})
test('window and chase',()=>{
 const g=game()
 advance(g);g.swing(g.contact,-1);advance(g)
 assert.equal(g.phase,'chase')
 for(let i=0;i<14;i++)for(let id of [0,1])assert.ok(g.act(id,{seq:g.seq,type:'run'},g.start+500+i*160))
 advance(g);assert.equal(g.bat.runs,4);assert.equal(g.bowl.escapes,1)
})
test('well and catch',()=>{
 const g=game()
 advance(g);g.swing(g.contact+150,1);advance(g);assert.equal(g.result,'Into the well!')
 advance(g);advance(g);g.swing(g.contact+130,0)
 assert.ok(g.act(1,{seq:g.seq,type:'catch'},g.start+810))
 advance(g);assert.equal(g.bat.runs,0);assert.equal(g.field.catches,1)
})
