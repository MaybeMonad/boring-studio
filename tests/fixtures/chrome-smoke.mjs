import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { isMain } from '../../tools/shared.mjs';

export async function chromeSmoke() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'boring-studio-smoke-'));
  try {
    const script = fileURLToPath(new URL('../../tools/shoot.mjs', import.meta.url));
    const fixture = fileURLToPath(new URL('./chrome.html', import.meta.url));
    const { stdout } = await promisify(execFile)(process.execPath, [
      script, fixture, '--out', dir, '--steps', 'filled: click #ready; fill #small hi',
    ], { timeout: 90000 });
    const report = JSON.parse(await readFile(path.join(dir, 'report.json'), 'utf8'));
    assert.deepEqual(JSON.parse(stdout), report);
    if (report.status !== 'ok') throw new Error(`Real Chrome smoke did not capture PNGs: ${report.reason}`);
    assert.equal(report.shots.length, 4);
    const dimensions = [];
    for (const shot of report.shots) {
      const png = await readFile(shot.file);
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      const width = png.readUInt32BE(16);
      const height = png.readUInt32BE(20);
      assert.deepEqual([width, height], shot.size === 'desktop' ? [1440, 900] : [390, 844]);
      dimensions.push({ size: shot.size, step: shot.step, width, height, bytes: png.length });
    }
    const { lint } = report;
    assert.ok(lint.horizontalOverflow.some(issue => issue.size === 'mobile' && issue.scrollWidth >= 1700 && issue.innerWidth === 390));
    assert.ok(lint.tinyText.some(issue => issue.element === '#tiny' && issue.size === 'mobile'));
    assert.ok(lint.mobileSmallInputs.some(issue => issue.element === '#small' && issue.step === 'filled'));
    assert.ok(lint.brokenImages.some(issue => issue.element === '#broken'));
    assert.ok(lint.lowContrast.some(issue => issue.element === '#tiny'));
    assert.ok(lint.stuckInvisible.some(issue => issue.element === '#invisible'));
    assert.ok(lint.consoleErrors.some(issue => issue.message === 'field received hi' && issue.step === 'filled'));
    assert.ok(lint.pageErrors.some(issue => issue.message.includes('intentional smoke error')));
    return { shots: dimensions, lint: Object.fromEntries(Object.entries(lint).map(([key, issues]) => [key, issues.length])) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (isMain(import.meta.url)) {
  try {
    process.stdout.write(JSON.stringify(await chromeSmoke(), null, 2) + '\n');
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  }
}
