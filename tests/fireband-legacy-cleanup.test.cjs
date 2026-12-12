'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { inspectInstallation } = require('../manager/src/windows.cjs');
const { legacyDataPaths, removeLegacyData } = require('../manager/src/legacy-data.cjs');
const env = { APPDATA: 'C:\\Users\\Test\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\Test\\AppData\\Local' };
test('migration distinguishes legacy PE identity from Fireband using the same executable name', async () => {
  for (const [product, legacy] of [['Palisade', true], ['Fireband', false]]) {
    const found = await inspectInstallation('C:\\Apps\\Palisade', null, { stat: async () => ({ isFile: () => true }), readVersion: async () => '0.3.7', readProduct: async () => product });
    assert.equal(found.legacy, legacy); assert.equal(found.status, 'installed');
  }
  await assert.rejects(inspectInstallation('C:\\Apps\\Other', null, { stat: async () => ({ isFile: () => true }), readVersion: async () => '0.3.7', readProduct: async () => 'Other' }));
});
test('cleanup removes only fixed legacy local roots, never Fireband or server-side data', async () => {
  const removed = [];
  const result = await removeLegacyData(env, { lstat: async () => ({ isDirectory: () => true, isSymbolicLink: () => false }), rm: async (target) => removed.push(target) });
  assert.equal(result, 3); assert.deepEqual(removed, legacyDataPaths(env));
  assert.ok(removed.every(target => !/Fireband/i.test(target)));
  assert.throws(() => legacyDataPaths({ APPDATA: 'C:\\', LOCALAPPDATA: 'C:\\Users\\Test' }));
});
test('a legacy junction or unexpected ancestor prevents all cleanup before any deletion', async () => {
  const removed = [];
  await assert.rejects(removeLegacyData(env, { lstat: async (target) => ({ isDirectory: () => true, isSymbolicLink: () => target === legacyDataPaths(env)[1] }), rm: async target => removed.push(target) }), /linked/);
  assert.deepEqual(removed, []);
});
test('pending cleanup persists on failure, retries only after verified Fireband installation, and then clears', async t => {
  const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'fireband-migration-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const { Settings } = require('../manager/src/config.cjs');
  const settings = new Settings(directory); settings.value.pending = { path: 'C:\\Apps\\Fireband', version: '0.3.7', legacyPath: 'C:\\Apps\\Palisade' }; await settings.save();
  await assert.rejects(settings.recoverPending(async () => ({ status: 'installed', version: '0.3.7', legacy: false }), async () => { throw new Error('locked'); }));
  const reopened = new Settings(directory); await reopened.load(); assert.equal(reopened.value.pending.legacyPath, 'C:\\Apps\\Palisade');
  let cleaned = false;
  assert.equal(await reopened.recoverPending(async () => ({ status: 'installed', version: '0.3.7', legacy: false }), async oldPaths => { assert.deepEqual(oldPaths, ['C:\\Apps\\Palisade']); cleaned = true; }), true);
  assert.equal(cleaned, true); assert.equal(reopened.value.pending, null);
  settings.value.pending = { path: 'C:\\Apps\\Fireband', version: '0.3.7', legacyPath: 'C:\\Apps\\Palisade' }; await settings.save();
  cleaned = false;
  assert.equal(await settings.recoverPending(async () => ({ status: 'installed', version: '0.3.7', legacy: true }), async () => { cleaned = true; }), false);
  assert.equal(cleaned, false);
});

test('cleanup preserves a Fireband profile linked to a legacy directory', async () => {
  await assert.rejects(removeLegacyData(env, {
    lstat: async target => ({ isDirectory: () => true, isSymbolicLink: () => target.endsWith('\\Fireband') }),
    rm: async () => assert.fail('cleanup would delete data used by Fireband')
  }), /linked Fireband profile/);
});

test('replacement selects a Fireband folder and includes legacy installs in both Windows scopes', () => {
  const { planInstall } = require('../manager/src/install-plan.cjs');
  const user = { path: 'C:\\Users\\Test\\Apps\\Palisade', status: 'installed', legacy: true, machine: false };
  const machine = { path: 'C:\\Program Files (x86)\\Palisade', status: 'installed', legacy: true, machine: true };
  const fireband = { path: 'C:\\Apps\\Fireband', status: 'installed', legacy: false, machine: false };
  assert.deepEqual(planInstall(machine, [machine, user]), {
    directory: 'C:\\Program Files (x86)\\Fireband', legacy: [machine, user], machine: true
  });
  assert.deepEqual(planInstall(fireband, [fireband, user]), {
    directory: fireband.path, legacy: [user], machine: false
  });
  assert.equal(planInstall(fireband, [fireband, machine]).directory, 'C:\\Program Files (x86)\\Fireband');
  const custom = { path: 'D:\\Apps', status: 'missing' };
  assert.equal(planInstall(custom, [user]).directory, 'D:\\Apps\\Fireband');
});
