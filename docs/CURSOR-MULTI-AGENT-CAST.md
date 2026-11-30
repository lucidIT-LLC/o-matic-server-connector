# Cursor multi-agent cast — what loads vs what you paste

America/New_York. Evidence from this connector, Foundry Blueprint
(`omatic_guide` topics `blueprint-host-projections`, `blueprint-cloud-startup`),
and Cursor plugin docs. Not a guess.

## Short answer to “do we paste like OpenAI?”

**No for the Desktop / Project desk.** Cursor Plugins install agents, skills,
hooks, and MCP automatically from the marketplace plugin. You open roster seats
as agent tabs; you do **not** paste Probot/Fred/Data instructions into Cloud
Agent setup for the cast.

**Cloud Agents are hands**, not roster seats (Blueprint cloud-startup L3;
Foundry prefs). They inherit account/team plugins when installed, but they do
not replace Probot/Fred/Data tabs. Do not paste a second persona into a cloud
prompt to invent a roster member.

**Yes on hosts without a plugin agent surface** (classic ChatGPT custom GPT
paste, some Copilot paths). That is a different host projection — gold still
wins; you emit, you do not fork.

## 1. What Cursor takes from the plugin automatically

| Component | Source in `omatic-server-connection` | Loads when |
|---|---|---|
| **MCP** | `mcp.json` → `omatic-server` (`${SERVER_URL}`, default Foundry URL) | Plugin installed + Configure default accepted / URL set |
| **Custom agents** | `agents/probot.md`, `fred.md`, `data.md` | Plugin installed — first-class roster seats in Customize / agent picker |
| **Skills** | `skills/probot-orchestrator`, `fred-storage`, `data-analyst` + Data support skills + `omatic-routing-clamp` | Bound on the agent / invocable |
| **Hooks** | `hooks/hooks.json` + `preflight.py` | Desktop hook path (`beforeMCPExecution`) when host runs them |
| **Variables** | `SERVER_URL` (default `https://factory.o-matic.ai/mcp`) | Plugins → Configure (override on-prem) |

Cursor docs: plugins package rules, skills, agents, commands, MCP, hooks.
Hosted Cloud Agents load plugins installed for the account/team; a running
agent keeps the plugin versions it started with.

### What is *not* automatic (manual / desk setup)

| Piece | Why |
|---|---|
| **Cursor Project ↔ factory folder** | Project = agent-factory adapter (#867/#869), one Project per factory desk |
| **Default-open tabs** | Operator pins Probot (+ Brandy/Monet on Foundry); Fred/Data on demand |
| **`conversation_key`** | Minted per conversation; plugin cannot invent it |
| **`startup(connection=…)`** | Wire connection names from Server grants |
| **OAuth once** | Host browser consent for MCP identity |
| **Reload / MCP Retry** | After plugin update if tools/list is stale |
| **Cloud Agent env / repo binding** | Hands only — env pairing is factory context, not persona paste |
| **Workspace `.cursor/agents/` copies** | Cursor treats project `.cursor/agents/` as **Task subagents**; plugin `agents/` are the custom-agent seats. Prefer plugin seats for full agents. |

## 2. Gaps vs OpenClaw / gold `persona_version`

| Surface | OpenClaw | Cursor (this plugin) | Gap |
|---|---|---|---|
| Identity inject | `AGENTS.md` / `SOUL.md` / `IDENTITY.md` / `USER.md` into Project Context every session | Custom agent markdown + skills when that agent is selected | Cursor does not auto-inject full SOUL into every chat; seat must be opened |
| Gold authority | Projection from `factory.persona*` | Same doctrine; `source/core-crew/gold.public.json` is a **public extract** (dated 2026-09-28) | Locked Foundry signatures (#878–#881 OF-91) are newer than the public extract; OF-94 desk projections track gold more closely |
| Multi-agent governance | Native plugin + workspace docs + MCP | MCP kernel (`startup` / `kernel_*`) + routing clamp + hooks | Desktop Project-agent MCP path may bypass `beforeMCPExecution` (measured) |
| Full roster | OpenClaw host packs carry full gold roster | Plugin ships **core crew** (Probot/Fred/Data); Brandy/Monet/Carver/… live on desk projections / other packs | Connector alone ≠ full Cursor roster; desks still need gold projections for craft/Firm seats |
| Blueprint wording | — | Blueprint host-projections still says “Sub-agents under Probot: Fred/Data/Carver” | Operator gold model (2026-11-27): **real agents, not hats**. This plugin labels Fred/Data as **full roster agents**; Probot coordinates via `kernel_delegate`. Default tabs still Probot-first (Fred/Data on demand). |

## 3. Recommended Cursor setup (this Mac / Foundry)

Evidence chain: Blueprint cloud-startup + host-projections; Foundry prefs #867/#869/#875/#880; connector HOST.json / DOC-STANDARDS; OF-87 desk setup.

1. **Install** marketplace plugin `omatic-server-connection` (≥ 1.3.2).
2. **Configure** `SERVER_URL`: leave/accept default `https://factory.o-matic.ai/mcp`, or set on-prem. (Override path restored; do not lock the URL.)
3. **Open the factory desk Project** on the Mac folder for that factory (Foundry → `…/Workspaces/Work/O-Matic`).
4. **Open roster seats as agent tabs** — Probot (lead). Fred and Data are **full agents**: open their tabs when needed; do not treat them as paste-hats or Cloud Agent instruction blobs.
5. **MCP kernel:** `startup(connection=<exact wire name>, conversation_key=<minted>)` → believe `state` → `kernel_plan_update` → `kernel_delegate` to Fred/Data as full agents.
6. **Cloud Agents** = hands for code/CI/PR after the plan exists — distinct hand keys; no `kernel_plan_update`; no pasted second persona.
7. **Do not** invent factory identity from `.omatic/factory.json` (`connections: []` is correct).

Agentic MCP checklist: [CURSOR-AGENTIC-INSTALL.md](./CURSOR-AGENTIC-INSTALL.md).
