'use strict';
const fs = require('node:fs/promises');
const path = require('node:path').win32;

// Deliberately fixed legacy local-data roots. No registry-provided deletion path is accepted.
function legacyDataPaths(env = process.env) {
  const roots = [env.APPDATA, env.LOCALAPPDATA];
  if (roots.some(root => typeof root !== 'string' || !/^[a-z]:\\/i.test(root) || path.resolve(root) === path.parse(path.resolve(root)).root)) {
    throw new Error('Installation cleanup needs valid local application-data folders.');
  }
  const candidates = [path.join(roots[0], 'Palisade'), path.join(roots[1], 'Palisade'), path.join(roots[1], 'Palisade-Updates-v1')];
  for (const [index, candidate] of candidates.entries()) {
    const base = path.resolve(roots[index === 0 ? 0 : 1]);
    const resolved = path.resolve(candidate);
    if (path.dirname(resolved).toLowerCase() !== base.toLowerCase() || !/^Palisade(?:-Updates-v1)?$/i.test(path.basename(resolved))) {
      throw new Error('Installation cleanup path was rejected.');
    }
  }
  return [...new Set(candidates.map(candidate => path.resolve(candidate)))];
}
async function removeLegacyData(env = process.env, io = fs) {
  const candidates = legacyDataPaths(env);
  for (const base of [env.APPDATA, env.LOCALAPPDATA]) {
    const firebandProfile = path.join(base, 'Fireband');
    const info = await io.lstat(firebandProfile).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (info?.isSymbolicLink()) throw new Error('Installation cleanup refuses a linked Fireband profile.');
  }
  const targets = [];
  // Validate every target and ancestor before deleting anything. Junctions are never followed.
  for (const target of candidates) {
    let cursor = target, missing = false;
    while (true) {
      const info = await io.lstat(cursor).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
      if (info?.isSymbolicLink() || (info && !info.isDirectory())) throw new Error('Installation cleanup refuses linked or unexpected data folders.');
      if (cursor === target && !info) missing = true;
      const parent = path.dirname(cursor); if (parent === cursor) break; cursor = parent;
    }
    if (!missing) targets.push(target);
  }
  for (const target of targets) await io.rm(target, { recursive: true, force: true });
  return targets.length;
}
module.exports = { legacyDataPaths, removeLegacyData };
