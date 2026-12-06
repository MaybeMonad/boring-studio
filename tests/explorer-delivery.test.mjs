import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, symlink } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { buildExplorer } from '../tools/build-explorer.mjs';
import { createDelivery, readDelivery, updateDelivery, listDeliveries } from '../tools/delivery.mjs';
import { json, writeOutput } from '../tools/shared.mjs';
import { temporary } from './helpers.mjs';

test('explorer embeds three candidates as escaped sandboxed source and parses shell script', async t => {
  const dir = await temporary(t);
  const candidates = ['North', 'South', 'West'].map(title => ({
    file: title + '.html', title, description: 'Direction ' + title, palette: ['#777777'],
  }));
  for (const candidate of candidates) {
    await writeOutput(path.join(dir, candidate.file), `<!doctype html><h1>${candidate.title}</h1><script>void 0</script>`);
  }
  const input = path.join(dir, 'manifest.json');
  const out = path.join(dir, 'explorer.html');
  await writeOutput(input, json({ title: '<script>escape me</script>', candidates }));
  assert.deepEqual(await buildExplorer({ input: dir, out }), { out, candidateCount: 3 });
  const html = await readFile(out, 'utf8');
  assert.equal([...html.matchAll(/sandbox="allow-scripts"/g)].length, 3);
  for (const candidate of candidates) assert.ok(html.includes(`&lt;h1&gt;${candidate.title}&lt;/h1&gt;`));
  assert.match(html, /&lt;script&gt;escape me&lt;\/script&gt;/);
  const scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0][1]));
  assert.deepEqual(await buildExplorer({ input, out }), { out, candidateCount: 3 });
  await writeOutput(input, json({ candidates: [{ file: '../outside.html' }] }));
  await assert.rejects(buildExplorer({ input, out }), /traversal/);
});

test('delivery validates schema and supports atomic create, get, list and update', async t => {
  const cwd = await temporary(t);
  assert.deepEqual(await listDeliveries(cwd), []);
  const data = { id: 'example', sessionId: 'session-a', mode: 'compare', decisions: [{ choice: 'North' }] };
  const created = await createDelivery(cwd, data);
  assert.equal(created.schemaVersion, 1);
  assert.deepEqual(await readDelivery(cwd, created.id), created);
  const next = await updateDelivery(cwd, created.id, { nextSteps: ['Verify 390px view'] });
  assert.deepEqual(await listDeliveries(cwd), [next]);
  assert.deepEqual(next.decisions, data.decisions);
  await assert.rejects(createDelivery(cwd, { schemaVersion: 2 }), /schemaVersion/);
  await assert.rejects(updateDelivery(cwd, created.id, { cwd: '/other' }), /Unsupported/);
  await assert.rejects(createDelivery(cwd, data), { code: 'EEXIST' });
  for (const operation of [
    () => createDelivery(cwd, { id: '../escape' }),
    () => readDelivery(cwd, '../escape'),
    () => updateDelivery(cwd, '../escape', {}),
  ]) await assert.rejects(operation, /Invalid delivery id/);
  const location = path.join(created.cwd, '.boring-studio/deliveries');
  await symlink(cwd, path.join(location, 'jump'));
  await assert.rejects(readDelivery(cwd, 'jump'), /Symlink/);
  await assert.rejects(updateDelivery(cwd, created.id, {}, { sessionId: 'session-b' }), /session mismatch/);
});
