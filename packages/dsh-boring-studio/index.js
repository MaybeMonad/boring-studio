import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditBoringUi } from '../../tools/boringui-audit.mjs';
import { vendorComponents } from '../../tools/boringui-vendor.mjs';
import { buildExplorer } from '../../tools/build-explorer.mjs';
import { createDelivery, listDeliveries, readDelivery, updateDelivery } from '../../tools/delivery.mjs';
import { findChrome, shoot } from '../../tools/shoot.mjs';
import { inside } from '../../tools/shared.mjs';
import { createHostAdapter } from './host-adapter.js';

export const name = 'boring-studio';
export const inject = { required: ['tools'], optional: ['skills', 'systemPrompt', 'workingDirectory'] };

const skillRoot = fileURLToPath(new URL('../../skills/', import.meta.url));
const text = { type: 'string' };
const flag = { type: 'boolean' };
const strings = { type: 'array', items: text };
const object = { type: 'object', additionalProperties: true };
const parameters = (properties, required = []) => ({
  type: 'object', properties, required, additionalProperties: false,
});

async function status(cwd) {
  async function present(file, directory = false) {
    try {
      const info = await stat(await inside(cwd, file));
      return directory ? info.isDirectory() : info.isFile();
    } catch (error) {
      if (['ENOENT', 'ENOTDIR'].includes(error.code) || error.message === 'Symlink paths are disallowed') return false;
      throw error;
    }
  }
  let deps = {};
  if (await present('package.json')) {
    const pkg = JSON.parse(await readFile(path.join(cwd, 'package.json'), 'utf8'));
    deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  }
  const configs = await Promise.all(['js', 'cjs', 'mjs', 'ts'].map(ext => present('tailwind.config.' + ext)));
  return {
    tailwind: !!deps.tailwindcss || !!deps['@tailwindcss/vite'] || configs.some(Boolean),
    boringUi: await present('vendor/boringui', true),
    radix: Object.keys(deps).some(dep => dep === 'radix-ui' || dep.startsWith('@radix-ui/')),
    shadcn: !!deps.shadcn || await present('components.json'),
    designMd: await present('DESIGN.md'),
  };
}

export function apply(ctx, config = {}) {
  const host = createHostAdapter(ctx);
  const defaultPreset = config.defaultPreset === null ? null : 'boring-ui';
  const directories = ['boring-studio', 'boring-art-landing'].map(skill => path.join(skillRoot, skill));
  const provider = host.registerSkillProvider(directories);
  const reviewPath = path.join(directories[0], 'references', 'blind-review.md');
  if (config.injectPrompt !== false) {
    host.injectSystemPrompt(
      'For UI work load boring-studio. Honor business constraints and project components first. ' +
      (defaultPreset ? 'Default to the BoringUI preset for new DSH pages. ' : '') +
      'Use boring_studio_* for scoped tooling. Load boring-art-landing for artistic marketing pages. ' +
      'For an isolated reviewer pass the acceptance constraints, evidence, and boring-studio/references/blind-review.md.',
      `If assigned a Boring Studio blind review, read ${reviewPath} and review the supplied evidence.`,
    );
  }
  const writes = new Map();
  function add(suffix, description, schema, isReadonly, run) {
    host.registerTool({
      name: 'boring_studio_' + suffix, description, parameters: schema, concurrencySafe: isReadonly,
      async run(args, session) {
        if (isReadonly(args)) return run(args, session);
        const prior = writes.get(session.cwd) ?? Promise.resolve();
        const pending = prior.catch(() => {}).then(() => {
          session.signal?.throwIfAborted();
          return run(args, session);
        });
        writes.set(session.cwd, pending);
        try { return await pending; } finally {
          if (writes.get(session.cwd) === pending) writes.delete(session.cwd);
        }
      },
    });
  }

  add('status', 'Detect design system signals, Chrome, skill availability and delivery count in the current session.', parameters({}),
    () => true, async (_args, { cwd, sessionId, signal }) => {
      const installedSkills = provider ? directories.filter(dir => existsSync(path.join(dir, 'SKILL.md'))).map(dir => path.basename(dir)) : [];
      return {
        cwd, sessionId, defaultPreset, designSystem: await status(cwd),
        chrome: { available: !!await findChrome(config.chrome) },
        installedSkills, loadedSkills: await host.listSkillNames(cwd, signal),
        deliveryCount: (await listDeliveries(cwd)).length, diagnostics: [...host.diagnostics],
      };
    });

  add('vendor', 'Vendor BoringUI items and transitive registry dependencies into the session workspace.',
    parameters({ components: strings, out: text, fixtureDir: text, dryRun: flag }, ['components']),
    args => args.dryRun === true, async ({ components, out = 'vendor/boringui', fixtureDir, dryRun }, { cwd, signal }) => vendorComponents({
      components, out: await inside(cwd, out), dryRun, signal,
      registryUrl: config.registryUrl,
      fixtureDir: fixtureDir === undefined ? undefined : await inside(cwd, fixtureDir),
    }));

  add('audit', 'Check the four BoringUI static rules in a workspace directory.', parameters({ targetDir: text }),
    () => true, async ({ targetDir = '.' }, { cwd }) => auditBoringUi(await inside(cwd, targetDir)));

  add('shoot', 'Capture PNGs and lint at desktop and mobile widths with isolated local Chrome.',
    parameters({ input: text, out: text, size: strings, steps: text, full: flag, mask: flag, selector: text }, ['input', 'out']),
    () => false, async ({ input, out, size, steps, full, mask, selector }, { cwd, signal }) => {
      const target = /^https?:\/\//i.test(input) ? input : await inside(cwd, input);
      return shoot({ input: target, out: await inside(cwd, out), size, steps, full, mask, selector,
        chrome: config.chrome, workspace: cwd, signal });
    });

  add('delivery', 'Create, read, list, update or build an explorer for Boring Studio deliveries in this workspace.',
    parameters({ action: { ...text, enum: ['create', 'get', 'list', 'update', 'explorer'] }, id: text,
      data: object, patch: object, input: text, out: text, title: text, brief: text }, ['action']),
    ({ action }) => action === 'get' || action === 'list',
    async ({ action, id, data, patch, input, out, title, brief }, { cwd, sessionId }) => {
      if (action === 'create') return createDelivery(cwd, {
        preset: (data?.mode ?? 'new') === 'new' ? defaultPreset : null,
        ...data, ...(id === undefined ? {} : { id }), cwd, sessionId,
      });
      if (action === 'list') return listDeliveries(cwd);
      if (action === 'get') return readDelivery(cwd, id);
      if (action === 'update') return updateDelivery(cwd, id, patch, { sessionId });
      if (action === 'explorer') return buildExplorer({
        input: await inside(cwd, input), out: await inside(cwd, out ?? 'style-explorer.html'),
        title, brief, workspace: cwd,
      });
      throw new Error('Unknown delivery action');
    });

  host.installDisposal();
}
