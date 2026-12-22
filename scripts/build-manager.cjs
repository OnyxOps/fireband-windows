'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
(async () => {
 const root=path.resolve(__dirname,'..'), project=path.join(root,'manager');
 execFileSync(process.execPath,[require.resolve('electron-builder/cli.js'),'--projectDir',project,'--win','portable','--x64','--publish','never'],{cwd:root,stdio:'inherit',env:{...process.env,ELECTRON_BUILDER_COMPRESSION_LEVEL:'5'}});
 const pkg=require('../manager/package.json'), filename=`Fireband-Manager-${pkg.version}-x64.exe`;
 const source=path.join(project,'dist',filename);
 if (process.env.WIN_CSC_LINK || process.env.CSC_LINK) {
   execFileSync('powershell.exe', ['-NoProfile', '-File', path.join(root, 'scripts/verify-windows-publisher.ps1'), source],
     { cwd: root, stdio: 'inherit', windowsHide: true });
 }
 const bytes=await fs.readFile(source);
 const pinned={repository:'OnyxOps/fireband-windows',tag:`manager-v${pkg.version}`,filename,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 await fs.mkdir(path.join(root,'.manager'),{recursive:true});
 await fs.copyFile(source,path.join(root,'.manager',filename));
 await fs.writeFile(path.join(root,'assets/manager-release.json'),JSON.stringify(pinned,null,2)+'\n');
 console.log('Manager built and pinned. Publish the matching manager tag before running remote release workflows.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
