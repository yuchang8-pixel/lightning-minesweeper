const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),meta=require('../data/provenance.json');
const files=[['legacy/3.1.0/minesweeper-cn-helper.fast.user.js',meta.original_3_1_0_sha256],['src/minesweeperonline-helper.fast.3.1.0.3.user.js',meta.current_3_1_0_3_sha256]];
for(const [file,sha] of files){const b=fs.readFileSync(path.join(root,file));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),sha);assert.equal(spawnSync(process.execPath,['--check',file],{cwd:root}).status,0)}
const original=fs.readFileSync(path.join(root,files[0][0]),'utf8'),current=fs.readFileSync(path.join(root,files[1][0]),'utf8');
const core=s=>s.slice(s.indexOf('  function solve('),s.indexOf("  const live = document.createElement('input');"));assert.equal(core(original),core(current));assert.ok(core(current).includes('function estimateRisks('));assert.ok(current.includes('// @version      3.1.0.3'));assert.ok(!current.includes('view: window'));
console.log('PASS: source digests, syntax and exact reasoning/probability block equality');
