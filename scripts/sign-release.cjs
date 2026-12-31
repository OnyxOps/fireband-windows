'use strict';
const { copyFileSync, readFileSync, writeFileSync, statSync } = require('node:fs');
const { createHash, sign, createPublicKey } = require('node:crypto');
const path = require('node:path');
const { signedBytes, normalisePayload, verifyEnvelope } = require('../src/updates/release.cjs');
const { resolveTrust } = require('../src/updates/key-trust.cjs');
const { loadPrivateKey } = require('./signing-key.cjs');
const { loadReleaseDraft } = require('./release-notes.cjs');
const { bindDraft, notesBytes, verifyNotes, NOTES_ASSET } = require('../src/updates/notes.cjs');

const keyFile = process.env.PALISADE_UPDATE_PRIVATE_KEY_FILE;
const installer = process.argv[2];
const outputDir = process.argv[3] || 'out';
if (!keyFile || !installer) {
  console.error('Usage: set PALISADE_UPDATE_PRIVATE_KEY_FILE and run node scripts/sign-release.cjs <installer-path> [output-directory]');
  process.exit(1);
}
const pkg = require('../package.json');
// Fail before accessing any signing material if the reviewed editorial input is absent/invalid.
const draft = loadReleaseDraft(pkg.version);
const data = readFileSync(installer);
const size = statSync(installer).size;
if (data.length !== size) throw new Error('Installer changed while reading.');
const builtFilename = path.basename(installer);
// Desktop 0.3.7 and 0.3.8 and Manager 1.0.3 and 1.0.4 accept only the old signed name, and always
// look at the newest release. So every release signs the old name and publishes the same installer
// under both. Later versions accept either name. Dropping the old name strands those copies again.
const filename = `Palisade-Setup-${pkg.version}-x64.exe`;
if (builtFilename !== `Fireband-Setup-${pkg.version}-x64.exe`) throw Error('Expected the Fireband setup build of this version.');
const payload = normalisePayload({ schema: 1, channel: 'stable', version: pkg.version,
  filename, size,
  sha512: createHash('sha512').update(data).digest('base64'),
  publishedAt: new Date().toISOString(),
});
const privateKey = loadPrivateKey(keyFile);
const trusted = createPublicKey(readFileSync(path.resolve('assets/update-public-key.pem')));
const transitions = JSON.parse(readFileSync(path.resolve('assets/update-key-transitions.json'), 'utf8'));
const active = resolveTrust(trusted, transitions, pkg.version);
if (!active.equals(createPublicKey(privateKey))) {
  throw new Error('Signing key is not authorized by the pinned key and packaged transitions.');
}
const legacyKey = process.env.PALISADE_UPDATE_LEGACY_PRIVATE_KEY_FILE
  ? loadPrivateKey(process.env.PALISADE_UPDATE_LEGACY_PRIVATE_KEY_FILE) : privateKey;
if (legacyKey.asymmetricKeyType !== 'ed25519' || !trusted.equals(createPublicKey(legacyKey))) {
  throw new Error('The original private key is required for clients that still trust the original key.');
}
const signature = sign(null, signedBytes(payload), legacyKey).toString('base64');
const dest = path.join(outputDir, 'release.json');
const modern = normalisePayload({ ...payload, schema: 2, sha256: createHash('sha256').update(data).digest('hex') });
const envelope = { payload: modern, signature: sign(null, signedBytes(modern), legacyKey).toString('base64') };
const current = normalisePayload({ ...modern, schema: 3,
  downloadUrl: require('../src/updates/release.cjs').releaseAssetUrl(pkg.version, payload.filename) });
const currentEnvelope = { payload: current, signature: sign(null, signedBytes(current), privateKey).toString('base64'), transitions };
verifyEnvelope(envelope, trusted);
verifyEnvelope({ payload, signature }, trusted);
verifyEnvelope(currentEnvelope, trusted, transitions);
const notesPayload = bindDraft(draft, current);
const notesEnvelope = { payload: notesPayload,
  signature: sign(null, notesBytes(notesPayload, current), privateKey).toString('base64') };
verifyNotes(notesEnvelope, currentEnvelope, trusted, transitions);
copyFileSync(installer, path.join(outputDir, filename));
writeFileSync(dest, JSON.stringify({ payload, signature }, null, 2) + '\n', { flag: 'w' });
writeFileSync(path.join(outputDir, 'release-v2.json'), JSON.stringify(envelope, null, 2) + '\n');
writeFileSync(path.join(outputDir, 'release-v3.json'), JSON.stringify(currentEnvelope, null, 2) + '\n');
writeFileSync(path.join(outputDir, NOTES_ASSET), JSON.stringify(notesEnvelope, null, 2) + '\n');
writeFileSync(path.join(outputDir, 'SHA256SUMS'), `${modern.sha256}  ${builtFilename}\n${modern.sha256}  ${modern.filename}\n`);
console.log(`Signed manifest: ${dest}`);

// Desktop-only local signing remains supported. Production signs both artifacts.
const managerFile = process.argv[4];
if (managerFile) {
  const { MANAGER_METADATA, signManager, verifyManagerUpdate } = require('../manager/src/updates/manager-manifest.cjs');
  const pinned = require('../assets/manager-release.json');
  const bytes = readFileSync(managerFile);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (bytes.length !== pinned.size || sha256 !== pinned.sha256 || path.basename(managerFile) !== pinned.filename) {
    throw Error('Manager binary differs from the release pin.');
  }
  const version = /^Fireband-Manager-(\d+\.\d+\.\d+)-x64\.exe$/.exec(pinned.filename)?.[1];
  const signedManager = signManager({
    version, desktopVersion: pkg.version, filename: pinned.filename, size: bytes.length, sha256
  }, privateKey);
  verifyManagerUpdate(signedManager, currentEnvelope, trusted, transitions);
  writeFileSync(path.join(outputDir, MANAGER_METADATA), JSON.stringify(signedManager, null, 2) + '\n');
}
