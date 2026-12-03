const assert = require('node:assert/strict');
const {runFixture} = require('./test-harness.cjs');
function fixture(blocks=10, extras={}) {
  const cells=Array.from({length:blocks},()=>[1,-1,1,-1,0,-1]).flat();
  const mineCells=new Set(Array.from({length:blocks},(_,i)=>i*6+1));
  return {cells,mineCells,totalMines:blocks,many:true,...extras};
}
function finish(f,max=500) {let ticks=0;while(f.tick()) {if(++ticks>max) throw new Error('Did not terminate');} return ticks;}
function starts(f){ f.button.emit('click'); return f; }

const batch=starts(runFixture(new Map(),false,fixture(30)));
const readsBefore=batch.stats.fullReads;
batch.tick();
assert.equal(batch.actions.length,60, 'Open every safe square from the snapshot in a single task, including more than 32');
assert.ok(batch.actions.every(x=>x.button===0), 'Safe squares must be opened before any flags');
assert.equal(batch.stats.fullReads,readsBefore+1, 'Only one full scan per batch');
finish(batch);
assert.equal(batch.actions.length,60);
assert.match(batch.status.textContent,/通关/);
assert.ok(batch.stats.messagePosts>0);

const noFlags=starts(runFixture(new Map([['autoFlag',false]]),false,fixture()));
finish(noFlags);
assert.equal(noFlags.actions.length,20);
assert.ok(noFlags.actions.every(x=>x.button===0));

// Without immediate victory, the same round must flag only after ALL safe moves.
const flagOrder=starts(runFixture(new Map(),false,fixture(30,{keepRunning:true})));
flagOrder.tick();
assert.equal(flagOrder.actions.length,90);
assert.ok(flagOrder.actions.slice(0,60).every(x=>x.button===0));
assert.ok(flagOrder.actions.slice(60).every(x=>x.button===2));
flagOrder.button.emit('click'); finish(flagOrder);

const flood=starts(runFixture(new Map(),false,fixture(2,{flood:{3:[5]}})));
finish(flood);
assert.ok(!flood.actions.some(x=>x.cell===5), 'Skip a tile opened by flood fill');
assert.match(flood.status.textContent,/通关/);

const misflag=fixture(1); misflag.cells[3]=-2;
const unflag=starts(runFixture(new Map([['autoFlag',false]]),false,misflag));
finish(unflag);
assert.deepEqual(unflag.actions.slice(0,2),[{cell:3,button:2},{cell:3,button:0}]);

const ignored=starts(runFixture(new Map(),false,fixture(2,{ignoreMoves:true})));
finish(ignored);
assert.equal(ignored.actions.length,1);
assert.match(ignored.status.textContent,/没有执行/);

const stopped=starts(runFixture(new Map(),false,fixture(30)));
const moved=stopped.actions.length;
stopped.button.emit('click');
finish(stopped);
assert.equal(stopped.actions.length,moved,'Cancel posted callbacks after stopping');

const manual=starts(runFixture(new Map(),false,fixture(30)));
const atManual=manual.actions.length;
manual.manual();
assert.match(manual.status.textContent,/手动/);
finish(manual);
assert.equal(manual.actions.length,atManual);

const timeBound=starts(runFixture(new Map(),false,fixture(10,{actionMs:3})));
timeBound.tick();
assert.equal(timeBound.actions.length,20,'Open all safe squares even when the complete round exceeds 8ms');
finish(timeBound);

const paced=runFixture(new Map(),false,fixture(3));
paced.target.value='0.01'; starts(paced); paced.tick();
assert.ok(paced.actions.length<=1,'A positive time target must retain one-at-a-time pacing');
finish(paced); assert.equal(paced.stats.messagePosts,0);

const normal=starts(runFixture(new Map([['fastMode',false]]),false,fixture(3)));
normal.tick(); assert.equal(normal.actions.length,1); finish(normal);
assert.equal(normal.stats.messagePosts,0);

const corrupt=runFixture(new Map(),false,fixture(1,{corrupt:()=>true}));
assert.match(corrupt.status.textContent,/未识别/,'Reject unknown pixels even when fingerprint matches');

const resize=starts(runFixture(new Map(),false,fixture(30)));
const atResize=resize.actions.length; resize.resize(); finish(resize);
assert.equal(resize.actions.length,atResize);

const preferences=runFixture(); preferences.fast.checked=false;preferences.fast.emit('change');
assert.equal(runFixture(preferences.saved).fast.checked,false);

// If the site ends the game during a batch, do not send any subsequent clicks.
const lost=starts(runFixture(new Map(),false,fixture(10,{onAction:({page})=>{page.o=3;}})));
finish(lost);
assert.equal(lost.actions.length,1);
assert.match(lost.status.textContent,/本局已结束/);

console.log('PASS: all safe squares in one round (>32 clicks, >8ms), safe-first, one full scan per round, no-flags, flood-fill skip, mistaken flags, failed click, queued stop/manual/resize cancellation, positive pacing, standard mode, strict pixel validation, preference persistence.');

const benchmark=starts(runFixture(new Map(),false,fixture(20)));
finish(benchmark);
console.log(JSON.stringify({actions:benchmark.actions.length,fullReads:benchmark.stats.fullReads,tileReads:benchmark.stats.tileReads,timerPosts:benchmark.stats.timerPosts,messagePosts:benchmark.stats.messagePosts,paintCalls:benchmark.stats.paintCalls,simulatedMs:benchmark.time()}));
