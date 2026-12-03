const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fixed=fs.readFileSync(path.join(__dirname,'../src/minesweeperonline-helper.fast.3.1.0.3.user.js'),'utf8');
const original=fs.readFileSync(path.join(__dirname,'../legacy/3.1.0/minesweeper-cn-helper.fast.user.js'),'utf8');
const core=s=>s.slice(s.indexOf('  function solve('),s.indexOf("  const live = document.createElement('input');"));
assert.equal(core(original),core(fixed));
const server=http.createServer((req,res)=>{
 const filename={'/jquery.js':'jquery.js','/engine.js':'engine.js','/style.css':'style.css'}[req.url]||'fixture.html';
 res.setHeader('content-type',(filename.endsWith('.js')?'application/javascript':filename.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8');
 res.end(fs.readFileSync(filename==='fixture.html'?path.join(__dirname,'fixtures/game.html'):path.join(__dirname,'../.test-assets',filename)));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH} : {})});
 try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const cdp=await page.context().newCDPSession(page);
 async function install(source,{zoom=1,fast=true,flags=false}={}){
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(({zoom,flags})=>loadFixture({width:4,height:1,mines:[1],revealed:[0,2],flags:flags?[3]:[],marks:flags,zoom}),{zoom,flags});
  const {frameTree}=await cdp.send('Page.getFrameTree');
  const {executionContextId}=await cdp.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'userscript-sandbox'});
  const expression=`(function(window){
    const GM_getValue=(key,fallback)=>key==='fastMode'?${fast}:fallback;
    const GM_setValue=()=>{};
    ${source}
  })(new Proxy(globalThis,{get(target,key){const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;}}));`;
  const result=await cdp.send('Runtime.evaluate',{expression,contextId:executionContextId});
  assert.equal(result.exceptionDetails,undefined);
 }
 async function start(){
  await page.getByRole('button',{name:'开始自动扫雷',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#mso-helper-toolbar button').textContent==='开始自动扫雷');
  return page.locator('#mso-helper-toolbar [role=status]').innerText();
 }
 for(const options of [{},{zoom:1.5},{zoom:2},{fast:false},{flags:true}]){
  await install(fixed,options);const status=await start();assert.match(status,/通关/);
  const audit=await page.evaluate(()=>window.audit);assert.ok(audit.some(a=>a.cell===3&&a.button===0));
  assert.ok(audit.every(a=>a.button!==0||!a.mine));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: fixed script opens cells and wins in an isolated WindowProxy sandbox (100/150/200% zoom, standard mode, and mistaken flag)');
 console.log('PASS: full reasoning/probability code remains byte-for-byte identical to original 3.1.0');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
