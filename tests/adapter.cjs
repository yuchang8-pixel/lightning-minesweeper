const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const original = fs.readFileSync(path.join(root, 'legacy/3.1.0/minesweeper-cn-helper.fast.user.js'), 'utf8');
const adapted = fs.readFileSync(path.join(root, 'src/minesweeperonline-helper.fast.3.1.0.3.user.js'), 'utf8');
const extract = (s, start, end) => s.slice(s.indexOf(start), s.indexOf(end, s.indexOf(start)));
const core = extract(original, '  function solve(', "  const live = document.createElement('input');");
assert.equal(core, extract(adapted, '  function solve(', "  const live = document.createElement('input');"));
assert.equal(crypto.createHash('sha256').update(original).digest('hex'), '5a1f6e11efa10ea47dab0accc649c02dac803f9918eb8138ab20d4dc3737423a');
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/style.css"></head><body>
<input id="beginner" type="radio" name="field"><input id="intermediate" type="radio" name="field"><input id="expert" type="radio" name="field"><input id="custom" type="radio" name="field" checked>
<input id="custom_mines" value="10"><input id="marks" type="checkbox"><div id="game-container" class="z100"><div id="game"></div></div>
<script src="/jquery.js"></script><script src="/engine.js"></script><script>
window.opts={gameTypeId:0,numRows:9,numCols:9,numMines:10,zoom:1};
window.game=new Minesweeper([],()=>opts,o=>Object.assign(opts,o));game.newGame();
window.GM_getValue=(key,fallback)=>window.saved?.[key]??fallback;window.GM_setValue=(key,val)=>{(window.saved??={})[key]=val};
window.loadFixture=({width,height,mines,revealed=[],flags=[],questions=[],marks=false,zoom=1})=>{
 opts={gameTypeId:0,numRows:height,numCols:width,numMines:mines.length,zoom};
 document.getElementById('marks').checked=marks;document.getElementById('custom_mines').value=mines.length;
 const ms=new Set(mines), rs=new Set(revealed), fs=new Set(flags), qs=new Set(questions);const grid=[];
 for(let y=0;y<=height+1;y++){grid[y]=[];for(let x=0;x<=width+1;x++){
 let i=(y-1)*width+x-1,n=0; for(let yy=Math.max(1,y-1);yy<=Math.min(height,y+1);yy++)for(let xx=Math.max(1,x-1);xx<=Math.min(width,x+1);xx++)if(ms.has((yy-1)*width+xx-1))n++;
 const inside=y>=1&&y<=height&&x>=1&&x<=width;grid[y][x]=[inside&&ms.has(i)?n-10:n,inside&&rs.has(i)?1:0,inside&&fs.has(i)?1:0,inside&&qs.has(i)?1:0];
 }}
 game.import_(btoa(JSON.stringify({version:1,gameTypeId:0,numRows:height,numCols:width,numMines:mines.length,gridObj:grid,time:revealed.length?1:0})));
 game.resize(zoom); window.fixture={width,height,mines};window.audit=[];
};
${core}
window.core={solve,estimateRisks,lowestRisk};
document.addEventListener('mousedown',event=>{
 const t=event.target;if(!t.matches('.square')||!window.fixture)return;
 const {width,height,mines}=fixture;const cells=Array.from({length:width*height},(_,i)=>{let c=document.getElementById((Math.floor(i/width)+1)+'_'+(i%width+1)).className;return c==='square bombflagged'?-2:/open[0-8]$/.test(c)?Number(c.slice(-1)):-1});
 const cell=(Number(t.id.split('_')[0])-1)*width+Number(t.id.split('_')[1])-1;
 const known=solve(cells,width,height);
 audit.push({cell,button:event.button,before:cells[cell],proven:known.get(cell),mine:mines.includes(cell),allHidden:cells.every(v=>v<0),time:performance.now()});
},true);
</script></body></html>`;

for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new (require('node:vm').Script)(m[1]);
const server = http.createServer((req,res)=>{
 const files={'/engine.js':'engine.js','/jquery.js':'jquery.js','/style.css':'style.css'};
 if(files[req.url]){res.setHeader('content-type',(req.url.endsWith('.css')?'text/css':'application/javascript')+'; charset=utf-8');res.end(fs.readFileSync(path.join(root,'.test-assets',files[req.url])));}
 else {res.setHeader('content-type','text/html; charset=utf-8');res.end(html);}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH} : {})});
 const page=await browser.newPage(); const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR:',e.stack)});
 const url='http://127.0.0.1:'+server.address().port;
 async function load(fixture,saved={}){
  await page.goto(url); if(errors.length){console.log(await page.locator('script').evaluateAll(es=>es.map(e=>({src:e.src,len:e.textContent.length,end:e.textContent.slice(-150)}))));}await page.evaluate(({fixture,saved})=>{window.saved=saved;loadFixture(fixture)},{fixture,saved});
  await page.addScriptTag({content:adapted});await page.waitForFunction(()=>!!document.getElementById('mso-helper-toolbar'));
 }
 const status=()=>page.locator('#mso-helper-toolbar [role=status]').innerText();
 async function run(){
  await page.getByRole('button',{name:'开始自动扫雷',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#mso-helper-toolbar button').textContent==='开始自动扫雷',{},{timeout:15000});
  return {status:await status(),audit:await page.evaluate(()=>audit)};
 }
 const simple={width:4,height:1,mines:[1],revealed:[0,2]};
 await load(simple);let r=await run();assert.match(r.status,/通关/);assert.deepEqual(r.audit.map(a=>[a.cell,a.button]),[[3,0]]);
 console.log('PASS: actual English engine safe-first and win detection');
 await load({...simple,flags:[3],marks:true},{autoFlag:false});r=await run();assert.match(r.status,/通关/);assert.deepEqual(r.audit.map(a=>[a.cell,a.button]),[[3,2],[3,0]]);
 console.log('PASS: mistaken flag -> question -> safe open');
 await load({width:8,height:1,mines:[1,7],revealed:[0],questions:[1],marks:true},{probabilityGuess:false});r=await run();assert.deepEqual(r.audit.map(a=>[a.cell,a.button]),[[1,2],[1,2]]);assert.match(r.status,/概率猜测已关闭/);
 console.log('PASS: question -> blank -> flag');
 for(const zoom of [1,1.5,2]){
  await load(simple);await page.evaluate(z=>game.resize(z),zoom);r=await run();assert.match(r.status,/通关/);
 }
 console.log('PASS: 100%, 150%, 200% display zoom');
 await load(simple,{fastMode:false});r=await run();assert.match(r.status,/通关/);
 await load(simple);await page.locator('#mso-helper-toolbar input[type=number]').fill('0.05');r=await run();assert.match(r.status,/通关/);
 console.log('PASS: standard mode and positive target time');
 await load(simple);await page.evaluate(()=>loadFixture({width:4,height:1,mines:[2],revealed:[1,3]}));await page.waitForTimeout(30);r=await run();assert.deepEqual(r.audit.map(a=>a.cell),[0]);
 await page.evaluate(()=>loadFixture({width:3,height:2,mines:[1],revealed:[0,2,3,4]}));await page.waitForTimeout(30);r=await run();assert.match(r.status,/通关/);
 console.log('PASS: same-size restart/import and resized board');
 await load(simple);await page.evaluate(()=>document.getElementById('1_4').className='square unexpected');await page.waitForTimeout(30);r=await run();assert.equal(r.audit.length,0);assert.match(r.status,/未识别/);
 console.log('PASS: unknown classes stop without clicking');
 await load({width:3,height:2,mines:[0,4],revealed:[1]},{autoFlag:false,probabilityGuess:false});r=await run();assert.equal(r.audit.length,0);assert.match(r.status,/概率猜测已关闭/);
 console.log('PASS: ambiguous board with guesses disabled stops');
 // Class decoding must accept exactly the public visible states, never a
 // pressed/unknown sprite. The zero is otherwise an unsafe transient clue.
 const reader=extract(adapted,'  function readTile(', '  function readBoard(');
 const tile={className:''};const ctx={hidden:-1,flag:-2,refreshLayout:()=>({width:1,tiles:[tile]})};
 require('node:vm').runInNewContext(reader+';this.read=readTile',ctx);
 for(let n=0;n<=8;n++){tile.className='square open'+n;assert.equal(ctx.read(0,1),n)}
 for(const [name,val] of [['blank',-1],['question',-1],['bombflagged',-2]]){tile.className='square '+name;assert.equal(ctx.read(0,1),val)}
 for(const name of ['questionpressed','bombrevealed','bombdeath','bombmisflagged','open9']){tile.className='square '+name;assert.throws(()=>ctx.read(0,1))}
 console.log('PASS: exact decoding of 0–8, blank, question, flag and rejection of unsupported states');
 await load({width:99,height:99,mines:Array.from({length:1960},(_,i)=>i)},{probabilityGuess:false});
 r=await run();assert.equal(r.audit.length,1); // Center is safe; no stale total from the clamped 999 counter.
 assert.ok(!r.status.includes('不一致')&&!r.status.includes('计数器'));
 console.log('PASS: 99×99 custom board with 1960 mines and saturated three-digit counter');
 const trials=[];
 function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
 for(const [width,height,count] of [[9,9,10],[16,16,40],[30,16,99]])for(let seed=1;seed<=12;seed++){
  const rand=random(seed), indices=Array.from({length:width*height},(_,i)=>i),mines=[];
  while(mines.length<count)mines.push(indices.splice(Math.floor(rand()*indices.length),1)[0]);
  const revealed=indices.filter(()=>rand()<0.35);
  await load({width,height,mines,revealed},{probabilityGuess:false,autoFlag:seed%2===0});
  r=await run();assert.ok(r.audit.every(a=>a.button!==0||!a.mine),'proven safe clicked mine');assert.ok(r.audit.every(a=>a.button!==2||a.mine),'flagged a safe cell');
  trials.push({width,height,seed,clicks:r.audit.length,status:r.status,elapsed:r.audit.length?r.audit.at(-1).time-r.audit[0].time:0});
 }
 console.log('PASS: 36 seeded games across beginner/intermediate/expert, no incorrect safe clicks or mine flags');
 for(let seed=20;seed<32;seed++){
  const rand=random(seed),indices=Array.from({length:81},(_,i)=>i),mines=[];while(mines.length<10)mines.push(indices.splice(Math.floor(rand()*indices.length),1)[0]);
  await load({width:9,height:9,mines,revealed:[indices[0]]});r=await run();
  assert.ok(r.audit.every(a=>!(a.button===0&&a.proven===0&&a.mine)));
  if(r.audit.some(a=>a.button===0&&a.mine))assert.match(r.status,/本局已结束.*概率/);
 }
 console.log('PASS: 12 probability-enabled games; any losses occur on guesses, not proven safe moves');
 assert.deepEqual(errors,[]);
 fs.mkdirSync(path.join(root,'.test-results'),{recursive:true});fs.writeFileSync(path.join(root,'.test-results/browser-results.json'),JSON.stringify({engineSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'.test-assets/engine.js'))).digest('hex'),trials,errors},null,2));
 await browser.close();server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)});
