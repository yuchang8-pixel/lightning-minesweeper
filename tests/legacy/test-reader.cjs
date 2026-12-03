const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2],'utf8');
const reader=source.slice(source.indexOf('  function ensureTemplates()'),source.indexOf('  function showHints('));
const templates=Array.from({length:11},(_,i)=>{
  const pixels=new Uint32Array(625).fill(0xffcccccc);
  pixels[100]=i%3; pixels[300]=Math.floor(i/3); pixels[500]=i;
  return {complete:true,naturalWidth:25,naturalHeight:25,pixels};
});
let selected;
const ctx={size:25,hidden:-1,flag:-2,templates:undefined,templateTree:undefined,readCache:undefined,
  page:{sgf:templates.slice(0,2),bgf:templates.slice(2)},
  sampleContext:{clearRect(){},drawImage(image){selected=image;},getImageData(){return {data:new Uint8ClampedArray(selected.pixels.buffer)};}},
};
vm.runInNewContext(reader+';this.api={ensureTemplates,identifyTile}',ctx);
ctx.api.ensureTemplates();
for(let i=0;i<11;i++) {
  // Exercise non-contiguous rows, canvas offsets, and all sprite types.
  const stride=73,top=10;
  const buffer=new Uint32Array(stride*26).fill(9999);
  for(let y=0;y<25;y++) for(let x=0;x<25;x++) buffer[top+y*stride+x]=templates[i].pixels[y*25+x];
  assert.equal(ctx.api.identifyTile(buffer,top,stride),i===0 ? -1 : i===1 ? -2 : i-2);
  buffer[top+24*stride+24]=42;
  assert.throws(()=>ctx.api.identifyTile(buffer,top,stride),/未识别/);
}
console.log('PASS: decision-tree identification of all 11 sprites, strided image reads, and full-pixel rejection of a corrupted tile.');
