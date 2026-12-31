'use strict';
const { isPalisadeUrl, mayGrantPermission } = require('./security-policy.cjs');

function installSessionPolicy(profile, getContents, { onMicrophone = () => {} } = {}) {
  function trustedRequester(requester, details) {
    const contents = getContents();
    if (!contents || requester !== contents || contents.isDestroyed() ||
        !isPalisadeUrl(contents.getURL()) || details?.isMainFrame !== true) return false;
    return ['requestingUrl', 'securityOrigin', 'embeddingOrigin'].every(field =>
      details[field] === undefined || isPalisadeUrl(details[field]));
  }

  profile.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    callback({ cancel: details.resourceType === 'mainFrame' && !isPalisadeUrl(details.url) });
  });
  profile.setPermissionRequestHandler((contents, permission, callback, details) => {
    const granted = trustedRequester(contents, details) && typeof details.requestingUrl === 'string' &&
      mayGrantPermission(permission, contents.getURL(), details.mediaTypes);
    if (granted && permission === 'media') onMicrophone();
    callback(granted);
  });
  profile.setPermissionCheckHandler((contents, permission, requestingOrigin, details) => {
    if (!trustedRequester(contents, details) || !isPalisadeUrl(requestingOrigin)) return false;
    return mayGrantPermission(permission, requestingOrigin, [details.mediaType]);
  });
  // Availability cannot authorize capture: generic display permission also admits
  // legacy requests that bypass the picker. Keep all paths closed until native
  // request provenance and source selection can be enforced together.
  profile.setDisplayMediaRequestHandler((_request, callback) => callback(null), { useSystemPicker: false });
  profile.setDevicePermissionHandler(() => false);
}

module.exports = { installSessionPolicy };
