'use strict';
// Compile sensitive adapters, then exercise only non-authorizing probe modes.
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
async function main() {
  const root = path.join(__dirname, '..');
  const build = spawnSync(
    'cargo',
    ['build', '--locked', '--manifest-path', 'native/assist/Cargo.toml', '--all-features'],
    { cwd: root, windowsHide: true, stdio: 'inherit', shell: false },
  );
  if (build.error || build.status !== 0) throw Error('Feature compilation failed');
  const binary = path.join(root, 'native/assist/target/debug/palisade-assist-guardian.exe');
  const bytes = await fs.readFile(binary),
    directory = path.join(root, 'out/assist-feature-probe');
  await fs.mkdir(directory, { recursive: true });
  const manifestFile = path.join(directory, 'integrity.json');
  await fs.writeFile(
    manifestFile,
    JSON.stringify({
      protocol: 'palisade.assist.guardian',
      version: 1,
      filename: 'Palisade-Assist.exe',
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }),
  );
  const tests = spawnSync(
    process.execPath,
    ['--test', '--test-concurrency=1', 'tests/assist-guardian-process.native.cjs', 'tests/assist-live-process.native.cjs', 'tests/assist-custody-process.native.cjs'],
    {
      cwd: root,
      windowsHide: true,
      stdio: 'inherit',
      shell: false,
      env: {
        ...process.env,
        PALISADE_ASSIST_TEST_BINARY: binary,
        PALISADE_ASSIST_TEST_MANIFEST: manifestFile,
      },
    },
  );
  if (tests.error || tests.status !== 0) throw Error('Compiled-feature probe tests failed');
  const harness = spawnSync(
    'cargo',
    [
      'test',
      '--no-run',
      '--locked',
      '--manifest-path',
      'native/assist/Cargo.toml',
      '--all-features',
      '--message-format=json',
    ],
    { cwd: root, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, shell: false },
  );
  if (harness.error || harness.status !== 0)
    throw Error('Native visibility fixture compilation failed');
  const artifact = harness.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .find(
      (value) =>
        value.reason === 'compiler-artifact' &&
        value.profile?.test &&
        value.target?.kind?.includes('lib') &&
        value.executable,
    );
  if (!artifact) throw Error('Native visibility fixture missing');
  const fixture = (name, env) => {
    const result = spawnSync(artifact.executable, ['--exact', name], {
      cwd: root,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'inherit'],
      encoding: 'utf8',
      shell: false,
      timeout: 10000,
      env: { ...process.env, ...env },
    });
    process.stdout.write(result.stdout || '');
    // A renamed test runs nothing and still exits with 0.
    if (result.error || result.status !== 0 || !/^test result: ok\. 1 passed;/m.test(result.stdout))
      throw Error('Native Stop check failed: ' + name);
  };
  // Electron starts the helper hidden. The listener must stay hidden, and the
  // Stop bar must still appear.
  const hidden = { PALISADE_UI_HIDDEN_FIXTURE: '1' };
  fixture('windows::lifecycle::tests::stop_listener_stays_hidden_without_disabling_stop', hidden);
  fixture('windows::stop_control::tests::hidden_startup_cannot_hide_required_owned_controls', hidden);
  // This one moves the real pointer and clicks, so it runs only on a build runner.
  if (process.env.CI)
    fixture('windows::stop_control::tests::an_injected_press_does_nothing', { PALISADE_UI_INPUT_FIXTURE: '1' });
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
