'use strict';
// The native endpoint is available only in isolated qualification builds.
const { qualification } = require('./qualification.cjs');
module.exports = Object.freeze({ captureEnabled: false, nativeEndpointEnabled: qualification !== null, nativeCapture: true,
  qualification });
