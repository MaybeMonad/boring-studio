import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, readdir, realpath, rm, unlink } from 'node:fs/promises';
import path from 'node:path';
import { atomicWrite, inside, json } from './shared.mjs';

const storage = '.boring-studio/deliveries';
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const evidence = ['invariants', 'componentMap', 'shots', 'decisions', 'unverified', 'nextSteps'];
const results = ['lint', 'audit', 'review'];
const identity = ['schemaVersion', 'id', 'sessionId', 'cwd'];
const options = ['mode', 'preset', ...evidence, ...results];
const fields = [...identity, ...options];

function checkId(id) {
  if (typeof id !== 'string' || !idPattern.test(id)) throw new Error('Invalid delivery id');
}

function validate(record) {
  if (record?.schemaVersion !== 1) throw new Error('Unsupported delivery schemaVersion');
  checkId(record.id);
  if (!path.isAbsolute(record.cwd ?? '') ||
      !(record.sessionId === null || typeof record.sessionId === 'string') ||
      typeof record.mode !== 'string' || !record.mode.trim() ||
      !(record.preset === null || typeof record.preset === 'string') ||
      evidence.some(key => !Array.isArray(record[key])) ||
      results.some(key => record[key] !== null &&
        (!record[key] || typeof record[key] !== 'object' || Array.isArray(record[key])))) {
    throw new Error('Invalid delivery manifest fields');
  }
  return record;
}

function checkKeys(data, allowed) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(key => !allowed.includes(key))) {
    throw new Error('Unsupported delivery fields');
  }
}

async function deliveryDirectory(cwd, id) {
  if (id !== undefined) checkId(id);
  const root = await realpath(cwd);
  return inside(root, id === undefined ? storage : path.join(storage, id));
}

export async function createDelivery(cwd, data = {}) {
  checkKeys(data, fields);
  const id = data.id === undefined ? randomUUID() : data.id;
  const root = await realpath(cwd);
  const dir = await deliveryDirectory(root, id);
  if (data.cwd !== undefined && path.resolve(data.cwd) !== root) throw new Error('Delivery cwd mismatch');
  const record = validate({
    sessionId: null, mode: 'new', preset: null,
    ...Object.fromEntries(evidence.map(key => [key, []])),
    lint: null, audit: null, review: null,
    schemaVersion: 1, ...data, id, cwd: root,
  });
  await mkdir(path.dirname(dir), { recursive: true });
  await mkdir(dir);
  try {
    await atomicWrite(path.join(dir, 'manifest.json'), json(record));
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
  return record;
}

export async function readDelivery(cwd, id) {
  checkId(id);
  const root = await realpath(cwd);
  const file = await inside(root, path.join(storage, id, 'manifest.json'));
  const record = validate(JSON.parse(await readFile(file, 'utf8')));
  if (record.id !== id || record.cwd !== root) throw new Error('Delivery identity mismatch');
  return record;
}

export async function listDeliveries(cwd) {
  let entries;
  try {
    entries = await readdir(await deliveryDirectory(cwd), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const records = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || !idPattern.test(entry.name)) continue;
    try {
      records.push(await readDelivery(cwd, entry.name));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return records;
}

export async function updateDelivery(cwd, id, patch, { sessionId } = {}) {
  checkId(id);
  checkKeys(patch, options);
  const dir = await deliveryDirectory(cwd, id);
  const lock = path.join(dir, '.update.lock');
  let handle;
  try {
    handle = await open(lock, 'wx');
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('Delivery update is locked');
    throw error;
  }
  try {
    const current = await readDelivery(cwd, id);
    if (sessionId !== undefined && current.sessionId !== sessionId) throw new Error('Delivery session mismatch');
    const record = validate({ ...current, ...patch });
    await atomicWrite(path.join(dir, 'manifest.json'), json(record));
    return record;
  } finally {
    await handle.close();
    await unlink(lock);
  }
}
