// Codex host proof: the shipped plugin equals the adapter output, the hook
// matcher covers exactly the declared tools, and the exact hooks.json command
// refuses/permits Codex PreToolUse wire-format payloads.
// Wire format and exit-2 contract: https://learn.chatgpt.com/docs/hooks
// Plugin layout and PLUGIN_ROOT: https://developers.openai.com/plugins/build/plugins
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { prepareCodexAdapter } from "./codex-adapter.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "hosts", "codex");
const read = (rel) => readFileSync(path.join(root, rel), "utf8");
const json = (rel) => JSON.parse(read(rel));
const names = json("hooks/tool-names.json");
const hooks = json("hooks/hooks.json");
const PROOF = "v1.1795930000." + "a".repeat(32) + "." + "b".repeat(64);
const KEY = "fixture-conversation-1";

// Agent Plugins 1.0.0 root manifest properties (additionalProperties: false),
// read from https://agent-plugins.org/schemas/1.0.0/plugin.schema.json on 2026-11-29.
const AGENT_PLUGIN_KEYS = ["$schema", "name", "version", "description", "author", "homepage",
  "repository", "license", "keywords", "extensions"];

test("committed Codex plugin files equal the adapter output (no hand drift)", async () => {
  const version = json("plugin.json").version;
  const result = await prepareCodexAdapter({ toolNames: names, version });
  assert.equal(result.status, "prepared_not_validated");
  for (const [rel, text] of Object.entries(result.files)) assert.equal(read(rel), text, rel);
});

test("manifests follow the current Codex layout and the Agent Plugins schema keys", () => {
  const portable = json("plugin.json");
  assert.deepEqual(Object.keys(portable).filter((k) => !AGENT_PLUGIN_KEYS.includes(k)), []);
  assert.equal(portable.extensions["com.openai"].hooks, "./hooks/hooks.json");
  const compat = json(".codex-plugin/plugin.json");
  assert.equal(compat.name, portable.name);
  assert.equal(compat.version, portable.version);
  assert.equal(compat.hooks, "./hooks/hooks.json");
  assert.equal(compat.skills, "./skills/");
  for (const skill of ["probot-orchestrator", "fred-storage", "data-analyst", "data-postgres-admin", "data-pgvector", "data-vector-rag", "data-sql-analytics", "omatic-routing-clamp"]) {
    assert.ok(existsSync(path.join(root, "skills", skill, "SKILL.md")), skill);
  }
});

test("PreToolUse matcher covers exactly the declared o-MATIC tools", () => {
  const entries = hooks.hooks.PreToolUse;
  assert.equal(entries.length, 1);
  const matcher = new RegExp(entries[0].matcher);
  for (const name of Object.keys(names)) assert.ok(matcher.test(name), name);
  for (const other of ["Bash", "apply_patch", "mcp__o_MATIC_Server__factory_owner_ddl",
    "mcp__o_MATIC_Server__startup_extra", "xmcp__o_MATIC_Server__search"]) assert.equal(matcher.test(other), false, other);
  assert.deepEqual(Object.keys(hooks.hooks), ["PreToolUse"]);
});

function runHook(payload, raw = null) {
  // Run the EXACT command string Codex runs, with PLUGIN_ROOT set as Codex sets it.
  const command = hooks.hooks.PreToolUse[0].hooks[0].command;
  return spawnSync("sh", ["-c", command], {
    input: raw ?? JSON.stringify(payload), encoding: "utf8",
    env: { ...process.env, PLUGIN_ROOT: root, CLAUDE_PLUGIN_ROOT: root },
  });
}

const call = (tool, input) => ({
  session_id: "s-fixture", transcript_path: null, cwd: here, hook_event_name: "PreToolUse",
  model: "fixture", turn_id: "t-fixture", permission_mode: "default",
  tool_name: tool, tool_use_id: "call-fixture", tool_input: input,
});

test("hook refuses a factory_query mutation before it reaches the Server (measured exit 2)", () => {
  for (const sql of ["DELETE FROM factory.decisions", "SELECT 1; DROP TABLE x", "WITH d AS (DELETE FROM t RETURNING *) SELECT * FROM d",
    "SELECT * INTO t2 FROM t", "SELECT * FROM t FOR UPDATE", "UPDATE t SET a=1"]) {
    const r = runHook(call("mcp__o_MATIC_Server__factory_query", { connection: "F", conversation_key: KEY, startup_proof: PROOF, sql }));
    assert.equal(r.status, 2, sql);
    assert.match(r.stderr, /exact-SQL human approval bridge/);
  }
});

test("hook refuses missing key/proof and malformed input; permits a clean guarded read", () => {
  let r = runHook(call("mcp__codex_apps__o_matic_server_mcp_startup", { connection: "F" }));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /conversation_key/);
  r = runHook(call("mcp__o_MATIC_Server__search", { query: "x", conversation_key: KEY }));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /startup proof/);
  r = runHook(call("mcp__o_MATIC_Server__search", { query: "x", conversation_key: " padded " , startup_proof: PROOF }));
  assert.equal(r.status, 2);
  r = runHook(null, "not json");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /invalid hook input/);
  r = runHook(call("mcp__o_MATIC_Server__factory_query", "SELECT 1"));
  assert.equal(r.status, 2);
  r = runHook(call("mcp__o_MATIC_Server__factory_query", { connection: "F", conversation_key: KEY, startup_proof: PROOF, sql: "SELECT agent_name FROM factory.agent_state;" }));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, "", "no allow/rewrite JSON is emitted");
  r = runHook(call("mcp__o_MATIC_Server__startup", { connection: "F", conversation_key: KEY }));
  assert.equal(r.status, 0, r.stderr);
});

test("hook ignores tools it does not own and never echoes the proof", () => {
  const r = runHook(call("Bash", { command: "ls" }));
  assert.equal(r.status, 0);
  const refused = runHook(call("mcp__o_MATIC_Server__factory_query", { connection: "F", conversation_key: KEY, startup_proof: PROOF, sql: "DELETE FROM t" }));
  assert.equal(refused.stderr.includes(PROOF) || refused.stdout.includes(PROOF), false);
});
