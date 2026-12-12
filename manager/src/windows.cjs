'use strict';
// Inspect app.asar as an on-disk file rather than Electron's virtual archive directory.
const fs = process.versions.electron ? require('original-fs').promises : require('node:fs/promises');
const path = require('node:path');
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const { compareVersions } = require('./updates/release.cjs');
const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
async function ps(script, env = {}) {
  const { stdout } = await exec(powershell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
    { windowsHide: true, timeout: 20000, maxBuffer: 1024 * 1024, env: { ...process.env, ...env } });
  return stdout.trim();
}
async function registryInstallations() {
  const result = await ps(String.raw`
    $ErrorActionPreference = 'Stop'
    $roots = @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall')
    $found = @(foreach ($root in $roots) {
      if (Test-Path -LiteralPath $root) {
        Get-ChildItem -LiteralPath $root | ForEach-Object {
          $v = Get-ItemProperty -LiteralPath $_.PSPath
          if ($v.DisplayName -match '^(Palisade|Fireband)( [0-9]+\.[0-9]+\.[0-9]+)?$') {
            $directory = $v.InstallLocation
            if ([string]::IsNullOrWhiteSpace($directory)) {
              foreach ($command in @($v.DisplayIcon, $v.UninstallString, $v.QuietUninstallString)) {
                if ($command -match '^\s*"([^"]+\.exe)"' -or $command -match '^\s*(.+?\.exe)(?:,|\s+/|$)') {
                  $directory = Split-Path -Parent ([Environment]::ExpandEnvironmentVariables($Matches[1]))
                  break
                }
              }
            }
            [PSCustomObject]@{ directory = $directory; product = $v.DisplayName; version = $v.DisplayVersion; uninstall = $v.UninstallString; machine = $root.StartsWith('HKLM:') }
          }
        }
      }
    })
    ConvertTo-Json -InputObject $found -Compress
  `);
  return JSON.parse(result || '[]');
}
const readExecutableProduct = executable => ps(
  "(Get-Item -LiteralPath $env:PALISADE_EXE -ErrorAction Stop).VersionInfo.ProductName",
  { PALISADE_EXE: executable }
);
async function detectLegacyExecutable(directory) {
  const executable = path.join(validatePath(directory), 'Palisade.exe');
  const exists = await fs.stat(executable).catch(error => {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  });
  return Boolean(exists && await readExecutableProduct(executable) !== 'Fireband');
}
async function inspectInstallation(directory, record = null, dependencies = {}) {
  const stat = dependencies.stat || fs.stat;
  const readVersion = dependencies.readVersion || (executable => ps("(Get-Item -LiteralPath $env:PALISADE_EXE).VersionInfo.ProductVersion", { PALISADE_EXE: executable }));
  const readProduct = dependencies.readProduct || readExecutableProduct;
  const executable = path.join(directory, 'Palisade.exe');
  try {
    const [exe, asar] = await Promise.all([stat(executable), stat(path.join(directory, 'resources', 'app.asar'))]);
    if (!exe.isFile() || !asar.isFile()) throw new Error('Missing application files.');
    const raw = await readVersion(executable);
    const product = (await readProduct(executable)).trim();
    if (!/^(Palisade|Fireband)$/.test(product)) throw new Error('Unexpected application product.');
    const legacy = product === 'Palisade';
    // Windows PE metadata may append a fourth zero to a three-part release version.
    const version = raw.split('+')[0].replace(/^(\d+\.\d+\.\d+)\.0$/, '$1');
    compareVersions(version, '0.0.0');
    return { path: directory, executable, version, legacy, status: 'installed', machine: Boolean(record?.machine), registered: Boolean(record) };
  } catch (e) {
    if (e.code === 'EACCES' || e.code === 'EPERM' || (e.code !== 'ENOENT' && e.code !== 'ENOTDIR' && !record)) throw new Error('The selected installation could not be inspected. Check permissions and application files.');
    return { path: directory, legacy: /^Palisade(?: |$)/i.test(record?.product || ''), version: record?.version || null, status: record ? 'incomplete' : 'missing', machine: Boolean(record?.machine), registered: Boolean(record) };
  }
}
function defaultInstallPath(env = process.env) {
  return path.win32.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Fireband');
}
function installationScope(directory, env = process.env) {
  const target = path.win32.resolve(directory).toLowerCase();
  return [env.ProgramFiles || 'C:\\Program Files', env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)']
    .some(root => target.startsWith(path.win32.resolve(root).toLowerCase() + '\\'));
}
async function detectInstallations(dependencies = {}) {
  const env = dependencies.env || process.env;
  const records = await (dependencies.registryInstallations || registryInstallations)();
  const inspect = dependencies.inspectInstallation || inspectInstallation;
  const candidates = new Map();
  for (const record of records) {
    if (typeof record.directory !== 'string') continue;
    const directory = record.directory.trim().replace(/^"(.*)"$/, '$1').replace(/[\\/]+$/, '');
    if (!path.win32.isAbsolute(directory)) continue;
    candidates.set(directory.toLowerCase(), { ...record, directory });
  }
  const defaults = [path.win32.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Palisade'), path.win32.join(env.ProgramFiles || 'C:\\Program Files', 'Palisade'), ...(env.LOCALAPPDATA ? [path.win32.join(env.LOCALAPPDATA, 'Programs', 'Palisade')] : []), defaultInstallPath(env), path.win32.join(env.ProgramFiles || 'C:\\Program Files', 'Fireband')];
  if (env.LOCALAPPDATA) defaults.push(path.win32.join(env.LOCALAPPDATA, 'Programs', 'Fireband'));
  for (const directory of defaults) {
    if (!candidates.has(directory.toLowerCase())) candidates.set(directory.toLowerCase(), { directory, fallback: true });
  }
  const found = await Promise.all([...candidates.values()].map(record => inspect(record.directory,
    record.fallback ? null : record).then(result => ({ ...result, machine: Boolean(record.machine) || installationScope(record.directory, env) }))));
  return found.filter(x => x.status !== 'missing').sort((a, b) => Number(b.status === 'installed') - Number(a.status === 'installed'));
}
function validatePath(value, env = process.env) {
  if (typeof value !== 'string' || value.length > 180 || !/^[a-z]:\\/i.test(value) ||
      /[<>:"|?*\x00-\x1f]/.test(value.slice(3)) || value.split(/[\\/]/).some(x => /[. ]$/.test(x) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(x))) throw new Error('Choose a local Windows folder with a valid name (up to 180 characters).');
  const normalized = path.win32.resolve(value);
  if (normalized === path.win32.parse(normalized).root) throw new Error('Choose an application folder, not a drive root.');
  for (const protectedPath of [env.SystemRoot, env.APPDATA, env.USERPROFILE].filter(Boolean)) {
    const a = normalized.toLowerCase(), b = path.win32.resolve(protectedPath).toLowerCase();
    if (a === b || ((protectedPath !== env.USERPROFILE) && a.startsWith(b + '\\'))) throw new Error('Choose an application folder outside protected Windows and profile-data folders.');
  }
  if ([env.ProgramFiles || 'C:\\Program Files', env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'].some(root => normalized.toLowerCase() === path.win32.resolve(root).toLowerCase())) throw new Error('Choose an application subfolder inside Program Files.');
  return normalized;
}
async function prepareDestination(directory, required, statfs = fs.statfs, elevated = false) {
  validatePath(directory);
  let ancestor = directory;
  while (true) {
    try {
      const s = await fs.lstat(ancestor);
      if (s.isSymbolicLink() || !s.isDirectory()) throw new Error('Installation folders must be ordinary directories, not links.');
      break;
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      const parent = path.dirname(ancestor);
      if (parent === ancestor) throw new Error('Installation drive is unavailable.');
      ancestor = parent;
    }
  }
  let cursor = ancestor;
  while (path.dirname(cursor) !== cursor) {
    if ((await fs.lstat(cursor)).isSymbolicLink()) throw new Error('Installation path contains a link.');
    cursor = path.dirname(cursor);
  }
  const space = await statfs(ancestor);
  if (space.bavail * space.bsize < required) throw new Error('Not enough free disk space. Free space on the selected drive and try again.');
  if (elevated) return; // The native engine creates and writes the protected destination after UAC approval.
  await fs.mkdir(directory, { recursive: true });
  const probe = path.join(directory, '.palisade-write-' + require('node:crypto').randomUUID());
  const handle = await fs.open(probe, 'wx'); await handle.close(); await fs.unlink(probe);
}
async function ensureClientClosed(directory) {
  const running = await ps("@(Get-Process -Name Palisade -ErrorAction SilentlyContinue | Where-Object { $_.Path -ieq $env:PALISADE_EXE }).Count", { PALISADE_EXE: path.join(directory, 'Palisade.exe') });
  if (running !== '0') throw new Error('Installation requires Fireband to be closed. Save your work, exit Fireband from its tray menu, then retry.');
}
async function runInstaller(file, directory, desktopShortcut, machine = installationScope(directory), dependencies = {}) {
  // NSIS is the private installation engine; the manager owns the setup UI.
  // Silent mode keeps Windows UAC prompts. /D must remain the final argument.
  const args = ['/S', machine ? '/allusers' : '/currentuser', ...(desktopShortcut ? [] : ['--no-desktop-shortcut']), '/D=' + directory];
  return new Promise((resolve, reject) => {
    const child = (dependencies.spawn || spawn)(file, args, { shell: false, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true });
    child.once('error', () => reject(new Error('Windows could not start the verified installer. Check security prompts and folder permissions.')));
    child.once('exit', code => code === 0 ? resolve() : reject(new Error('The installer did not complete. It may have been cancelled. Retry or use Troubleshooting.')));
  });
}
async function launch(file) {
  await new Promise((resolve, reject) => {
    const child = spawn(file, [], { detached: true, stdio: 'ignore', shell: false });
    child.once('error', reject); child.once('spawn', () => { child.unref(); resolve(); });
  });
}
module.exports = { detectLegacyExecutable, ensureClientClosed, defaultInstallPath, installationScope, registryInstallations, ps, detectInstallations, inspectInstallation, validatePath, prepareDestination, runInstaller, launch };

