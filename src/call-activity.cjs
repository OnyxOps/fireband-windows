'use strict';
const { isPalisadeUrl } = require('./security-policy.cjs');

// Tells the updater whether the person is in a call, so that an update never restarts Fireband
// in the middle of one. Two independent signals: the isolated preload reports whether the page
// shows a call, and the session policy reports each granted microphone request. Neither says
// anything about the call itself, and neither can do more than hold back an update.
const CHANNEL = 'palisade:call-state';

function createCallActivity({ ipc = require('electron').ipcMain } = {}) {
  let live = false, used = false;
  function watch(contents) {
    const update = (event, value) => {
      if (contents.isDestroyed() || event.sender !== contents || event.senderFrame !== contents.mainFrame ||
          !isPalisadeUrl(event.senderFrame?.url) || typeof value !== 'boolean') return;
      live = value;
      if (value) used = true;
    };
    // The page and its call are gone. A new page reports its own state.
    const ended = () => { live = false; };
    const navigated = (_event, _url, inPlace, mainFrame) => { if (mainFrame && !inPlace) ended(); };
    ipc.on(CHANNEL, update);
    contents.on('did-start-navigation', navigated);
    contents.on('render-process-gone', ended);
    contents.once('destroyed', () => { ended(); ipc.removeListener(CHANNEL, update); });
  }
  return {
    watch,
    microphoneGranted: () => { used = true; },
    /** A call is on screen now: ringing, connecting or connected. */
    active: () => live,
    /** A call or the microphone has been used since Fireband started. */
    usedSinceLaunch: () => used,
  };
}

module.exports = { createCallActivity, CHANNEL };
