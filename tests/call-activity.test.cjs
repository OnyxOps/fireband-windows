'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { createCallActivity, CHANNEL } = require('../src/call-activity.cjs');
const { installSessionPolicy } = require('../src/session-policy.cjs');

function page(url = 'https://chat.fireband.app/') {
  const contents = Object.assign(new EventEmitter(), { mainFrame: { url }, isDestroyed: () => false, getURL: () => contents.mainFrame.url });
  return contents;
}

test('call state is taken only from the trusted main frame and ends with its page', () => {
  const ipc = new EventEmitter(), contents = page();
  const activity = createCallActivity({ ipc }); activity.watch(contents);
  const emit = (value, sender = contents, senderFrame = sender.mainFrame) => ipc.emit(CHANNEL, { sender, senderFrame }, value);
  emit(true, page()); emit(true, contents, { url: 'https://chat.fireband.app/' });
  for (const value of ['true', 1, null, {}]) emit(value);
  contents.mainFrame.url = 'https://example.com/'; emit(true); contents.mainFrame.url = 'https://chat.fireband.app/';
  assert.equal(activity.active(), false); assert.equal(activity.usedSinceLaunch(), false);
  emit(true); assert.equal(activity.active(), true); assert.equal(activity.usedSinceLaunch(), true);
  emit(false); assert.equal(activity.active(), false); assert.equal(activity.usedSinceLaunch(), true);
  emit(true); contents.emit('did-start-navigation', {}, '', true, true); assert.equal(activity.active(), true);
  contents.emit('did-start-navigation', {}, '', false, true); assert.equal(activity.active(), false);
  emit(true); contents.emit('render-process-gone'); assert.equal(activity.active(), false);
  contents.emit('destroyed'); assert.equal(ipc.listenerCount(CHANNEL), 0);
});

test('only a granted microphone request counts as using the microphone', () => {
  const activity = createCallActivity({ ipc: new EventEmitter() }), contents = page(); let request;
  installSessionPolicy({ webRequest: { onBeforeRequest() {} }, setPermissionRequestHandler(fn) { request = fn; }, setPermissionCheckHandler() {},
    setDisplayMediaRequestHandler() {}, setDevicePermissionHandler() {} }, () => contents, { onMicrophone: activity.microphoneGranted });
  const ask = (permission, mediaTypes) => { let answer; request(contents, permission, value => { answer = value; },
    { isMainFrame: true, requestingUrl: contents.getURL(), mediaTypes }); return answer; };
  assert.equal(ask('notifications'), true); assert.equal(ask('media', ['video']), false);
  assert.equal(activity.usedSinceLaunch(), false);
  assert.equal(ask('media', ['audio']), true); assert.equal(activity.usedSinceLaunch(), true);
  assert.equal(activity.active(), false);
});

test('main lets no update install by itself during a call, a share or an Assist session', () => {
  const main = fs.readFileSync(path.join(__dirname, '../src/main.cjs'), 'utf8');
  const source = main.match(/function mayInstallUpdate\(\) \{[\s\S]*?\n\}/)[0];
  const state = { call: false, legacy: false, native: false };
  const context = { callActivity: { active: () => state.call }, assistCapture: { busy: () => state.legacy },
    nativeAssistRuntime: { sessionActive: () => state.native } };
  vm.runInNewContext(source, context);
  assert.equal(context.mayInstallUpdate(), true);
  for (const key of Object.keys(state)) { state[key] = true; assert.equal(context.mayInstallUpdate(), false, key); state[key] = false; }
  context.nativeAssistRuntime = null; assert.equal(context.mayInstallUpdate(), true);
  assert.match(main, /canInstallOnQuit: mayInstallUpdate,/);
  assert.match(main, /canRestartAtLaunch: \(\) => mayInstallUpdate\(\) && !callActivity\.usedSinceLaunch\(\),/);
});

test('Settings states what updates and remote control really do', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/window-chrome.html'), 'utf8');
  assert.doesNotMatch(html, /Remote control is not enabled|Downloading does not restart/);
  assert.match(html, /control this PC only after you allow it here for that person/);
});
