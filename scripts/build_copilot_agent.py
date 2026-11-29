#!/usr/bin/env python3
"""Build the read-only Microsoft 365 Copilot declarative agent for o-MATIC.

Inputs (hand-reviewed):  hosts/copilot/declarative-agent/{agent.config.json,
                         instructions.md, pinned-tools.source.json, appPackage/*.png}
Outputs (generated):     hosts/copilot/declarative-agent/appPackage/{manifest.json,
                         declarativeAgent.json, ai-plugin.json}
                         hosts/copilot/omatic-governance-copilot-agent-<version>.zip

Contract: pinned tools only (no dynamic discovery), never startup/query/write,
first granted factory only, existing OAuthPluginVault reference reused.
Schemas: app manifest v1.30, declarative agent v1.9, plugin v2.4
(learn.microsoft.com/microsoft-365/copilot/extensibility/).

    python3 -B scripts/build_copilot_agent.py          # build
    python3 -B scripts/build_copilot_agent.py --check  # rebuild in memory, compare
"""
from __future__ import annotations

import argparse
import fnmatch
import io
import json
import sys
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SRC = REPO / "hosts" / "copilot" / "declarative-agent"
PKG = SRC / "appPackage"
ZIP_EPOCH = (2026, 1, 1, 0, 0, 0)


def dump(data) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def load():
    cfg = json.loads((SRC / "agent.config.json").read_text())
    tools = json.loads((SRC / "pinned-tools.source.json").read_text())["tools"]
    instructions = (SRC / "instructions.md").read_text().strip()
    return cfg, tools, instructions


def validate_contract(cfg, tools, instructions) -> None:
    pinned = cfg["pinnedTools"]
    names = [t["name"] for t in tools]
    if names != pinned:
        raise SystemExit(f"pinned-tools.source.json {names} != agent.config.json pinnedTools {pinned}")
    for name in pinned:
        if "*" in name or any(fnmatch.fnmatch(name, pat) for pat in cfg["forbiddenTools"]):
            raise SystemExit(f"tool {name!r} is forbidden by the read-only Copilot contract")
    for t in tools:
        if set(t) - {"name", "description", "inputSchema", "annotations"} or not t.get("description") or not isinstance(t.get("inputSchema"), dict):
            raise SystemExit(f"tool {t.get('name')} is not a tools/list definition")
    if not cfg["mcpServerUrl"].startswith("https://"):
        raise SystemExit("MCP URL must be HTTPS")
    if len(instructions) > 8000:
        raise SystemExit("instructions exceed 8,000 characters")


def documents(cfg, tools, instructions) -> dict[str, str]:
    pinned = cfg["pinnedTools"]
    manifest = {
        "$schema": "https://developer.microsoft.com/json-schemas/teams/v1.30/MicrosoftTeams.schema.json",
        "manifestVersion": "1.30",
        "version": cfg["version"],
        "id": cfg["appId"],
        "developer": {
            "name": "lucidIT, LLC (o-MATIC)",
            "websiteUrl": "https://lucidit.io",
            "privacyUrl": "https://lucidit.io/privacy",
            "termsOfUseUrl": "https://lucidit.io/terms",
        },
        "icons": {"color": "color.png", "outline": "outline.png"},
        "name": {"short": "o-MATIC Factory Reader", "full": "o-MATIC Factory Reader (read-only) for Microsoft 365 Copilot"},
        "description": {
            "short": "Read-only o-MATIC factory reader with pinned tools.",
            "full": ("Read-only o-MATIC factory reader for Microsoft 365 Copilot. Uses five pinned, read-only o-MATIC "
                     "Server tools over the existing Entra SSO connection and reads only the first factory granted to "
                     "the signed-in user. It never takes a startup reading, runs SQL or search, or writes anything."),
        },
        "accentColor": "#00B5AD",
        "validDomains": [cfg["mcpServerUrl"].split("/")[2]],
        "copilotAgents": {"declarativeAgents": [{"id": "omaticFactoryReader", "file": "declarativeAgent.json"}]},
    }
    agent = {
        "$schema": "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.9/schema.json",
        "version": "v1.9",
        "name": "o-MATIC Factory Reader",
        "description": "Read-only reader for the first o-MATIC factory granted to you: grants, guide, module health, web status, database health.",
        "instructions": instructions,
        "conversation_starters": [
            {"title": "Which factory?", "text": "Which o-MATIC factory connection am I granted?"},
            {"title": "How it works", "text": "Explain how an o-MATIC factory starts a session."},
            {"title": "Database health", "text": "Show the database health for my factory."},
        ],
        "actions": [{"id": "omaticServerReadOnly", "file": "ai-plugin.json"}],
    }
    plugin = {
        "$schema": "https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json",
        "schema_version": "v2.4",
        "namespace": "omaticreader",
        "name_for_human": "o-MATIC Server (read-only)",
        "description_for_human": "Pinned read-only o-MATIC Server tools.",
        "description_for_model": ("Read-only o-MATIC Server tools. Call connections_list first and use only the first "
                                  "connection it returns. Never call tools that are not listed here."),
        "contact_email": "info@lucidit.io",
        "privacy_policy_url": "https://lucidit.io/privacy",
        "legal_info_url": "https://lucidit.io/terms",
        "functions": [{"name": t["name"], "description": t["description"][:4000]} for t in tools],
        "runtimes": [{
            "type": "RemoteMCPServer",
            "auth": {"type": "OAuthPluginVault", "reference_id": cfg["oauthReferenceId"]},
            "spec": {"url": cfg["mcpServerUrl"], "mcp_tool_description": {"tools": tools}},
            "run_for_functions": list(pinned),
        }],
    }
    return {"manifest.json": dump(manifest), "declarativeAgent.json": dump(agent), "ai-plugin.json": dump(plugin)}


def zip_bytes(docs: dict[str, str]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        entries = {name: text.encode() for name, text in docs.items()}
        entries["color.png"] = (PKG / "color.png").read_bytes()
        entries["outline.png"] = (PKG / "outline.png").read_bytes()
        for name in sorted(entries):
            info = zipfile.ZipInfo(name, ZIP_EPOCH)
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, entries[name])
    return buf.getvalue()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args(argv)
    cfg, tools, instructions = load()
    validate_contract(cfg, tools, instructions)
    docs = documents(cfg, tools, instructions)
    data = zip_bytes(docs)
    zpath = REPO / "hosts" / "copilot" / f"omatic-governance-copilot-agent-{cfg['version']}.zip"
    if args.check:
        stale = [n for n, t in docs.items() if not (PKG / n).is_file() or (PKG / n).read_text() != t]
        if not zpath.is_file() or zpath.read_bytes() != data:
            stale.append(zpath.name)
        if stale:
            print(f"stale Copilot agent outputs: {stale}", file=sys.stderr)
            return 1
        print(f"copilot check ok: {zpath.name} {len(data)} bytes, pinned={cfg['pinnedTools']}")
        return 0
    for name, text in docs.items():
        (PKG / name).write_text(text)
    zpath.write_bytes(data)
    print(f"built {zpath.relative_to(REPO)} ({len(data)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
