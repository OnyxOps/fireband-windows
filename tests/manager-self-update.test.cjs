'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync } = require('node:crypto');
const { signManager, verifyManagerUpdate } = require('../manager/src/updates/manager-manifest.cjs');

test('manager release signature binds the executable, digest and desktop release', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const payload = {
    desktopVersion: '0.3.7', version: '1.0.4', filename: 'Fireband-Manager-1.0.4-x64.exe',
    size: 100, sha256: 'a'.repeat(64)
  };
  const signed = signManager(payload, privateKey);
  const release = { payload: { version: '0.3.7' }, transitions: [] };
  assert.deepEqual(verifyManagerUpdate(signed, release, publicKey, []), payload);
  assert.throws(() => verifyManagerUpdate({ ...signed, payload: { ...payload, sha256: 'b'.repeat(64) } }, release, publicKey, []));
  assert.throws(() => verifyManagerUpdate(signed, { ...release, payload: { version: '0.3.8' } }, publicKey, []));
  assert.throws(() => signManager({ ...payload, filename: '../Fireband-Manager-1.0.4-x64.exe' }, privateKey));
});
