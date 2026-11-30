#!/usr/bin/env python3
"""Verify Cursor connector MCP default + Configure override path (agentic check).

Exit 0 when:
- mcp.json uses ${SERVER_URL}
- plugin.json declares SERVER_URL with default https://factory.o-matic.ai/mcp
Exit 1 otherwise.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DEFAULT = "https://factory.o-matic.ai/mcp"
PLACEHOLDER = "${SERVER_URL}"
PATHS = [
    REPO / "hosts/cursor/bundled/mcp.json",
    REPO / "hosts/cursor/fallback/omatic-server-connection/mcp.json",
]


def main() -> int:
    failed = False
    for path in PATHS:
        if not path.is_file():
            print(f"MISSING {path}")
            failed = True
            continue
        data = json.loads(path.read_text())
        servers = data.get("mcpServers") or {}
        url = (servers.get("omatic-server") or {}).get("url")
        if url != PLACEHOLDER:
            print(f"BAD_URL {path}: {url!r} (want {PLACEHOLDER} so Configure can override)")
            failed = True
        else:
            print(f"OK {path.relative_to(REPO)} -> {url}")
        plugin = path.parent / ".cursor-plugin" / "plugin.json"
        if not plugin.is_file():
            print(f"MISSING {plugin}")
            failed = True
            continue
        manifest = json.loads(plugin.read_text())
        props = ((manifest.get("variables") or {}).get("properties") or {})
        server = props.get("SERVER_URL") or {}
        if server.get("default") != DEFAULT:
            print(f"BAD_DEFAULT {plugin}: {server.get('default')!r} (want {DEFAULT})")
            failed = True
        else:
            print(f"OK Configure default in {plugin.relative_to(REPO)} -> {DEFAULT}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
