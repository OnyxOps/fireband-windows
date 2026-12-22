'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('desktop and manager use Fireband feed while retaining signed package identity and trust',()=>{
 for(const file of ['../src/updates/release.cjs','../manager/src/updates/release.cjs']){
  const release=require(file);assert.equal(release.RELEASES_API,'https://api.github.com/repos/OnyxOps/fireband-windows/releases/latest');
  assert.equal(release.releaseAssetUrl('0.3.7','Palisade-Setup-0.3.7-x64.exe'),'https://github.com/OnyxOps/fireband-windows/releases/download/v0.3.7/Palisade-Setup-0.3.7-x64.exe');
  assert.equal(release.releaseAssetUrl('0.3.9','Fireband-Setup-0.3.9-x64.exe'),'https://github.com/OnyxOps/fireband-windows/releases/download/v0.3.9/Fireband-Setup-0.3.9-x64.exe');
  assert.throws(()=>release.releaseAssetUrl('0.3.9','Fireband-Setup-0.3.8-x64.exe'));
  assert.throws(()=>release.releaseAssetUrl('0.3.9','../Fireband-Setup-0.3.9-x64.exe'));
 }
 const crypto=require('node:crypto'),path=require('node:path');
 assert.ok(crypto.createPublicKey(fs.readFileSync(path.join(__dirname,'../assets/update-public-key.pem'))).equals(crypto.createPublicKey(fs.readFileSync(path.join(__dirname,'../manager/assets/update-public-key.pem')))));
 assert.equal(require('../src/security-policy.cjs').PALISADE_ORIGIN,'https://chat.fireband.app');
 assert.equal(require('../package.json').build.appId,'org.onyxops.palisade');
 assert.equal(require('../package.json').build.executableName,'Palisade');
 assert.equal(require('../manager/src/windows.cjs').defaultInstallPath({}),'C:\\Program Files (x86)\\Fireband');
});
