# Grok Bot: o-MATIC routing clamp

## What it is

The `omatic-routing-clamp` skill, shipped inside the same Cursor-format plugin
(`hosts/cursor/bundled`, plugin `omatic-server-connection`) that Cursor and
Grok Bot install. Grok Bot takes plugins from Connect apps; its docs describe
skills and MCP servers and no plugin tool hooks
([apps](https://docs.x.ai/grok-bot/computer-and-apps),
[skills](https://docs.x.ai/grok-bot/skills-routines-and-automations)). Hooks
are documented only for the Grok Build terminal tool
([Grok Build plugins](https://docs.x.ai/build/features/skills-plugins-marketplaces)).
So on Grok Bot the clamp is a self-check the Bot runs, and the Server is the
enforcement point.

## Install (operator, per Bot)

1. Merge and publish this repository's plugin (version 1.2.0 or later).
2. In Grok Bot, open Connect apps and add `o-MATIC Server Connection` from the
   team's marketplace, or enable the `omatic-routing-clamp` skill for the Bot.
3. Keep the existing o-MATIC Server app connection; the plugin does not change
   authentication.

## Test install and refusal proof (shared box, before publishing)

The skill folder is self-contained (Node 18+). On the shared box:

```bash
SKILL=hosts/cursor/bundled/skills/omatic-routing-clamp
bash hosts/grok/prove-refusal.sh "$SKILL"
```

`prove-refusal.sh` runs the clamp as Probot doing Carver's work with no
delegation (must exit 2, `specialist_work_requires_delegation`), with a
delegation (must exit 0), and Scout as a delegate target (must exit 0). A live
roster reading can replace the fixture: pass a saved
`factory_query` result of `SELECT agent_name, status FROM factory.agent_state`
as the second argument.
