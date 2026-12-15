'use strict';
const fs = require('node:fs/promises');
const { createWriteStream } = require('node:fs');
const { createHash } = require('node:crypto');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { RELEASE_BASE, compareVersions, readLimited, fetchAsset } = require('./release.cjs');
const { MANAGER_METADATA, verifyManagerUpdate } = require('./manager-manifest.cjs');
const transitions = require('../../assets/update-key-transitions.json');

// The portable launcher is still running until the Electron process exits.
const replaceCommand = String.raw`
$ErrorActionPreference = 'Stop'
$stage = $env:FIREBAND_UPDATE_STAGE
$target = $env:FIREBAND_UPDATE_TARGET
try {
  $deadline = [DateTime]::UtcNow.AddSeconds(60)
  do {
    $current = Get-Item -LiteralPath $target
    if ($current.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Update target changed.' }
    $download = Get-Item -LiteralPath $stage
    if ($download.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Update staging file changed.' }
    $stream = [IO.File]::OpenRead($stage)
    $sha256 = [Security.Cryptography.SHA256]::Create()
    try { $hash = [BitConverter]::ToString($sha256.ComputeHash($stream)).Replace('-', '') }
    finally { $stream.Dispose(); $sha256.Dispose() }
    if ($hash -ine $env:FIREBAND_UPDATE_SHA256) { throw 'Update digest failed.' }
    try { [IO.File]::Replace($stage, $target, [NullString]::Value); break }
    catch [IO.IOException] {
      if ([DateTime]::UtcNow -ge $deadline) { throw }
      Start-Sleep -Milliseconds 400
    }
  } while ($true)
  if ($env:FIREBAND_INSTALLATION) {
    $quoted = '"' + $env:FIREBAND_INSTALLATION.TrimEnd('\') + '"'
    Start-Process -FilePath $target -ArgumentList ('--installation ' + $quoted)
  } else {
    Start-Process -FilePath $target
  }
} finally {
  if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Force }
  [IO.Directory]::Delete([IO.Path]::GetDirectoryName($stage))
}
`;

async function updatePortableManager({ target, version, root, release, signal, installation, onProgress }) {
  if (!target || !path.isAbsolute(target) || !/^Fireband-Manager(?:-\d+\.\d+\.\d+-x64)?\.exe$/i.test(path.basename(target))) return false;
  if (!release || release.payload.schema !== 3) return false;
  signal = AbortSignal.any([signal, AbortSignal.timeout(300000)]);
  const base = RELEASE_BASE + 'v' + release.payload.version + '/';
  const response = await fetchAsset(base + MANAGER_METADATA, { signal }).catch(error => {
    if (error.status === 404) return null;
    throw error;
  });
  if (!response) return false;
  const manifest = verifyManagerUpdate(await readLimited(response, 4096), release, root, transitions);
  if (compareVersions(manifest.version, version) <= 0) return false;

  if (path.normalize(await fs.realpath(target)).toLowerCase() !== path.normalize(target).toLowerCase()) return false;
  const info = await fs.lstat(target);
  if (!info.isFile() || info.isSymbolicLink()) return false;
  await fs.access(path.dirname(target), require('node:fs').constants.W_OK);
  const staging = await fs.mkdtemp(path.join(path.dirname(target), '.fireband-update-'));
  const file = path.join(staging, manifest.filename);
  let launched = false;
  try {
    onProgress();
    const asset = await fetchAsset(base + manifest.filename, { signal });
    const hash = createHash('sha256');
    let size = 0;
    const meter = new Transform({
      transform(chunk, _encoding, done) {
        size += chunk.length;
        if (size > manifest.size) return done(Error('Manager update exceeds its signed size.'));
        hash.update(chunk);
        done(null, chunk);
      }
    });
    await pipeline(Readable.fromWeb(asset.body), meter, createWriteStream(file, { flags: 'wx' }), { signal });
    if (size !== manifest.size || hash.digest('hex') !== manifest.sha256) throw Error('Manager update integrity check failed.');
    signal.throwIfAborted();
    const powershell = path.join(process.env.SystemRoot || 'C:\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const child = spawn(powershell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(replaceCommand, 'utf16le').toString('base64')], {
      detached: true, stdio: 'ignore', windowsHide: true,
      env: { ...process.env, FIREBAND_UPDATE_STAGE: file, FIREBAND_UPDATE_TARGET: target,
        FIREBAND_UPDATE_SHA256: manifest.sha256, FIREBAND_INSTALLATION: installation || '' }
    });
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
    child.unref();
    launched = true;
    return true;
  } finally {
    if (!launched) {
      await fs.unlink(file).catch(() => {});
      await fs.rmdir(staging).catch(() => {});
    }
  }
}
module.exports = { updatePortableManager };

