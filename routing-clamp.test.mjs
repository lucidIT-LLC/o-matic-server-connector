import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { evaluateDelegateTarget, evaluateSpecialistWork, LIVE_ROSTER_STATES } from "./routing-clamp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (name) => path.join(here, "fixtures", "routing-clamp", name);
const roster = JSON.parse(readFileSync(fx("roster.json"), "utf8"));
const carverDelegation = JSON.parse(readFileSync(fx("delegation-carver.json"), "utf8"));
const scoutDelegation = JSON.parse(readFileSync(fx("delegation-scout.json"), "utf8"));
const KERNEL = "00000000-0000-4000-8000-0000000000aa";

test("specialist work without a delegation is refused (Probot doing a build himself)", () => {
  const r = evaluateSpecialistWork({ callerRole: "probot", workLane: "carver", roster });
  assert.equal(r.decision, "refuse");
  assert.equal(r.reason_code, "specialist_work_requires_delegation");
});

test("a specialist starting its own lane without a delegation is refused", () => {
  const r = evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster });
  assert.equal(r.reason_code, "specialist_work_requires_delegation");
});

test("valid delegation to a live roster role passes", () => {
  const r = evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster,
    delegation: carverDelegation, kernelSessionId: KERNEL });
  assert.equal(r.decision, "allow");
  assert.equal(r.reason_code, "delegated_live_roster_role");
});

test("non-core opt_in roster bot (Scout) is accepted as a delegate target and can work under it", () => {
  assert.ok(LIVE_ROSTER_STATES.includes("opt_in"));
  const t = evaluateDelegateTarget("scout", roster);
  assert.equal(t.decision, "allow");
  assert.equal(t.roster_status, "opt_in");
  assert.equal(t.core, false);
  const r = evaluateSpecialistWork({ callerRole: "scout", workLane: "scout", roster, delegation: scoutDelegation });
  assert.equal(r.decision, "allow");
});

test("retired, unknown and malformed targets are refused; no roster fails closed", () => {
  assert.equal(evaluateDelegateTarget("oldbot", roster).reason_code, "target_not_active");
  assert.equal(evaluateDelegateTarget("nobody", roster).reason_code, "target_not_roster");
  assert.equal(evaluateDelegateTarget("Robert'); DROP", roster).reason_code, "invalid_target");
  assert.equal(evaluateDelegateTarget("scout", null).reason_code, "roster_unavailable");
  assert.equal(evaluateDelegateTarget("scout", {}).reason_code, "roster_unavailable");
});

test("a delegation cannot be borrowed by another role, reused after return, or carried across kernels", () => {
  assert.equal(evaluateSpecialistWork({ callerRole: "probot", workLane: "carver", roster, delegation: carverDelegation }).reason_code,
    "delegation_caller_mismatch");
  assert.equal(evaluateSpecialistWork({ callerRole: "scout", workLane: "scout", roster, delegation: carverDelegation }).reason_code,
    "delegation_target_mismatch");
  assert.equal(evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster,
    delegation: { ...carverDelegation, state: "returned" } }).reason_code, "delegation_closed");
  assert.equal(evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster,
    delegation: carverDelegation, kernelSessionId: "00000000-0000-4000-8000-0000000000bb" }).reason_code, "delegation_kernel_mismatch");
  assert.equal(evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster,
    delegation: { ...carverDelegation, delegation_id: "not-an-id" } }).reason_code, "invalid_delegation");
  assert.equal(evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster,
    delegation: { ...carverDelegation, kernel_state: "unavailable" } }).reason_code, "delegation_not_active");
});

test("resident core lane passes; operator-direct own-lane work is flagged, never cross-lane", () => {
  assert.equal(evaluateSpecialistWork({ callerRole: "data", workLane: "data", roster }).reason_code, "resident_core_lane");
  const f = evaluateSpecialistWork({ callerRole: "carver", workLane: "carver", roster, operatorDirect: true });
  assert.equal(f.decision, "flag");
  assert.equal(f.reason_code, "operator_direct_unrouted");
  assert.equal(evaluateSpecialistWork({ callerRole: "probot", workLane: "carver", roster, operatorDirect: true }).decision, "refuse");
  assert.equal(evaluateSpecialistWork({ callerRole: "oldbot", workLane: "carver", roster, delegation: carverDelegation }).reason_code,
    "caller_not_active");
});

const cli = (...args) => spawnSync(process.execPath,
  [path.join(here, "source/governance/skills/omatic-routing-clamp/scripts/clamp.mjs"), ...args], { encoding: "utf8" });

test("clamp CLI: refuse exits 2, allow exits 0, flag exits 3, bad input refuses", () => {
  let r = cli("check", "--caller", "probot", "--lane", "carver", "--roster", fx("roster.json"));
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.equal(JSON.parse(r.stdout).reason_code, "specialist_work_requires_delegation");
  r = cli("check", "--caller", "carver", "--lane", "carver", "--roster", fx("roster.json"),
    "--delegation", fx("delegation-carver.json"), "--kernel", KERNEL);
  assert.equal(r.status, 0, r.stdout);
  r = cli("target", "--target", "scout", "--roster", fx("roster.json"));
  assert.equal(r.status, 0, r.stdout);
  r = cli("check", "--caller", "carver", "--lane", "carver", "--roster", fx("roster.json"), "--operator-direct");
  assert.equal(r.status, 3, r.stdout);
  r = cli("check", "--caller", "carver", "--lane", "carver", "--roster", fx("missing.json"));
  assert.equal(r.status, 2);
  assert.equal(JSON.parse(r.stdout).reason_code, "clamp_input_error");
});

test("every packaged copy of the clamp module is byte-identical to the root module", () => {
  const root = readFileSync(path.join(here, "routing-clamp.mjs"), "utf8");
  for (const rel of [
    "source/governance/skills/omatic-routing-clamp/scripts/routing-clamp.mjs",
    "hosts/cursor/bundled/skills/omatic-routing-clamp/scripts/routing-clamp.mjs",
    "hosts/cursor/fallback/omatic-core-crew/skills/omatic-routing-clamp/scripts/routing-clamp.mjs",
    "hosts/claude/bundled/omatic-server-connection/skills/omatic-routing-clamp/scripts/routing-clamp.mjs",
    "hosts/claude/fallback/omatic-core-crew/skills/omatic-routing-clamp/scripts/routing-clamp.mjs",
  ]) assert.equal(readFileSync(path.join(here, rel), "utf8"), root, rel);
});
