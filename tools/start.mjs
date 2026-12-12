// Developer launcher: only installs this project's locked packages on first use.
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
if(+process.versions.node.split('.')[0]<22)throw new Error('Use Node.js 22.12+ or 24 LTS.');
if(!existsSync('node_modules/esbuild/package.json')||!existsSync('node_modules/three/package.json')){
 console.log('First run: installing the dependencies pinned in package-lock.json…');
 const r=process.platform==='win32'
  ?spawnSync('cmd.exe',['/d','/c','npm ci --no-audit --no-fund'],{stdio:'inherit'})
  :spawnSync('npm',['ci','--no-audit','--no-fund'],{stdio:'inherit'});
 if(r.status!==0)throw new Error(r.error?.message||'npm ci did not complete successfully. Check your Node.js installation and network.');
}
await import('./build.mjs');
await import('./serve.mjs');
