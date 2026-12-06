import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cp, realpath, symlink } from 'node:fs/promises';
import path from 'node:path';
import { apply } from '../packages/dsh-boring-studio/index.js';
import { json, writeOutput } from '../tools/shared.mjs';
import { fixtureDir, temporary } from './helpers.mjs';

function mock(withOptional = true) {
  const tools = new Map();
  const warnings = [];
  const ctx = {
    tools: { register(tool) {
      tools.set(tool.name, tool);
      return () => tools.delete(tool.name);
    } },
    logger: { warn: message => warnings.push(message) },
    effect(fn) { ctx.dispose = fn(); },
  };
  if (withOptional) {
    ctx.skills = {
      registerProvider(create) {
        ctx.provider = create({ invalidate() {} });
        return () => { ctx.provider = undefined; };
      },
      list: () => ctx.provider.list(),
    };
    ctx.systemPrompt = { section(prompt) {
      ctx.prompt = prompt;
      return () => { ctx.prompt = undefined; };
    } };
    ctx.workingDirectory = { ensure: async agent => agent.effectiveCwd };
  }
  return { ctx, tools, warnings };
}

test('DSH registers five tools, supports candidate list/get and a compact role-specific prompt', async () => {
  const { ctx, tools, warnings } = mock();
  apply(ctx);
  assert.deepEqual([...tools.keys()], [
    'boring_studio_status', 'boring_studio_vendor', 'boring_studio_audit', 'boring_studio_shoot', 'boring_studio_delivery',
  ]);
  assert.equal(ctx.provider.name, 'boring-studio');
  const root = new URL('../skills/', import.meta.url);
  const candidates = await ctx.provider.list();
  assert.ok(candidates.some(item => item.name === 'boring-studio'));
  if (existsSync(new URL('boring-art-landing/SKILL.md', root))) {
    assert.ok(candidates.some(item => item.name === 'boring-art-landing'));
  }
  const skill = await ctx.provider.get(candidates.find(item => item.name === 'boring-studio'));
  assert.match(skill.content, /决策优先级/);
  assert.equal(skill.resourceBase.kind, 'directory');
  assert.ok(ctx.prompt.text({}).length < 600);
  assert.match(ctx.prompt.text({ session: { header: { origin: 'subagent' } } }), /blind-review\.md/);
  assert.equal(warnings.length, 0);
  ctx.dispose();
  assert.equal(tools.size, 0);
  assert.equal(ctx.provider, undefined);
});

test('DSH optional services can be absent and session operations still work', async t => {
  const cwd = await temporary(t);
  const { ctx, tools, warnings } = mock(false);
  apply(ctx, { chrome: path.join(cwd, 'missing') });
  const result = await tools.get('boring_studio_status').execute({}, {
    agent: { session: { header: { id: 'session-a', cwd } } },
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.loadedSkills, null);
  assert.equal(result.data.diagnostics.length, 2);
  assert.equal(warnings.length, 2);
  const denied = await tools.get('boring_studio_status').execute({ cwd }, {});
  assert.equal(denied.ok, false);
});

test('DSH tools share a cwd boundary and bind deliveries to the effective session', async t => {
  const cwd = await realpath(await temporary(t));
  const external = await realpath(await temporary(t));
  const { ctx, tools } = mock();
  const fixtures = path.join(cwd, 'fixtures');
  await cp(fixtureDir, fixtures, { recursive: true });
  await writeOutput(path.join(cwd, 'package.json'), json({ dependencies: { tailwindcss: '4', '@radix-ui/react-dialog': '1' } }));
  await writeOutput(path.join(cwd, 'components.json'), '{}');
  await writeOutput(path.join(cwd, 'DESIGN.md'), '# Design');
  await writeOutput(path.join(cwd, 'fixture.html'), '<main>fixture</main>');
  await writeOutput(path.join(cwd, 'views/first.html'), '<main>first</main>');
  await symlink(external, path.join(cwd, 'outside'));
  apply(ctx, { chrome: path.join(cwd, 'missing') });
  const exec = { agent: { effectiveCwd: cwd, session: { id: 'session-a', header: { cwd: external } } } };
  const tool = suffix => tools.get('boring_studio_' + suffix);
  async function run(name, args, env = exec) {
    const output = await tool(name).execute(args, env);
    assert.equal(output.ok, true, output.error?.message);
    assert.deepEqual(JSON.parse(tool(name).output.render(args, output)[0].text), output);
    return output.data;
  }
  async function denied(name, args, match = /Path outside|traversal|Symlink/, env = exec) {
    const output = await tool(name).execute(args, env);
    assert.equal(output.ok, false);
    assert.match(output.error.message, match);
  }
  assert.equal(tool('audit').isConcurrencySafe({}), true);
  assert.equal(tool('vendor').isConcurrencySafe({}), false);
  assert.equal(tool('delivery').isConcurrencySafe({ action: 'explorer' }), false);
  const installed = await run('vendor', { components: ['button'], fixtureDir: 'fixtures' });
  assert.equal(installed.out, path.join(cwd, 'vendor/boringui'));
  const status = await run('status', {});
  assert.equal(status.cwd, cwd);
  assert.deepEqual(status.designSystem, { tailwind: true, boringUi: true, radix: true, shadcn: true, designMd: true });
  assert.ok(status.loadedSkills.includes('boring-studio'));
  assert.equal(status.chrome.available, false);
  assert.equal((await run('audit', {})).passed, true);
  assert.equal((await run('shoot', { input: 'fixture.html', out: 'shots' })).status, 'manual-verification-required');
  const record = await run('delivery', {
    action: 'create', data: { id: 'work', mode: 'existing-visual', cwd: external, sessionId: 'caller-chosen' },
  });
  assert.equal(record.sessionId, 'session-a');
  assert.equal(record.cwd, cwd);
  assert.equal(record.preset, null);
  assert.equal((await run('status', {})).deliveryCount, 1);
  await Promise.all([
    run('delivery', { action: 'update', id: record.id, patch: { nextSteps: ['review'] } }),
    run('delivery', { action: 'update', id: record.id, patch: { decisions: ['keep'] } }),
  ]);
  const merged = await run('delivery', { action: 'get', id: record.id });
  assert.deepEqual(merged.nextSteps, ['review']);
  assert.deepEqual(merged.decisions, ['keep']);
  assert.deepEqual(await run('delivery', { action: 'list' }), [merged]);
  assert.equal((await run('delivery', { action: 'explorer', input: 'views' })).candidateCount, 1);

  await denied('status', { cwd: external }, /local DSH session/, { ...exec, environment: { id: 'remote' } });
  await denied('vendor', { components: ['button'], out: 'outside/components', fixtureDir: 'fixtures' });
  await denied('vendor', { components: ['button'], fixtureDir: '../fixtures' });
  await denied('audit', { targetDir: external });
  await denied('shoot', { input: 'outside/fixture.html', out: 'shots' });
  await denied('shoot', { input: 'fixture.html', out: external });
  await denied('delivery', { action: 'get', id: '../outside' }, /Invalid delivery id/);
  await denied('delivery', { action: 'explorer', input: 'views', out: '../outside.html' });
  await denied('delivery', { action: 'update', id: record.id, patch: {} }, /session mismatch/,
    { agent: { effectiveCwd: cwd, session: { id: 'session-b' } } });
});
