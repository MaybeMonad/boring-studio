# Boring Studio for DSH

Boring Studio adds design skills and five workspace-scoped tools to DeepSeek Harness. Requires Node 22+. Keep the full checkout available to the Host so the package can import the shared tools and serve the skill references.

## Install from a checkout

In DSH's local plugin installer, choose `<checkout>/packages/dsh-boring-studio`. The equivalent DSH tool call is `plugin_manager` with `{"action":"install_bundle","target":"/absolute/checkout/packages/dsh-boring-studio"}`. The local directory spec links to the checkout. The bundle patch enables the Host entry with the BoringUI preset for new DSH pages. A linked checkout supplies `../../skills`, `../../tools`, and the repository license. A tarball containing only this subdirectory is incomplete.

Use the agent tool picker or load `boring-studio`. The Skill provider also advertises `boring-art-landing` when its entry file is available. Project conventions take precedence over the preset. Set `defaultPreset: null` to opt out or `injectPrompt: false` to disable the prompt contribution. Host operators can configure `registryUrl` and a trusted `chrome` executable.

| Tool | Arguments |
|---|---|
| `boring_studio_status` | None. Workspace design system signals, available skills, Chrome and delivery count |
| `boring_studio_vendor` | `components: string[]`, optional `out`, `fixtureDir`, `dryRun` |
| `boring_studio_audit` | Optional `targetDir`, defaults to cwd |
| `boring_studio_shoot` | `input`, `out`, optional `size: string[]`, `steps`, `full`, `mask`, `selector` |
| `boring_studio_delivery` | `action`: create (`data`, optional `id`), get (`id`), list, update (`id`, `patch`), explorer (`input`, optional `out`, `title`, `brief`) |

Tools return JSON objects with `ok` and either `data` or `error`. Relative paths resolve from the Host-provided local session cwd. Nested symlinks and paths outside that cwd are rejected. Session identity comes from the Host. Updates require the delivery's original session. Host-level write calls sharing a cwd are serialized, and manifest writes are atomic.

## CLI and evidence

The [Skill entry](../../skills/boring-studio/SKILL.md) maps CLI arguments to each tool. Use `--steps 'filled: click .btn; fill #x hi'` to capture an initial shot followed by a named group. Give selectors containing whitespace double or single quotes within a fill step. Use `--selector` for a crop or `--full` for the full contents. `--mask` masks password controls and elements marked `data-boring-mask` in PNGs only. Protect evidence reports separately. The contrast lint uses flat computed backgrounds and omits gradients, imagery and opacity compositing.

Explorer inputs are standalone HTML with inline CSS and scripts and embedded data assets. A directory can have a `manifest.json` with `title`, `brief` and `candidates: [{file, title, description, palette: ["#777777"]}]`. Without it the explorer uses top-level HTML files. Candidate frames use an opaque sandbox origin and block external resources, forms and parent navigation. Grid panels scroll independently at the selected preview width.

## Runtime compatibility

The [Host adapter](host-adapter.js) contains all Cordis interactions. It uses the shared alpha.2 and alpha.4 tool registration, skill provider and system prompt contracts. If optional services are absent, status reports diagnostics and the CLI and tool paths are still available. Chrome discovery checks for an executable. Launch failure produces a `manual-verification-required` report. `--strict` makes that CLI outcome exit nonzero. Use `npm run smoke:chrome` for the mandatory real-Chrome check on a machine with loopback networking.
