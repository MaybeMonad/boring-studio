import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

export function createHostAdapter(ctx) {
  const diagnostics = [];
  const disposers = [];
  const service = name => ctx.get?.(name) ?? ctx[name];
  function warn(message) {
    if (diagnostics.includes(message)) return;
    diagnostics.push(message);
    (service('logger') ?? console).warn?.(`[boring-studio] ${message}`);
  }
  function register(label, callback, optional = false) {
    try {
      const dispose = callback();
      if (typeof dispose === 'function') disposers.push(dispose);
      return true;
    } catch (error) {
      if (!optional) throw error;
      warn(`${label}: ${error.message}`);
      return false;
    }
  }
  const output = {
    schema: { type: 'object', additionalProperties: true },
    render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  };
  async function resolveSessionCwd(exec) {
    if (exec?.environment) throw new Error('A local DSH session is required');
    const agent = exec?.agent;
    const session = agent?.session ?? exec?.session;
    const sessionId = session?.id ?? session?.header?.id;
    if (typeof sessionId !== 'string' || !sessionId) throw new Error('DSH session identity unavailable');
    const directory = service('workingDirectory');
    const root = directory?.ensure && agent
      ? await directory.ensure(agent, exec.signal)
      : directory?.get?.(session) ?? session.cwd ?? session.header?.cwd;
    if (typeof root !== 'string' || !path.isAbsolute(root)) throw new Error('DSH session cwd unavailable');
    const cwd = await realpath(root);
    if (!(await stat(cwd)).isDirectory()) throw new Error('Session cwd must be a directory');
    return { cwd, sessionId, signal: exec.signal };
  }
  return {
    diagnostics,
    resolveSessionCwd,
    registerTool({ run, concurrencySafe, ...definition }) {
      return register(definition.name, () => service('tools').register({
        ...definition,
        output,
        isConcurrencySafe: concurrencySafe,
        async execute(args, exec) {
          try {
            const session = await resolveSessionCwd(exec);
            session.signal?.throwIfAborted();
            return { ok: true, data: await run(args ?? {}, session) };
          } catch (error) {
            if (exec?.signal?.aborted) throw error;
            return { ok: false, error: { code: error.code ?? 'BORING_STUDIO_ERROR', message: error.message } };
          }
        },
      }));
    },
    registerSkillProvider(directories) {
      return register('Skill provider unavailable', () => {
        const skills = service('skills');
        if (!skills?.registerProvider) throw new Error('skills.registerProvider is missing');
        async function load(directory, signal) {
          const locator = path.join(directory, 'SKILL.md');
          try {
            const raw = await readFile(locator, { encoding: 'utf8', signal });
            const match = raw.match(/^---\r?\n([^]*?)\r?\n---\r?\n([^]*)$/);
            const description = match?.[1].match(/^description:[ \t]*(.+)$/m)?.[1]?.trim()
              .replace(/^(["'])(.*)\1$/, '$2');
            if (!description || !match || /^[>|][-+]?\s*$/.test(description)) {
              throw new Error('Expected a single-line description in SKILL.md');
            }
            return {
              name: path.basename(directory), description, provider: 'boring-studio', source: 'bundled',
              invocation: { modelInvocable: true, userInvocable: true },
              resourceBase: { kind: 'directory', path: directory },
              rank: 600, locator, content: match[2],
            };
          } catch (error) {
            if (signal?.aborted) throw error;
            if (error.code !== 'ENOENT' || path.basename(directory) === 'boring-studio') {
              warn(`${path.basename(directory)}: ${error.message}`);
            }
            return undefined;
          }
        }
        return skills.registerProvider(() => ({
          name: 'boring-studio',
          async list({ signal } = {}) {
            const candidates = [];
            for (const directory of directories) {
              const skill = await load(directory, signal);
              if (skill) {
                const { content, ...candidate } = skill;
                candidates.push(candidate);
              }
            }
            return candidates;
          },
          async get(candidate, { signal } = {}) {
            const directory = directories.find(dir => path.join(dir, 'SKILL.md') === candidate.locator);
            if (!directory) return undefined;
            const loaded = await load(directory, signal);
            if (!loaded) return undefined;
            const { rank, locator, ...definition } = loaded;
            return definition;
          },
        }));
      }, true);
    },
    injectSystemPrompt(main, review) {
      return register('Prompt contribution unavailable', () => {
        const prompt = service('systemPrompt');
        if (!prompt?.section) throw new Error('systemPrompt.section is missing');
        return prompt.section({
          name: 'boring-studio', order: 850, interpolate: false,
          text: ({ session } = {}) => session?.header?.origin === 'subagent' ? review : main,
        });
      }, true);
    },
    async listSkillNames(cwd, signal) {
      const skills = service('skills');
      if (!skills?.list) return null;
      try {
        const result = await skills.list({ cwd, signal });
        return (Array.isArray(result) ? result : result.skills ?? result.items ?? result.candidates)
          .map(item => item.name);
      } catch (error) {
        if (signal?.aborted) throw error;
        warn(`Skill catalog unavailable: ${error.message}`);
        return null;
      }
    },
    installDisposal() {
      ctx.effect?.(() => () => { while (disposers.length) disposers.pop()(); });
    },
  };
}
