# Host projections

Each subdirectory is a **host-specific packaging** of the **same** Server
connector plugin (`omatic-governance`). Host packaging differs; agent identity
does **not** fork.

**Doctrine:** AI is AI — one gold in the factory DB; this plugin projects
agents and skills into every required host agent-doc standard.

| Path | Host | Agent-doc standard | Notes |
|---|---|---|---|
| `../` (repo root) | OpenClaw | `openclaw` | Native plugin + workspace docs |
| `hermes/` | Hermes Agent | `hermes` | Context-file projection from gold |
| `cursor/` | Cursor | `cursor` | Hooks + MCP + agent/skill projection |
| `copilot/` | Microsoft 365 Copilot | `m365-copilot` | Read-only declarative agent (`declarative-agent/`, pinned tools, built by `scripts/build_copilot_agent.py`) plus the legacy connector zip — **same plugin**, not a Copilot fork |
| `codex/` | Codex / ChatGPT | (plugin projection) | Plugin + PreToolUse preflight hook + generated `skills/`; fixture-proven, native trust pending |
| `grok/` | Grok Bot | Cursor-format plugin | `omatic-routing-clamp` skill + refusal proof (`INSTALL.md`, `prove-refusal.sh`); Server enforces |
| `agents/` | — | `DOC-STANDARDS.json` | Required OpenClaw / Hermes / Copilot / Cursor matrix |
| `PLUGIN-IDENTITY.json` | — | — | Single plugin id + doctrine |
| `CROSS-HOST-BUNDLE.json` | — | — | Candidate status snapshot (`NOT_APPROVED`) |

See the root `README.md` for measured vs pending rows. Do not treat a present
artifact as host acceptance. Do not leave a required host agent-doc standard empty.
