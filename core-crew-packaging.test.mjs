import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = async (rel) => JSON.parse(await readFile(path.join(here, rel), "utf8"));

test("core-crew builder outputs are committed, deterministic, and have no release key", () => {
  const result = spawnSync("python3", ["-B", "scripts/build_core_crew.py", "--check"], {
    cwd: here, encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /check ok/);
});

test("bundled Claude plugin carries crew skills, agents, and a user-set MCP URL", async () => {
  const plugin = await readJson("hosts/claude/bundled/omatic-server-connection/.claude-plugin/plugin.json");
  assert.equal(plugin.version, "1.3.3");
  assert.equal(plugin.skills, "./skills/");
  assert.deepEqual(plugin.agents, ["./agents/probot.md", "./agents/fred.md", "./agents/data.md"]);
  assert.equal(plugin.mcpServers["o-matic-server"].url, "${user_config.server_url}");
  assert.equal(plugin.userConfig.server_url.default, "https://factory.o-matic.ai/mcp");
  assert.equal("release" in plugin, false);
  const market = await readJson(".claude-plugin/marketplace.json");
  assert.equal("release" in market, false);
  assert.equal(market.plugins.length, 1);
  assert.equal(market.plugins[0].name, "omatic-server-connection");
});

test("fallback Claude crew plugin depends on the connection plugin and declares no MCP server", async () => {
  const crew = await readJson("hosts/claude/fallback/omatic-core-crew/.claude-plugin/plugin.json");
  const connection = await readJson("hosts/claude/fallback/omatic-server-connection/.claude-plugin/plugin.json");
  assert.deepEqual(crew.dependencies, ["omatic-server-connection"]);
  assert.equal("mcpServers" in crew, false);
  assert.ok(connection.mcpServers["o-matic-server"]);
  assert.equal("skills" in connection, false);
});

test("bundled Cursor plugin keeps SERVER_URL Configure with Foundry default", async () => {
  const plugin = await readJson("hosts/cursor/bundled/.cursor-plugin/plugin.json");
  assert.equal(plugin.version, "1.3.3");
  assert.equal(plugin.skills, "./skills/");
  assert.equal(plugin.agents, "./agents/");
  assert.equal(plugin.hooks, "./hooks/hooks.json");
  assert.equal(plugin.mcpServers, "./mcp.json");
  assert.equal(plugin.variables.properties.SERVER_URL.default, "https://factory.o-matic.ai/mcp");
  const mcp = await readJson("hosts/cursor/bundled/mcp.json");
  assert.equal(mcp.mcpServers["omatic-server"].url, "${SERVER_URL}");
  const fallbackPlugin = await readJson("hosts/cursor/fallback/omatic-server-connection/.cursor-plugin/plugin.json");
  assert.equal(fallbackPlugin.variables.properties.SERVER_URL.default, "https://factory.o-matic.ai/mcp");
});

test("Cursor core agents are full roster agents, not Task-only hats", async () => {
  for (const name of ["probot", "fred", "data"]) {
    const body = await readFile(path.join(here, "hosts/cursor/bundled/agents", `${name}.md`), "utf8");
    assert.match(body, /real o-MATIC roster agent \(not a role hat, not a Task-only subagent\)/);
    assert.equal(body.includes('Calls factory roles "skills," not "agents."'), false);
  }
  const data = await readFile(path.join(here, "hosts/cursor/bundled/agents/data.md"), "utf8");
  assert.match(data, /data-postgres-admin/);
  assert.match(data, /data-pgvector/);
  const fred = await readFile(path.join(here, "hosts/cursor/bundled/agents/fred.md"), "utf8");
  assert.match(fred, /Full roster agent for document intelligence/);
});

test("Data support skills ship next to data-analyst in every crew-carrying package", async () => {
  const { createHash } = await import("node:crypto");
  const support = ["data-postgres-admin", "data-pgvector", "data-vector-rag", "data-sql-analytics"];
  const roots = [
    "hosts/claude/bundled/omatic-server-connection/skills",
    "hosts/claude/fallback/omatic-core-crew/skills",
    "hosts/cursor/bundled/skills",
    "hosts/cursor/fallback/omatic-core-crew/skills",
    "hosts/codex/skills",
  ];
  const manifest = await readJson("hosts/CORE-CREW-MANIFEST.json");
  for (const skill of support) {
    const source = await readFile(path.join(here, "source/core-crew/skills", skill, "SKILL.md"));
    const sha = createHash("sha256").update(source).digest("hex");
    const text = source.toString("utf8");
    assert.match(text, new RegExp(`^---\\nname: ${skill}\\ndescription: .+\\nowner_agent: data\\nversion: 1\\.0\\.0\\n---\\n`));
    assert.equal(text.includes("<!--"), false, `${skill} carries no build comment`);
    assert.ok(manifest.skills.includes(skill), `${skill} listed in CORE-CREW-MANIFEST`);
    assert.equal(manifest.support_skills.data.find((s) => s.skill === skill).sha256, sha);
    for (const root of roots) {
      const shipped = await readFile(path.join(here, root, skill, "SKILL.md"));
      assert.equal(createHash("sha256").update(shipped).digest("hex"), sha, `${root}/${skill}`);
    }
  }
  assert.ok(manifest.skills.indexOf("data-analyst") < manifest.skills.indexOf("data-postgres-admin"));
});

test("Cursor bundled ships full gold roster as custom agents", async () => {
  const expected = [
    "andy","brandy","carver","data","fred","jake","jay","jerry","jo",
    "monet","netbot","probot","scout","smith","walter",
  ];
  for (const name of expected) {
    const body = await readFile(path.join(here, "hosts/cursor/bundled/agents", `${name}.md`), "utf8");
    assert.match(body, /real o-MATIC roster agent/);
    assert.equal(body.includes("cloned persona"), false);
  }
  const plugin = await readJson("hosts/cursor/bundled/.cursor-plugin/plugin.json");
  assert.match(plugin.description, /full gold roster/i);
  assert.equal(plugin.variables.properties.SERVER_URL.default, "https://factory.o-matic.ai/mcp");
});

