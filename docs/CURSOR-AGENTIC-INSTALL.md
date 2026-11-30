# Cursor — agentic install (omatic-server-connection)

America/New_York. For agents and operators installing the connector without
opening **Plugins → Configure**.

## Goal

Connect the plugin MCP surface to Foundry cloud
(`https://factory.o-matic.ai/mcp`) and run `startup` + one orchestration tool
without a human typing `SERVER_URL`.

## What was partial (before 1.3.1)

| Step | Who | Problem |
|---|---|---|
| Marketplace install | agent or human | OK |
| `mcp.json` URL | Cursor | Used `${SERVER_URL}`; schema `default` did **not** substitute until Configure |
| Cache pin of concrete URL | agent | Cursor restored `${SERVER_URL}` from the plugin template |
| Plugins → Configure `SERVER_URL` | **human** | Required for cloud |
| OAuth approve | human (once) | Separate plugin MCP identity vs user `o-matic-server` |
| Reload / Retry | human or command palette | Needed after Configure |

Cursor docs: plugin `variables` values are set in the dashboard / Configure UI;
the plugin only declares the schema. A `default` in the schema is not runtime
substitution for an unset variable.

## Durable fix (1.3.1+)

- `hosts/cursor/bundled/mcp.json` ships the concrete URL
  `https://factory.o-matic.ai/mcp` (same pattern as Cloudflare’s plugin).
- `variables.SERVER_URL` removed from Cursor `plugin.json` so install does not
  show **Finish plugin setup** for a public URL.
- On-prem override: write user MCP
  `~/.cursor/mcp.json` → `"url": "https://<your-server>/mcp"` (agent-writable),
  or fork the plugin and change the shipped URL.

Builder source of truth: `scripts/build_core_crew.py` (`DEFAULT_MCP_URL`,
`cursor_mcp()`, `cursor_plugin_manifest()`).

## Agent checklist

1. Ensure marketplace `lucidIT-LLC/o-matic-server-connector` is added and
   plugin `omatic-server-connection` ≥ **1.3.1** is installed/enabled.
2. Verify cache (or marketplace pin) `mcp.json` has a real `https://` URL and
   **no** `${SERVER_URL}`:
   ```bash
   python3 -B scripts/verify-cursor-mcp-url.py
   ```
3. If Cursor still shows the old template, update the plugin from marketplace
   (or reload after the pin includes 1.3.1). Do **not** rely on editing cache
   alone across reloads.
4. Call MCP `startup` with a stable `conversation_key` and a wire-returned
   connection name (e.g. Foundry). Read `state` first.
5. Call one orchestration-relevant tool (e.g. `omatic_guide` topic `operating`,
   or `connections_list` / `kernel_session_get` as granted).

## Remaining Cursor platform limits (not fixable in this repo)

1. **First-time OAuth** for the plugin MCP identity
   (`plugin-omatic-server-connection-omatic-server`) may need a human click if
   not already authorized. Subsequent sessions often skip the prompt.
2. **Reload Window / MCP Retry** can still be required after install for the
   host to pick up the new server — agents cannot always force Desktop reload.
3. Plugin variable values (when used) are **not** agent-writable; that is why
   the cloud URL is shipped literally instead of as `${SERVER_URL}`.

## Local fallback (always agent-writable)

```json
{
  "mcpServers": {
    "o-matic-server": {
      "url": "https://factory.o-matic.ai/mcp",
      "headers": {}
    }
  }
}
```

Path: `~/.cursor/mcp.json`. This is the proven user-MCP path; the plugin path
should match it for cloud after 1.3.1.
