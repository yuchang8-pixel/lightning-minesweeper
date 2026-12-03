const path=require('node:path'),{spawnSync}=require('node:child_process');const root=path.resolve(__dirname,'..');
for(const file of ['adapter.cjs','sandbox.cjs','timing.cjs']){const r=spawnSync(process.execPath,['tests/'+file],{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1)}
