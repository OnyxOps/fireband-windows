'use strict';
const path = require('node:path').win32;

function msixProfile(executable, localAppData) {
  // Get the package family from the installed package directory:
  // <name>_<version>_<arch>_<resource ID>_<publisher ID>.
  const directory = path.basename(path.dirname(executable));
  const packageFullName = /^([a-z0-9.-]+)_\d+\.\d+\.\d+\.\d+_x64_[a-z0-9.-]*_([a-z0-9]{13})$/i.exec(directory);
  if (!packageFullName || !localAppData || !path.isAbsolute(localAppData)) {
    throw new Error('The installed Fireband package profile could not be located.');
  }
  return path.join(localAppData, 'Packages', packageFullName[1] + '_' + packageFullName[2], 'LocalState', 'Fireband');
}

module.exports = { msixProfile };
