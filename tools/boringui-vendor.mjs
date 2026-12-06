import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { args, boolean, cli, inside, isMain, json, string, writeOutput } from './shared.mjs';

const registry = 'https://boringui.dev/r';
const itemName = /^[a-z0-9][a-z0-9-]*$/;
const mit = (await readFile(new URL('../LICENSE', import.meta.url), 'utf8'))
  .replace('2026 Boring Studio Contributors', '2026 Micka Touillaud');

function normalizeItemName(raw, base) {
  if (typeof raw !== 'string') throw new Error(`Invalid registry item: ${raw}`);
  if (itemName.test(raw)) return raw;
  if (base && /^https?:\/\//i.test(raw)) {
    const parsed = new URL(raw);
    if (parsed.origin === base.origin && parsed.pathname.startsWith(base.pathname) && parsed.pathname.endsWith('.json')) {
      const candidate = parsed.pathname.slice(base.pathname.length, -'.json'.length);
      if (itemName.test(candidate)) return candidate;
    }
  }
  throw new Error(`Invalid registry item: ${raw}`);
}

export async function resolveDependencies(components, load, base = null) {
  if (!Array.isArray(components) || !components.length) throw new Error('Supply at least one component');
  const roots = new Set(components.map(c => normalizeItemName(c, base)));
  const visited = new Set();
  const items = new Map();
  const missingBase = [];
  async function visit(rawName) {
    const name = normalizeItemName(rawName, base);
    if (visited.has(name)) return;
    visited.add(name);
    const item = await load(name);
    if (item === null && name.endsWith('-base') && !roots.has(name)) {
      missingBase.push(name);
      return;
    }
    if (!item || !Array.isArray(item.files ?? []) || !Array.isArray(item.registryDependencies ?? [])) {
      throw new Error(`Missing or invalid registry item: ${name}`);
    }
    for (const dependency of item.registryDependencies ?? []) await visit(dependency);
    items.set(name, item);
  }
  for (const component of components) await visit(component);
  return { items, missingBase };
}

function vendorPath(source) {
  if (typeof source !== 'string' || !source || /[\\:\x00-\x1f]/.test(source) ||
      source.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Invalid registry file path: ${source}`);
  }
  return source.replace(/^(?:registry\/(?:new-york|default)\/)?(?:components\/ui\/|ui\/)/, '')
    .replace(/^registry\/(?:new-york|default)\//, '');
}

export function rewriteAliases(content, file) {
  return content.replace(/(['"`])@\/(lib\/|hooks\/|components\/ui\/)([^'"\x60\r\n]+)\1/g,
    (_match, quote, prefix, specifier) => {
      const target = vendorPath(prefix + specifier);
      const relative = path.posix.relative(path.posix.dirname(file), target);
      return quote + (relative.startsWith('../') ? relative : './' + relative) + quote;
    });
}

export async function vendorComponents({
  components, out, registryUrl = registry, fixtureDir, dryRun = false, signal,
}) {
  if (!out) throw new Error('Supply an output directory');
  const base = new URL(registryUrl.replace(/\/+$/, '') + '/');
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error('Registry URL must be HTTP(S) without credentials, query or fragment');
  }
  const fixtures = fixtureDir ? await realpath(fixtureDir) : null;
  const { items, missingBase } = await resolveDependencies(components, async name => {
    if (fixtures) {
      try {
        return JSON.parse(await readFile(await inside(fixtures, name + '.json'), 'utf8'));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    }
    const timeout = AbortSignal.timeout(15000);
    const response = await fetch(new URL(name + '.json', base), {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: 'error',
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Registry HTTP ${response.status}: ${name}`);
    return response.json();
  }, base);

  const files = new Map();
  const npmDependencies = new Set();
  for (const [name, item] of items) {
    for (const dependency of item.dependencies ?? []) npmDependencies.add(dependency);
    for (const file of item.files ?? []) {
      const target = vendorPath(file.path);
      if (typeof file.content !== 'string' || target === 'NOTICE.md') {
        throw new Error(`Invalid registry content: ${name}/${target}`);
      }
      const content = rewriteAliases(file.content, target);
      if (files.has(target) && files.get(target) !== content) {
        throw new Error(`Conflicting registry files: ${target}`);
      }
      files.set(target, content);
    }
  }
  files.set('NOTICE.md', `# BoringUI registry attribution\n\nSource: ${base.href}\n\nItems: ${[...items.keys()].join(', ')}\n\n${mit}`);
  const output = path.resolve(out);
  const targets = [];
  for (const [file, content] of files) {
    targets.push([await inside(output, file), content]);
  }
  if (!dryRun) {
    for (const [target, content] of targets) await writeOutput(target, content);
  }
  return { out: output, components: [...items.keys()], files: [...files.keys()],
    missingBase, npmDependencies: [...npmDependencies].sort(), dryRun };
}

if (isMain(import.meta.url)) await cli(async () => {
  const { values } = args({
    components: string, out: string, 'registry-url': string, 'fixture-dir': string, 'dry-run': boolean,
  });
  const result = await vendorComponents({
    components: values.components?.split(',').map(name => name.trim()), out: values.out,
    registryUrl: values['registry-url'], fixtureDir: values['fixture-dir'], dryRun: values['dry-run'],
  });
  process.stdout.write(json(result));
});
