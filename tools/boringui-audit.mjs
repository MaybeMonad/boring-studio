import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { args, boolean, cli, isMain, json } from './shared.mjs';

const excluded = new Set(['node_modules', 'tests', 'test', '__tests__', '__fixtures__',
  'fixtures', 'dist', 'build', 'coverage', 'examples']);
const sourceFile = /\.(?:[cm]?[jt]sx?|css|html)$/i;
const commentsAndStrings = /<!--[^]*?-->|\/\*[^]*?\*\/|\/\/[^\n]*|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|`(?:\\[^]|[^`\\])*`/g;
const nativeTag = /<select(?=[\s/>])|<input(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*?\s+type\s*=\s*(?:\{\s*)?(?:"(?:checkbox|radio|range)"|'(?:checkbox|radio|range)'|(?:checkbox|radio|range)(?=[\s/>]))/g;
const radius = /\bborder-radius\s*:\s*(?:6|8|10|12)px\b/gi;
const entryName = /^(?:app|main|index|layout|page)\.[jt]sx$/i;

function withoutComments(source) {
  return source.replace(commentsAndStrings, token => {
    if (!/^(?:<!--|\/\*|\/\/)/.test(token)) return token;
    return token.replace(/[^\n]/g, ' ');
  });
}

export async function auditBoringUi(targetDir) {
  const root = path.resolve(targetDir);
  const issues = [];
  let filesScanned = 0;

  async function scan(file) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const vendor = /(?:^|\/)vendor(?:\/|$)/.test(file.split(path.sep).join('/'));
    const source = await readFile(file, 'utf8');
    const code = withoutComments(source);
    filesScanned++;
    const add = (rule, index, message, severity = 'error') => {
      issues.push({ rule, file: relative, line: code.slice(0, index).split('\n').length, message, severity });
    };
    if (vendor) {
      for (const match of code.matchAll(/@\/(?:lib|hooks|components)\//g)) {
        add('vendor-alias', match.index, 'Rewrite the vendor alias as a relative import');
      }
      return;
    }
    const markup = code.replace(commentsAndStrings, token =>
      token.startsWith('`') && /<\w/.test(token) && !/\.[jt]sx$/.test(file)
        ? token : token.replace(/[^\n]/g, ' '));
    // Open tags are examined against the original un-commented code so quoted
    // attribute values survive. Ignore starts inside quoted JS text.
    const html = /\.html$/i.test(file);
    for (const match of code.matchAll(html ? new RegExp(nativeTag, 'gi') : nativeTag)) {
      if (markup[match.index] === '<' || html) {
        add('native-control', match.index, 'Use the matching BoringUI control');
      }
    }
    for (const match of code.matchAll(radius)) {
      const end = code.indexOf('\n', match.index);
      const start = code.lastIndexOf('\n', match.index) + 1;
      const context = source.slice(start, end < 0 ? undefined : end);
      const previous = source.slice(0, start).trimEnd();
      if (!/\/\*\s*boring-audit-ignore\s*\*\//.test(context) &&
          !/\/\*\s*boring-audit-ignore\s*\*\/$/.test(previous)) {
        add('hardcoded-radius', match.index, 'Use the ShapeProvider radius');
      }
    }
    if (entryName.test(path.basename(file)) && /<[A-Za-z][\w.]*(?=[\s/>])/.test(markup)) {
      const provider = code.match(/import\s*\{[^}]*\bShapeProvider(?:\s+as\s+(\w+))?\b[^}]*\}\s*from\s*['"]/);
      const mount = provider && markup.match(new RegExp(`<${provider[1] ?? 'ShapeProvider'}(?=[\\s/>])`));
      if (!mount) add('shape-provider', 0, 'Import and mount ShapeProvider at the preset entry');
      else if (!/\bdefaultShape\s*=\s*(?:\{\s*)?(['"])pill\1/.test(code.slice(mount.index).split('>')[0])) {
        add('shape-provider-pill', mount.index, 'Set defaultShape="pill" explicitly', 'warning');
      }
    }
  }

  async function walk(dir) {
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || excluded.has(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && sourceFile.test(file) && !/\.(?:spec|test|d)\.[cm]?[jt]sx?$/.test(file)) {
        await scan(file);
      }
    }
  }

  if (!(await stat(root)).isDirectory()) throw new Error('Audit target must be a directory');
  await walk(root);
  const errors = issues.filter(issue => issue.severity === 'error').length;
  return { passed: errors === 0, summary: { filesScanned, errors, warnings: issues.length - errors }, issues };
}

if (isMain(import.meta.url)) await cli(async () => {
  const { values, positionals } = args({ json: boolean }, true);
  if (positionals.length !== 1) throw new Error('Usage: boringui-audit.mjs <targetDir> [--json]');
  const result = await auditBoringUi(positionals[0]);
  process.stdout.write(values.json ? json(result) : [
    ...result.issues.map(issue => `${issue.file}:${issue.line} ${issue.severity} ${issue.rule}: ${issue.message}`),
    `${result.passed ? 'PASS' : 'FAIL'} (${result.summary.filesScanned} files, ${result.summary.errors} errors, ${result.summary.warnings} warnings)`,
  ].join('\n') + '\n');
  if (!result.passed) process.exitCode = 1;
});
