import { randomUUID } from 'node:crypto';
import { lstat, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

// Resolve once against a trusted root. Reject symlinks below it, including
// dangling output links. This assumes the workspace is stable during a call.
export async function inside(root, input) {
  if (typeof input !== 'string' || !input || input.includes('\0') ||
      input.split(/[\\/]/).includes('..')) {
    throw new Error('Invalid path or path traversal');
  }
  const target = path.resolve(root, input);
  const relative = path.relative(root, target);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    throw new Error('Path outside workspace');
  }
  let current = root;
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    try {
      if ((await lstat(current)).isSymbolicLink()) throw new Error('Symlink paths are disallowed');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      break;
    }
  }
  return target;
}

export async function atomicWrite(file, content) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, content, { flag: 'wx' });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function writeOutput(file, content) {
  await mkdir(path.dirname(file), { recursive: true });
  await atomicWrite(file, content);
}

export const isMain = url => !!process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === url;
export const args = (options, allowPositionals = false) => parseArgs({ options, allowPositionals });
export const string = { type: 'string' };
export const boolean = { type: 'boolean' };
export const json = value => JSON.stringify(value, null, 2) + '\n';

export async function cli(run) {
  try {
    await run();
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  }
}
