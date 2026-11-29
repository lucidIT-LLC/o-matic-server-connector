// Microsoft 365 Copilot host proof (offline). Tenant upload and a signed-in
// run are operator steps and are NOT exercised here.
// Pinned vs dynamic tools: https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/plugin-dynamic-tool-discovery
// Plugin schema 2.4: https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/plugin-manifest-2.4
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { copilotReadOnlyViolations, READ_ONLY_TOOLS } from "./copilot-contract.mjs";
import { prepareM365Adapter } from "./m365-adapter.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = (rel) => JSON.parse(readFileSync(path.join(here, "hosts/copilot/declarative-agent/appPackage", rel), "utf8"));
const plugin = pkg("ai-plugin.json");
const agent = pkg("declarativeAgent.json");
const manifest = pkg("manifest.json");

test("generated Copilot agent package is committed, deterministic, and current", () => {
  const r = spawnSync("python3", ["-B", "scripts/build_copilot_agent.py", "--check"], { cwd: here, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /copilot check ok/);
});

test("plugin meets the read-only contract: pinned tools only, no startup/query/write", () => {
  assert.deepEqual(copilotReadOnlyViolations(plugin), []);
  assert.deepEqual(plugin.runtimes[0].run_for_functions, [...READ_ONLY_TOOLS]);
  for (const t of plugin.runtimes[0].spec.mcp_tool_description.tools) {
    assert.equal(typeof t.description, "string");
    assert.equal(t.inputSchema.type, "object");
  }
  assert.equal(plugin.schema_version, "v2.4");
});

test("the contract refuses what the legacy 0.1.7 connector and unsafe edits would ship", () => {
  // Legacy agentConnectors zip uses dynamic discovery (all live tools).
  const legacy = JSON.parse(spawnSync("unzip", ["-p", "hosts/copilot/omatic-server-0.1.7-mcp.zip", "manifest.json"],
    { cwd: here, encoding: "utf8" }).stdout);
  assert.deepEqual(copilotReadOnlyViolations(legacy), ["agent_connector_dynamic_discovery"]);
  const clone = () => structuredClone(plugin);
  let p = clone(); p.functions = []; p.runtimes[0].run_for_functions = ["*"]; delete p.runtimes[0].spec.mcp_tool_description;
  assert.ok(copilotReadOnlyViolations(p).includes("pinned_run_for_functions_required"));
  for (const bad of ["startup", "factory_query", "search", "kernel_delegate", "proposal_vault_put", "slate_revision_commit"]) {
    p = clone(); p.functions.push({ name: bad, description: "x" }); p.runtimes[0].run_for_functions.push(bad);
    p.runtimes[0].spec.mcp_tool_description.tools.push({ name: bad, description: "x", inputSchema: { type: "object" } });
    assert.ok(copilotReadOnlyViolations(p).includes(`forbidden_tool:${bad}`), bad);
  }
  p = clone(); p.runtimes[0].auth = { type: "None" };
  assert.ok(copilotReadOnlyViolations(p).includes("existing_oauth_vault_reference_required"));
  p = clone(); p.runtimes[0].spec.url = "http://factory.o-matic.ai/mcp";
  assert.ok(copilotReadOnlyViolations(p).includes("https_mcp_url_required"));
});

test("instructions carry first-granted-factory and never-startup rules; manifest wires the agent", () => {
  assert.equal(agent.version, "v1.9");
  assert.match(agent.instructions, /FIRST connection/);
  assert.match(agent.instructions, /Never call startup, factory_query, search/);
  assert.match(agent.instructions, /Never report READY/);
  assert.ok(agent.instructions.length <= 8000);
  assert.deepEqual(agent.actions, [{ id: "omaticServerReadOnly", file: "ai-plugin.json" }]);
  assert.deepEqual(manifest.copilotAgents.declarativeAgents, [{ id: "omaticFactoryReader", file: "declarativeAgent.json" }]);
  assert.equal(manifest.manifestVersion, "1.30");
  assert.equal("agentConnectors" in manifest, false);
});

test("OAuth reference is reused from the existing connector, not a new auth setup", () => {
  const legacy = JSON.parse(spawnSync("unzip", ["-p", "hosts/copilot/omatic-server-0.1.7-mcp.zip", "manifest.json"],
    { cwd: here, encoding: "utf8" }).stdout);
  assert.equal(plugin.runtimes[0].auth.reference_id,
    legacy.agentConnectors[0].toolSource.remoteMcpServer.authorization.referenceId);
  const prepared = prepareM365Adapter(plugin, agent, { discovery: "preserve", acceptanceScope: "connection" });
  assert.equal(prepared.status, "prepared_not_validated");
  assert.deepEqual(prepared.pluginManifest.runtimes[0].run_for_functions, [...READ_ONLY_TOOLS]);
  assert.equal(prepared.guarantees.credentialsChanged, false);
});
