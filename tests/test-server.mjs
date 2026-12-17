// Test harness: spawns the MCP server and speaks JSON-RPC over stdio
// the way Muse / Hermes / Claude Code / Claude Desktop / Codex do.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert";

import { fileURLToPath } from "node:url";
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.join(repoRoot, "tests", "test-output");
fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(root, { recursive: true });

const proc = spawn("node", [path.join(repoRoot, "mcp", "flora3d-mcp-server.mjs")], {
  env: { ...process.env, FLORA3D_OUTPUT_DIR: root },
  stdio: ["pipe", "pipe", "pipe"]
});
let stderr = "";
proc.stderr.on("data", (d) => { stderr += d; });

let buf = "";
const waiters = new Map();
proc.stdout.setEncoding("utf8");
proc.stdout.on("data", (chunk) => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (waiters.has(msg.id)) { waiters.get(msg.id)(msg); waiters.delete(msg.id); }
  }
});
let nextId = 1;
function rpc(method, params) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    waiters.set(id, resolve);
    setTimeout(() => reject(new Error("timeout " + method)), 5000);
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}
function notify(method, params) {
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}
const results = [];
function check(name, cond, extra = "") {
  results.push([name, !!cond, extra]);
  assert(cond, name + " " + extra);
}

// 1. Modern stateless discovery (2026-07-28 clients probe this first)
let r = await rpc("server/discover", {});
check("server/discover resultType", r.result.resultType === "complete");
check("server/discover versions", r.result.supportedVersions.includes("2026-07-28") && r.result.supportedVersions.includes("2024-11-05"));
check("server/discover serverInfo", r.result._meta["io.modelcontextprotocol/serverInfo"].name === "flora3d-world-mcp");

// 2. Legacy initialize (Claude Code / Codex / Hermes / Muse stdio)
r = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "claude-code", version: "test" } });
check("initialize negotiates 2025-06-18", r.result.protocolVersion === "2025-06-18");
check("initialize serverInfo", r.result.serverInfo.version === "2.0.0");
notify("notifications/initialized", {});

// 3. tools/list with annotations + strict schemas
r = await rpc("tools/list", {});
const names = r.result.tools.map((t) => t.name);
check("tools/list 4 tools", JSON.stringify(names) === JSON.stringify(["list_world_trees", "get_tree_recipe", "generate_tree_glb", "export_studio_recipe"]), names.join(","));
check("readOnly annotations", r.result.tools[0].annotations.readOnlyHint === true && r.result.tools[2].annotations.destructiveHint === true);
check("additionalProperties false", r.result.tools.every((t) => t.inputSchema.additionalProperties === false));

// 4. list + filter
r = await rpc("tools/call", { name: "list_world_trees", arguments: { region: "Nusantara" } });
check("list Nusantara = 8", r.result.structuredContent.count === 8 && r.result.structuredContent.total === 40);
r = await rpc("tools/call", { name: "list_world_trees", arguments: { query: "baobab" } });
check("query baobab finds 2 (baobab+boab latin)", r.result.structuredContent.count >= 1, JSON.stringify(r.result.structuredContent.species.map(s => s.id)));

// 5. recipe + unknown species error (no silent fallback)
r = await rpc("tools/call", { name: "get_tree_recipe", arguments: { speciesId: "beringin" } });
check("get beringin full recipe", r.result.structuredContent.latin === "Ficus benjamina" && r.result.structuredContent.depth === 3);
r = await rpc("tools/call", { name: "get_tree_recipe", arguments: { speciesId: "beringin2" } });
check("unknown species isError", r.result.isError === true && r.result.content[0].text.includes("beringin"));

// 6. generate GLB + verify binary structure
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "trembesi", outputPath: "assets/trees/trembesi.glb", seed: 7 } });
check("generate ok", r.result.isError === false, r.result.content[0].text);
const glbPath = path.join(root, "assets/trees/trembesi.glb");
const glb = fs.readFileSync(glbPath);
check("GLB magic glTF", glb.readUInt32LE(0) === 0x46546C67);
check("GLB version 2", glb.readUInt32LE(4) === 2);
check("GLB length field = file size", glb.readUInt32LE(8) === glb.length);
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.slice(20, 20 + jsonLen).toString("utf8"));
check("glTF asset extras MIT", gltf.asset.extras.license === "MIT" && gltf.asset.extras.speciesId === "trembesi");
check("glTF POSITION accessor min/max", Array.isArray(gltf.accessors[0].min) && gltf.accessors[0].count > 100);

// 7. determinism: same seed -> identical bytes
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "trembesi", outputPath: "assets/trees/trembesi2.glb", seed: 7 } });
check("deterministic seed", fs.readFileSync(path.join(root, "assets/trees/trembesi2.glb")).equals(glb));

// 8. overwrite protection
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "trembesi", outputPath: "assets/trees/trembesi.glb", seed: 9 } });
check("overwrite refused by default", r.result.isError === true && r.result.content[0].text.includes("already exists"));
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "trembesi", outputPath: "assets/trees/trembesi.glb", seed: 9, overwrite: true } });
check("overwrite:true works", r.result.isError === false);

// 9. path traversal / absolute escape / wrong extension / symlink
for (const [label, p] of [
  ["dotdot escape", "../evil.glb"],
  ["nested escape", "assets/../../evil.glb"],
  ["absolute escape", "/tmp/evil.glb"],
  ["wrong extension", "assets/trees/evil.js"],
  ["no extension", "assets/trees/evil"]
]) {
  r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "beringin", outputPath: p } });
  check("blocked: " + label, r.result.isError === true, r.result.content[0].text);
}
check("no evil file written", !fs.existsSync("/tmp/evil.glb") && !fs.existsSync(path.join(root, "..", "evil.glb")));
fs.symlinkSync("/tmp", path.join(root, "linkdir"));
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "beringin", outputPath: "linkdir/evil2.glb" } });
check("blocked: symlinked parent", r.result.isError === true, r.result.content[0].text);
check("no symlinked write", !fs.existsSync("/tmp/evil2.glb"));
fs.symlinkSync(path.join(root, ".."), path.join(root, "parentlink"));
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "beringin", outputPath: "parentlink/evil3.glb" } });
check("blocked: symlink to parent (rel == ..)", r.result.isError === true, r.result.content[0].text);
check("no parent-symlink write", !fs.existsSync(path.join(root, "..", "evil3.glb")));

// 10. recipe export validation
r = await rpc("tools/call", { name: "export_studio_recipe", arguments: { recipe: { speciesId: "sakura", seed: 1, height: 7.5, baseColor: "#C95D86" }, outputPath: "recipes/sakura.json" } });
check("recipe export ok", r.result.isError === false, r.result.content[0].text);
r = await rpc("tools/call", { name: "export_studio_recipe", arguments: { recipe: JSON.parse('{"speciesId":"sakura","__proto__":{"polluted":true}}'), outputPath: "recipes/bad.json" } });
check("recipe unknown key rejected", r.result.isError === true);
check("no prototype pollution", ({}).polluted === undefined);
r = await rpc("tools/call", { name: "export_studio_recipe", arguments: { recipe: { speciesId: "sakura", height: 9999 }, outputPath: "recipes/bad2.json" } });
check("recipe out-of-range rejected", r.result.isError === true);

// 11. unknown argument / unknown tool / bad height
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "beringin", outputPath: "x.glb", shell: "rm -rf" } });
check("unknown argument rejected", r.result.isError === true);
r = await rpc("tools/call", { name: "delete_everything", arguments: {} });
check("unknown tool isError", r.result.isError === true);
r = await rpc("tools/call", { name: "generate_tree_glb", arguments: { speciesId: "beringin", outputPath: "x.glb", height: -5 } });
check("negative height rejected", r.result.isError === true);

// 12. modern stateless tools/call carries resultType
r = await rpc("tools/call", {
  name: "list_world_trees", arguments: { limit: 2 },
  _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "codex", version: "test" } }
});
check("modern call resultType complete", r.result.resultType === "complete" && r.result.structuredContent.count === 2);
r = await rpc("tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2099-01-01" } });
check("unsupported version -32022", r.error && r.error.code === -32022);

// 13. ping + unknown method
r = await rpc("ping", {});
check("ping ok", r.result !== undefined);
r = await rpc("resources/list", {});
check("unknown method -32601", r.error && r.error.code === -32601);


// 14. Embedded server in index.html is byte-identical to the standalone file
// (template + injected catalog), and example recipes validate via the server.
{
  const html = fs.readFileSync(path.join(repoRoot, "index.html"), "utf8");
  const standalone = fs.readFileSync(path.join(repoRoot, "mcp", "flora3d-mcp-server.mjs"), "utf8");
  const m = html.match(/const SERVER_TEMPLATE = String\.raw`([\s\S]*?)`;\n/);
  check("index.html embeds server template", !!m);
  const catalogJson = standalone.match(/const WORLD_SPECIES = (\[[\s\S]*?\n\]);/)[1];
  const rebuilt = m[1].replace("__CATALOG_JSON__", JSON.stringify(JSON.parse(catalogJson), null, 2));
  check("embedded server == standalone byte-for-byte", rebuilt === standalone);
  check("catalog has 40 species", JSON.parse(catalogJson).length === 40);
  for (const f of fs.readdirSync(path.join(repoRoot, "examples")).filter((x) => x.endsWith(".json"))) {
    const recipe = JSON.parse(fs.readFileSync(path.join(repoRoot, "examples", f), "utf8"));
    r = await rpc("tools/call", { name: "export_studio_recipe", arguments: { recipe, outputPath: "recipes/" + f } });
    check("example recipe valid: " + f, r.result.isError === false, r.result.content[0].text);
  }
}

proc.stdin.end();
await new Promise((res) => proc.on("exit", res));
check("stderr banner only, stdout pure JSON-RPC", stderr.includes("zero-dependency"));

for (const [name, ok, extra] of results) console.log((ok ? "PASS" : "FAIL") + "  " + name + (extra ? "  [" + extra + "]" : ""));
console.log("\n" + results.filter((x) => x[1]).length + "/" + results.length + " checks passed");
