import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const fixtureDir = fileURLToPath(new URL('./fixtures/registry/', import.meta.url));

export async function temporary(test) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'boring-studio-test-'));
  test.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
