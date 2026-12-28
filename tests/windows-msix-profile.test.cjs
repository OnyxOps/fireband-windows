'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { msixProfile } = require('../src/windows-msix-profile.cjs');

test('MSIX updates use the same package profile across versions and install volumes', () => {
  const local = 'C:\\Users\\example\\AppData\\Local';
  const expected = local + '\\Packages\\OnyxOps.Fireband.LocalTest_abcdefghijklm\\LocalState\\Fireband';
  for (const executable of [
    'C:\\Program Files\\WindowsApps\\OnyxOps.Fireband.LocalTest_0.3.11.0_x64__abcdefghijklm\\Palisade.exe',
    'D:\\WindowsApps\\OnyxOps.Fireband.LocalTest_0.3.12.0_x64__abcdefghijklm\\Palisade.exe',
  ]) assert.equal(msixProfile(executable, local), expected);
  assert.throws(() => msixProfile('C:\\Program Files (x86)\\Fireband\\Palisade.exe', local));
});
