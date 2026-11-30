# Cursor full gold roster (OF-100)

America/New_York. Same gold agent identity; multiple factory environments.

## Doctrine

- One projection file per agent (`hosts/cursor/agents/<name>.md` → plugin `bundled/agents/`).
- Factories seat **memberships**, not clones. Fred + Data on every factory.
- Membership authority: Foundry Project store
  `docs/of-100-factory-roster-matrix-2026-11-30.md` + live `factory.persona`.

## Default leads

| Factory | Connection | Lead |
|---|---|---|
| o-MATIC Foundry | `o-MATIC Foundry` | Probot |
| lucidIT | `lucidIT Corp` | Jay |
| theNest | `theNest` | Netbot |

## Nest DB gap

Nest `factory.persona` lacks **netbot** and **jerry**. OpenClaw design still seats them on the Nest desk from Foundry gold. Align Nest DB before calling Nest complete.

## Install

1. Plugin `omatic-server-connection` ≥ **1.3.3**.
2. Plugins → Configure → accept `SERVER_URL` default `https://factory.o-matic.ai/mcp` (or override).
3. Open each factory `.code-workspace`; open default-lead agent tab.
4. Do **not** paste personas into Cloud Agents.

See also: [CURSOR-MULTI-AGENT-CAST.md](./CURSOR-MULTI-AGENT-CAST.md), [CURSOR-AGENTIC-INSTALL.md](./CURSOR-AGENTIC-INSTALL.md).
