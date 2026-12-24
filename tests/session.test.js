import test from 'node:test';
import assert from 'node:assert/strict';
import {ConnectionAttempt,InputLease,LinkHold,LinkWatch,admitGuest,readTicket,retryDelay,cleanInput,neutralInput,sameRound,voteRematch} from '../arena-session.js';
import {createWorld} from '../arena-core.js';

test('double clicking connect starts only one attempt',()=>{
  const gate=new ConnectionAttempt(),first=gate.begin();
  assert.equal(gate.begin(),null);assert.equal(gate.current(first),true);
  gate.finish(first);assert.equal(gate.pending,false);
});
test('cancelled connection callbacks cannot revive a room or finish a newer attempt',()=>{
  const gate=new ConnectionAttempt(),first=gate.begin();gate.cancel();
  const second=gate.begin();assert.equal(gate.current(first),false);
  gate.finish(first);assert.equal(gate.pending,true);assert.equal(gate.current(second),true);
  gate.finish(second);assert.equal(gate.pending,false);
});
test('failure permits retry and invalidates callbacks from the failed connection',()=>{
  const gate=new ConnectionAttempt(),first=gate.begin();gate.cancel();
  assert.equal(gate.pending,false);assert.notEqual(gate.begin(),null);
  assert.equal(gate.current(first),false);
});

test('lost or backgrounded guest input expires instead of walking forever',()=>{
  const lease=new InputLease();lease.receive({x:1,z:-1,guard:true},100);
  assert.equal(lease.read(599).x,1);assert.deepEqual(lease.read(600),neutralInput());
  lease.receive({x:-1},700);assert.equal(lease.read(701).x,-1);
});
test('releasing keys and changing rounds immediately clear stale movement and guard',()=>{
  const lease=new InputLease();lease.receive({x:1,guard:true},10);lease.receive(neutralInput(),20);
  assert.deepEqual(lease.read(21),neutralInput());lease.receive({z:1},30);lease.clear();assert.deepEqual(lease.read(31),neutralInput());
});
test('network movement rejects non-finite data and clamps oversized axes',()=>{
  assert.deepEqual(cleanInput({x:Infinity,z:NaN,guard:'yes'}),neutralInput());
  assert.deepEqual(cleanInput({x:99,z:-4,guard:true}),{x:1,z:-1,guard:true});
  assert.deepEqual(cleanInput(null),neutralInput());
});
test('stale actions from the previous match cannot affect the new match',()=>{
  const w=createWorld();w.round=4;assert.equal(sameRound(w,{round:3}),false);
  assert.equal(sameRound(w,{round:4}),true);assert.equal(sameRound(w,{}),false);
});
test('either player can request a rematch but both must agree',()=>{
  for(const first of [0,1]){const w=createWorld();w.round=2;w.ended=true;
    assert.equal(voteRematch(w,first,2),false);assert.equal(voteRematch(w,first,2),false);
    assert.equal(voteRematch(w,1-first,2),true);assert.deepEqual(w.rematchVotes,[true,true]);}
});
test('rematch votes cannot interrupt combat or carry over to the next round',()=>{
  const w=createWorld();w.round=2;assert.equal(voteRematch(w,0,2),false);assert.equal(w.rematchVotes,undefined);
  w.ended=true;assert.equal(voteRematch(w,0,1),false);assert.equal(voteRematch(w,5,2),false);assert.equal(w.rematchVotes,undefined);
});

// ---- Dropped links ----
test('a held match waits for the full limit, and further failures do not extend it',()=>{
  const hold=new LinkHold(45000,1600);assert.equal(hold.active,false);assert.equal(hold.tick(0),'idle');
  hold.begin(1000);hold.begin(30000);assert.equal(hold.tick(45999),'waiting');assert.equal(hold.seconds(1000),45);
  assert.equal(hold.tick(46000),'expired');assert.equal(hold.active,false);
});
test('coming back gives a short get-ready before play resumes, and a new drop waits again',()=>{
  const hold=new LinkHold(45000,1600);hold.begin(0);hold.resume(5000);
  assert.equal(hold.tick(6000),'resuming');assert.equal(hold.active,true);
  hold.begin(6100);assert.equal(hold.phase,'waiting');assert.equal(hold.seconds(6100),45);
  hold.resume(7000);assert.equal(hold.tick(8600),'idle');
  hold.resume(9000);assert.equal(hold.active,false);
});
test('a silent channel is declared lost; one that keeps talking is not',()=>{
  const watch=new LinkWatch(8000,2500);watch.start(0);
  for(let t=1000;t<=20000;t+=1000){watch.heard(t-100);assert.equal(watch.lost(t),false);}
  let lostAt=0;for(let t=21000;!lostAt;t+=1000)if(watch.lost(t))lostAt=t;
  assert.ok(lostAt>=27900&&lostAt<=29000,String(lostAt));
});
test('a page that slept gets a moment to read its queue before it blames the other side',()=>{
  const watch=new LinkWatch(8000,2500);watch.start(0);watch.heard(900);assert.equal(watch.lost(1000),false);
  assert.equal(watch.lost(31000),false);              // woke after 30 s: messages may still be queued
  watch.heard(31100);assert.equal(watch.lost(32000),false);
  assert.equal(watch.lost(62000),false);assert.equal(watch.lost(63000),false);assert.equal(watch.lost(64500),true);   // woke, and nothing came
});
test('only the seated guest can replace a live channel; a held seat opens to the room code',()=>{
  const key='abc';
  assert.equal(admitGuest({linked:false,held:false,key:''},{t:'hello'}),'join');
  assert.equal(admitGuest({linked:true,held:false,key},{t:'hello'}),'reject');
  assert.equal(admitGuest({linked:true,held:false,key},{t:'hello',resume:'wrong'}),'reject');
  assert.equal(admitGuest({linked:true,held:false,key},{t:'hello',resume:key}),'resume');
  assert.equal(admitGuest({linked:false,held:true,key},{t:'hello'}),'resume');
  assert.equal(admitGuest({linked:false,held:false,key:''},{t:'hello',resume:''}),'join');
  assert.equal(admitGuest({linked:true,held:false,key:''},{t:'hello',resume:''}),'reject');
});
test('a seat ticket is honoured only while the host still holds the seat',()=>{
  const raw=JSON.stringify({room:'AB23',key:'k',at:1000});
  assert.deepEqual(readTicket(raw,20000),{room:'AB23',key:'k'});
  assert.equal(readTicket(raw,46000),null);assert.equal(readTicket(raw,0),null);
  for(const bad of [null,'','{','{}','null',JSON.stringify({room:'<b>',key:'k',at:1000}),JSON.stringify({room:'AB23',at:1000})])assert.equal(readTicket(bad,2000),null);
  assert.deepEqual([0,1,2,3,9].map(retryDelay),[400,1500,2500,4000,4000]);
});
