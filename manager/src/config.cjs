'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { compareVersions } = require('./updates/release.cjs');
const defaults = () => ({ theme: 'dark', desktopShortcut: true, highestVersion: '0.0.0', history: [], pending: null });
function validate(value) {
  if (!value || typeof value !== 'object' || !['dark', 'light', 'system'].includes(value.theme) ||
      typeof value.desktopShortcut !== 'boolean' || !Array.isArray(value.history) || value.history.length > 100) throw new Error('Invalid preferences.');
  compareVersions(value.highestVersion, '0.0.0');
  for (const h of value.history) {
    if (!h || !['started', 'completed', 'failed', 'interrupted'].includes(h.result) ||
        typeof h.at !== 'string' || !Number.isFinite(Date.parse(h.at))) throw new Error('Invalid history.');
    compareVersions(h.version, '0.0.0');
  }
  if (value.pending !== null) {
    if (!value.pending || typeof value.pending.path !== 'string' || !path.win32.isAbsolute(value.pending.path)) throw new Error('Invalid pending operation.');
    compareVersions(value.pending.version, '0.0.0');
    const paths = value.pending.legacyPaths;
    if (paths !== undefined && (!Array.isArray(paths) || paths.length > 32 || paths.some(folder => typeof folder !== 'string' || !path.win32.isAbsolute(folder)))) throw new Error('Invalid pending cleanup paths.');
    if (value.pending.legacyPath !== undefined && (typeof value.pending.legacyPath !== 'string' || !path.win32.isAbsolute(value.pending.legacyPath))) throw new Error('Invalid pending cleanup.');
  }
  return { theme: value.theme, desktopShortcut: value.desktopShortcut, highestVersion: value.highestVersion,
    history: value.history.slice(-100).map(h => ({ version: h.version, result: h.result, at: h.at })),
    pending: value.pending ? { path: value.pending.path, version: value.pending.version, ...(value.pending.legacyPath ? { legacyPath: value.pending.legacyPath } : {}), ...(value.pending.legacyPaths ? { legacyPaths: value.pending.legacyPaths } : {}) } : null };
}
class Settings {
  constructor(directory) { this.file = path.join(directory, 'settings.json'); this.value = defaults(); this.warning = ''; }
  async load() {
    try { this.value = validate(JSON.parse(await fs.readFile(this.file, 'utf8'))); }
    catch (e) { this.value = defaults(); if (e.code !== 'ENOENT') this.warning = 'Preferences could not be read. Defaults are in use; verify the installed version before continuing.'; }
    return this.value;
  }
  async save() {
    validate(this.value);
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const temp = this.file + '.tmp';
    await fs.writeFile(temp, JSON.stringify(this.value, null, 2), { mode: 0o600 });
    await fs.rename(temp, this.file);
  }
  record(version, result) {
    this.value.history = [...this.value.history, { version, result, at: new Date().toISOString() }].slice(-100);
  }
  async recoverPending(inspect, cleanup = async () => {}) {
    const pending = this.value.pending;
    if (!pending) return null;
    const installation = await inspect(pending.path);
    const legacyPaths = pending.legacyPaths || (pending.legacyPath ? [pending.legacyPath] : []);
    const completed = installation.status === 'installed' && installation.version === pending.version && (!legacyPaths.length || installation.legacy === false);
    if (completed && legacyPaths.length) await cleanup(legacyPaths);
    this.record(pending.version, completed ? 'completed' : 'interrupted');
    this.value.pending = null;
    await this.save();
    return completed;
  }
}
module.exports = { Settings, validate, defaults };
