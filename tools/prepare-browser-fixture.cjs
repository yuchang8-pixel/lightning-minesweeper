const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const lock=require('./fixtures-lock.json'),out=path.resolve(__dirname,'../.test-assets');
async function main(){fs.mkdirSync(out,{recursive:true});for(const [name,item] of Object.entries(lock)){const r=await fetch(item.url);if(!r.ok)throw new Error(`${name}: HTTP ${r.status}`);const b=Buffer.from(await r.arrayBuffer()),sha=crypto.createHash('sha256').update(b).digest('hex');if(sha!==item.sha256)throw new Error(`${name}: upstream content differs from the reviewed fixture`);fs.writeFileSync(path.join(out,name),b);console.log(`Verified ${name}`)}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
