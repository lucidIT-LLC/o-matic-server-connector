// Read-only Microsoft 365 Copilot contract for o-MATIC: pinned tools only,
// never startup / query / write tools, existing OAuthPluginVault reference.
// Evaluates a declarative-agent plugin manifest (schema v2.4) or a Microsoft
// 365 app manifest with agentConnectors. Returns a list of violations; empty
// means the package meets the contract. Offline: no tenant, no sign-in.
export const READ_ONLY_TOOLS = Object.freeze(["connections_list", "omatic_guide", "module_status",
  "factory_web_status", "db_health_snapshot"]);
const FORBIDDEN = [/^startup$/, /^factory_query$/, /^search$/, /^embed_query$/, /^factory_owner_ddl$/, /^kernel_/,
  /^work_claim_/, /^persona_attest$/, /^roster_/, /^capability_request$/, /^module_(install|uninstall)$/,
  /^factory_web_(publish|rollback)$/, /^mom_signal_append$/, /^ocr_folder_process$/, /^ladder_pull$/,
  /^retrieval_tune$/, /^slate_/, /^proposal_vault_/];

export function copilotReadOnlyViolations(doc) {
  const v = [];
  if (Array.isArray(doc?.agentConnectors)) {
    // agentConnectors packages have no pinned-tool list in the app manifest:
    // every live tool, including startup and writes, is exposed.
    v.push("agent_connector_dynamic_discovery");
    return v;
  }
  const runtimes = doc?.runtimes;
  if (!Array.isArray(runtimes) || runtimes.length !== 1 || runtimes[0]?.type !== "RemoteMCPServer") {
    return ["exactly_one_remote_mcp_runtime_required"];
  }
  const rt = runtimes[0];
  const fnNames = (doc.functions ?? []).map((f) => f?.name);
  const run = rt.run_for_functions;
  const tools = rt.spec?.mcp_tool_description?.tools;
  if (!Array.isArray(run) || run.length === 0 || run.some((n) => typeof n !== "string" || n.includes("*"))) v.push("pinned_run_for_functions_required");
  if (fnNames.length === 0) v.push("dynamic_discovery_functions_empty");
  if (!Array.isArray(tools) || tools.length === 0) v.push("pinned_tool_definitions_required");
  const all = new Set([...(fnNames || []), ...(Array.isArray(run) ? run : []), ...((tools || []).map((t) => t?.name))]);
  for (const name of all) {
    if (typeof name !== "string") { v.push("tool_name_invalid"); continue; }
    if (FORBIDDEN.some((re) => re.test(name))) v.push(`forbidden_tool:${name}`);
    else if (!READ_ONLY_TOOLS.includes(name) && !name.includes("*")) v.push(`unreviewed_tool:${name}`);
  }
  if (Array.isArray(run) && JSON.stringify([...run].sort()) !== JSON.stringify([...fnNames].sort())) v.push("functions_run_for_functions_mismatch");
  if (Array.isArray(tools) && JSON.stringify(tools.map((t) => t?.name).sort()) !== JSON.stringify([...fnNames].sort())) v.push("functions_tool_definitions_mismatch");
  if (rt.auth?.type !== "OAuthPluginVault" || typeof rt.auth?.reference_id !== "string" || !rt.auth.reference_id) v.push("existing_oauth_vault_reference_required");
  let url;
  try { url = new URL(rt.spec?.url); } catch { url = null; }
  if (!url || url.protocol !== "https:" || url.username || url.password || url.search) v.push("https_mcp_url_required");
  return [...new Set(v)];
}
