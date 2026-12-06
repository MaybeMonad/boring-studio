import { spawn } from 'node:child_process';
import { constants, createReadStream } from 'node:fs';
import { access, mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { args, boolean, cli, inside, isMain, json, string, writeOutput } from './shared.mjs';

const sizes = { desktop: [1440, 900], mobile: [390, 844] };
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.wasm': 'application/wasm',
};

export async function findChrome(override) {
  const candidates = override !== undefined ? [override] : [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    ...(process.env.PATH ?? '').split(path.delimiter).flatMap(dir =>
      ['google-chrome', 'chromium', 'chromium-browser'].map(name => path.join(dir, name))),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      if (!(await stat(candidate)).isFile()) continue;
      await access(candidate, constants.X_OK);
      return path.resolve(candidate);
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code)) throw error;
    }
  }
  return null;
}

async function serve(input, workspace) {
  const file = await realpath(input);
  const root = workspace ?? path.dirname(file);
  await inside(root, file);
  const server = createServer(async (request, response) => {
    try {
      const requested = decodeURIComponent(request.url.split('?')[0]);
      if (!['GET', 'HEAD'].includes(request.method) ||
          requested.split('/').some(part => part.startsWith('.') && part !== '.boring-studio') ||
          requested.includes('\\')) {
        response.writeHead(403).end();
        return;
      }
      let target = await inside(root, '.' + requested);
      if ((await stat(target)).isDirectory()) target = await inside(root, path.join(target, 'index.html'));
      const info = await stat(target);
      if (!info.isFile()) throw new Error('Not a file');
      response.writeHead(200, {
        'Content-Type': mime[path.extname(target).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': info.size, 'X-Content-Type-Options': 'nosniff',
      });
      if (request.method === 'HEAD') response.end();
      else createReadStream(target).on('error', () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const relative = path.relative(root, file).split(path.sep).map(encodeURIComponent).join('/');
  return {
    url: `http://127.0.0.1:${server.address().port}/${relative}`,
    close: () => new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    }),
  };
}

async function launch(executable, profile, signal) {
  const child = spawn(executable, [
    '--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    '--use-mock-keychain', '--password-store=basic', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let detail = '';
  let stopped = false;
  let stoppedBy;
  child.stderr.on('data', chunk => { detail = (detail + chunk).slice(-4096); });
  const exit = new Promise(resolve => {
    child.once('error', error => { detail = error.message; stopped = true; resolve(); });
    child.once('exit', (code, signal) => { stoppedBy = signal ?? ('exit ' + code); stopped = true; resolve(); });
  });
  async function close() {
    if (stopped) return;
    child.kill('SIGTERM');
    const kill = setTimeout(() => child.kill('SIGKILL'), 2500);
    try { await exit; } finally { clearTimeout(kill); }
  }
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    const deadline = Date.now() + 10000;
    while (!stopped && Date.now() < deadline) {
      signal?.throwIfAborted();
      try {
        const [port, endpoint] = (await readFile(portFile, 'utf8')).trim().split('\n');
        if (/^\d+$/.test(port) && endpoint?.startsWith('/devtools/browser/')) {
          return { url: `ws://127.0.0.1:${port}${endpoint}`, close };
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await delay(60, undefined, { signal });
    }
    const lastLine = detail.trim().split('\n').filter(line => !line.startsWith('DevTools')).at(-1);
    throw new Error(`Chrome did not start${lastLine || stoppedBy ? ': ' + (lastLine || stoppedBy) : ''}`);
  } catch (error) {
    await close();
    throw error;
  }
}

async function connect(url, signal) {
  const socket = new WebSocket(url);
  const pending = new Map();
  const startup = AbortSignal.timeout(5000);
  const listeners = new Map();
  let sequence = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if ('id' in message) {
      const callback = pending.get(message.id);
      if (callback) callback(message.error && new Error(message.error.message), message.result);
    } else {
      for (const callback of listeners.get(message.method) ?? []) {
        callback(message.params, message.sessionId);
      }
    }
  });
  socket.addEventListener('close', () => {
    for (const callback of pending.values()) callback(new Error('Chrome connection closed'));
  });
  await new Promise((resolve, reject) => {
    const fail = () => {
      socket.close();
      reject(new Error('Could not connect to Chrome DevTools'));
    };
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', fail, { once: true });
    startup.addEventListener('abort', () => { if (socket.readyState === WebSocket.CONNECTING) fail(); }, { once: true });
  });
  return {
    close: () => socket.close(),
    on(method, callback) {
      const callbacks = listeners.get(method) ?? new Set();
      callbacks.add(callback);
      listeners.set(method, callbacks);
      return () => callbacks.delete(callback);
    },
    send(method, params, sessionId) {
      signal?.throwIfAborted();
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const finish = (error, result) => {
          pending.delete(id);
          clearTimeout(timer);
          signal?.removeEventListener('abort', abort);
          if (error) reject(error);
          else resolve(result);
        };
        const abort = () => finish(signal.reason);
        const timer = setTimeout(() => finish(new Error(`Chrome command timed out: ${method}`)), 12000);
        pending.set(id, finish);
        signal?.addEventListener('abort', abort, { once: true });
        try { socket.send(JSON.stringify({ id, method, params, sessionId })); }
        catch (error) { finish(error); }
      });
    },
  };
}

function normalizeSteps(steps) {
  if (steps === undefined || steps === '') return [];
  if (typeof steps !== 'string') throw new Error('Steps must be a string');
  const groups = [];
  let group;
  for (const part of steps.split(';').map(step => step.trim()).filter(Boolean)) {
    const item = part.match(/^(?:([\w-]+):\s*)?(click|fill)\s+(.+)$/);
    if (!item) throw new Error(`Invalid step: ${part}`);
    const [, name, action, payload] = item;
    if (name || !group) {
      group = { name: name ?? 'steps', actions: [] };
      if (group.name === 'initial' || groups.some(item => item.name === group.name)) {
        throw new Error('Screenshot step names must be unique and cannot be initial');
      }
      groups.push(group);
    }
    const field = action === 'fill' && payload.match(/^(?:"([^"]+)"|'([^']+)'|(\S+))\s+([^]*)$/);
    if (action === 'fill' && !field) throw new Error('Fill needs a selector and value');
    group.actions.push({ action, selector: field ? field[1] ?? field[2] ?? field[3] : payload,
      value: field ? field[4] : null });
  }
  return groups;
}

function inspectPage() {
  const result = {
    horizontalOverflow: null, brokenImages: [], tinyText: [], mobileSmallInputs: [],
    stuckInvisible: [], lowContrast: [],
  };
  const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0);
  if (scrollWidth > innerWidth + 1) result.horizontalOverflow = { scrollWidth, innerWidth };
  const label = el => el.id ? '#' + el.id : el.tagName.toLowerCase();
  for (const img of document.images) {
    if (img.naturalWidth === 0 && (img.currentSrc || img.getAttribute('src') || img.getAttribute('srcset'))) {
      result.brokenImages.push({ element: label(img), src: img.currentSrc || img.getAttribute('src') });
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const colors = new Map();
  function rgba(color) {
    if (!colors.has(color)) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000';
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      colors.set(color, [r, g, b, a / 255]);
    }
    return colors.get(color);
  }
  const over = (fg, bg) => bg.slice(0, 3).map((value, i) => fg[i] * fg[3] + value * (1 - fg[3]));
  const luminance = rgb => rgb.reduce((sum, pixel, i) => {
    const channel = pixel / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (channel <= 0.04045
      ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
  const styles = new Map();
  const styleOf = el => styles.get(el) ?? styles.set(el, getComputedStyle(el)).get(el);
  for (const el of document.body?.querySelectorAll('*') ?? []) {
    if (el.matches('script,style,template,noscript,svg,svg *')) continue;
    const style = styleOf(el);
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height || style.visibility !== 'visible') continue;
    const branch = [];
    for (let node = el; node; node = node.parentElement) branch.push(styleOf(node));
    const hidden = branch.findIndex(item => Number(item.opacity) === 0);
    if (hidden >= 0) {
      if (hidden === 0 && !branch.slice(1).some(item => Number(item.opacity) === 0) &&
          rect.width >= 100 && rect.height >= 60 &&
          rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth) {
        result.stuckInvisible.push({ element: label(el), width: rect.width, height: rect.height });
      }
      continue;
    }
    const size = parseFloat(style.fontSize);
    const input = el.matches('textarea:not(:disabled), input:not(:disabled):not([type=hidden],[type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=reset],[type=image],[type=color],[type=file])');
    if (innerWidth <= 480 && input && size < 16) result.mobileSmallInputs.push({ element: label(el), fontSize: size });
    const text = [...el.childNodes].filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent).join(' ').trim().slice(0, 100);
    if (!text && !(input && (el.value || el.placeholder))) continue;
    if (text && size < 11) result.tinyText.push({ element: label(el), fontSize: size, text });
    if (branch.some(item => item.backgroundImage !== 'none' || Number(item.opacity) !== 1)) continue;
    const background = branch.reverse().reduce((base, item) => over(rgba(item.backgroundColor), base), [255, 255, 255]);
    const foreground = over(rgba(style.color), background);
    const levels = [luminance(background), luminance(foreground)];
    const ratio = (Math.max(...levels) + .05) / (Math.min(...levels) + .05);
    const minimum = size >= 24 || (size >= 18.67 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < minimum) result.lowContrast.push({ element: label(el), ratio: Number(ratio.toFixed(2)), minimum });
  }
  return result;
}

async function captureView(cdp, url, size, groups, options) {
  const [width, height] = sizes[size];
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  const errors = { consoleErrors: [], pageErrors: [] };
  const unlisten = [
    cdp.on('Runtime.consoleAPICalled', (event, session) => {
      if (session === sessionId && ['error', 'assert'].includes(event.type)) {
        errors.consoleErrors.push(event.args.map(arg => arg.value ?? arg.description ?? arg.type).join(' '));
      }
    }),
    cdp.on('Runtime.exceptionThrown', (event, session) => {
      if (session === sessionId) {
        errors.pageErrors.push(event.exceptionDetails.exception?.description ?? event.exceptionDetails.text);
      }
    }),
  ];
  const evaluate = async expression => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const settle = () => evaluate(`Promise.race([
    Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode().catch(() => {}))]),
    new Promise(resolve => setTimeout(resolve, 1800))
  ]).then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))`);
  try {
    await Promise.all([send('Page.enable'), send('Runtime.enable')]);
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    if (size === 'mobile') await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    let loaded = false;
    const off = cdp.on('Page.loadEventFired', (_event, session) => { if (session === sessionId) loaded = true; });
    try {
      const navigation = await send('Page.navigate', { url });
      if (navigation.errorText) throw new Error(navigation.errorText);
      const deadline = Date.now() + 10000;
      while (!loaded && Date.now() < deadline) await delay(50, undefined, { signal: options.signal });
      if (!loaded) throw new Error('Page load timed out');
    } finally { off(); }

    const shots = [];
    for (const { name, actions } of [{ name: 'initial', actions: [] }, ...groups]) {
      for (const { action, selector, value } of actions) {
        const point = await evaluate(`(() => {
          const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) throw new Error('Step selector not found: ' + ${JSON.stringify(selector)});
          el.scrollIntoView({block:'center',inline:'center'});
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || el.matches(':disabled,[aria-disabled=true]')) throw new Error('Step target is unavailable');
          const x = r.x + r.width / 2;
          const y = r.y + r.height / 2;
          if (!el.contains(document.elementFromPoint(x, y))) throw new Error('Step target is obscured or outside the viewport');
          return { x, y };
        })()`);
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
        if (action === 'fill') {
          await evaluate(`(() => {
            const el = document.querySelector(${JSON.stringify(selector)});
            if (document.activeElement !== el || !el.matches('input,textarea,[contenteditable=true]') || el.readOnly)
              throw new Error('Fill target is not editable');
            if (el.select) el.select();
            else getSelection().selectAllChildren(el);
          })()`);
          if (value) await send('Input.insertText', { text: value });
          else {
            await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', windowsVirtualKeyCode: 8 });
            await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', windowsVirtualKeyCode: 8 });
          }
        }
        await settle();
      }
      await settle();
      const lint = { ...await evaluate(`(${inspectPage.toString()})()`),
        consoleErrors: errors.consoleErrors.splice(0), pageErrors: errors.pageErrors.splice(0) };
      let clip;
      const selector = options.selector;
      if (selector) {
        clip = await evaluate(`(() => {
          const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) throw new Error('Screenshot selector not found');
          const r = el.getBoundingClientRect();
          return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1};
        })()`);
      } else if (options.full) {
        const { cssContentSize } = await send('Page.getLayoutMetrics');
        clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
      }
      if (clip && (clip.width < 1 || clip.height < 1)) throw new Error('Screenshot target has no visible size');
      if (options.mask) await evaluate(`(() => {
        const style = document.createElement('style');
        style.id = '__boring_studio_mask';
        style.textContent = 'input[type=password], [data-boring-mask] { filter: brightness(0) !important; }';
        document.documentElement.append(style);
      })()`);
      try {
        const { data } = await send('Page.captureScreenshot', {
          format: 'png', fromSurface: true, captureBeyondViewport: !!clip, clip,
        });
        const file = await inside(options.out, `${size}-${name}.png`);
        await writeOutput(file, Buffer.from(data, 'base64'));
        shots.push({ size, step: name, file, lint });
      } finally {
        if (options.mask) await evaluate("document.getElementById('__boring_studio_mask')?.remove()");
      }
    }
    return shots;
  } finally {
    unlisten.forEach(dispose => dispose());
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

export async function shoot(options) {
  const { input, chrome, signal, workspace } = options;
  if (typeof input !== 'string' || !input || !options.out) throw new Error('Supply input and --out');
  const out = path.resolve(options.out);
  const report = await inside(out, 'report.json');
  const sizesToCapture = [...new Set(Array.isArray(options.size) ? options.size : (options.size ?? 'desktop,mobile').split(','))];
  if (!sizesToCapture.length || sizesToCapture.some(size => !Object.hasOwn(sizes, size))) throw new Error('Invalid screenshot size');
  const groups = normalizeSteps(options.steps);
  const executable = await findChrome(chrome);
  const manual = async reason => {
    const result = { status: 'manual-verification-required', reason, shots: [], lint: null };
    await writeOutput(report, json(result));
    return result;
  };
  if (!executable) return manual('Chrome executable unavailable');
  let browser;
  let cdp;
  let server;
  const profile = await mkdtemp(path.join(os.tmpdir(), 'boring-studio-chrome-'));
  try {
    try {
      browser = await launch(executable, profile, signal);
      cdp = await connect(browser.url, signal);
    } catch (error) {
      signal?.throwIfAborted();
      return await manual(error.message);
    }
    let url;
    if (/^https?:\/\//i.test(input)) url = new URL(input).href;
    else {
      if (workspace) await inside(workspace, input);
      server = await serve(input, workspace);
      url = server.url;
    }
    const shots = [];
    for (const size of sizesToCapture) shots.push(...await captureView(cdp, url, size, groups, { ...options, out }));
    const lint = Object.fromEntries(Object.keys(shots[0].lint).map(key => [key, shots.flatMap(shot => {
      const issues = Array.isArray(shot.lint[key]) ? shot.lint[key] : [shot.lint[key]].filter(Boolean);
      return issues.map(issue => ({ size: shot.size, step: shot.step,
        ...(typeof issue === 'string' ? { message: issue } : issue) }));
    })]));
    const result = { status: 'ok', shots, lint };
    await writeOutput(report, json(result));
    return result;
  } finally {
    try { cdp?.close(); } finally {
      try { await browser?.close(); } finally {
        try { await server?.close(); } finally {
          await rm(profile, { recursive: true, force: true, maxRetries: 3 });
        }
      }
    }
  }
}

if (isMain(import.meta.url)) await cli(async () => {
  const { values, positionals } = args({ out: string, size: string, steps: string,
    full: boolean, mask: boolean, selector: string, chrome: string, strict: boolean }, true);
  if (positionals.length !== 1) throw new Error('Usage: shoot.mjs <htmlOrUrl> --out <dir>');
  const result = await shoot({ ...values, input: positionals[0] });
  process.stdout.write(json(result));
  if (values.strict && result.status !== 'ok') process.exitCode = 1;
});
