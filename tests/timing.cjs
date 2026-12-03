const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../src/minesweeperonline-helper.fast.3.1.0.3.user.js'),'utf8');
const server=http.createServer((req,res)=>{const file={'/jquery.js':'jquery.js','/engine.js':'engine.js','/style.css':'style.css'}[req.url]||'fixture.html';res.setHeader('content-type',(file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8');res.end(fs.readFileSync(file==='fixture.html'?path.join(__dirname,'fixtures/game.html'):path.join(__dirname,'../.test-assets',file)))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH} : {})});
 try{
 const page=await browser.newPage(),cdp=await page.context().newCDPSession(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const fixture={width:4,height:1,mines:[1]};
 async function load(extra={}){
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(f=>loadFixture(f),{...fixture,...extra});
  const {frameTree}=await cdp.send('Page.getFrameTree');
  const {executionContextId}=await cdp.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'timer-sandbox'});
  const r=await cdp.send('Runtime.evaluate',{contextId:executionContextId,expression:`(function(window){const GM_getValue=(k,d)=>d,GM_setValue=()=>{};${source}})(new Proxy(globalThis,{get(t,k){const v=Reflect.get(t,k);return typeof v==='function'?v.bind(t):v}}));`});assert.equal(r.exceptionDetails,undefined);
 }
 const text=()=>page.locator('#mso-precision-time').innerText();
 const elapsed=async()=>Number((await text()).match(/用时：([\d.]+) 秒/)[1])*1000;
 async function click(i,button=0){await page.evaluate(({i,button})=>{const el=document.getElementById('1_'+(i+1));for(const type of ['mousedown','mouseup'])el.dispatchEvent(new MouseEvent(type,{bubbles:true,button,buttons:type==='mousedown'?(button===2?2:1):0}))},{i,button});}
 await load();assert.match(await text(),/等待首次开格/);
 await click(1,2);assert.match(await text(),/等待首次开格/);await click(1,2);
 console.log('PASS: flagging before the first open does not start the timer');
 await click(0);await page.waitForTimeout(160);await click(2);await page.waitForTimeout(100);await click(3);
 assert.match(await text(),/已通关/);const ms=await elapsed(),audit=await page.evaluate(()=>audit.filter(a=>a.button===0));
 const measured=audit.at(-1).time-audit[0].time;assert.ok(Math.abs(ms-measured)<10,JSON.stringify({ms,measured}));
 const frozen=await text();await page.waitForTimeout(200);assert.equal(await text(),frozen);
 console.log('PASS: manual first-open to win timing agrees with independently captured action timestamps; result freezes');
 await page.evaluate(f=>loadFixture(f),fixture);await page.waitForTimeout(20);assert.match(await text(),/等待首次开格/);
 await click(0);await page.waitForTimeout(70);await click(1);assert.match(await text(),/已踩雷/);assert.ok(await elapsed()>=60);
 console.log('PASS: same-size restart resets timing; loss freezes a new result');
 await load({revealed:[0]});assert.match(await text(),/起点未记录/);
 console.log('PASS: installing mid-game does not invent a precise start time');
 await load();await click(0);await page.waitForTimeout(180);
 await page.getByRole('button',{name:'开始自动扫雷',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#mso-precision-time').textContent.includes('已通关'));
 assert.ok(await elapsed()>=170);
 console.log('PASS: manual start followed by automatic solving retains the original start time');
 await load();await page.getByRole('button',{name:'开始自动扫雷',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#mso-precision-time').textContent.includes('已通关'));assert.ok(await elapsed()>=0);
 console.log('PASS: fully automatic solving records and freezes elapsed time in a WindowProxy sandbox');
 await load();let dialogs=0;page.on('dialog',async d=>{dialogs++;await new Promise(r=>setTimeout(r,400));await d.dismiss()});
 await page.evaluate(()=>document.addEventListener('mouseup',()=>{if(document.getElementById('face').className==='facewin')prompt('test score')}));
 await click(0);await page.waitForTimeout(120);await click(2);await click(3);assert.equal(dialogs,1);
 const dialogMs=await elapsed(),dialogAudit=await page.evaluate(()=>audit.filter(a=>a.button===0));const inputMs=dialogAudit.at(-1).time-dialogAudit[0].time;
 assert.ok(Math.abs(dialogMs-inputMs)<10,JSON.stringify({dialogMs,inputMs}));
 console.log('PASS: a 400 ms blocking score prompt is excluded from the frozen duration');
 assert.deepEqual(errors,[]);
 console.log('PASS: timer integration checks complete');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
