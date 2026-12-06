import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { findChrome, shoot } from '../tools/shoot.mjs';
import { writeOutput } from '../tools/shared.mjs';
import { chromeSmoke } from './fixtures/chrome-smoke.mjs';
import { temporary } from './helpers.mjs';

test('shoot writes an honest manual-verification report when Chrome is missing or launch fails', async t => {
  const dir = await temporary(t);
  const chrome = path.join(dir, 'missing');
  const input = path.join(dir, 'fixture.html');
  const out = path.join(dir, 'shots');
  await writeOutput(input, '<p>fixture</p>');
  const result = await shoot({ input, out, chrome });
  assert.deepEqual(result, {
    status: 'manual-verification-required', reason: 'Chrome executable unavailable', shots: [], lint: null,
  });
  assert.deepEqual(JSON.parse(await readFile(path.join(out, 'report.json'), 'utf8')), result);
  if (process.platform !== 'win32') {
    const failed = await shoot({ input, out, chrome: '/usr/bin/false' });
    assert.equal(failed.status, 'manual-verification-required');
    assert.match(failed.reason, /Chrome did not start/);
  }
});

test('real Chrome captures PNGs, executes click/fill and reports fixture defects', { timeout: 95000 }, async t => {
  if (!await findChrome()) return t.skip('Chrome executable unavailable');
  const server = createServer();
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => server.close(resolve));
    });
  } catch (error) {
    if (['EPERM', 'EACCES'].includes(error.code)) return t.skip(`Sandbox blocks loopback listen: ${error.code}`);
    throw error;
  }
  t.diagnostic(JSON.stringify(await chromeSmoke()));
});
