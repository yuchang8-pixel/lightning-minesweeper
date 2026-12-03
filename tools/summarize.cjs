const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const rows=fs.readFileSync(path.join(root,'data/expert-30.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(s=>{const [outcome,group_index,elapsed_ms]=s.split(',');return {outcome,group_index:Number(group_index),elapsed_ms:Number(elapsed_ms)}});
function stats(a){const b=[...a].sort((x,y)=>x-y),sum=a.reduce((x,y)=>x+y,0),n=a.length;return {count:n,mean_ms:sum/n,median_ms:n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2,min_ms:b[0],max_ms:b[n-1],sum_ms:sum}}
const wins=rows.filter(r=>r.outcome==='win').map(r=>r.elapsed_ms),losses=rows.filter(r=>r.outcome==='loss').map(r=>r.elapsed_ms);
console.log(JSON.stringify({attempts:rows.length,wins:wins.length,losses:losses.length,win_rate:wins.length/rows.length,success:stats(wins),failure:stats(losses),all:stats(rows.map(r=>r.elapsed_ms))},null,2));
