# Flora 3D Studio — World Edition 🌳

![Flora 3D Studio leaf-card trees from the studio generator, rendered in Blender: kelapa, flamboyan, beringin, trembesi, mangga, bambu petung, and kamboja](docs/thumbnail.png)

**Procedural 3D tree generator with 40 world species — Nusantara first.**
Design trees in the browser studio, or let an AI agent generate them headless
as valid glTF 2.0 binary (`.glb`) files through a **zero-dependency MIT MCP
server** that works in Muse, Hermes, Claude Code, Claude Desktop, and Codex.

Created by **Rama Nararya Anuraga (SAVOSARENTEAM)** · MIT License · No
`npm install`, no network calls from the server, no API key.

> **Ringkasan Bahasa Indonesia:** Flora 3D Studio adalah generator pohon 3D
> prosedural buatan Rama Nararya Anuraga (SAVOSARENTEAM) dengan 40 spesies
> dunia — spesies Nusantara didahulukan (beringin, trembesi, jati, kamboja,
> flamboyan, kelapa, bambu petung, mangga). Pakai studio web-nya untuk desain
> visual lalu ekspor GLB/PNG/recipe JSON, atau pasang server MCP-nya
> (zero-dependency, MIT, cukup Node.js ≥ 18) ke Muse / Hermes / Claude Code /
> Claude Desktop / Codex agar agen AI bisa men-generate pohon `.glb` langsung
> ke folder project Anda. File hasil generate bebas dipakai, termasuk komersial.

## Features

- **40 species** across 6 regions, each with growth mode (umbrella, weeping,
  standard, palm, …), bark/leaf types, and tuned proportions — see the table below.
- **Visual studio** (`index.html`, single file): Three.js viewport, species
  browser with region/category/search filters, sliders for height, girth,
  branch depth, spread, droop, gnarl, foliage density and leaf size, bark/leaf
  colors, seed, dark/light UI, PNG snapshot, GLB export, recipe JSON
  import/export, and an **MCP Bridge** panel that downloads the server and
  copies ready-made client configs + a live tool-call payload for the tree on screen.
- **Headless MCP server** (`mcp/flora3d-mcp-server.mjs`): one file, Node.js
  built-ins only (`node:fs`, `node:path`, `node:crypto`), JSON-RPC 2.0 over
  stdio, dual-era handshake (`initialize` + `server/discover`). Deterministic:
  same species + seed + parameters → byte-identical GLB.
- **Safe by default:** writes are confined to `FLORA3D_OUTPUT_DIR`; `../`
  escapes, absolute paths outside the root, symlinked targets, and
  non-`.glb`/`.json` outputs are rejected; existing files are never
  overwritten unless the call passes `overwrite: true`; unknown species IDs
  and unknown arguments are errors with suggestions, never silent fallbacks.
- **Agent skill** (`skill/`): a ready-to-install skill that teaches an AI
  agent when and how to use Flora trees in games/scenes.

## Quick start — Studio (browser)

- **Online:** https://aryanara20.github.io/flora-3d-studio/ (GitHub Pages)
- **Local:** open `index.html` in any modern browser — it also works from
  `file://`. Three.js (0.160.0, pinned), Tailwind (3.4.17, pinned), and the
  Inter/JetBrains Mono fonts load from CDN, so first load needs internet.

Pick a species, tune the sliders, then export **GLB** for Blender / Three.js /
Godot, a **PNG** snapshot, or a **recipe JSON** (see `examples/`).

## Quick start — MCP server (AI agents)

Requires **Node.js ≥ 18**. Clone this repo, then replace the two placeholders
in the config for your client (`configs/`):

- `/ABSOLUTE/PATH/TO/flora-3d-studio/mcp/flora3d-mcp-server.mjs`
- `/ABSOLUTE/PATH/TO/your-project` (the only folder the server may write to)

### Claude Code

```bash
claude mcp add --scope user --env FLORA3D_OUTPUT_DIR=/ABSOLUTE/PATH/TO/your-project --transport stdio flora3d -- node /ABSOLUTE/PATH/TO/flora-3d-studio/mcp/flora3d-mcp-server.mjs
claude mcp list
```

Or commit `configs/claude-code.mcp.json` as your project `.mcp.json`.
Inside a session, `/mcp` shows the server and its tools.

### Claude Desktop

Settings → Developer → Edit Config, paste `configs/claude-desktop.json` into
`claude_desktop_config.json` (macOS `~/Library/Application Support/Claude/`,
Windows `%APPDATA%\Claude\`, Linux `~/.config/Claude/`), then quit and reopen
the app completely. Use absolute paths; on Windows double the backslashes in JSON.

### Codex

```bash
codex mcp add flora3d --env FLORA3D_OUTPUT_DIR=/ABSOLUTE/PATH/TO/your-project -- node /ABSOLUTE/PATH/TO/flora3d-studio/mcp/flora3d-mcp-server.mjs
codex mcp list
```

Or append `configs/codex-config.toml` to `~/.codex/config.toml` (or
`<repo>/.codex/config.toml` for a trusted project). The CLI, IDE extension,
and desktop app share this configuration.

### Hermes

Append `configs/hermes-config.yaml` to `~/.hermes/config.yaml`
(JSON variant: `configs/hermes.json`).

### Muse

Use `configs/muse-mcp.json` as the `mcp.json` stdio entry. Stdio is the
supported transport for every client here; no HTTP gateway is needed.

### Tools

| Tool | What it does |
| --- | --- |
| `list_world_trees` | List/filter the 40 species by region, category, or search query |
| `get_tree_recipe` | Full tuned recipe (proportions, colors, mode) for one species |
| `generate_tree_glb` | Generate a deterministic `.glb` into `FLORA3D_OUTPUT_DIR` |
| `export_studio_recipe` | Validate and save a recipe JSON for the studio |

Example prompts:

- “List the Nusantara & SE Asia trees, then generate Trembesi at 16 m to
  `assets/trees/trembesi.glb`.”
- “Generate Beringin, African Baobab, and Sakura as `.glb` files into
  `assets/trees/` with different seeds.”
- “Export the Sakura recipe to `recipes/sakura.json`.”

## Install the agent skill

Copy `skill/SKILL.md` (+ `skill/skill.yaml`) into your agent's skills folder,
e.g. for Muse:

```bash
mkdir -p ~/workspace/custom-skills/flora-3d-studio
cp skill/SKILL.md skill/skill.yaml ~/workspace/custom-skills/flora-3d-studio/
```

The skill covers species choice, parameter tuning, MultiMesh forest scatter,
Godot integration, and licensing — and points the agent at this repo and its
MCP server.

## Species (40)

**Nusantara & SE Asia (8)**

| ID | Common name | Latin | Height |
| --- | --- | --- | --- |
| `beringin` | Beringin | *Ficus benjamina* | 13 m |
| `trembesi` | Trembesi / Rain Tree | *Samanea saman* | 14 m |
| `jati` | Jati / Javanese Teak | *Tectona grandis* | 16 m |
| `kamboja` | Kamboja / Frangipani | *Plumeria rubra* | 4.8 m |
| `flamboyan` | Flamboyan | *Delonix regia* | 10.5 m |
| `kelapa` | Kelapa / Coconut Palm | *Cocos nucifera* | 13.5 m |
| `bambu_petung` | Bambu Petung | *Dendrocalamus asper* | 14 m |
| `mangga` | Pohon Mangga | *Mangifera indica* | 10 m |

**East Asia (6)**

| ID | Common name | Latin | Height |
| --- | --- | --- | --- |
| `sakura` | Sakura / Cherry Blossom | *Prunus serrulata* | 7.5 m |
| `red_maple` | Japanese Red Maple | *Acer palmatum* | 6.5 m |
| `ginkgo` | Ginkgo Biloba | *Ginkgo biloba* | 12.5 m |
| `black_pine` | Japanese Black Pine | *Pinus thunbergii* | 9 m |
| `willow` | Weeping Willow | *Salix babylonica* | 11.5 m |
| `wisteria` | Wisteria Tree | *Wisteria floribunda* | 5.5 m |

**Europe & Med (7)**

| ID | Common name | Latin | Height |
| --- | --- | --- | --- |
| `english_oak` | English Oak | *Quercus robur* | 12 m |
| `silver_birch` | Silver Birch | *Betula pendula* | 13 m |
| `scots_pine` | Scots Pine | *Pinus sylvestris* | 15 m |
| `olive` | Mediterranean Olive | *Olea europaea* | 6.5 m |
| `italian_cypress` | Italian Cypress | *Cupressus sempervirens* | 14 m |
| `european_beech` | European Beech | *Fagus sylvatica* | 14.5 m |
| `norway_spruce` | Norway Spruce | *Picea abies* | 17 m |

**Americas (8)**

| ID | Common name | Latin | Height |
| --- | --- | --- | --- |
| `sequoia` | Giant Sequoia | *Sequoiadendron giganteum* | 24 m |
| `aspen` | Quaking Aspen | *Populus tremuloides* | 13.5 m |
| `jacaranda` | Jacaranda | *Jacaranda mimosifolia* | 9.5 m |
| `monkey_puzzle` | Monkey Puzzle | *Araucaria araucana* | 15 m |
| `kapok` | Kapok / Ceiba | *Ceiba pentandra* | 20 m |
| `joshua_tree` | Joshua Tree | *Yucca brevifolia* | 6.5 m |
| `sugar_maple` | Sugar Maple | *Acer saccharum* | 13.5 m |
| `bald_cypress` | Bald Cypress | *Taxodium distichum* | 16 m |

**Africa & Middle East (6)**

| ID | Common name | Latin | Height |
| --- | --- | --- | --- |
| `baobab` | African Baobab | *Adansonia digitata* | 12.5 m |
| `acacia` | Umbrella Thorn Acacia | *Vachellia tortilis* | 8.5 m |
| `dragon_blood` | Dragon Blood Tree | *Dracaena cinnabari* | 7.5 m |
| `date_palm` | Date Palm | *Phoenix dactylifera* | 12.5 m |
| `tamarisk` | Desert Tamarisk | *Tamarix aphylla* | 6 m |
| `atlas_cedar` | Atlas Cedar | *Cedrus atlantica* | 15 m |

**Oceania (5)**

| ID | Common name | Latin | Height |
| --- | --- | --- | --- |
| `rainbow_eucalyptus` | Rainbow Eucalyptus | *Eucalyptus deglupta* | 18 m |
| `silver_fern` | Silver Tree Fern | *Cyathea dealbata* | 5.5 m |
| `pohutukawa` | Pohutukawa | *Metrosideros excelsa* | 9 m |
| `boab` | Australian Boab | *Adansonia gregorii* | 9.5 m |
| `kauri` | Kauri Pine | *Agathis australis* | 21 m |

## Repository layout

```
index.html                  Visual studio (GitHub Pages + local file)
mcp/flora3d-mcp-server.mjs  Zero-dependency MCP server (Node built-ins only)
configs/                    Muse / Hermes / Claude Code / Claude Desktop / Codex
skill/                      Agent skill (SKILL.md + skill.yaml)
examples/                   Validated example recipe JSON files
tests/test-server.mjs       MCP protocol + security test suite (49 checks)
docs/thumbnail.png          Blender render of studio leaf-card GLB trees
```

Run the tests with `npm test` (no dependencies to install). The suite speaks
JSON-RPC over stdio exactly like the real clients and verifies GLB magic
bytes, determinism, overwrite protection, path-traversal/symlink rejection,
unknown species/argument rejection, and that the server embedded in
`index.html` is byte-identical to `mcp/flora3d-mcp-server.mjs`.

## Notes & honest limits

- The MCP server's GLB uses lightweight vertex-colored canopy geometry
  (game-ready, ~25 KB/tree) — ideal for landmarks and MultiMesh scatter. The
  browser studio renders richer textured leaf cards for close-ups.
- The studio page loads Three.js/Tailwind/fonts from pinned CDNs at runtime
  (not bundled); see `THIRD_PARTY_NOTICES.md`. For a fully offline production
  site, vendor those pinned builds.
- Generated trees (`.glb`) and recipes (`.json`) are yours to use, including
  commercially.

## License & credits

MIT © 2026 **Rama Nararya Anuraga (SAVOSARENTEAM)** — see `LICENSE`.
Third-party components (Three.js, Tailwind CSS, Inter, JetBrains Mono) keep
their own licenses — see `THIRD_PARTY_NOTICES.md`. Product names (Muse,
Hermes, Claude, Codex) belong to their respective owners; this project is not
affiliated with or endorsed by Meta, Anthropic, OpenAI, or the Hermes project.

If Flora trees ship in your game, a credit line is appreciated:
*“Trees generated with Flora 3D Studio by Rama Nararya Anuraga (SAVOSARENTEAM), MIT.”*
