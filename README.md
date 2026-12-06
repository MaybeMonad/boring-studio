English · [中文](README.zh-CN.md)

# Boring Studio

> **Open-source AI UI design suite from the BoringUI family: universal design workflow skill, 20 original art-directed landing worlds, zero-dependency real-browser visual QA tools, and a native DeepSeek Harness plugin.**

[![License: MIT](https://img.shields.io/badge/License-MIT-141413?style=flat-square)](LICENSE) [![Node 22+](https://img.shields.io/badge/Node-22%2B-3b7a57?style=flat-square)](package.json) [![Zero Runtime Deps](https://img.shields.io/badge/Runtime_Deps-0-1a4ce0?style=flat-square)](package.json)

![Boring Studio 6 live art-directed landing showcases](assets/readme/showcase.png)

---

## Philosophy & Architecture

**BoringUI** (`boringui.dev`) defines calm, disciplined components and design tokens. **Boring Studio** is its open-source companion suite for end-to-end AI UI workflows — covering safe brownfield renovations, real component mapping, art-directed landing pages, and real-browser visual verification.

Design philosophy is shared (**Quiet Craft / Fluid Functionalism**), while architecture stays strictly decoupled:
- **Priority order**: **Business invariants → Existing repository components & norms → Explicit preset (BoringUI by default for new DSH pages) → Minimal gap-fill**.
- Never forces BoringUI onto existing codebases with their own design systems; on greenfield workbenches or DSH plugins, vendors official `boringui.dev` components recursively with automatic `@/` alias rewriting and static rule audits.

---

## Three Modules

| Module | Path | Role | Compatible Hosts |
|---|---|---|---|
| **1. `boring-studio`** | [`skills/boring-studio/`](skills/boring-studio/SKILL.md) | Brownfield renovation SOP, prototype-to-code component mapping, `list-detail` workspace archetype, single-round blind review, shared delivery manifest, and BoringUI preset | Claude Code, Codex, Cursor, Antigravity, DeepSeek Harness, any `SKILL.md` agent |
| **2. `boring-art-landing`** | [`skills/boring-art-landing/`](skills/boring-art-landing/SKILL.md) | 20 original art-directed visual worlds (`W01–W20`), 6-axis derivation grammar, foreground depth occlusion, and live BoringUI product-slice embedding | Same; interactive offline catalogue at [`examples/art-landing/gallery.html`](examples/art-landing/gallery.html) |
| **3. `dsh-boring-studio`** | [`packages/dsh-boring-studio/`](packages/dsh-boring-studio/README.md) | Thin-host Cordis plugin: registers both skills, exposes 5 scoped native tools, and binds delivery manifests to DSH sessions | DeepSeek Harness (`>=0.2.1-rc.2 <0.3.0-0`) |

---

## 20 Original Art Worlds & 8 Live Showcases

![Interactive catalogue of 20 original art worlds](assets/readme/gallery.png)

Open [`examples/art-landing/gallery.html`](examples/art-landing/gallery.html) directly in any browser to filter all 20 worlds, copy exact HEX palettes, and copy derivation prompts. Includes **8 complete offline live-code showcases** spanning all 4 categories:

- **I. Atmosphere & Terrain**: [`W01 Solitude`](examples/art-landing/w01-solitude.html) (polar treasury ledger), [`W02 Alabaster`](examples/art-landing/w02-alabaster.html) (sunlit studio booking), `W03 Caldera`, `W04 Tidal`, `W05 Mossline`
- **II. Optics & Darkroom**: `W06 Vermilion`, [`W07 Prismata`](examples/art-landing/w07-prismata.html) (live canvas optical caustics bench), `W08 Radiography`, `W09 Aerochrome`, `W10 Nocturne`
- **III. Print & Monograph**: [`W11 Risograph`](examples/art-landing/w11-risograph.html) (2-spot overprint event board), `W12 Letterpress`, `W13 Cyanotype`, [`W14 Archival`](examples/art-landing/w14-archival.html) (live ShapeProvider playground), `W15 Newsprint`
- **IV. Tactile & Material**: [`W16 Anodized`](examples/art-landing/w16-anodized.html) (CNC titanium local AI console), [`W17 Fluted`](examples/art-landing/w17-fluted.html) (fluted-glass conservatory climate panel), `W18 Kiln`, [`W19 Porcelain`](examples/art-landing/w19-porcelain.html) (celadon private custody view), `W20 Mercury`

---

## Quick Start (Zero Runtime Dependencies)

Requires Node.js 22+ (local Chrome/Chromium optional for automated screenshots; gracefully degrades to `manual-verification-required`):

```bash
# 1) Vendor BoringUI components + transitive dependencies with @/ alias rewriting
node tools/boringui-vendor.mjs --components button,select,table,dialog --out vendor/boringui

# 2) Run the 4 BoringUI static rule checks
node tools/boringui-audit.mjs ./src

# 3) Capture desktop (1440x900) & mobile (390x844) PNGs + 8 automated visual lints
node tools/shoot.mjs examples/art-landing/w01-solitude.html --size desktop,mobile --out .boring-studio/shots

# 4) Build an offline side-by-side comparison explorer (iframe srcdoc isolation)
node tools/build-explorer.mjs --input ./explore --out style-explorer.html

# 5) Run the full test suite (including real Chrome smoke verification)
npm test
```

### Install as Global Agent Skills

```bash
ln -s "$(pwd)/skills/boring-studio" ~/.agents/skills/boring-studio
ln -s "$(pwd)/skills/boring-art-landing" ~/.agents/skills/boring-art-landing
```

### Install DeepSeek Harness Plugin

See [`packages/dsh-boring-studio/README.md`](packages/dsh-boring-studio/README.md). Zero cloud lock-in; registers 5 session-scoped tools: `boring_studio_status`, `boring_studio_vendor`, `boring_studio_audit`, `boring_studio_shoot`, and `boring_studio_delivery`.

---

## License

MIT License. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
