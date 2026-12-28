'use strict';
const { sign, verify } = require('node:crypto');
const { resolveTrust, requireTrustedPrefix } = require('./key-trust.cjs');
const { compareVersions } = require('./release.cjs');

const MANAGER_METADATA = 'manager-update-v1.json';
function managerBytes(payload) {
  if (!payload || Object.keys(payload).sort().join(',') !== 'desktopVersion,filename,sha256,size,version') {
    throw Error('Invalid manager update metadata.');
  }
  const { desktopVersion, version, filename, size, sha256 } = payload;
  compareVersions(version, '0.0.0');
  compareVersions(desktopVersion, '0.0.0');
  if (filename !== 'Fireband-Manager-' + version + '-x64.exe' ||
      !Number.isSafeInteger(size) || size < 1 || size > 512 * 1024 * 1024 ||
      typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256)) {
    throw Error('Invalid manager update package.');
  }
  return Buffer.from('FIREBAND-MANAGER-UPDATE-V1\n' +
    JSON.stringify({ desktopVersion, version, filename, size, sha256 }));
}
function signManager(payload, privateKey) {
  return { payload, signature: sign(null, managerBytes(payload), privateKey).toString('base64') };
}
function verifyManagerUpdate(envelope, release, root, installedTransitions) {
  const { payload, signature } = envelope || {};
  const bytes = managerBytes(payload);
  if (payload.desktopVersion !== release?.payload?.version ||
      typeof signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(signature)) {
    throw Error('Invalid manager update signature or release.');
  }
  const transitions = release.transitions || [];
  requireTrustedPrefix(transitions, installedTransitions);
  if (!verify(null, bytes, resolveTrust(root, transitions, payload.desktopVersion), Buffer.from(signature, 'base64'))) {
    throw Error('Manager update signature verification failed.');
  }
  return payload;
}
module.exports = { MANAGER_METADATA, signManager, verifyManagerUpdate };
