'use strict';
const path = require('node:path').win32;

function planInstall(current, detected) {
  const known = new Map(detected.filter(entry => entry.legacy).map(entry => [path.resolve(entry.path).toLowerCase(), entry]));
  if (current.legacy) known.set(path.resolve(current.path).toLowerCase(), current);
  const legacy = [...known.values()];
  const machineLegacy = legacy.find(entry => entry.machine);
  const installedFireband = detected.find(entry => !entry.legacy && entry.status === 'installed' &&
    (!machineLegacy || entry.machine) &&
    path.basename(entry.path).toLowerCase() === 'fireband');
  let directory = current.path;
  if (machineLegacy || (legacy.length && (current.legacy || current.status !== 'missing'))) {
    const previous = machineLegacy || current;
    directory = installedFireband?.path || path.join(path.dirname(previous.path), 'Fireband');
  } else if (current.status === 'missing' && path.basename(directory).toLowerCase() !== 'fireband') {
    directory = path.join(directory, 'Fireband');
  }
  return { directory, legacy, machine: Boolean(current.machine || installedFireband?.machine || machineLegacy) };
}

module.exports = { planInstall };
