require('./register.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { isNodeVersionPatched } = require('../lib/node-security.ts');

test('requires the JSON.parse fix on Node.js 26 and preserves the 22 and 24 floors', () => {
  for (const version of ['22.23.3', '24.22.0', '26.12.1', 'v26.15.0', '26.15.1-rc.1']) {
    assert.equal(isNodeVersionPatched(version), false, version);
  }
  for (const version of ['22.23.4', '24.22.1', 'v26.15.1', '26.15.2', '26.16.0']) {
    assert.equal(isNodeVersionPatched(version), true, version);
  }
});

test('production startup rejects Node.js 26.15.0 with upgrade guidance', () => {
  const result = spawnSync(process.execPath, ['-e', `
    require('./register.cjs');
    const { assertPatchedNodeRuntime } = require('../lib/node-security.ts');
    Object.defineProperty(process, 'version', { value: 'v26.15.0' });
    assertPatchedNodeRuntime('test');
  `], {
    cwd: __dirname,
    env: { ...process.env, NODE_ENV: 'production', ALLOW_VULNERABLE_NODE: '0' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /CVE-2026-143945/);
  assert.match(result.stderr, /26\.15\.1/);
});
