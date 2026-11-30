# Cursor — agentic install (omatic-server-connection)

America/New_York. For agents and operators installing the connector with a
**Foundry default** and a **Configure override**.

## Goal

Connect plugin MCP to Foundry cloud by default
(`https://factory.o-matic.ai/mcp`) and still let the operator change
`SERVER_URL` in Plugins → Configure for on-prem / other Servers.
Requires plugin ≥ **1.3.3** for the full gold Cursor roster (same identity, multi-factory seating).

## Design (1.3.2+)

| Piece | Behavior |
|---|---|
| `mcp.json` | `"url": "${SERVER_URL}"` so Configure can override |
| `plugin.json` `variables.SERVER_URL` | `default`: `https://factory.o-matic.ai/mcp` |
| Agentic cloud path | Accept the pre-filled default in Configure (no typing), **or** write user `~/.cursor/mcp.json` with the same URL |
| On-prem | Set `SERVER_URL` in Configure, **or** user `~/.cursor/mcp.json` |

Cursor stores plugin variable values in its Configure / dashboard store (not a
durable agent-editable file in the plugin cache). Cache pins of a concrete URL
are restored from the template on refresh — do not rely on editing cache alone.

## Agent checklist

1. Install/enable `omatic-server-connection` ≥ **1.3.2**.
2. Verify packaging:
   ```bash
   python3 -B scripts/verify-cursor-mcp-url.py
   ```
3. Ensure `SERVER_URL` is the Foundry default (Configure → accept default) **or**
   user MCP:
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
4. Call `startup` with a stable `conversation_key` and a wire-returned connection.
5. Open **Probot / Fred / Data as full agent tabs** (not pasted Cloud instructions).
   See [CURSOR-MULTI-AGENT-CAST.md](./CURSOR-MULTI-AGENT-CAST.md).

## Remaining Cursor platform limits

1. Unset `${SERVER_URL}` may still show **Finish plugin setup** until Configure
   accepts the default (schema default is not always applied at runtime).
2. First-time OAuth for the plugin MCP identity may need a human click.
3. Reload Window / MCP Retry may be required after plugin update.

Builder source: `scripts/build_core_crew.py` (`DEFAULT_MCP_URL`, `cursor_mcp()`,
`cursor_plugin_manifest()`).
