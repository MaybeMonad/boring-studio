import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, symlink } from 'node:fs/promises';
import path from 'node:path';
import { resolveDependencies, rewriteAliases, vendorComponents } from '../tools/boringui-vendor.mjs';
import { auditBoringUi } from '../tools/boringui-audit.mjs';
import { writeOutput } from '../tools/shared.mjs';
import { fixtureDir, temporary } from './helpers.mjs';

test('vendor resolves offline transitive dependencies once and rewrites nested source', async t => {
  const dir = await temporary(t);
  const out = path.join(dir, 'vendor/boringui');
  const dry = await vendorComponents({ components: ['button', 'badge', 'button'], out, fixtureDir, dryRun: true });
  assert.deepEqual(dry.components, ['badge', 'shape-context', 'button']);
  assert.deepEqual(dry.missingBase, ['button-base']);
  await assert.rejects(readFile(path.join(out, 'NOTICE.md')), { code: 'ENOENT' });
  const result = await vendorComponents({ components: ['button'], out, fixtureDir });
  assert.deepEqual(result.npmDependencies, ['react']);
  const component = await readFile(path.join(out, 'nested/button.tsx'), 'utf8');
  assert.match(component, /from '\.\.\/lib\/shape-context'/);
  assert.match(component, /from "\.\.\/hooks\/use-toggle"/);
  assert.match(component, /from '\.\.\/badge'/);
  for (const file of result.files) {
    assert.doesNotMatch(await readFile(path.join(out, file), 'utf8'), /@\//);
  }
  assert.match(await readFile(path.join(out, 'NOTICE.md'), 'utf8'), /MIT License[^]*Micka Touillaud/);
  assert.equal(rewriteAliases("import '@/lib/a'", 'nested/more/file.ts'), "import '../../lib/a'");
});

test('vendor rejects required 404s, malicious registry file destinations and output symlinks', async t => {
  const dir = await temporary(t);
  await assert.rejects(resolveDependencies(['unknown-base'], async () => null), /Missing/);
  await assert.rejects(resolveDependencies(['button'], async () => ({ registryDependencies: ['../outside'] })), /Invalid/);
  const out = path.join(dir, 'out');
  const fixtures = path.join(dir, 'fixtures');
  await writeOutput(path.join(fixtures, 'bad.json'), JSON.stringify({
    files: [{ path: '../outside.js', content: 'outside' }],
  }));
  await assert.rejects(vendorComponents({ components: ['bad'], out, fixtureDir: fixtures }), /Invalid registry file path/);
  await writeOutput(path.join(out, 'placeholder'), '');
  await symlink(dir, path.join(out, 'lib'));
  await assert.rejects(vendorComponents({ components: ['button'], out, fixtureDir }), /Symlink/);
});

test('audit identifies each violation and ignores comments and test sources', async t => {
  const dir = await temporary(t);
  const app = path.join(dir, 'src/App.tsx');
  const css = path.join(dir, 'src/theme.css');
  const vendor = path.join(dir, 'vendor/boringui/button.tsx');
  await writeOutput(app, `/* <select> */
const sample = '<select>';
export const App = () => <main><select/><input type="checkbox"/><input type={'radio'}/></main>;
`);
  await writeOutput(css, '.a { border-radius: 8px; }\n/* border-radius: 10px */\n');
  await writeOutput(vendor, `import "@/lib/utils";\n// import "@/hooks/use-typo"\n`);
  await writeOutput(path.join(dir, 'src/ignored.test.tsx'), 'export const fixture = <select/>;');
  await writeOutput(path.join(dir, 'tests/page.tsx'), 'export const fixture = <select/>;');
  const result = await auditBoringUi(dir);
  assert.equal(result.passed, false);
  assert.equal(result.summary.filesScanned, 3);
  assert.deepEqual(result.issues.map(issue => issue.rule), [
    'native-control', 'native-control', 'native-control', 'shape-provider', 'hardcoded-radius', 'vendor-alias',
  ]);
  await writeOutput(app, `import { ShapeProvider as Shapes } from './shape';
export const App = () => <Shapes defaultShape={'pill'}><Select/></Shapes>;`);
  await writeOutput(css, '/* boring-audit-ignore */\n.a { border-radius: 8px; }\n');
  await writeOutput(vendor, `import "./lib/utils";\n/* href="@/lib/ignored" */`);
  assert.deepEqual(await auditBoringUi(dir), { passed: true, summary: { filesScanned: 3, errors: 0, warnings: 0 }, issues: [] });
});
